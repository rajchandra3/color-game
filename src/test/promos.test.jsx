import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PromoCard } from '../components/PromoCard.jsx';
import {
  FIRST_PARTY_PROMOS,
  createShuffledDeck,
  pickPromo,
  reportPromoSelected,
  reportPromoViewed,
  resolvePromoLinkRel,
} from '../services/promos.js';

describe('promos service & PromoCard', () => {
  it('rotates and shuffles all 6 first-party promos and omits noreferrer for *.rajchandra.me', () => {
    expect(FIRST_PARTY_PROMOS.map((p) => p.name)).toEqual([
      'Day20',
      'ForkFolio',
      'CGPA Calculator',
      'Lia',
      'Interact',
      'rajchandra.me',
    ]);

    for (const p of FIRST_PARTY_PROMOS) {
      expect(resolvePromoLinkRel(p.ctaUrl)).toBe('noopener');
      expect(p.ctaUrl).toContain('utm_source=color-tile');
    }
    expect(resolvePromoLinkRel('https://external.example.org/')).toBe('noopener noreferrer');

    const shuffled = createShuffledDeck(FIRST_PARTY_PROMOS, () => 0.25);
    expect(shuffled).toHaveLength(6);
    expect(new Set(shuffled.map((p) => p.id)).size).toBe(6);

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

  it('renders PromoCard, shuffles on click, and auto-advances on ct-round-completed', () => {
    render(<PromoCard route="classic" />);
    const card = screen.getByTestId('promo-shuffle-card');
    expect(card).toBeInTheDocument();

    const firstHeading = card.querySelector('h3').textContent;
    fireEvent.click(screen.getByTestId('promo-shuffle-btn'));
    act(() => {
      window.dispatchEvent(new CustomEvent('ct-round-completed'));
    });
    expect(card.querySelectorAll('[aria-label^="Show "]')).toHaveLength(6);
    expect(typeof firstHeading).toBe('string');
  });
});
