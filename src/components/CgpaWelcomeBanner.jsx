import React, { useState } from 'react';
import { X } from 'lucide-react';
import {
  formatCgpaUniversityLabel,
  getCgpaFunnelAttribution,
  trackEvent,
} from '../services/analytics.js';

const DISMISS_STORAGE_KEY = 'gh_cgpa_welcome_dismissed';

function readDismissedFlag(win = typeof window !== 'undefined' ? window : null) {
  try {
    return win?.sessionStorage?.getItem(DISMISS_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function isCgpaCalculatorReferrer(rawReferrer) {
  if (!rawReferrer) return false;
  try {
    return new URL(rawReferrer).hostname.toLowerCase() === 'cgpa-calculator.rajchandra.me';
  } catch {
    return String(rawReferrer).toLowerCase().includes('cgpa-calculator.rajchandra.me');
  }
}

/**
 * Resolves CGPA Calculator arrival context synchronously without emitting events during render.
 */
export function readCgpaArrivalContext(
  win = typeof window !== 'undefined' ? window : null,
  doc = typeof document !== 'undefined' ? document : null
) {
  if (!win) return null;
  try {
    const qs = new URLSearchParams(win.location?.search || '');
    const utmSource = (qs.get('utm_source') || '').trim().toLowerCase();
    if (utmSource === 'cgpa-calculator' || isCgpaCalculatorReferrer(doc?.referrer || '')) {
      return {
        source: 'cgpa-calculator',
        ref_uni: (qs.get('ref_uni') || '').trim().toLowerCase(),
      };
    }

    const stored = getCgpaFunnelAttribution(win);
    if (stored && stored.source === 'cgpa-calculator') {
      return {
        source: 'cgpa-calculator',
        ref_uni: String(stored.ref_uni || '').trim().toLowerCase(),
      };
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Compact study-break welcome banner rendered on Two Minutes Break for CGPA Calculator referrals.
 */
export function CgpaWelcomeBanner() {
  const [dismissed, setDismissed] = useState(() => readDismissedFlag());
  const arrival = readCgpaArrivalContext();

  if (dismissed || !arrival) {
    return null;
  }

  const refUni = arrival.ref_uni || '';
  const uniLabel = formatCgpaUniversityLabel(refUni);
  const welcomeText = `Welcome from ${uniLabel ? `${uniLabel} ` : ''}CGPA Calculator — pick a quick game to recharge.`;

  const handleDismiss = () => {
    try {
      window.sessionStorage?.setItem(DISMISS_STORAGE_KEY, '1');
    } catch {
      // Ignore blocked sessionStorage
    }
    trackEvent('cgpa_welcome_dismissed', { ref_uni: refUni });
    setDismissed(true);
  };

  return (
    <aside
      data-testid="cgpa-welcome-banner"
      aria-label="CGPA Calculator break welcome"
      className="rounded-2xl border border-[var(--accent-primary)]/25 bg-[var(--bg-card)] px-4 py-3 shadow-sm flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-xs sm:text-sm text-[var(--ink-primary)]">
        {welcomeText}
      </p>

      <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
        <a
          href="/games/world-cricket-league/"
          data-testid="cgpa-welcome-cta-cricket"
          onClick={() =>
            trackEvent('cgpa_welcome_cta_clicked', {
              game_id: 'world-cricket-league',
              ref_uni: refUni,
            })
          }
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] hover:opacity-90 transition-opacity"
        >
          Play Cricket 3D
        </a>
        <a
          href="/games/reaction-tap/"
          data-testid="cgpa-welcome-cta-reaction"
          onClick={() =>
            trackEvent('cgpa_welcome_cta_clicked', {
              game_id: 'reaction-tap',
              ref_uni: refUni,
            })
          }
          className="inline-flex min-h-[38px] items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--ink-muted)]/50 transition-colors"
        >
          Beat Reaction Tap
        </a>
        <button
          type="button"
          data-testid="cgpa-welcome-dismiss"
          aria-label="Dismiss welcome message"
          onClick={handleDismiss}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] transition-colors"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
