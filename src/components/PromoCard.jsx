import React, { useEffect, useState } from 'react';
import { ArrowUpRight, RefreshCw } from 'lucide-react';
import {
  pickPromo,
  reportPromoSelected,
  reportPromoViewed,
  resolvePromoLinkRel,
} from '../services/promos.js';

export function PromoCard({ route = 'classic' }) {
  const [promo, setPromo] = useState(() => pickPromo({ index: 0 }));

  useEffect(() => {
    reportPromoViewed(promo, { route, slot: 'sidebar_promo_card' });
  }, [promo, route]);

  const handleCycle = () => {
    setPromo((prev) => pickPromo({ lastId: prev.id }));
  };

  return (
    <aside
      aria-label="Featured studio project"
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
          onClick={handleCycle}
          aria-label="Show another project"
          className="rounded-lg p-1 text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink transition-colors"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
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
        onClick={() => reportPromoSelected(promo, { route, slot: 'sidebar_promo_card' })}
        className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 transition-colors"
      >
        <span>{promo.ctaLabel}</span>
        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
      </a>
    </aside>
  );
}
