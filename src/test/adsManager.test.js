import { describe, expect, it, vi } from 'vitest';
import {
  AD_CLIENT,
  AD_SLOTS,
  getViewportBucket,
  initAds,
  isPreviewMode,
  mountAdSlot,
  resolveAdFormat,
  resolveSlotId,
  unlockActionAds,
} from '../services/adsManager.js';

function createAdDom({ width = 1440, hostname = 'color-tile.rajchandra.me', search = '' } = {}) {
  document.body.innerHTML = `
    <div id="rail" class="ad-slot" data-ad-managed="true" data-ad-load="eager" data-ad-location="desktop-right-rail" data-ad-slot="${AD_SLOTS.desktopRail}" data-ad-min-width="1200" data-ad-format="vertical">
      <div class="ad-frame"></div>
    </div>
    <div id="horiz" class="ad-slot" data-ad-managed="true" data-ad-load="eager" data-ad-location="below-stage-horizontal" data-ad-slot-desktop="${AD_SLOTS.horizontal}" data-ad-slot-mobile="9999999" data-ad-format-desktop="horizontal" data-ad-format-mobile="auto">
      <div class="ad-frame"></div>
    </div>
    <div id="mobile-action" class="ad-slot" data-ad-managed="true" data-ad-load="action" data-ad-location="mobile-post-run" data-ad-slot="${AD_SLOTS.horizontal}" data-ad-max-width="1199" data-ad-format="horizontal">
      <div class="ad-frame"></div>
    </div>
  `;

  const rail = document.getElementById('rail');
  const horiz = document.getElementById('horiz');
  const mobileAction = document.getElementById('mobile-action');

  Object.defineProperty(rail, 'offsetWidth', { configurable: true, value: width >= 1200 ? 300 : 0 });
  Object.defineProperty(horiz, 'offsetWidth', { configurable: true, value: 640 });
  Object.defineProperty(mobileAction, 'offsetWidth', { configurable: true, value: width < 1200 ? 340 : 0 });

  const win = {
    innerWidth: width,
    location: { hostname, search },
    adsbygoogle: [],
    navigator: { webdriver: false },
    setTimeout: vi.fn((cb) => {
      cb();
      return 1;
    }),
    clearTimeout: vi.fn(),
  };

  return { rail, horiz, mobileAction, win };
}

describe('adsManager', () => {
  it('computes viewport buckets, slot resolution, format resolution, and preview mode', () => {
    expect(getViewportBucket(1440)).toBe('desktop');
    expect(getViewportBucket(1200)).toBe('desktop');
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

  it('enforces desktop >= 1200px visibility guard and WeakSet idempotency', () => {
    const { rail, horiz, win } = createAdDom({ width: 1440 });
    const res = initAds({ doc: document, win });
    expect(res.mountedCount).toBe(2);
    expect(res.slots).toEqual([AD_SLOTS.desktopRail, AD_SLOTS.horizontal]);
    expect(win.adsbygoogle).toHaveLength(2);

    const railIns = rail.querySelector('ins.adsbygoogle');
    expect(railIns.getAttribute('data-ad-client')).toBe(AD_CLIENT);
    expect(railIns.getAttribute('data-adtest')).toBeNull();

    // WeakSet idempotency: second mount does NOT re-push
    const second = mountAdSlot(horiz, { doc: document, win });
    expect(second.reused).toBe(true);
    expect(win.adsbygoogle).toHaveLength(2);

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
    expect(res.mountedCount).toBe(1);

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
});
