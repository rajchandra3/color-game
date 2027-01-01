import pkg from '../../package.json' with { type: 'json' };
import { reportGameCompletion } from './api.js';

export const DEFAULT_GA_MEASUREMENT_ID = 'G-MCNWDRV68J';
export const PRODUCTION_HOST = 'games.rajchandra.me';
export const APP_VERSION = pkg.version || '5.62.0';
export const KEY_METRIC_EVENTS = Object.freeze(['game_started', 'game_completed']);

const LAUNCH_SOURCE_STORAGE_KEY = 'color_tile_launch_source';
const LAUNCH_SHORTCUT_STORAGE_KEY = 'color_tile_launch_shortcut';
const FUNNEL_STORAGE_KEY = 'ct_funnel_attribution';
const FUNNEL_SENT_KEY = 'ct_funnel_sent_flags';
const MAX_PARAMS = 25;
const MAX_KEY_LEN = 40;
const MAX_VAL_LEN = 100;
const SESSION_MILESTONES_SEC = [60, 180, 300];
let activeMilestoneTimers = [];

const PII_KEY_DENYLIST = new Set([
  'email',
  'user_email',
  'mail',
  'full_name',
  'fullname',
  'name',
  'first_name',
  'last_name',
  'avatar',
  'avatar_url',
  'photo',
  'token',
  'access_token',
  'refresh_token',
  'password',
  'ip',
  'ip_address',
  'address',
  'phone',
]);

const BEACON_EVENTS = new Set([
  'select_promotion',
  'outbound_link_clicked',
  'sign_in_clicked',
  'leaderboard_signin_clicked',
  'leaderboard_player_clicked',
  'hub_game_selected',
  'quick_switch_game',
  'ps5_switcher_game',
  'cross_game_clicked',
  'game_started',
  'game_completed',
  'game_session_end',
  'level_up',
  'post_score',
  'game_high_score',
  'nav_game_clicked',
  'cgpa_welcome_cta_clicked',
  'challenge_landing',
  'score_shared',
]);

const CGPA_UNIVERSITY_LABELS = Object.freeze({
  vit: 'VIT',
  anna: 'Anna University',
  ktu: 'KTU',
  srm: 'SRMIST',
});

const GAME_ID_ALIASES = {
  'color-tile': 'color_tile',
  'color-tile-daily': 'color_tile',
  'color-tile-blitz': 'color_tile',
  color_tile: 'color_tile',
  classic: 'color_tile',
  daily: 'color_tile',
  blitz: 'color_tile',
  '2048': '2048',
  'game-2048': '2048',
  'memory-pulse': 'memory_pulse',
  memory_pulse: 'memory_pulse',
  'game-memory-pulse': 'memory_pulse',
  'tile-match': 'tile_match',
  tile_match: 'tile_match',
  'game-tile-match': 'tile_match',
  'reaction-tap': 'reaction_tap',
  'reaction-tap-pulse': 'reaction_tap',
  reaction_tap: 'reaction_tap',
  'game-reaction-tap': 'reaction_tap',
  'block-fit': 'block_fit',
  block_fit: 'block_fit',
  'game-block-fit': 'block_fit',
  'word-sprint': 'word_sprint',
  word_sprint: 'word_sprint',
  'game-word-sprint': 'word_sprint',
  'snake-zen': 'snake_zen',
  snake_zen: 'snake_zen',
  'game-snake-zen': 'snake_zen',
  'stack-tower-3d': 'stack_tower_3d',
  stack_tower_3d: 'stack_tower_3d',
  'game-stack-tower-3d': 'stack_tower_3d',
  'marble-tilt-3d': 'marble_tilt_3d',
  marble_tilt_3d: 'marble_tilt_3d',
  'game-marble-tilt-3d': 'marble_tilt_3d',
  'cube-runner-3d': 'cube_runner_3d',
  cube_runner_3d: 'cube_runner_3d',
  'game-cube-runner-3d': 'cube_runner_3d',
  'world-cricket-league': 'world_cricket_league',
  'world-cricket-league-world-cup': 'world_cricket_league',
  'world-cricket-league-test-series': 'world_cricket_league',
  world_cricket_league: 'world_cricket_league',
  'game-world-cricket-league': 'world_cricket_league',
};

