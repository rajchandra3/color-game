import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  APP_VERSION,
  DEFAULT_GA_MEASUREMENT_ID,
  KEY_METRIC_EVENTS,
  applyAnalyticsUser,
  detectDisplayMode,
  formatCgpaUniversityLabel,
  hashUserId,
  initAnalytics,
  isAnalyticsInitialized,
  isAnalyticsSuppressed,
  normalizeGameId,
  resetAnalyticsForTest,
  sanitizePageLocation,
  sanitizeParams,
  startGameUsageTracker,
  startSessionMilestones,
  toGa4EventName,
  toSnakeCase,
  trackCgpaFunnelEngaged,
  trackCgpaFunnelFirstRound,
  trackEvent,
  trackGameCompleted,
  trackGameStarted,
  trackLevelUp,
  trackPromotionSelected,
  trackPromotionViewed,
  trackUsageAction,
} from '../services/analytics.js';

function createMockEnv({
  hostname = 'games.rajchandra.me',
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
      app_surface: 'app',
      app_version: APP_VERSION,
      content_group: 'color_tile_classic',
      debug_mode: true,
      display_mode: 'browser',
      is_pwa: false,
      launch_source: 'web',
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

    const configCall = win.dataLayer.find((args) => args[0] === 'config');
    expect(configCall[1]).toBe(DEFAULT_GA_MEASUREMENT_ID);
    expect(configCall[2]).toEqual({
      app_surface: 'app',
      display_mode: 'pwa_standalone',
      is_pwa: true,
      launch_source: 'shortcut',
      content_group: 'color_tile_daily',
      app_version: '2.0.0',
      page_path: '/daily/',
      page_location: 'https://games.rajchandra.me/daily/?foo=bar',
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

  it('normalizes game IDs, emits unified game lifecycle events, and tracks visible active usage sessions', () => {
    expect(normalizeGameId('')).toBe('');
    expect(normalizeGameId(null)).toBe('');
    expect(normalizeGameId('classic')).toBe('color_tile');
    expect(normalizeGameId('game-2048')).toBe('2048');
    expect(normalizeGameId('block-fit')).toBe('block_fit');
    expect(normalizeGameId('word-sprint')).toBe('word_sprint');
    expect(normalizeGameId('snake-zen')).toBe('snake_zen');
    expect(normalizeGameId('stack-tower-3d')).toBe('stack_tower_3d');
    expect(normalizeGameId('game-marble-tilt-3d')).toBe('marble_tilt_3d');
    expect(normalizeGameId('game-cube-runner-3d')).toBe('cube_runner_3d');
    expect(normalizeGameId('world-cricket-league')).toBe('world_cricket_league');
    expect(normalizeGameId('world-cricket-league-world-cup')).toBe('world_cricket_league');
    expect(normalizeGameId('world-cricket-league-test-series')).toBe('world_cricket_league');
    expect(normalizeGameId('reaction-tap-pulse')).toBe('reaction_tap');
    expect(normalizeGameId('color-tile-daily')).toBe('color_tile');
    expect(normalizeGameId('color-tile-blitz')).toBe('color_tile');
    expect(normalizeGameId('game-world-cricket-league')).toBe('world_cricket_league');
    expect(normalizeGameId('Custom Mini Game')).toBe('custom_mini_game');
    expect(KEY_METRIC_EVENTS).toEqual(['game_started', 'game_completed']);
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);

    const { win, doc } = createMockEnv();
    const initRes = initAnalytics({
      contentGroup: 'study_break_block_fit',
      appVersion: '4.0.0',
      gameId: 'block-fit',
      win,
      doc,
    });
    expect(initRes.gameId).toBe('block_fit');
    const setCall = win.dataLayer.find((args) => args[0] === 'set');
    expect(setCall[1].game_id).toBe('block_fit');
    expect(setCall[1].app_version).toBe('4.0.0');
    const cfgCall = win.dataLayer.find((args) => args[0] === 'config');
    expect(cfgCall[2].game_id).toBe('block_fit');
    expect(cfgCall[2].app_version).toBe('4.0.0');

    expect(trackGameStarted({ gameId: '' }, { win, doc })).toBe(false);
    expect(
      trackGameStarted(
        { gameId: 'block-fit', mode: 'classic', difficulty: 'standard', restart: true },
        { win, doc }
      )
    ).toBe(true);

    expect(trackGameCompleted({ gameId: '' }, { win, doc })).toBe(false);
    expect(
      trackGameCompleted(
        {
          gameId: 'block-fit',
          mode: 'classic',
          score: 420,
          durationSec: 45.4,
          moves: 18,
          level: 3,
          maxTile: 256,
          bestMs: 185,
          won: true,
          isNewBest: true,
          extra: { comboMax: 4 },
        },
        { win, doc }
      )
    ).toBe(true);

    expect(
      trackGameCompleted(
        { gameId: 'word-sprint', score: 0, durationSec: 12, won: false, isNewBest: false },
        { win, doc }
      )
    ).toBe(true);

    expect(trackLevelUp({ level: 4, xp: 460, gameId: 'word-sprint', dailyStreak: 3 }, { win, doc })).toBe(true);
    expect(trackLevelUp({ level: 1, xp: 0 }, { win, doc })).toBe(true);
    expect(trackUsageAction('', {}, { win, doc })).toBe(false);
    expect(trackUsageAction('hub_game_selected', { game_id: '2048' }, { win, doc })).toBe(true);

    const events = win.dataLayer.filter((a) => a[0] === 'event');
    expect(events.map((e) => e[1])).toEqual([
      'game_started',
      'game_completed',
      'post_score',
      'game_high_score',
      'game_completed',
      'level_up',
      'level_up',
      'hub_game_selected',
    ]);
    expect(events.find((e) => e[1] === 'game_started')[2].transport_type).toBe('beacon');
    expect(events.find((e) => e[1] === 'game_completed')[2].transport_type).toBe('beacon');
    expect(events.find((e) => e[1] === 'post_score')[2].transport_type).toBe('beacon');
    expect(events.find((e) => e[1] === 'game_high_score')[2].transport_type).toBe('beacon');
    expect(events.find((e) => e[1] === 'level_up')[2].transport_type).toBe('beacon');

    // startGameUsageTracker with visibilitychange & pagehide (skips non-game routes)
    expect(startGameUsageTracker({ routeKey: 'hub' }, { win: null, doc: null })).toBeTypeOf('function');
    const hubEnv = createMockEnv();
    const stopHubTracker = startGameUsageTracker({ routeKey: 'hub', gameId: '' }, hubEnv);
    expect(stopHubTracker).toBeTypeOf('function');
    stopHubTracker();

    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-13T10:00:00Z'));
    const winListeners = {};
    const docListeners = {};
    const { win: baseTrackerWin, doc: baseTrackerDoc } = createMockEnv();
    const trackerWin = {
      ...baseTrackerWin,
      addEventListener: (ev, cb) => {
        winListeners[ev] = cb;
      },
      removeEventListener: vi.fn(),
    };
    const trackerDoc = {
      ...baseTrackerDoc,
      visibilityState: 'visible',
      addEventListener: (ev, cb) => {
        docListeners[ev] = cb;
      },
      removeEventListener: vi.fn(),
    };
    initAnalytics({ contentGroup: 'study_break_2048', gameId: '2048', win: trackerWin, doc: trackerDoc });

    const stopTracker = startGameUsageTracker(
      { routeKey: 'game-2048', gameId: '2048' },
      { win: trackerWin, doc: trackerDoc }
    );

    vi.advanceTimersByTime(5000);
    winListeners.pointerdown?.();
    winListeners.keydown?.();

    // Hide -> flushes 5s session
    trackerDoc.visibilityState = 'hidden';
    docListeners.visibilitychange?.();

    const endEvents1 = trackerWin.dataLayer.filter((a) => a[0] === 'event' && a[1] === 'game_session_end');
    expect(endEvents1).toHaveLength(1);
    expect(endEvents1[0][2]).toMatchObject({
      route_key: 'game-2048',
      game_id: '2048',
      active_sec: 5,
      interactions: 2,
      transport_type: 'beacon',
    });

    // While hidden, time does not count; become visible, play 1s (<3s) -> pagehide skips
    vi.advanceTimersByTime(10000);
    trackerDoc.visibilityState = 'visible';
    docListeners.visibilitychange?.();
    vi.advanceTimersByTime(1000);
    winListeners.pagehide?.();
    expect(trackerWin.dataLayer.filter((a) => a[0] === 'event' && a[1] === 'game_session_end')).toHaveLength(1);

    // Resume for 4s -> pagehide flushes
    trackerDoc.visibilityState = 'hidden';
    docListeners.visibilitychange?.();
    trackerDoc.visibilityState = 'visible';
    docListeners.visibilitychange?.();
    vi.advanceTimersByTime(4000);
    winListeners.pagehide?.();
    expect(trackerWin.dataLayer.filter((a) => a[0] === 'event' && a[1] === 'game_session_end')).toHaveLength(2);

    stopTracker();
    expect(trackerWin.removeEventListener).toHaveBeenCalledTimes(3);
    expect(trackerDoc.removeEventListener).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('formats CGPA university labels cleanly across valid, padded, mixed-case, and unknown tokens', () => {
    expect(formatCgpaUniversityLabel('vit')).toBe('VIT');
    expect(formatCgpaUniversityLabel('anna')).toBe('Anna University');
    expect(formatCgpaUniversityLabel('ktu')).toBe('KTU');
    expect(formatCgpaUniversityLabel('srm')).toBe('SRMIST');
    expect(formatCgpaUniversityLabel('  VIT  ')).toBe('VIT');
    expect(formatCgpaUniversityLabel('AnNa')).toBe('Anna University');
    expect(formatCgpaUniversityLabel('\tKTU\n')).toBe('KTU');
    expect(formatCgpaUniversityLabel(' SRM ')).toBe('SRMIST');
    expect(formatCgpaUniversityLabel('')).toBe('');
    expect(formatCgpaUniversityLabel('all')).toBe('');
    expect(formatCgpaUniversityLabel('unknown')).toBe('');
    expect(formatCgpaUniversityLabel(null)).toBe('');
    expect(formatCgpaUniversityLabel()).toBe('');
    expect(formatCgpaUniversityLabel(123)).toBe('');
  });

  it('automatically tracks CGPA funnel first_round & engaged for all games without duplicates and beacons welcome CTA', () => {
    // 1. game_shelf entry defaults campaign to gaming_hub and triggers funnel events on non-Color-Tile games
    const shelfEnv = createMockEnv({
      search: '?utm_source=cgpa-calculator&utm_medium=game_shelf&ref_uni=vit',
    });
    const shelfInit = initAnalytics({
      contentGroup: 'study_break_world_cricket_league',
      gameId: 'world-cricket-league',
      win: shelfEnv.win,
      doc: shelfEnv.doc,
    });
    expect(shelfInit.funnel).toMatchObject({
      source: 'cgpa-calculator',
      medium: 'game_shelf',
      campaign: 'gaming_hub',
      ref_uni: 'vit',
    });

    expect(
      trackEvent(
        'cgpa_welcome_cta_clicked',
        { game_id: 'world-cricket-league', ref_uni: 'vit' },
        { win: shelfEnv.win, doc: shelfEnv.doc }
      )
    ).toBe(true);
    const ctaEvent = shelfEnv.win.dataLayer.find(
      (args) => args[0] === 'event' && args[1] === 'cgpa_welcome_cta_clicked'
    );
    expect(ctaEvent[2]).toMatchObject({
      game_id: 'world-cricket-league',
      ref_uni: 'vit',
      transport_type: 'beacon',
    });

    expect(
      trackGameStarted(
        { gameId: 'world-cricket-league', mode: 'blitz', restart: false },
        { win: shelfEnv.win, doc: shelfEnv.doc }
      )
    ).toBe(true);
    // Repeat game start should NOT duplicate cgpa_funnel_first_round
    expect(
      trackGameStarted(
        { gameId: 'snake-zen', mode: 'classic', restart: false },
        { win: shelfEnv.win, doc: shelfEnv.doc }
      )
    ).toBe(true);

    expect(
      trackGameCompleted(
        { gameId: 'world-cricket-league', mode: 'blitz', score: 42, durationSec: 30, won: true, isNewBest: true },
        { win: shelfEnv.win, doc: shelfEnv.doc }
      )
    ).toBe(true);
    // Repeat game completion should NOT duplicate cgpa_funnel_engaged
    expect(
      trackGameCompleted(
        { gameId: 'reaction-tap', mode: 'reflex', score: 185, durationSec: 12, won: true, isNewBest: false },
        { win: shelfEnv.win, doc: shelfEnv.doc }
      )
    ).toBe(true);

    const shelfEvents = shelfEnv.win.dataLayer.filter((args) => args[0] === 'event');
    const shelfFirstRounds = shelfEvents.filter((e) => e[1] === 'cgpa_funnel_first_round');
    const shelfEngaged = shelfEvents.filter((e) => e[1] === 'cgpa_funnel_engaged');
    expect(shelfFirstRounds).toHaveLength(1);
    expect(shelfFirstRounds[0][2]).toMatchObject({
      source: 'cgpa-calculator',
      medium: 'game_shelf',
      campaign: 'gaming_hub',
      ref_uni: 'vit',
      game_id: 'world_cricket_league',
      mode: 'blitz',
    });
    expect(shelfEngaged).toHaveLength(1);
    expect(shelfEngaged[0][2]).toMatchObject({
      source: 'cgpa-calculator',
      medium: 'game_shelf',
      campaign: 'gaming_hub',
      ref_uni: 'vit',
      game_id: 'world_cricket_league',
      mode: 'blitz',
      trigger: 'game_completed',
    });
    expect(shelfEvents.some((e) => e[1] === 'post_score')).toBe(true);
    expect(shelfEvents.some((e) => e[1] === 'game_high_score')).toBe(true);

    // 2. result_nudge entry preserves explicit utm_campaign=study_break and fires for reaction-tap & snake-zen
    const nudgeEnv = createMockEnv({
      search: '?utm_source=cgpa-calculator&utm_medium=result_nudge&utm_campaign=study_break&ref_uni=anna',
    });
    const nudgeInit = initAnalytics({
      contentGroup: 'study_break_reaction_tap',
      gameId: 'reaction-tap',
      win: nudgeEnv.win,
      doc: nudgeEnv.doc,
    });
    expect(nudgeInit.funnel.campaign).toBe('study_break');
    expect(
      trackGameStarted({ gameId: 'reaction-tap', mode: 'reflex' }, { win: nudgeEnv.win, doc: nudgeEnv.doc })
    ).toBe(true);
    expect(
      trackGameCompleted(
        { gameId: 'snake-zen', mode: 'zen', score: 15, durationSec: 25 },
        { win: nudgeEnv.win, doc: nudgeEnv.doc }
      )
    ).toBe(true);

    const nudgeEvents = nudgeEnv.win.dataLayer.filter((args) => args[0] === 'event');
    expect(nudgeEvents.filter((e) => e[1] === 'cgpa_funnel_first_round')[0][2]).toMatchObject({
      medium: 'result_nudge',
      campaign: 'study_break',
      ref_uni: 'anna',
      game_id: 'reaction_tap',
    });
    expect(nudgeEvents.filter((e) => e[1] === 'cgpa_funnel_engaged')[0][2]).toMatchObject({
      medium: 'result_nudge',
      campaign: 'study_break',
      ref_uni: 'anna',
      game_id: 'snake_zen',
      trigger: 'game_completed',
    });

    // 3. Organic non-CGPA session emits zero funnel events
    const organicEnv = createMockEnv();
    initAnalytics({
      contentGroup: 'study_break_snake_zen',
      gameId: 'snake-zen',
      win: organicEnv.win,
      doc: organicEnv.doc,
    });
    expect(
      trackGameStarted({ gameId: 'snake-zen', mode: 'classic' }, { win: organicEnv.win, doc: organicEnv.doc })
    ).toBe(true);
    expect(
      trackGameCompleted(
        { gameId: 'snake-zen', mode: 'classic', score: 25, durationSec: 20 },
        { win: organicEnv.win, doc: organicEnv.doc }
      )
    ).toBe(true);
    const organicNames = organicEnv.win.dataLayer.filter((args) => args[0] === 'event').map((e) => e[1]);
    expect(organicNames).toEqual(['game_started', 'game_completed', 'post_score']);

    // 4. Suppressed env (localhost without ga_debug) does not fire start/complete or funnel events
    const suppressedEnv = createMockEnv({
      hostname: 'localhost',
      search: '?utm_source=cgpa-calculator&utm_medium=game_shelf&ref_uni=vit',
    });
    expect(
      trackGameStarted(
        { gameId: 'world-cricket-league', mode: 'blitz' },
        { win: suppressedEnv.win, doc: suppressedEnv.doc }
      )
    ).toBe(false);
    expect(
      trackGameCompleted(
        { gameId: 'world-cricket-league', mode: 'blitz', score: 10 },
        { win: suppressedEnv.win, doc: suppressedEnv.doc }
      )
    ).toBe(false);
    expect(suppressedEnv.win.dataLayer).toHaveLength(0);

    // 5. Blocked sessionStorage in detectAndPersistCgpaFunnel & markFunnelFlagSent degrades safely
    const storageErrEnv = createMockEnv({
      search: '?utm_source=cgpa-calculator&utm_medium=game_shelf&ref_uni=ktu',
    });
    storageErrEnv.win.sessionStorage.setItem = () => {
      throw new Error('storage disabled');
    };
    const errInit = initAnalytics({ win: storageErrEnv.win, doc: storageErrEnv.doc });
    expect(errInit.funnel).toBeNull();
    storageErrEnv.win.sessionStorage.getItem = () => JSON.stringify({ source: 'cgpa-calculator' });
    expect(trackCgpaFunnelFirstRound({}, { win: storageErrEnv.win, doc: storageErrEnv.doc })).toBe(true);
  });

  it('redacts PII and volatile query params, deduplicates same-route initAnalytics, and preserves pre-init child events after config', () => {
    // 1. Pre-init child useEffect event (e.g. ChallengeBanner) pushed before AppShell initAnalytics
    const challengeEnv = createMockEnv({
      pathname: '/games/cube-runner-3d/',
      search: '?challenge=6536&from=Raj&ref=share_card',
    });
    expect(
      trackEvent(
        'challenge_landing',
        { game_id: 'cube-runner-3d', challenge_score: 6536, has_sender: true },
        { win: challengeEnv.win, doc: challengeEnv.doc }
      )
    ).toBe(true);

    const firstInit = initAnalytics({
      contentGroup: 'gaming_hub_cube_runner_3d',
      gameId: 'cube-runner-3d',
      win: challengeEnv.win,
      doc: challengeEnv.doc,
    });
    expect(firstInit.suppressed).toBe(false);

    // Duplicate initAnalytics on the same window/route does not double-fire gtag('config')
    const duplicateInit = initAnalytics({
      contentGroup: 'gaming_hub_cube_runner_3d',
      gameId: 'cube-runner-3d',
      win: challengeEnv.win,
      doc: challengeEnv.doc,
    });
    expect(duplicateInit.deduplicated).toBe(true);

    const configCalls = challengeEnv.win.dataLayer.filter((args) => args[0] === 'config');
    expect(configCalls).toHaveLength(1);
    expect(configCalls[0][2].page_path).toBe('/games/cube-runner-3d/');
    expect(configCalls[0][2].page_location).toBe(
      'https://games.rajchandra.me/games/cube-runner-3d/?ref=share_card'
    );
    expect(configCalls[0][2].page_location).not.toContain('from=Raj');
    expect(configCalls[0][2].page_location).not.toContain('challenge=');

    const cmds = challengeEnv.win.dataLayer.map((args) => args[0]);
    expect(cmds.indexOf('config')).toBeLessThan(cmds.indexOf('event'));
    const landingEvents = challengeEnv.win.dataLayer.filter(
      (args) => args[0] === 'event' && args[1] === 'challenge_landing'
    );
    expect(landingEvents).toHaveLength(1);
    expect(landingEvents[0][2].transport_type).toBe('beacon');

    // 2. Public profile ?u=<userId> redacts userId into /profile/public/
    const pubProfileEnv = createMockEnv({
      pathname: '/profile/',
      search: '?u=6a093a3f7c6f120012c10c74&utm_source=cgpa-calculator',
    });
    const loc = sanitizePageLocation(pubProfileEnv.win);
    expect(loc.redacted).toBe(true);
    expect(loc.pagePath).toBe('/profile/public/');
    expect(loc.pageLocation).toBe(
      'https://games.rajchandra.me/profile/public/?utm_source=cgpa-calculator'
    );
  });

  it('reports game completions to /two-minute-break/completions only on unsuppressed prod host and swallows errors', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ error: false, data: { recorded: true, alerted: true } }),
    });
    const prodEnv = createMockEnv({ hostname: 'games.rajchandra.me', pathname: '/games/world-cricket-league/' });
    prodEnv.win.fetch = fetchMock;
    initAnalytics({ contentGroup: 'study_break_cricket', gameId: 'world-cricket-league', win: prodEnv.win, doc: prodEnv.doc });

    expect(
      trackGameCompleted(
        {
          gameId: 'world-cricket-league-world-cup',
          mode: 'world_cup',
          score: 142,
          durationSec: 80,
          won: true,
          isNewBest: false,
        },
        { win: prodEnv.win, doc: prodEnv.doc }
      )
    ).toBe(true);
    await Promise.resolve();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.rajchandra.me/two-minute-break/completions');
    expect(fetchMock.mock.calls[0][1].method).toBe('POST');
    expect(fetchMock.mock.calls[0][1].credentials).toBe('include');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      gameId: 'world-cricket-league-world-cup',
      mode: 'world_cup',
    });

    // Swallows rejected fetch cleanly
    const failFetch = vi.fn().mockRejectedValue(new Error('network down'));
    prodEnv.win.fetch = failFetch;
    expect(
      trackGameCompleted(
        { gameId: '2048', mode: 'standard', score: 64, durationSec: 12, won: false },
        { win: prodEnv.win, doc: prodEnv.doc }
      )
    ).toBe(true);
    await Promise.resolve();
    expect(failFetch).toHaveBeenCalledTimes(1);

    // Suppressed environments NEVER invoke fetch
    for (const suppressedOpts of [
      { hostname: 'localhost' },
      { webdriver: true },
      { search: '?agent_bypass=true' },
    ]) {
      resetAnalyticsForTest();
      const env = createMockEnv(suppressedOpts);
      env.win.fetch = vi.fn();
      initAnalytics({ win: env.win, doc: env.doc });
      expect(
        trackGameCompleted({ gameId: '2048', score: 10 }, { win: env.win, doc: env.doc })
      ).toBe(false);
      expect(env.win.fetch).not.toHaveBeenCalled();
    }

    // Test user suppression NEVER invokes fetch
    resetAnalyticsForTest();
    const testUserEnv = createMockEnv({ hostname: 'games.rajchandra.me' });
    testUserEnv.win.fetch = vi.fn();
    initAnalytics({ win: testUserEnv.win, doc: testUserEnv.doc });
    expect(
      trackGameCompleted(
        { gameId: 'snake-zen', score: 50 },
        { win: testUserEnv.win, doc: testUserEnv.doc, user: { email: 'agent-test@rajchandra.me' } }
      )
    ).toBe(false);
    expect(testUserEnv.win.fetch).not.toHaveBeenCalled();
  });
});
