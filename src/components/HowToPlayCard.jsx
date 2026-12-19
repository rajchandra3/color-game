import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUp,
  BookOpen,
  ChevronDown,
  Gamepad2,
  Keyboard,
  MousePointerClick,
  Pause,
  Undo2,
} from 'lucide-react';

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

function resolveControlIcon(label, value) {
  const text = `${label || ''} ${value || ''}`.toLowerCase();
  if (/pause|restart|resume|escape|esc/.test(text)) return Pause;
  if (/jump|hop|drop|loft|space/.test(text)) return ArrowUp;
  if (/undo|back|clear/.test(text)) return Undo2;
  if (/lane|steer|move|tilt|swipe|arrow|wasd|direction|aim/.test(text)) return ArrowLeftRight;
  if (/type|word|letter|keyboard|enter|guess/.test(text)) return Keyboard;
  if (/tap|click|flip|pick|select|place|bat|swing|shot|touch|drag/.test(text)) return MousePointerClick;
  return Gamepad2;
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
      className="gh-card overflow-hidden"
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        data-testid={storageKey ? `how-to-play-toggle-${storageKey}` : 'how-to-play-toggle'}
        onClick={handleToggle}
        className="w-full flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5 text-left hover:bg-paper-surface/65 dark:hover:bg-graphite-surface/65 transition-colors"
      >
        <span className="inline-flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#72C9EC]/25 dark:bg-[#72C9EC]/15 text-[#182B49] dark:text-[#72C9EC]">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-display text-base sm:text-lg font-semibold text-paper-ink dark:text-graphite-ink">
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
              <div className="text-[11px] font-semibold uppercase tracking-wider text-paper-muted dark:text-graphite-muted">
                Goal
              </div>
              <p className="text-[13px] sm:text-sm leading-relaxed text-pretty break-words text-paper-ink dark:text-graphite-ink">
                {goal}
              </p>
            </div>
          )}

          {normalizedControls.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-paper-muted dark:text-graphite-muted">
                Controls
              </div>
              <div className="gh-tint-blue rounded-2xl border p-2.5 sm:p-3">
                <ul
                  data-testid="how-to-play-control-cards"
                  className={`grid gap-2.5 ${
                    normalizedControls.length >= 3
                      ? 'grid-cols-2 sm:grid-cols-3'
                      : 'grid-cols-1 sm:grid-cols-2'
                  }`}
                >
                  {normalizedControls.map((ctrl, idx) => {
                    const isObj = typeof ctrl === 'object' && ctrl !== null;
                    const label = isObj ? ctrl.label : null;
                    const value = isObj ? ctrl.value : String(ctrl);
                    const IconComp = (isObj && ctrl.icon) || resolveControlIcon(label, value);
                    return (
                      <li
                        key={`${label || 'ctrl'}-${idx}`}
                        data-testid="how-to-play-control-card"
                        className="flex flex-col items-center text-center gap-1.5 rounded-xl border border-paper-border/80 dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3 py-3 shadow-sm"
                      >
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFC943] text-[#182B49] shadow-sm">
                          <IconComp className="h-4 w-4" aria-hidden="true" />
                        </span>
                        {label ? (
                          <>
                            <span className="text-xs sm:text-[13px] font-semibold leading-snug text-paper-ink dark:text-graphite-ink">
                              {label}
                            </span>
                            <span className="text-[11px] sm:text-xs leading-snug text-paper-muted dark:text-graphite-muted break-words">
                              {value}
                            </span>
                          </>
                        ) : (
                          <span className="text-xs leading-snug text-paper-ink dark:text-graphite-ink break-words">
                            {value}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          )}

          {normalizedTips.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-paper-muted dark:text-graphite-muted">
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