const REDACTED_QUERY_KEYS = new Set([
  'from',
  'u',
  'challenge',
  'focus',
  'category',
  'pwa_launch',
  'returnto',
  'agent_bypass',
  'login',
  'token',
  'email',
  'q',
  'v',
]);

let configuredRouteByWin = new WeakMap();

export function sanitizePageLocation(win = typeof window !== 'undefined' ? window : null) {
  const rawPath = String(win?.location?.pathname || '/').trim() || '/';
  const rawSearch = String(win?.location?.search || '');
  let redacted = false;
  let isPublicProfile = false;
  let cleanSearch = '';

  if (rawSearch) {
    try {
      const qs = new URLSearchParams(rawSearch);
      const kept = new URLSearchParams();
      for (const [k, v] of qs.entries()) {
        const lower = k.trim().toLowerCase();
        if (lower === 'u' && v.trim()) {
          isPublicProfile = true;
        }
        if (REDACTED_QUERY_KEYS.has(lower) || looksLikeEmailValue(v)) {
          redacted = true;
          continue;
        }
        kept.append(k, v);
      }
      const serialized = kept.toString();
      cleanSearch = serialized ? `?${serialized}` : '';
    } catch {
      cleanSearch = '';
      redacted = true;
    }
  }

  const pagePath =
    isPublicProfile && (rawPath === '/profile' || rawPath === '/profile/')
      ? '/profile/public/'
      : rawPath;
  const host = String(win?.location?.hostname || PRODUCTION_HOST);
  const protocol = String(win?.location?.protocol || 'https:');
  const pageLocation = `${protocol}//${host}${pagePath}${cleanSearch}`;

  return { pagePath, pageLocation, cleanSearch, redacted };
}

export function normalizeGameId(raw) {
  if (raw === null || raw === undefined) return '';
  const trimmed = String(raw).trim().toLowerCase();
  if (!trimmed) return '';
  if (Object.hasOwn(GAME_ID_ALIASES, trimmed)) {
    return GAME_ID_ALIASES[trimmed];
  }
  return toSnakeCase(trimmed, MAX_KEY_LEN);
}

let initialized = false;
let lastSuppressedState = false;

export function getMeasurementId() {
  return import.meta.env?.VITE_GA_MEASUREMENT_ID || DEFAULT_GA_MEASUREMENT_ID;
}

export function toSnakeCase(raw, maxLen = MAX_KEY_LEN) {
  let str = String(raw || '')
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (maxLen && str.length > maxLen) {
    str = str.slice(0, maxLen).replace(/_+$/g, '');
  }
  return str;
}

export function toGa4EventName(rawName) {
  let name = toSnakeCase(rawName, MAX_KEY_LEN);
  if (!name) return '';
  if (!/^[a-z]/.test(name)) {
    name = `e_${name}`.slice(0, MAX_KEY_LEN).replace(/_+$/g, '');
  }
  return name;
}

export function isTestUserEmail(email) {
  if (typeof email !== 'string' || !email.trim()) return false;
  const normalized = email.trim().toLowerCase();
  if (normalized === 'agent-test@rajchandra.me') return true;
  if (/^agent-test/i.test(normalized)) return true;
  if (/@example\.com$/i.test(normalized)) return true;
  return false;
}

