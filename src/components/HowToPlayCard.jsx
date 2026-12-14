import React, { useEffect, useState } from 'react';
import { BookOpen, ChevronDown } from 'lucide-react';

function readStoredOpenState(storageKey, defaultOpen) {
  if (!storageKey || typeof window === 'undefined') return Boolean(defaultOpen);
  try {
    const raw = window.localStorage?.getItem(`sb_htp_${storageKey}`);
    if (raw === '0') return false;
    if (raw === '1') return true;
  } catch {
    // Ignore storage errors
  }
  return Boolean(defaultOpen);
}

export function HowToPlayCard({
  storageKey,
  title = 'How to play',
  goal,
  controls = [],
  tips = [],
  defaultOpen = true,
}) {
  const [open, setOpen] = useState(() => readStoredOpenState(storageKey, defaultOpen));

  useEffect(() => {
    setOpen(readStoredOpenState(storageKey, defaultOpen));
  }, [storageKey, defaultOpen]);

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev;
      if (storageKey && typeof window !== 'undefined') {
        try {
          window.localStorage?.setItem(`sb_htp_${storageKey}`, next ? '1' : '0');
        } catch {
          // Ignore storage errors
        }
      }
      return next;
    });
  };

  const normalizedControls = Array.isArray(controls) ? controls.filter(Boolean) : [];
  const normalizedTips = Array.isArray(tips) ? tips.filter(Boolean) : [];
  const panelId = storageKey ? `how-to-play-panel-${storageKey}` : 'how-to-play-panel';

  return (
    <section
      data-testid={storageKey ? `how-to-play-${storageKey}` : 'how-to-play-card'}
      aria-label={title}
      className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card shadow-sm overflow-hidden"
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        data-testid={storageKey ? `how-to-play-toggle-${storageKey}` : 'how-to-play-toggle'}
        onClick={handleToggle}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 sm:px-5 text-left hover:bg-paper-surface/70 dark:hover:bg-graphite-surface/70 transition-colors"
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          <BookOpen className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
          <span className="font-display text-sm sm:text-base font-medium text-paper-ink dark:text-graphite-ink">
            {title}
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-paper-muted dark:text-graphite-muted transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={panelId}
          data-testid={storageKey ? `how-to-play-body-${storageKey}` : 'how-to-play-body'}
          className="border-t border-paper-border dark:border-graphite-border px-4 py-4 sm:px-5 space-y-4 text-[13px] sm:text-sm text-paper-ink dark:text-graphite-ink"
        >
          {goal && (
            <div className="space-y-1">
              <div className="text-xs font-medium text-paper-muted dark:text-graphite-muted">
                Goal
              </div>
              <p className="text-[13px] sm:text-sm leading-relaxed text-pretty break-words text-paper-ink dark:text-graphite-ink">
                {goal}
              </p>
            </div>
          )}

          {normalizedControls.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-paper-muted dark:text-graphite-muted">
                Controls
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {normalizedControls.map((ctrl, idx) => {
                  const isObj = typeof ctrl === 'object' && ctrl !== null;
                  const label = isObj ? ctrl.label : null;
                  const value = isObj ? ctrl.value : String(ctrl);
                  return (
                    <li
                      key={`${label || 'ctrl'}-${idx}`}
                      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3.5 py-2.5 text-[13px] sm:text-xs"
                    >
                      {label ? (
                        <>
                          <span className="font-medium text-paper-ink dark:text-graphite-ink">
                            {label}
                          </span>
                          <span className="font-mono text-paper-muted dark:text-graphite-muted text-left sm:text-right break-words">
                            {value}
                          </span>
                        </>
                      ) : (
                        <span className="text-paper-ink dark:text-graphite-ink break-words">{value}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {normalizedTips.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-paper-muted dark:text-graphite-muted">
                Quick tips
              </div>
              <ul className="space-y-1.5 list-disc pl-4 text-[13px] sm:text-sm leading-relaxed text-paper-muted dark:text-graphite-muted">
                {normalizedTips.map((tip, idx) => (
                  <li key={idx} className="leading-relaxed text-pretty break-words">
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
