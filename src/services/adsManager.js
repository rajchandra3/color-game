import { trackEvent } from './analytics.js';

export const AD_CLIENT = 'ca-pub-8598751574376549';
export const PRODUCTION_HOST = 'color-tile.rajchandra.me';
export const ADSENSE_SCRIPT_SRC =
  `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${AD_CLIENT}`;

export const AD_SLOTS = Object.freeze({
  desktopRail: '6993669367',
  horizontal: '5996761391',
});

export const DESKTOP_BREAKPOINT = 1280;

const mountedSlots = new WeakSet();
const lazyObservers = new WeakMap();
const scriptLoadStates = new WeakMap();
const scriptErrorListeners = new WeakMap();

export function getViewportBucket(viewportWidth) {
  if (viewportWidth >= DESKTOP_BREAKPOINT) return 'desktop';
  if (viewportWidth >= 768) return 'tablet';
  return 'mobile';
}

export function isPreviewMode(search = '') {
  if (typeof search !== 'string' || !search) return false;
  return new URLSearchParams(search).get('ads') === 'preview';
}

export function isNonProdHost(hostname = '') {
  return String(hostname || '').toLowerCase() !== PRODUCTION_HOST;
}

export function resolveSlotId(slotEl, viewportWidth) {
  const ds = slotEl?.dataset;
  if (!ds) return '';
  if (ds.adMinWidth && viewportWidth > 0 && viewportWidth < Number(ds.adMinWidth)) {
    return '';
  }
  if (ds.adMaxWidth && viewportWidth > 0 && viewportWidth > Number(ds.adMaxWidth)) {
    return '';
  }
  if (viewportWidth >= DESKTOP_BREAKPOINT) {
    return ds.adSlotDesktop || ds.adSlot || '';
  }
  return ds.adSlotMobile || ds.adSlot || '';
}

export function resolveAdFormat(slotEl, viewportWidth) {
  const ds = slotEl?.dataset;
  if (!ds) return 'auto';
  if (viewportWidth >= DESKTOP_BREAKPOINT) {
    return ds.adFormatDesktop || ds.adFormat || 'auto';
  }
  return ds.adFormatMobile || ds.adFormat || 'auto';
}

function mountIntoFrame(slotEl, node) {
  const frame = slotEl.querySelector?.('.ad-frame') || slotEl;
  if (typeof frame.replaceChildren === 'function') {
    frame.replaceChildren(node);
  } else {
    frame.textContent = '';
    frame.appendChild(node);
  }
}

function wireScriptStateTracking(scriptEl) {
  if (scriptErrorListeners.has(scriptEl)) return;
  const callbacks = new Set();
  scriptErrorListeners.set(scriptEl, callbacks);
  if (!scriptLoadStates.has(scriptEl)) {
    scriptLoadStates.set(scriptEl, 'loading');
  }
  scriptEl.addEventListener?.('load', () => {
    scriptLoadStates.set(scriptEl, 'loaded');
    callbacks.clear();
  });
  scriptEl.addEventListener?.('error', () => {
    scriptLoadStates.set(scriptEl, 'blocked');
    const pending = Array.from(callbacks);
    callbacks.clear();
    for (const cb of pending) cb();
  });
}

function ensureAdSenseScript(doc, win, slotEl, meta) {
  let reportedBlocked = false;
  const onBlocked = () => {
    if (reportedBlocked) return;
    reportedBlocked = true;
    slotEl.classList?.remove('is-loading');
    slotEl.classList?.add('is-unfilled');
    slotEl.hidden = true;
    trackEvent('ad_slot_unfilled', { ...meta, reason: 'script_blocked' }, { win, doc });
  };

  const existing = doc.querySelector?.(
    'script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]'
  );
  if (existing) {
    wireScriptStateTracking(existing);
    if (scriptLoadStates.get(existing) === 'blocked') {
      return { blocked: true, onBlocked };
    }
    scriptErrorListeners.get(existing).add(onBlocked);
    return { blocked: false, onBlocked };
  }

  const script = doc.createElement('script');
  script.src = ADSENSE_SCRIPT_SRC;
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.fetchPriority = 'low';
  wireScriptStateTracking(script);
  scriptErrorListeners.get(script).add(onBlocked);
  (doc.head || doc.body || doc.documentElement)?.appendChild?.(script);
  return { blocked: false, onBlocked };
}