export function looksLikeEmailValue(value) {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function sanitizeParams(rawParams = {}) {
  const out = {};
  if (!rawParams || typeof rawParams !== 'object') return out;
  let count = 0;

  for (const [rawKey, rawVal] of Object.entries(rawParams)) {
    if (count >= MAX_PARAMS) break;
    const key = toSnakeCase(rawKey, MAX_KEY_LEN);
    if (!key || Object.hasOwn(out, key) || PII_KEY_DENYLIST.has(key)) continue;

    if (key === 'items' && Array.isArray(rawVal)) {
      const items = rawVal.slice(0, 20).map((item) => {
        if (!item || typeof item !== 'object') return null;
        const cleanItem = {};
        for (const [ik, iv] of Object.entries(item)) {
          const sk = toSnakeCase(ik, MAX_KEY_LEN);
          if (!sk || PII_KEY_DENYLIST.has(sk)) continue;
          if (typeof iv === 'string' && !looksLikeEmailValue(iv)) {
            cleanItem[sk] = iv.trim().slice(0, MAX_VAL_LEN);
          } else if (typeof iv === 'number' && Number.isFinite(iv)) {
            cleanItem[sk] = iv;
          } else if (typeof iv === 'boolean') {
            cleanItem[sk] = iv;
          }
        }
        return Object.keys(cleanItem).length > 0 ? cleanItem : null;
      }).filter(Boolean);
      if (items.length > 0) {
        out.items = items;
        count += 1;
      }
      continue;
    }

    if (typeof rawVal === 'string') {
      const trimmed = rawVal.trim();
      if (!trimmed || looksLikeEmailValue(trimmed)) continue;
      out[key] = trimmed.slice(0, MAX_VAL_LEN);
      count += 1;
    } else if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
      out[key] = rawVal;
      count += 1;
    } else if (typeof rawVal === 'boolean') {
      out[key] = rawVal;
      count += 1;
    }
  }

  return out;
}

export function isNonProductionHost(win = typeof window !== 'undefined' ? window : null) {
  const host = String(win?.location?.hostname || '').toLowerCase();
  if (!host) return true;
  if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.workers.dev')) {
    return true;
  }
  return host !== PRODUCTION_HOST;
}

export function readQueryParam(key, win = typeof window !== 'undefined' ? window : null) {
  try {
    const search = win?.location?.search || '';
    if (!search) return '';
    return new URLSearchParams(search).get(key) || '';
  } catch {
    return '';
  }
}

export function hasQueryParam(key, win = typeof window !== 'undefined' ? window : null) {
  try {
    const search = win?.location?.search || '';
    if (!search) return false;
    return new URLSearchParams(search).has(key);
  } catch {
    return false;
  }
}

export function hasOptOutCookie(doc = typeof document !== 'undefined' ? document : null) {
  try {
    return /(?:^|;\s*)rc_analytics_optout=1(?:;|$)/.test(doc?.cookie || '');
  } catch {
    return false;
  }
}

export function isGaDebugEnabled({
  win = typeof window !== 'undefined' ? window : null,
  doc = typeof document !== 'undefined' ? document : null,
  user = null,
} = {}) {
  if (win?.navigator?.webdriver === true) return false;
  if (hasQueryParam('agent_bypass', win) || hasOptOutCookie(doc)) return false;
  if (user && isTestUserEmail(user.email)) return false;
  return readQueryParam('ga_debug', win) === '1';
}

export function isAnalyticsSuppressed({
  win = typeof window !== 'undefined' ? window : null,
  doc = typeof document !== 'undefined' ? document : null,
  user = null,
  measurementId = getMeasurementId(),
} = {}) {
  if (!win) return true;
  if (win[`ga-disable-${measurementId}`] === true) return true;
  if (win.navigator?.webdriver === true) return true;
  if (hasQueryParam('agent_bypass', win) || hasOptOutCookie(doc)) return true;
  if (user && isTestUserEmail(user.email)) return true;

  const nonProd = isNonProductionHost(win);
  if (nonProd && !isGaDebugEnabled({ win, doc, user })) return true;
  return false;
}

