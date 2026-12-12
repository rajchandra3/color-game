import React from 'react';
import { Check, X } from 'lucide-react';
import { getFriendlyColorName } from '../services/colorEngine.js';
import { LumiMascot } from './LumiMascot.jsx';

export function LumiCoach({
  roundNumber = 1,
  result = null,
  onSkip,
  onComplete,
}) {
  const friendlyTarget = result?.revealedAnswer?.rgb
    ? getFriendlyColorName(result.revealedAnswer.rgb)
    : 'that shade';

  let mood = 'wave';
  let title = 'Meet Lumi · Quick Tip 1/2';
  let message =
    'Watch how the Red, Green, and Blue light orbs blend into the crystal, then tap the matching tile!';

  if (roundNumber === 1 && result) {
    if (result.correct) {
      mood = 'cheer';
      title = `Spot on — ${friendlyTarget}!`;
      message = 'Tap Next Round (or press N) for one more quick tip.';
    } else {
      mood = 'oops';
      title = `That one was ${friendlyTarget}`;
      message = 'Bigger orbs mean stronger color! Tap Next Round (or press N) to try another.';
    }
  } else if (roundNumber >= 2 && !result) {
    mood = 'peek';
    title = 'Quick Tip 2/2';
    message =
      'Bigger orbs mean stronger light! Build streaks for bonus multipliers, or tap Hint anytime.';
  } else if (roundNumber >= 2 && result) {
    mood = 'celebrate';
    title = "You've got it!";
    message =
      'Open the ☰ menu (or top bar) anytime for Daily puzzles, Blitz 60s & unlockable 3D Skins.';
  }

  return (
    <aside
      data-testid="lumi-coach"
      data-round={roundNumber}
      aria-label="Lumi live coaching"
      className="flex items-center justify-between gap-3 rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3.5 py-2.5 shadow-sm"
    >
      <div className="flex items-center gap-3 min-w-0">
        <LumiMascot mood={mood} size={48} />
        <div className="min-w-0">
          <div className="text-xs font-bold text-paper-ink dark:text-graphite-ink">{title}</div>
          <p className="text-xs text-paper-muted dark:text-graphite-muted leading-snug">{message}</p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {roundNumber >= 2 && result ? (
          <button
            type="button"
            onClick={onComplete}
            data-testid="lumi-coach-done-btn"
            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Got it!</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onSkip}
            data-testid="lumi-coach-skip-btn"
            aria-label="Dismiss Lumi coaching"
            className="inline-flex min-h-[32px] items-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border px-2.5 py-1 text-[11px] font-semibold text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink"
          >
            <X className="h-3 w-3" aria-hidden="true" />
            <span>Skip</span>
          </button>
        )}
      </div>
    </aside>
  );
}