function observeAdViewability(slotEl, meta, win, doc) {
  if (typeof win?.IntersectionObserver !== 'function') return;

  let dwellTimer = null;
  const clearDwell = () => {
    if (dwellTimer !== null) {
      win.clearTimeout(dwellTimer);
      dwellTimer = null;
    }
  };

  const observer = new win.IntersectionObserver(
    (entries) => {
      const visible = entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.5);
      if (visible) {
        if (dwellTimer === null) {
          dwellTimer = win.setTimeout(() => {
            dwellTimer = null;
            observer.disconnect();
            trackEvent('ad_slot_viewable', meta, { win, doc });
          }, 1000);
        }
      } else {
        clearDwell();
      }
    },
    { threshold: 0.5 }
  );

  observer.observe(slotEl);
}

function observeAdStatus(insEl, slotEl, meta, win, doc) {
  let viewabilityStarted = false;
  const startViewabilityOnce = () => {
    if (viewabilityStarted) return;
    viewabilityStarted = true;
    observeAdViewability(slotEl, meta, win, doc);
  };

  const initialStatus = insEl.getAttribute('data-ad-status');
  if (initialStatus === 'filled') {
    slotEl.hidden = false;
    slotEl.classList?.remove('is-loading', 'is-unfilled');
    trackEvent('ad_slot_filled', meta, { win, doc });
    startViewabilityOnce();
    return;
  }
  if (initialStatus === 'unfilled') {
    slotEl.classList?.remove('is-loading');
    slotEl.classList?.add('is-unfilled');
    slotEl.hidden = true;
    trackEvent('ad_slot_unfilled', { ...meta, reason: 'no_fill' }, { win, doc });
    return;
  }

  if (typeof win?.MutationObserver !== 'function') return;

  const observer = new win.MutationObserver(() => {
    const status = insEl.getAttribute('data-ad-status');
    if (status === 'filled') {
      slotEl.hidden = false;
      slotEl.classList?.remove('is-loading', 'is-unfilled');
      trackEvent('ad_slot_filled', meta, { win, doc });
      startViewabilityOnce();
      observer.disconnect();
    } else if (status === 'unfilled') {
      slotEl.classList?.remove('is-loading');
      slotEl.classList?.add('is-unfilled');
      slotEl.hidden = true;
      trackEvent('ad_slot_unfilled', { ...meta, reason: 'no_fill' }, { win, doc });
      observer.disconnect();
    }
  });

  observer.observe(insEl, { attributes: true, attributeFilter: ['data-ad-status'] });
}

function renderPreviewSlot(slotEl, doc, slotId, viewportWidth) {
  const bucket = getViewportBucket(viewportWidth);
  const format = resolveAdFormat(slotEl, viewportWidth);
  const loadMode = slotEl.dataset?.adLoad || 'eager';
  const loc = slotEl.dataset?.adLocation || slotEl.id || 'slot';

  const box = doc.createElement('div');
  box.className = 'ad-preview-box';
  box.setAttribute('data-ad-preview', loc);

  const title = doc.createElement('strong');
  title.textContent = `Ad Preview · ${loc} · ${bucket} (${slotId})`;

  const dims = doc.createElement('span');
  dims.textContent = `format: ${format} · load: ${loadMode} · ${slotEl.offsetWidth || 0}px`;

  box.append(title, dims);
  mountIntoFrame(slotEl, box);
}

export function mountAdSlot(
  slotEl,
  {
    trigger = 'boot',
    doc = typeof document !== 'undefined' ? document : null,
    win = typeof window !== 'undefined' ? window : null,
  } = {}
) {
  const preview = isPreviewMode(win?.location?.search || '');
  const viewportWidth = Number(win?.innerWidth || doc?.documentElement?.clientWidth || 0);
  const slotId = resolveSlotId(slotEl, viewportWidth);

  if (!slotEl || !slotId || !doc || !win) {
    return { preview, activated: false, slot: '' };
  }

  slotEl.hidden = false;

  // Visibility guard: NEVER push hidden or zero-width AdSense slots
  if (typeof slotEl.offsetWidth === 'number' && slotEl.offsetWidth <= 0) {
    slotEl.hidden = true;
    return { preview, activated: false, slot: '' };
  }

  // WeakSet idempotency: NEVER double-push or refresh already mounted AdSense slots
  if (mountedSlots.has(slotEl)) {
    return { preview, activated: true, reused: true, slot: slotId };
  }

  mountedSlots.add(slotEl);

  if (preview) {
    renderPreviewSlot(slotEl, doc, slotId, viewportWidth);
    return { preview: true, activated: true, slot: slotId };
  }

  const bucket = getViewportBucket(viewportWidth);
  const format = resolveAdFormat(slotEl, viewportWidth);
  const nonProd = isNonProdHost(win?.location?.hostname || PRODUCTION_HOST);
  const meta = {
    location: slotEl.dataset?.adLocation || slotEl.id || 'ad-slot',
    slot: slotId,
    viewport_bucket: bucket,
    trigger,
  };

  slotEl.classList?.add('is-loading');
  const scriptStatus = ensureAdSenseScript(doc, win, slotEl, meta);

  if (scriptStatus.blocked) {
    trackEvent('ad_slot_requested', meta, { win, doc });
    scriptStatus.onBlocked();
    return { preview: false, activated: false, blocked: true, slot: slotId };
  }

  const ins = doc.createElement('ins');
  ins.className = 'adsbygoogle';
  ins.style.display = 'block';
  ins.setAttribute('data-ad-client', AD_CLIENT);
  ins.setAttribute('data-ad-slot', slotId);
  ins.setAttribute('data-ad-format', format);
  ins.setAttribute('data-full-width-responsive', 'true');
  if (nonProd) {
    ins.setAttribute('data-adtest', 'on');
  }

  mountIntoFrame(slotEl, ins);

  try {
    win.adsbygoogle = win.adsbygoogle || [];
    win.adsbygoogle.push({});
  } catch {
    // Ignore single-slot push errors
  }

  trackEvent('ad_slot_requested', meta, { win, doc });
  observeAdStatus(ins, slotEl, meta, win, doc);

  return { preview: false, activated: true, slot: slotId };
}