export function detectDisplayMode(
  win = typeof window !== 'undefined' ? window : null,
  doc = typeof document !== 'undefined' ? document : null
) {
  try {
    if ((doc?.referrer || '').startsWith('android-app://')) return 'twa';
    if (win?.matchMedia?.('(display-mode: window-controls-overlay)')?.matches) return 'pwa_wco';
    if (
      win?.navigator?.standalone === true ||
      win?.matchMedia?.('(display-mode: standalone)')?.matches ||
      win?.matchMedia?.('(display-mode: fullscreen)')?.matches
    ) {
      return 'pwa_standalone';
    }
    if (win?.matchMedia?.('(display-mode: minimal-ui)')?.matches) return 'pwa_minimal_ui';
  } catch {
    // Fallback to browser
  }
  return 'browser';
}

export function resolveLaunchSource({
  win = typeof window !== 'undefined' ? window : null,
  displayMode = 'browser',
} = {}) {
  const isPwa = displayMode !== 'browser';
  let launchSource = isPwa ? 'homescreen' : 'web';
  let shortcutSlug = '';

  try {
    const search = win?.location?.search || '';
    const qs = new URLSearchParams(search);
    const rawLaunch = qs.get('pwa_launch') || '';

    if (rawLaunch) {
      if (rawLaunch.startsWith('shortcut')) {
        launchSource = 'shortcut';
        shortcutSlug = rawLaunch.startsWith('shortcut_') ? rawLaunch.slice(9) : '';
      } else if (rawLaunch === 'homescreen') {
        launchSource = 'homescreen';
      }

      try {
        win?.sessionStorage?.setItem(LAUNCH_SOURCE_STORAGE_KEY, launchSource);
        if (shortcutSlug) {
          win?.sessionStorage?.setItem(LAUNCH_SHORTCUT_STORAGE_KEY, shortcutSlug);
        }
      } catch {
        // Ignore blocked sessionStorage
      }

      try {
        qs.delete('pwa_launch');
        const rest = qs.toString();
        const nextUrl = `${win.location.pathname || '/'}${rest ? `?${rest}` : ''}${win.location.hash || ''}`;
        win?.history?.replaceState?.(null, '', nextUrl);
      } catch {
        // Ignore history restrictions
      }
    } else {
      try {
        const cached = win?.sessionStorage?.getItem(LAUNCH_SOURCE_STORAGE_KEY);
        if (cached === 'homescreen' || cached === 'shortcut') {
          launchSource = cached;
        }
        shortcutSlug = win?.sessionStorage?.getItem(LAUNCH_SHORTCUT_STORAGE_KEY) || '';
      } catch {
        // Ignore blocked sessionStorage
      }
    }
  } catch {
    // Fallback cleanly
  }

  return { launchSource, shortcutSlug, isPwa };
}

