import { describe, expect, it } from 'vitest';
import {
  FIRST_PARTY_PROMOS,
  pickPromo,
  reportPromoSelected,
  reportPromoViewed,
  resolvePromoLinkRel,
} from '../services/promos.js';

describe('promos service', () => {
  it('rotates all 4 first-party promos and omits noreferrer for *.rajchandra.me', () => {
    expect(FIRST_PARTY_PROMOS.map((p) => p.name)).toEqual([
      'Day20',
      'ForkFolio',
      'CGPA Calculator',
      'rajchandra.me',
    ]);

    for (const p of FIRST_PARTY_PROMOS) {
      expect(resolvePromoLinkRel(p.ctaUrl)).toBe('noopener');
    }
    expect(resolvePromoLinkRel('https://external.example.org/')).toBe('noopener noreferrer');

    const picked = pickPromo({ lastId: 'promo-day20', random: () => 0 });
    expect(picked.id).not.toBe('promo-day20');
    expect(pickPromo({ index: 2 }).id).toBe('promo-cgpa');
  });

  it('emits view_promotion and select_promotion GA4 events when active', () => {
    const win = {
      location: { hostname: 'color-tile.rajchandra.me', search: '' },
      navigator: { webdriver: false },
      dataLayer: [],
    };
    const doc = { cookie: '' };
    const promo = FIRST_PARTY_PROMOS[0];

    expect(reportPromoViewed(promo, { route: 'classic' }, { win, doc })).toBe(true);
    expect(reportPromoSelected(promo, { route: 'classic' }, { win, doc })).toBe(true);
    expect(win.dataLayer).toHaveLength(2);
    expect(win.dataLayer[0][1]).toBe('view_promotion');
    expect(win.dataLayer[1][1]).toBe('select_promotion');
    expect(win.dataLayer[1][2].transport_type).toBe('beacon');
  });
});
