import { describe, expect, it, vi } from 'vitest';
import {
  AD_CLIENT,
  AD_DUMMY_CHANGE_EVENT,
  AD_DUMMY_STORAGE_KEY,
  AD_FILL_TIMEOUT_MS,
  AD_SLOTS,
  ADSENSE_SCRIPT_SRC,
  REWARDED_FILL_TIMEOUT_MS,
  getDummyContainersEnabled,
  getViewportBucket,
  initAds,
  isPreviewMode,
  mountAdSlot,
  resolveAdFormat,
  resolveSlotId,
  setDummyContainersEnabled,
  unlockActionAds,
} from '../services/adsManager.js';

function createAdDom({ width = 1440, hostname = 'games.rajchandra.me', search = '' } = {}) {
  document.body.innerHTML = `
    <div id="rail" class="ad-slot" data-ad-managed="true" data-ad-load="eager" data-ad-location="desktop-right-rail" data-ad-slot="${AD_SLOTS.desktopRail}" data-ad-min-width="1280" data-ad-format="vertical">
      <div class="ad-frame"></div>
    </div>
    <div id="horiz" class="ad-slot" data-ad-managed="true" data-ad-load="eager" data-ad-location="below-stage-horizontal" data-ad-slot-desktop="${AD_SLOTS.horizontal}" data-ad-slot-mobile="9999999" data-ad-format-desktop="horizontal" data-ad-format-mobile="auto">
      <div class="ad-frame"></div>
    </div>
    <div id="lazy-footer" class="ad-slot" data-ad-managed="true" data-ad-load="lazy" data-ad-location="footer-lazy-horizontal" data-ad-slot="${AD_SLOTS.horizontal}" data-ad-format="horizontal">
      <div class="ad-frame"></div>
    </div>
    <div id="mobile-action" class="ad-slot" data-ad-managed="true" data-ad-load="action" data-ad-location="mobile-post-run" data-ad-slot="${AD_SLOTS.horizontal}" data-ad-max-width="1279" data-ad-format="horizontal">
      <div class="ad-frame"></div>
    </div>
  `;

  const rail = document.getElementById('rail');
  const horiz = document.getElementById('horiz');
  const lazyFooter = document.getElementById('lazy-footer');
  const mobileAction = document.getElementById('mobile-action');

  Object.defineProperty(rail, 'offsetWidth', { configurable: true, value: width >= 1280 ? 300 : 0 });
  Object.defineProperty(horiz, 'offsetWidth', { configurable: true, value: 640 });
  Object.defineProperty(lazyFooter, 'offsetWidth', { configurable: true, value: 640 });
  Object.defineProperty(mobileAction, 'offsetWidth', { configurable: true, value: width < 1280 ? 340 : 0 });

  const timers = new Map();
  let nextTimerId = 1;
  const win = {
    innerWidth: width,
    location: { hostname, search },
    adsbygoogle: [],
    navigator: { webdriver: false },
    _timers: timers,
    setTimeout: vi.fn((cb, delay) => {
      const id = nextTimerId++;
      if (delay < AD_FILL_TIMEOUT_MS) {
        cb();
        return id;
      }
      timers.set(id, { cb, delay });
      return id;
    }),
    clearTimeout: vi.fn((id) => {
      timers.delete(id);
    }),
  };

  return { rail, horiz, lazyFooter, mobileAction, win };
}