export async function hashUserId(opaqueId, win = typeof window !== 'undefined' ? window : null) {
  if (!opaqueId) return '';
  const raw = String(opaqueId);
  try {
    const subtle = win?.crypto?.subtle || globalThis?.crypto?.subtle;
    if (subtle && typeof TextEncoder !== 'undefined') {
      const bytes = new TextEncoder().encode(raw);
      const digest = await subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback deterministic non-reversible hash
  }
  let h1 = 0x811c9dc5;
  for (let i = 0; i < raw.length; i += 1) {
    h1 ^= raw.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return `h_${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

function ensureGtagStub(win) {
  win.dataLayer = win.dataLayer || [];
  if (typeof win.gtag !== 'function') {
    win.gtag = function gtag() {
      win.dataLayer.push(arguments);
    };
  }
  return win.gtag;
}

function injectGtagScript(doc, measurementId) {
  if (!doc) return;
  const selector = `script[src*="googletagmanager.com/gtag/js?id=${measurementId}"]`;
  if (doc.querySelector?.(selector)) return;
  const script = doc.createElement('script');
  script.async = true;
  script.fetchPriority = 'low';
  script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  (doc.head || doc.body || doc.documentElement)?.appendChild?.(script);
}

export function initAnalytics({
  contentGroup = 'color_tile_classic',
  appVersion = APP_VERSION,
  gameId = '',
  user = null,
  win = typeof window !== 'undefined' ? window : null,
  doc = typeof document !== 'undefined' ? document : null,
} = {}) {
  const measurementId = getMeasurementId();
  if (!win || !doc) return { suppressed: true, measurementId };

  const displayMode = detectDisplayMode(win, doc);
  const { launchSource, shortcutSlug, isPwa } = resolveLaunchSource({ win, displayMode });
  const normalizedGameId = normalizeGameId(gameId);

  const suppressed = isAnalyticsSuppressed({ win, doc, user, measurementId });
  lastSuppressedState = suppressed;

  if (suppressed) {
    win[`ga-disable-${measurementId}`] = true;
    if (Array.isArray(win.dataLayer)) {
      win.dataLayer.length = 0;
    }
    return {
      suppressed: true,
      measurementId,
      displayMode,
      isPwa,
      launchSource,
      shortcutSlug,
      contentGroup,
      gameId: normalizedGameId,
    };
  }

  const locationMeta = sanitizePageLocation(win);
  const routeDedupKey = `${measurementId}|${contentGroup}|${normalizedGameId}|${locationMeta.pagePath}`;
  if (configuredRouteByWin.get(win) === routeDedupKey) {
    return {
      suppressed: false,
      deduplicated: true,
      measurementId,
      displayMode,
      isPwa,
      launchSource,
      shortcutSlug,
      contentGroup,
      gameId: normalizedGameId,
      funnel: getCgpaFunnelAttribution(win),
    };
  }

  // Drain any child mount-time events pushed before parent AppShell initialized gtag('config')
  const preInitEvents = [];
  if (
    Array.isArray(win.dataLayer) &&
    !win.dataLayer.some((entry) => entry && entry[0] === 'config')
  ) {
    for (let i = win.dataLayer.length - 1; i >= 0; i -= 1) {
      const item = win.dataLayer[i];
      if (item && item[0] === 'event') {
        preInitEvents.unshift(item);
        win.dataLayer.splice(i, 1);
      }
    }
  }

  const gtag = ensureGtagStub(win);
  injectGtagScript(doc, measurementId);

  gtag('js', new Date());
  const setPayload = {
    app_surface: 'app',
    display_mode: displayMode,
    is_pwa: isPwa,
    launch_source: launchSource,
    content_group: contentGroup,
    app_version: appVersion,
  };
  if (normalizedGameId) {
    setPayload.game_id = normalizedGameId;
  }
  const cleanDefaults = sanitizeParams(setPayload);
  gtag('set', cleanDefaults);

  const cfg = { ...cleanDefaults };
  if (locationMeta.redacted) {
    cfg.page_path = locationMeta.pagePath;
    cfg.page_location = locationMeta.pageLocation;
  }
  if (isGaDebugEnabled({ win, doc, user })) {
    cfg.debug_mode = true;
    cfg.traffic_type = 'internal';
  }
  gtag('config', measurementId, cfg);
  configuredRouteByWin.set(win, routeDedupKey);
  initialized = true;

  for (const evArgs of preInitEvents) {
    win.dataLayer.push(evArgs);
  }

  const funnel = detectAndPersistCgpaFunnel({ win, doc, contentGroup });

  return {
    suppressed: false,
    measurementId,
    displayMode,
    isPwa,
    launchSource,
    shortcutSlug,
    contentGroup,
    gameId: normalizedGameId,
    funnel,
  };
}

/**
 * Formats a CGPA university attribution token into its display label.
 */
export function formatCgpaUniversityLabel(refUni = '') {
  const key = typeof refUni === 'string' ? refUni.trim().toLowerCase() : '';
  return Object.hasOwn(CGPA_UNIVERSITY_LABELS, key) ? CGPA_UNIVERSITY_LABELS[key] : '';
}

export function getCgpaFunnelAttribution(win = typeof window !== 'undefined' ? window : null) {
  try {
    const raw = win?.sessionStorage?.getItem(FUNNEL_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function markFunnelFlagSent(flag, win) {
  try {
    const raw = win?.sessionStorage?.getItem(FUNNEL_SENT_KEY);
    const flags = raw ? JSON.parse(raw) : {};
    if (flags[flag]) return false;
    flags[flag] = true;
    win?.sessionStorage?.setItem(FUNNEL_SENT_KEY, JSON.stringify(flags));
    return true;
  } catch {
    return true;
  }
}

export function detectAndPersistCgpaFunnel({
  win = typeof window !== 'undefined' ? window : null,
  doc = typeof document !== 'undefined' ? document : null,
  contentGroup = 'color_tile_classic',
} = {}) {
  if (!win) return null;
  try {
    const qs = new URLSearchParams(win.location?.search || '');
    const utmSource = (qs.get('utm_source') || '').toLowerCase();
    const ref = (doc?.referrer || '').toLowerCase();
    const isCgpaEntry =
      utmSource === 'cgpa-calculator' || ref.includes('cgpa-calculator.rajchandra.me');

    let attribution = getCgpaFunnelAttribution(win);
    if (isCgpaEntry) {
      attribution = {
        source: 'cgpa-calculator',
        medium: qs.get('utm_medium') || 'referrer',
        campaign: qs.get('utm_campaign') || 'gaming_hub',
        content: qs.get('utm_content') || '',
        ref_uni: qs.get('ref_uni') || '',
        ref_page: qs.get('ref_page') || '',
        landing_group: contentGroup,
      };
      win.sessionStorage?.setItem(FUNNEL_STORAGE_KEY, JSON.stringify(attribution));
    }

    if (attribution && markFunnelFlagSent('landing', win)) {
      trackEvent('cgpa_funnel_landing', attribution, { win, doc });
    }
    return attribution;
  } catch {
    return null;
  }
}

export function trackCgpaFunnelFirstRound(
  extra = {},
  {
    win = typeof window !== 'undefined' ? window : null,
    doc = typeof document !== 'undefined' ? document : null,
  } = {}
) {
  const attribution = getCgpaFunnelAttribution(win);
  if (!attribution) return false;
  if (!markFunnelFlagSent('first_round', win)) return false;
  return trackEvent('cgpa_funnel_first_round', { ...attribution, ...extra }, { win, doc });
}

export function trackCgpaFunnelEngaged(
  extra = {},
  {
    win = typeof window !== 'undefined' ? window : null,
    doc = typeof document !== 'undefined' ? document : null,
  } = {}
) {
  const attribution = getCgpaFunnelAttribution(win);
  if (!attribution) return false;
  if (!markFunnelFlagSent('engaged', win)) return false;
  return trackEvent('cgpa_funnel_engaged', { ...attribution, ...extra }, { win, doc });
}

export function clearSessionMilestones(win = typeof window !== 'undefined' ? window : null) {
  for (const id of activeMilestoneTimers) {
    win?.clearTimeout?.(id);
  }
  activeMilestoneTimers = [];
}

export function startSessionMilestones({
  win = typeof window !== 'undefined' ? window : null,
  doc = typeof document !== 'undefined' ? document : null,
} = {}) {
  clearSessionMilestones(win);
  if (!win || typeof win.setTimeout !== 'function') return () => {};
  for (const sec of SESSION_MILESTONES_SEC) {
    const id = win.setTimeout(() => {
      trackEvent('session_milestone', { milestone_sec: sec }, { win, doc });
    }, sec * 1000);
    activeMilestoneTimers.push(id);
  }
  return () => clearSessionMilestones(win);
}

export async function applyAnalyticsUser(
  user,
  {
    win = typeof window !== 'undefined' ? window : null,
    doc = typeof document !== 'undefined' ? document : null,
  } = {}
) {
  const measurementId = getMeasurementId();
  if (!win) return { suppressed: true, userId: '' };

  const suppressed = isAnalyticsSuppressed({ win, doc, user, measurementId });
  lastSuppressedState = suppressed;
  if (suppressed) {
    win[`ga-disable-${measurementId}`] = true;
    return { suppressed: true, userId: '' };
  }

  const opaqueId = user?.id || user?._id || '';
  if (!opaqueId) return { suppressed: false, userId: '' };

  const hashed = await hashUserId(opaqueId, win);
  if (hashed && typeof win.gtag === 'function') {
    win.gtag('set', { user_id: hashed });
  }
  return { suppressed: false, userId: hashed };
}

export function trackEvent(
  eventName,
  params = {},
  {
    win = typeof window !== 'undefined' ? window : null,
    doc = typeof document !== 'undefined' ? document : null,
    user = null,
  } = {}
) {
  const measurementId = getMeasurementId();
  if (!win || lastSuppressedState || isAnalyticsSuppressed({ win, doc, user, measurementId })) {
    return false;
  }
  const gaName = toGa4EventName(eventName);
  if (!gaName) return false;

  const clean = sanitizeParams(params);
  if (BEACON_EVENTS.has(gaName)) {
    clean.transport_type = 'beacon';
  }
  ensureGtagStub(win)('event', gaName, clean);
  return true;
}

export function trackPromotionViewed(promo, context = {}, env = {}) {
  if (!promo?.id) return false;
  return trackEvent(
    'view_promotion',
    {
      promotion_id: promo.id,
      promotion_name: promo.title || promo.id,
      creative_name: promo.badge || promo.title || promo.id,
      creative_slot: context.slot || 'cross_promo_card',
      affiliation: promo.affiliation || 'raj_chandra',
      items: [
        {
          item_id: promo.id,
          item_name: promo.title || promo.id,
          affiliation: promo.affiliation || 'raj_chandra',
          item_list_name: context.route || 'color_tile',
        },
      ],
    },
    env
  );
}

export function trackPromotionSelected(promo, context = {}, env = {}) {
  if (!promo?.id) return false;
  return trackEvent(
    'select_promotion',
    {
      promotion_id: promo.id,
      promotion_name: promo.title || promo.id,
      creative_name: promo.badge || promo.title || promo.id,
      creative_slot: context.slot || 'cross_promo_card',
      affiliation: promo.affiliation || 'raj_chandra',
      items: [
        {
          item_id: promo.id,
          item_name: promo.title || promo.id,
          affiliation: promo.affiliation || 'raj_chandra',
          item_list_name: context.route || 'color_tile',
        },
      ],
    },
    env
  );
}

export function trackGameStarted(
  { gameId, mode = 'standard', difficulty = '', restart = false } = {},
  env = {}
) {
  const normalized = normalizeGameId(gameId);
  if (!normalized) return false;
  const params = {
    game_id: normalized,
    mode,
    restart: Boolean(restart),
  };
  if (difficulty) {
    params.difficulty = difficulty;
  }
  const sent = trackEvent('game_started', params, env);
  if (sent) {
    trackCgpaFunnelFirstRound({ game_id: normalized, mode }, env);
  }
  return sent;
}

export function trackGameCompleted(
  {
    gameId,
    mode = 'standard',
    score = 0,
    durationSec = 0,
    moves,
    level,
    maxTile,
    bestMs,
    won,
    isNewBest = false,
    extra = {},
  } = {},
  env = {}
) {
  const normalized = normalizeGameId(gameId);
  if (!normalized) return false;
  const numericScore = Number(score) || 0;
  const params = {
    ...(extra && typeof extra === 'object' ? extra : {}),
    game_id: normalized,
    mode,
    score: numericScore,
    duration_sec: Math.max(0, Math.round(Number(durationSec) || 0)),
    is_new_best: Boolean(isNewBest),
  };
  if (moves !== undefined && moves !== null) params.moves = moves;
  if (level !== undefined && level !== null) params.level = level;
  if (maxTile !== undefined && maxTile !== null) params.max_tile = maxTile;
  if (bestMs !== undefined && bestMs !== null) params.best_ms = bestMs;
  if (typeof won === 'boolean') params.won = won;

  const sent = trackEvent('game_completed', params, env);
  if (sent) {
    trackCgpaFunnelEngaged({ game_id: normalized, mode, trigger: 'game_completed' }, env);
    const targetWin =
      env?.win !== undefined ? env.win : typeof window !== 'undefined' ? window : null;
    if (typeof targetWin?.fetch === 'function') {
      reportGameCompletion(
        { gameId: String(gameId || '').trim(), mode },
        { fetchImpl: targetWin.fetch.bind(targetWin) }
      ).catch(() => {});
    }
  }
  if (numericScore > 0) {
    trackEvent(
      'post_score',
      {
        score: numericScore,
        level: Number(level) > 0 ? Math.floor(Number(level)) : 1,
        character: normalized,
      },
      env
    );
  }
  if (isNewBest === true) {
    trackEvent(
      'game_high_score',
      {
        game_id: normalized,
        mode,
        score: numericScore,
      },
      env
    );
  }
  return sent;
}

export function trackLevelUp(
  { level, xp, gameId = '', dailyStreak = 0 } = {},
  env = {}
) {
  return trackEvent(
    'level_up',
    {
      level: Math.max(1, Math.floor(Number(level) || 1)),
      character: normalizeGameId(gameId) || 'gaming_hub',
      xp: Math.max(0, Math.floor(Number(xp) || 0)),
      daily_streak: Math.max(0, Math.floor(Number(dailyStreak) || 0)),
    },
    env
  );
}

export function trackUsageAction(actionName, params = {}, env = {}) {
  if (!actionName) return false;
  return trackEvent(actionName, params, env);
}

export function startGameUsageTracker(
  { routeKey = '', gameId = '' } = {},
  env = {}
) {
  const win = env.win !== undefined ? env.win : typeof window !== 'undefined' ? window : null;
  const doc = env.doc !== undefined ? env.doc : typeof document !== 'undefined' ? document : null;
  if (!win || !doc) return () => {};

  const normalizedGameId = normalizeGameId(gameId);
  if (!normalizedGameId) return () => {};
  let activeMs = 0;
  let interactions = 0;
  let visibleSince = doc.visibilityState === 'hidden' ? null : Date.now();
  let stopped = false;

  const pauseClock = () => {
    if (visibleSince !== null) {
      activeMs += Math.max(0, Date.now() - visibleSince);
      visibleSince = null;
    }
  };

  const resumeClock = () => {
    if (!stopped && visibleSince === null && doc.visibilityState !== 'hidden') {
      visibleSince = Date.now();
    }
  };

  const onInteraction = () => {
    if (doc.visibilityState !== 'hidden') {
      interactions += 1;
    }
  };

  const flush = () => {
    pauseClock();
    const activeSec = Math.round(activeMs / 1000);
    if (activeSec >= 3) {
      const payload = {
        route_key: routeKey,
        active_sec: activeSec,
        interactions,
      };
      if (normalizedGameId) {
        payload.game_id = normalizedGameId;
      }
      trackEvent('game_session_end', payload, { win, doc, user: env.user });
      activeMs = 0;
      interactions = 0;
    }
  };

  const onVisibilityChange = () => {
    if (doc.visibilityState === 'hidden') {
      flush();
    } else {
      resumeClock();
    }
  };

  const onPageHide = () => {
    flush();
  };

  win.addEventListener?.('pointerdown', onInteraction, { passive: true });
  win.addEventListener?.('keydown', onInteraction);
  win.addEventListener?.('pagehide', onPageHide);
  doc.addEventListener?.('visibilitychange', onVisibilityChange);

  return () => {
    stopped = true;
    win.removeEventListener?.('pointerdown', onInteraction);
    win.removeEventListener?.('keydown', onInteraction);
    win.removeEventListener?.('pagehide', onPageHide);
    doc.removeEventListener?.('visibilitychange', onVisibilityChange);
  };
}

export function resetAnalyticsForTest() {
  clearSessionMilestones();
  configuredRouteByWin = new WeakMap();
  initialized = false;
  lastSuppressedState = false;
}

export function isAnalyticsInitialized() {
  return initialized;
}
