import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Shuffle } from 'lucide-react';
import {
  FIRST_PARTY_PROMOS,
  createShuffledDeck,
  reportPromoSelected,
  reportPromoViewed,
  resolvePromoLinkRel,
} from '../services/promos.js';

export function PromoCard({ route = 'classic' }) {
  const [deck, setDeck] = useState(() => createShuffledDeck(FIRST_PARTY_PROMOS));
  const [idx, setIdx] = useState(0);

  const promo = deck[idx % deck.length] || FIRST_PARTY_PROMOS[0];

  useEffect(() => {
    reportPromoViewed(promo, { route, slot: 'promo_shuffle_card' });
  }, [promo, route]);

  useEffect(() => {
    const onRoundCompleted = () => {
      setIdx((prev) => (prev + 1) % deck.length);
    };
    window.addEventListener('ct-round-completed', onRoundCompleted);
    return () => window.removeEventListener('ct-round-completed', onRoundCompleted);
  }, [deck.length]);

  const handleShuffle = () => {
    setDeck(createShuffledDeck(FIRST_PARTY_PROMOS));
    setIdx((prev) => (prev + 1) % FIRST_PARTY_PROMOS.length);
  };

  return (
    <aside
      aria-label="Featured own apps showcase"
      data-testid="promo-shuffle-card"
      className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2.5 py-0.5 text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: promo.accent }}
            aria-hidden="true"
          />
          {promo.badge}
        </span>
        <button
          type="button"
          onClick={handleShuffle}
          aria-label="Shuffle featured app"
          data-testid="promo-shuffle-btn"
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink transition-colors"
        >
          <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Shuffle</span>
        </button>
      </div>

      <h3 className="mt-3 font-display text-sm font-semibold text-paper-ink dark:text-graphite-ink">
        {promo.title}
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-paper-muted dark:text-graphite-muted">
        {promo.body}
      </p>

      <a
        href={promo.ctaUrl}
        target="_blank"
        rel={resolvePromoLinkRel(promo.ctaUrl)}
        onClick={() => reportPromoSelected(promo, { route, slot: 'promo_shuffle_card' })}
        className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 transition-colors"
      >
        <span>{promo.ctaLabel}</span>
        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
      </a>

      {/* Indicator dots for shuffled own-app deck */}
      <div className="mt-3 flex items-center justify-center gap-1.5" role="group" aria-label="Featured app slides">
        {deck.map((item, i) => {
          const active = i === idx % deck.length;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setIdx(i)}
              aria-label={`Show ${item.name}`}
              aria-current={active ? 'true' : undefined}
              className={`h-1.5 rounded-full transition-all ${
                active
                  ? 'w-5 bg-paper-ink dark:bg-graphite-ink'
                  : 'w-1.5 bg-paper-border dark:bg-graphite-border hover:bg-paper-muted'
              }`}
            />
          );
        })}
      </div>
    </aside>
  );
}