export function initAds({
  trigger = 'boot',
  doc = typeof document !== 'undefined' ? document : null,
  win = typeof window !== 'undefined' ? window : null,
} = {}) {
  if (!doc || !win) return { preview: false, mountedCount: 0, lazyCount: 0, actionCount: 0, slots: [] };

  const preview = isPreviewMode(win?.location?.search || '');
  const viewportWidth = Number(win?.innerWidth || doc?.documentElement?.clientWidth || 0);

  const priorObserver = lazyObservers.get(doc);
  if (priorObserver) {
    priorObserver.disconnect();
    lazyObservers.delete(doc);
  }

  const candidates = Array.from(doc.querySelectorAll?.('.ad-slot[data-ad-managed="true"]') || []);

  const slots = [];
  const lazyQueue = [];
  let actionCount = 0;

  for (const slotEl of candidates) {
    const slotId = resolveSlotId(slotEl, viewportWidth);
    if (!slotId) {
      slotEl.hidden = true;
      continue;
    }

    const loadMode = slotEl.dataset?.adLoad || 'eager';
    if (loadMode === 'action' && !preview) {
      slotEl.hidden = true;
      actionCount += 1;
      continue;
    }

    if (loadMode === 'lazy' && !preview) {
      slotEl.hidden = false;
      if (typeof slotEl.offsetWidth === 'number' && slotEl.offsetWidth <= 0) {
        slotEl.hidden = true;
        continue;
      }
      if (!mountedSlots.has(slotEl)) {
        slotEl.classList?.add('is-loading');
      }
      lazyQueue.push(slotEl);
      continue;
    }

    const res = mountAdSlot(slotEl, { trigger: preview ? 'preview' : trigger, doc, win });
    if (res.activated) {
      slots.push(res.slot);
    }
  }

  let lazyCount = 0;
  if (lazyQueue.length > 0 && typeof win?.IntersectionObserver === 'function') {
    const observer = new win.IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry?.isIntersecting) continue;
          const target = entry.target;
          observer.unobserve?.(target);
          mountAdSlot(target, { trigger: 'scroll_lazy', doc, win });
        }
      },
      { rootMargin: '250px 0px' }
    );
    lazyObservers.set(doc, observer);
    for (const slotEl of lazyQueue) {
      observer.observe(slotEl);
      lazyCount += 1;
    }
  } else {
    for (const slotEl of lazyQueue) {
      const res = mountAdSlot(slotEl, { trigger, doc, win });
      if (res.activated) {
        slots.push(res.slot);
      }
    }
  }

  return {
    preview,
    mountedCount: slots.length,
    lazyCount,
    actionCount,
    slots,
  };
}

export function unlockActionAds({
  trigger = 'round_completed',
  doc = typeof document !== 'undefined' ? document : null,
  win = typeof window !== 'undefined' ? window : null,
} = {}) {
  if (!doc || !win) return { preview: false, mountedCount: 0, slots: [] };

  const preview = isPreviewMode(win?.location?.search || '');
  const candidates = Array.from(
    doc.querySelectorAll?.('.ad-slot[data-ad-managed="true"][data-ad-load="action"]') || []
  );

  const slots = [];
  for (const slotEl of candidates) {
    const res = mountAdSlot(slotEl, { trigger: preview ? 'preview' : trigger, doc, win });
    if (res.activated && !res.reused) {
      slots.push(res.slot);
    }
  }

  return {
    preview,
    mountedCount: slots.length,
    slots,
  };
}