describe('adsManager', () => {
  it('computes viewport buckets, slot resolution, format resolution, and preview mode', () => {
    expect(getViewportBucket(1440)).toBe('desktop');
    expect(getViewportBucket(1280)).toBe('desktop');
    expect(getViewportBucket(1200)).toBe('tablet');
    expect(getViewportBucket(900)).toBe('tablet');
    expect(getViewportBucket(375)).toBe('mobile');
    expect(isPreviewMode('?ads=preview')).toBe(true);
    expect(isPreviewMode('')).toBe(false);

    const { horiz } = createAdDom({ width: 1440 });
    expect(resolveSlotId(horiz, 1440)).toBe(AD_SLOTS.horizontal);
    expect(resolveSlotId(horiz, 375)).toBe('9999999');
    expect(resolveAdFormat(horiz, 1440)).toBe('horizontal');
    expect(resolveAdFormat(horiz, 375)).toBe('auto');
    expect(resolveSlotId(null, 1440)).toBe('');
    expect(resolveAdFormat(null, 1440)).toBe('auto');
  });

  it('enforces desktop >= 1280px visibility guard, lazy IntersectionObserver, and WeakSet idempotency', () => {
    const { rail, horiz, lazyFooter, win } = createAdDom({ width: 1440 });
    let lazyCb = null;
    win.IntersectionObserver = class {
      constructor(cb) {
        lazyCb = cb;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    };

    const res = initAds({ doc: document, win });
    expect(res.mountedCount).toBe(2);
    expect(res.lazyCount).toBe(1);
    expect(res.slots).toEqual([AD_SLOTS.desktopRail, AD_SLOTS.horizontal]);
    expect(win.adsbygoogle).toHaveLength(2);

    // Trigger lazy slot intersection
    lazyCb([{ isIntersecting: true, target: lazyFooter }]);
    expect(win.adsbygoogle).toHaveLength(3);

    const railIns = rail.querySelector('ins.adsbygoogle');
    expect(railIns.getAttribute('data-ad-client')).toBe(AD_CLIENT);
    expect(railIns.getAttribute('data-adtest')).toBeNull();

    // WeakSet idempotency: second mount does NOT re-push
    const second = mountAdSlot(horiz, { doc: document, win });
    expect(second.reused).toBe(true);
    expect(win.adsbygoogle).toHaveLength(3);

    expect(mountAdSlot(null, { doc: document, win }).activated).toBe(false);
    expect(initAds({ doc: null, win }).mountedCount).toBe(0);
    expect(unlockActionAds({ doc: null, win }).mountedCount).toBe(0);
  });

  it('skips hidden slots, adds data-adtest="on" on non-prod hosts, and defers action slots on mobile', () => {
    const { rail, mobileAction, win } = createAdDom({ width: 375, hostname: 'localhost' });
    const res = initAds({ doc: document, win });

    expect(rail.hidden).toBe(true);
    expect(mobileAction.hidden).toBe(true);
    expect(res.actionCount).toBe(1);
    expect(res.mountedCount).toBe(2);

    const horizIns = document.querySelector('#horiz ins.adsbygoogle');
    expect(horizIns.getAttribute('data-adtest')).toBe('on');

    const unlocked = unlockActionAds({ doc: document, win });
    expect(unlocked.mountedCount).toBe(1);
    expect(unlocked.slots).toEqual([AD_SLOTS.horizontal]);
    expect(mobileAction.hidden).toBe(false);

    // Zero offsetWidth slot is hidden and never pushed
    const hiddenSlot = document.createElement('div');
    hiddenSlot.className = 'ad-slot';
    hiddenSlot.dataset.adSlot = AD_SLOTS.horizontal;
    Object.defineProperty(hiddenSlot, 'offsetWidth', { value: 0 });
    expect(mountAdSlot(hiddenSlot, { doc: document, win }).activated).toBe(false);
    expect(hiddenSlot.hidden).toBe(true);
  });

  it('renders wireframe preview boxes under ?ads=preview without loading AdSense script', () => {
    const { win } = createAdDom({ width: 1440, search: '?ads=preview' });
    const res = initAds({ doc: document, win });
    expect(res.preview).toBe(true);
    expect(document.querySelectorAll('.ad-preview-box').length).toBeGreaterThanOrEqual(2);
    expect(win.adsbygoogle).toHaveLength(0);
  });

  it('handles script blocked errors, unfilled status, and filled/viewable observers', () => {
    document.head.innerHTML = '';
    const { horiz, rail, win } = createAdDom({ width: 1440 });

    let ioCallback = null;
    let moCallback = null;
    win.IntersectionObserver = class {
      constructor(cb) {
        ioCallback = cb;
      }
      observe() {}
      disconnect() {}
    };
    win.MutationObserver = class {
      constructor(cb) {
        moCallback = cb;
      }
      observe() {}
      disconnect() {}
    };

    // Unfilled transition
    mountAdSlot(rail, { doc: document, win });
    const railIns = rail.querySelector('ins.adsbygoogle');
    railIns.setAttribute('data-ad-status', 'unfilled');
    moCallback();
    expect(rail.classList.contains('is-unfilled')).toBe(true);
    expect(rail.hidden).toBe(true);

    // Filled + viewability dwell + leave viewport
    win.setTimeout = vi.fn(() => 99);
    mountAdSlot(horiz, { doc: document, win });
    const ins = horiz.querySelector('ins.adsbygoogle');
    ins.setAttribute('data-ad-status', 'filled');
    moCallback();
    ioCallback([{ isIntersecting: true, intersectionRatio: 0.8 }]);
    ioCallback([{ isIntersecting: false, intersectionRatio: 0 }]);
    expect(win.clearTimeout).toHaveBeenCalledWith(99);

    // Trigger immediate timeout callback to cover viewable tracking
    win.setTimeout = vi.fn((cb) => {
      cb();
      return 100;
    });
    ioCallback([{ isIntersecting: true, intersectionRatio: 0.8 }]);

    // Fallback: lazy slots mount eagerly when IntersectionObserver is unavailable
    const { lazyFooter, win: noIoWin } = createAdDom({ width: 1440 });
    const noIoRes = initAds({ doc: document, win: noIoWin });
    expect(noIoRes.lazyCount).toBe(0);
    expect(lazyFooter.querySelector('ins.adsbygoogle')).toBeTruthy();

    // Script error blocks subsequent slot
    const script = document.querySelector('script[src*="adsbygoogle.js"]');
    script.dispatchEvent(new Event('error'));
    const extra = document.createElement('div');
    extra.className = 'ad-slot';
    extra.dataset.adManaged = 'true';
    extra.dataset.adSlot = AD_SLOTS.horizontal;
    Object.defineProperty(extra, 'offsetWidth', { value: 320 });
    document.body.appendChild(extra);

    const blockedRes = mountAdSlot(extra, { doc: document, win });
    expect(blockedRes.blocked).toBe(true);
    expect(extra.hidden).toBe(true);
  });

  it('collapses unfilled slots on AD_FILL_TIMEOUT_MS (6000ms), keeps iframe-rendered slots filled, and cancels timer on early fill', () => {
    document.head.innerHTML = '';
    expect(AD_FILL_TIMEOUT_MS).toBe(6000);
    const { rail, horiz, win } = createAdDom({ width: 1440 });

    let moCallback = null;
    win.MutationObserver = class {
      constructor(cb) {
        moCallback = cb;
      }
      observe() {}
      disconnect() {}
    };

    // Mount rail without status -> firing 6000ms timer marks it unfilled & hidden
    mountAdSlot(rail, { doc: document, win });
    expect(win._timers.size).toBe(1);
    const firstTimer = Array.from(win._timers.values())[0];
    expect(firstTimer.delay).toBe(6000);
    firstTimer.cb();
    expect(rail.classList.contains('is-unfilled')).toBe(true);
    expect(rail.hidden).toBe(true);

    // Mount horiz and inject an active iframe (>10px tall) before timeout fires -> marks filled
    win._timers.clear();
    mountAdSlot(horiz, { doc: document, win });
    const horizIns = horiz.querySelector('ins.adsbygoogle');
    const iframe = document.createElement('iframe');
    Object.defineProperty(iframe, 'offsetHeight', { value: 90 });
    horizIns.appendChild(iframe);
    const secondTimer = Array.from(win._timers.values())[0];
    secondTimer.cb();
    expect(horiz.classList.contains('is-filled')).toBe(true);
    expect(horiz.hidden).toBe(false);

    // Early MutationObserver filled clears the pending 6000ms timer
    win._timers.clear();
    const extra = document.createElement('div');
    extra.className = 'ad-slot';
    extra.dataset.adSlot = AD_SLOTS.horizontal;
    Object.defineProperty(extra, 'offsetWidth', { value: 320 });
    extra.innerHTML = '<div class="ad-frame"></div>';
    document.body.appendChild(extra);
    mountAdSlot(extra, { doc: document, win });
    expect(win._timers.size).toBe(1);
    extra.querySelector('ins.adsbygoogle').setAttribute('data-ad-status', 'filled');
    moCallback();
    expect(win.clearTimeout).toHaveBeenCalled();
    expect(win._timers.size).toBe(0);
  });

  it('defaults dummy containers off in production and preserves placeholder visibility only when explicitly enabled', () => {
    document.head.innerHTML = '';
    const store = new Map();
    const events = [];
    const customTimers = new Map();
    let timerSeq = 1;
    const customWin = {
      innerWidth: 390,
      location: { hostname: 'games.rajchandra.me', search: '' },
      adsbygoogle: [],
      navigator: { webdriver: false },
      localStorage: {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
      },
      CustomEvent: class CustomEvent {
        constructor(type, init) {
          this.type = type;
          this.detail = init?.detail;
        }
      },
      dispatchEvent: (ev) => events.push(ev),
      setTimeout: vi.fn((cb, delay) => {
        const id = timerSeq++;
        if (delay < AD_FILL_TIMEOUT_MS) {
          cb();
          return id;
        }
        customTimers.set(id, cb);
        return id;
      }),
      clearTimeout: vi.fn((id) => customTimers.delete(id)),
    };

    expect(getDummyContainersEnabled(customWin)).toBe(false);
    expect(getDummyContainersEnabled({ location: { search: '?ads=live' } })).toBe(false);
    expect(getDummyContainersEnabled({ location: { search: '?ads=preview' } })).toBe(true);
    expect(getDummyContainersEnabled({ location: { search: '?ads=dummy' } })).toBe(true);
    expect(
      getDummyContainersEnabled({
        location: { search: '' },
        get localStorage() {
          throw new Error('blocked');
        },
      })
    ).toBe(false);

    store.set(AD_DUMMY_STORAGE_KEY, '1');
    expect(getDummyContainersEnabled(customWin)).toBe(true);

    document.body.innerHTML = `
      <section id="action-ph" class="ad-slot" data-ad-managed="true" data-ad-load="action" data-ad-location="mobile-post-run" data-ad-slot="${AD_SLOTS.horizontal}" data-ad-placeholder="true">
        <div class="ad-dummy-status">Advertisement</div>
        <div class="ad-frame"></div>
      </section>
      <section id="eager-ph" class="ad-slot" data-ad-managed="true" data-ad-load="eager" data-ad-location="hub-mid" data-ad-slot="${AD_SLOTS.horizontal}" data-ad-full-width="false" data-ad-placeholder="true">
        <div class="ad-dummy-status">Advertisement</div>
        <div class="ad-frame"></div>
      </section>
    `;

    const actionPh = document.getElementById('action-ph');
    const eagerPh = document.getElementById('eager-ph');
    Object.defineProperty(actionPh, 'offsetWidth', { configurable: true, value: 340 });
    Object.defineProperty(eagerPh, 'offsetWidth', { configurable: true, value: 340 });

    let moCb = null;
    customWin.MutationObserver = class {
      constructor(cb) {
        moCb = cb;
      }
      observe() {}
      disconnect() {}
    };

    const res = initAds({ doc: document, win: customWin });
    expect(document.documentElement.getAttribute('data-ad-dummy')).toBe('on');
    expect(res.actionCount).toBe(1);
    expect(actionPh.hidden).toBe(false);
    expect(actionPh.classList.contains('is-awaiting-action')).toBe(true);
    expect(actionPh.querySelector('ins.adsbygoogle')).toBeNull();

    // Unfilled placeholder stays visible with clear status text
    const eagerIns = eagerPh.querySelector('ins.adsbygoogle');
    eagerIns.setAttribute('data-ad-status', 'unfilled');
    moCb();
    expect(eagerPh.classList.contains('is-unfilled')).toBe(true);
    expect(eagerPh.hidden).toBe(false);
    expect(eagerPh.querySelector('.ad-dummy-status').textContent).toContain('Placeholder active');

    // Filled transitions cleanly to live ad active
    eagerIns.setAttribute('data-ad-status', 'filled');
    moCb();
    expect(eagerPh.classList.contains('is-filled')).toBe(true);
    expect(eagerPh.querySelector('.ad-dummy-status').textContent).toBe('Live ad active');

    // Script blocked preserves placeholder visibility when dummy mode is on
    const script = document.querySelector('script[src*="adsbygoogle.js"]');
    script.dispatchEvent(new Event('error'));
    const blockedPh = document.createElement('section');
    blockedPh.className = 'ad-slot';
    blockedPh.dataset.adSlot = AD_SLOTS.horizontal;
    blockedPh.dataset.adPlaceholder = 'true';
    blockedPh.innerHTML = '<div class="ad-dummy-status"></div><div class="ad-frame"></div>';
    Object.defineProperty(blockedPh, 'offsetWidth', { value: 340 });
    document.body.appendChild(blockedPh);
    mountAdSlot(blockedPh, { doc: document, win: customWin });
    expect(blockedPh.hidden).toBe(false);
    expect(blockedPh.querySelector('.ad-dummy-status').textContent).toContain('Ad script blocked');

    // Toggling dummy mode off persists '0' and updates html attribute & event
    expect(setDummyContainersEnabled(false, { win: customWin, doc: document })).toBe(false);
    expect(store.get(AD_DUMMY_STORAGE_KEY)).toBe('0');
    expect(getDummyContainersEnabled(customWin)).toBe(false);
    expect(document.documentElement.getAttribute('data-ad-dummy')).toBe('off');
    expect(events[0].type).toBe(AD_DUMMY_CHANGE_EVENT);
    expect(events[0].detail.enabled).toBe(false);

    // Clean storage/event exceptions safely handled
    expect(setDummyContainersEnabled(true, { win: {}, doc: document })).toBe(true);

    // Pre-existing script created earlier (e.g. by h5Ads.js) with pre-recorded blocked state is respected
    document.head.innerHTML = '';
    document.body.innerHTML = `
      <section id="preblocked-ph" class="ad-slot" data-ad-managed="true" data-ad-load="eager" data-ad-slot="${AD_SLOTS.horizontal}" data-ad-placeholder="true">
        <div class="ad-dummy-status"></div>
        <div class="ad-frame"></div>
      </section>
    `;
    const preBlockedScript = document.createElement('script');
    preBlockedScript.src = ADSENSE_SCRIPT_SRC;
    preBlockedScript.dataset.adScriptState = 'blocked';
    document.head.appendChild(preBlockedScript);
    const preblockedPh = document.getElementById('preblocked-ph');
    Object.defineProperty(preblockedPh, 'offsetWidth', { configurable: true, value: 340 });
    store.set(AD_DUMMY_STORAGE_KEY, '0');
    initAds({ doc: document, win: customWin });
    expect(preblockedPh.classList.contains('is-unfilled')).toBe(true);
    expect(preblockedPh.hidden).toBe(true);
  });

  it('keeps data-ad-permanent rails visible across unfilled, blocked, timeout, late fill, and unfill-optimized iframe states', () => {
    vi.useFakeTimers();
    try {
      expect(AD_SLOTS.desktopLeftRail).toBe('7637288848');
      expect(AD_SLOTS.desktopRightRail).toBe('6993669367');
      expect(AD_SLOTS.horizontalSecondary).toBe('4654433674');

      document.head.innerHTML = '';
      document.body.innerHTML = `
        <section id="perm-left" class="ad-slot" data-ad-managed="true" data-ad-load="eager" data-ad-permanent="true" data-ad-slot="${AD_SLOTS.desktopLeftRail}" data-ad-min-width="1280" data-ad-format="auto">
          <div class="ad-slot-stage"><div class="ad-frame"></div></div>
        </section>
        <section id="perm-right" class="ad-slot" data-ad-managed="true" data-ad-load="eager" data-ad-permanent="true" data-ad-slot="${AD_SLOTS.desktopRightRail}" data-ad-min-width="1280" data-ad-format="auto">
          <div class="ad-slot-stage"><div class="ad-frame"></div></div>
        </section>
        <section id="non-perm" class="ad-slot" data-ad-managed="true" data-ad-load="eager" data-ad-slot="${AD_SLOTS.horizontal}" data-ad-format="horizontal">
          <div class="ad-frame"></div>
        </section>
      `;

      const permLeft = document.getElementById('perm-left');
      const permRight = document.getElementById('perm-right');
      const nonPerm = document.getElementById('non-perm');
      Object.defineProperty(permLeft, 'offsetWidth', { configurable: true, value: 300 });
      Object.defineProperty(permRight, 'offsetWidth', { configurable: true, value: 300 });
      Object.defineProperty(nonPerm, 'offsetWidth', { configurable: true, value: 728 });

      const callbacks = [];
      let disconnected = 0;
      const customWin = {
        innerWidth: 1440,
        location: { hostname: 'games.rajchandra.me', search: '' },
        setTimeout: (...args) => globalThis.setTimeout(...args),
        clearTimeout: (...args) => globalThis.clearTimeout(...args),
        MutationObserver: class {
          constructor(cb) {
            this.cb = cb;
            callbacks.push(cb);
          }
          observe() {}
          disconnect() {
            disconnected += 1;
          }
        },
        adsbygoogle: [],
        localStorage: {
          getItem: (k) => (k === AD_DUMMY_STORAGE_KEY ? '0' : null),
          setItem: () => {},
        },
      };

      initAds({ doc: document, win: customWin });
      const leftIns = permLeft.querySelector('ins.adsbygoogle');
      const rightIns = permRight.querySelector('ins.adsbygoogle');

      // Timeout marks slots unfilled, collapses non-permanent, keeps permanent visible and observing
      vi.advanceTimersByTime(AD_FILL_TIMEOUT_MS + 10);
      expect(permLeft.classList.contains('is-unfilled')).toBe(true);
      expect(permLeft.hidden).toBe(false);
      expect(permRight.hidden).toBe(false);
      expect(nonPerm.hidden).toBe(true);
      expect(disconnected).toBe(1); // Only non-permanent disconnects on timeout

      // unfill-optimized without iframe stays unfilled & permanent visible
      leftIns.setAttribute('data-ad-status', 'unfill-optimized');
      callbacks.forEach((cb) => cb());
      expect(permLeft.classList.contains('is-unfilled')).toBe(true);
      expect(permLeft.hidden).toBe(false);

      // unfill-optimized WITH ghost iframe (>10px) stays is-unfilled & permanent visible (no blank dark box)
      const iframe = document.createElement('iframe');
      Object.defineProperty(iframe, 'offsetWidth', { configurable: true, value: 300 });
      Object.defineProperty(iframe, 'offsetHeight', { configurable: true, value: 600 });
      leftIns.appendChild(iframe);
      callbacks.forEach((cb) => cb());
      expect(permLeft.classList.contains('is-filled')).toBe(false);
      expect(permLeft.classList.contains('is-unfilled')).toBe(true);
      expect(permLeft.hidden).toBe(false);

      // AdSense inline collapse styles on .ad-slot-stage are stripped on unfilled permanent slots
      const permRightStage = permRight.querySelector('.ad-slot-stage');
      permRightStage.style.cssText = 'height: auto !important; min-height: 0px !important;';
      permRight.style.cssText = 'height: 44px;';
      callbacks.forEach((cb) => cb());
      expect(permRightStage.style.minHeight).toBe('');
      expect(permRightStage.style.height).toBe('');
      expect(permRight.style.height).toBe('');

      // Late fill after timeout on permanent right rail still transitions cleanly
      rightIns.setAttribute('data-ad-status', 'filled');
      callbacks.forEach((cb) => cb());
      expect(permRight.classList.contains('is-filled')).toBe(true);
      expect(permRight.hidden).toBe(false);

      // Ad script blocked error still preserves permanent slot visibility even with dummy off
      const blockedPerm = document.createElement('section');
      blockedPerm.className = 'ad-slot';
      blockedPerm.dataset.adSlot = AD_SLOTS.desktopLeftRail;
      blockedPerm.dataset.adPermanent = 'true';
      blockedPerm.innerHTML = '<div class="ad-frame"></div>';
      Object.defineProperty(blockedPerm, 'offsetWidth', { configurable: true, value: 300 });
      document.body.appendChild(blockedPerm);
      document.querySelector('script[src*="adsbygoogle.js"]').dispatchEvent(new Event('error'));
      mountAdSlot(blockedPerm, { doc: document, win: customWin });
      expect(blockedPerm.classList.contains('is-unfilled')).toBe(true);
      expect(blockedPerm.hidden).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('supports onStatusChange, REWARDED_FILL_TIMEOUT_MS, and iframe childList fill without data-ad-status', () => {
    vi.useFakeTimers();
    try {
      expect(REWARDED_FILL_TIMEOUT_MS).toBe(6000);
      document.head.innerHTML = '';
      document.body.innerHTML = `
        <section id="rewarded-slot" class="ad-slot ad-slot--rewarded" data-ad-managed="rewarded" data-ad-load="rewarded" data-ad-slot="${AD_SLOTS.desktopRail}" data-ad-format="auto">
          <div class="ad-slot-stage"><div class="ad-frame"></div></div>
        </section>
        <section id="rewarded-timeout" class="ad-slot ad-slot--rewarded" data-ad-managed="rewarded" data-ad-load="rewarded" data-ad-slot="${AD_SLOTS.desktopRail}" data-ad-format="auto">
          <div class="ad-slot-stage"><div class="ad-frame"></div></div>
        </section>
      `;

      const rewardedSlot = document.getElementById('rewarded-slot');
      const rewardedTimeout = document.getElementById('rewarded-timeout');
      Object.defineProperty(rewardedSlot, 'offsetWidth', { configurable: true, value: 320 });
      Object.defineProperty(rewardedTimeout, 'offsetWidth', { configurable: true, value: 320 });

      const moCallbacks = [];
      const win = {
        innerWidth: 390,
        location: { hostname: 'games.rajchandra.me', search: '' },
        adsbygoogle: [],
        setTimeout: (...args) => globalThis.setTimeout(...args),
        clearTimeout: (...args) => globalThis.clearTimeout(...args),
        MutationObserver: class {
          constructor(cb) {
            moCallbacks.push(cb);
          }
          observe() {}
          disconnect() {}
        },
      };

      const statuses = [];
      mountAdSlot(rewardedSlot, {
        doc: document,
        win,
        fillTimeoutMs: REWARDED_FILL_TIMEOUT_MS,
        onStatusChange: (status) => statuses.push(status),
      });
      expect(statuses).toEqual(['loading']);

      // Simulate browser injecting iframe without data-ad-status attribute
      const ins = rewardedSlot.querySelector('ins.adsbygoogle');
      const iframe = document.createElement('iframe');
      Object.defineProperty(iframe, 'offsetHeight', { configurable: true, value: 250 });
      ins.appendChild(iframe);
      moCallbacks.forEach((cb) => cb());
      expect(statuses).toEqual(['loading', 'filled']);
      expect(rewardedSlot.classList.contains('is-filled')).toBe(true);

      // Timeout fires unfilled callback at REWARDED_FILL_TIMEOUT_MS (6000ms)
      expect(REWARDED_FILL_TIMEOUT_MS).toBe(6000);
      const timeoutStatuses = [];
      mountAdSlot(rewardedTimeout, {
        doc: document,
        win,
        fillTimeoutMs: REWARDED_FILL_TIMEOUT_MS,
        onStatusChange: (status) => timeoutStatuses.push(status),
      });
      vi.advanceTimersByTime(REWARDED_FILL_TIMEOUT_MS + 10);
      expect(timeoutStatuses).toEqual(['loading', 'unfilled']);

      // Regression: AdSense pending shell iframe + data-ad-status="unfill-optimized" never gets stuck in .is-filled
      const unfillOptSlot = document.createElement('section');
      unfillOptSlot.className = 'ad-slot ad-slot--zen-rail';
      unfillOptSlot.dataset.adSlot = '77777';
      unfillOptSlot.dataset.adPermanent = 'true';
      unfillOptSlot.innerHTML = '<div class="ad-slot-stage"><div class="ad-frame"></div></div>';
      document.body.appendChild(unfillOptSlot);
      Object.defineProperty(unfillOptSlot, 'offsetWidth', { configurable: true, value: 300 });

      win.innerWidth = 1440;
      const optStatuses = [];
      mountAdSlot(unfillOptSlot, {
        doc: document,
        win,
        onStatusChange: (status) => optStatuses.push(status),
      });
      const optIns = unfillOptSlot.querySelector('ins.adsbygoogle');
      optIns.setAttribute('data-adsbygoogle-status', 'done');
      const shellIframe = document.createElement('iframe');
      Object.defineProperty(shellIframe, 'offsetHeight', { configurable: true, value: 600 });
      optIns.appendChild(shellIframe);
      moCallbacks.forEach((cb) => cb());
      expect(unfillOptSlot.classList.contains('is-filled')).toBe(false);

      optIns.setAttribute('data-ad-status', 'unfill-optimized');
      moCallbacks.forEach((cb) => cb());
      expect(optStatuses).toEqual(['loading', 'unfilled']);
      expect(unfillOptSlot.classList.contains('is-filled')).toBe(false);
      expect(unfillOptSlot.classList.contains('is-unfilled')).toBe(true);
      expect(unfillOptSlot.hidden).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
