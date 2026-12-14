import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Eye, Gift, HelpCircle, Layers, Minimize2, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { trackEvent } from '../services/analytics.js';
import { DIFFICULTIES } from '../services/colorEngine.js';
import { readLocalVault } from '../services/rewardsVault.js';

const FOCUS_MODES = [
  { key: 'classic', label: 'Classic', href: '/color-tile/?focus=1' },
  { key: 'daily', label: 'Daily', href: '/daily/?focus=1' },
  { key: 'blitz', label: 'Blitz', href: '/blitz/?focus=1' },
];

export function FocusArenaOverlay({
  open = false,
  activeMode = 'classic',
  difficulty,
  onDifficultyChange,
  score = 0,
  streak = 0,
  multiplier = '1.0',
  timeLeft = null,
  viewMode,
  onToggleViewMode,
  muted = false,
  onToggleMute,
  hintUsed = false,
  canHint = false,
  onHint,
  onOpenVault,
  onExit,
  bottomBar = null,
  children,
}) {
  const containerRef = useRef(null);
  const enteredAtRef = useRef(null);
  const [vault, setVault] = useState(() => readLocalVault());

  useEffect(() => {
    const onVaultChange = (e) => {
      if (e?.detail) setVault(e.detail);
    };
    window.addEventListener('ct-vault-change', onVaultChange);
    return () => window.removeEventListener('ct-vault-change', onVaultChange);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    enteredAtRef.current = Date.now();
    trackEvent('focus_mode_entered', { mode: activeMode });

    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverscroll = document.documentElement.style.overscrollBehavior;
    const prevBodyOverscroll = document.body.style.overscrollBehavior;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overscrollBehavior = 'none';
    document.body.style.overscrollBehavior = 'none';

    const el = containerRef.current;
    if (el && typeof el.requestFullscreen === 'function' && !document.fullscreenElement) {
      el.requestFullscreen().catch(() => {});
    }

    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !document.querySelector('[role="dialog"], dialog[open]')) {
        e.preventDefault();
        onExit?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overscrollBehavior = prevHtmlOverscroll;
      document.body.style.overscrollBehavior = prevBodyOverscroll;
      window.removeEventListener('keydown', onKeyDown);
      if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
        document.exitFullscreen().catch(() => {});
      }
      if (enteredAtRef.current) {
        const durationSec = Math.max(1, Math.round((Date.now() - enteredAtRef.current) / 1000));
        trackEvent('focus_mode_exited', { mode: activeMode, duration_sec: durationSec });
      }
    };
  }, [open, activeMode]);

  if (!open) return null;

  const overlayMarkup = (
    <div
      ref={containerRef}
      data-testid="focus-arena-overlay"
      role="region"
      aria-label="Full-screen Focus Arena"
      className="fixed inset-0 z-[60] flex flex-col h-dvh w-screen bg-paper-bg text-paper-ink dark:bg-graphite-bg dark:text-graphite-ink overflow-hidden overscroll-none"
    >
      {/* Compact 2-Row Mobile / Single-Row Desktop HUD */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/90 dark:bg-graphite-surface/90 backdrop-blur px-2.5 py-2 sm:px-5">
        <div className="order-1 flex items-center gap-2 min-w-0">
          <div
            className="inline-flex shrink-0 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-0.5"
            role="navigation"
            aria-label="Focus mode switcher"
          >
            {FOCUS_MODES.map((m) => {
              const active = m.key === activeMode;
              return (
                <a
                  key={m.key}
                  href={m.href}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    if (!active) {
                      trackEvent('mode_switched', {
                        from_mode: activeMode,
                        to_mode: m.key,
                        via: 'focus_hud',
                      });
                    }
                  }}
                  className={`whitespace-nowrap rounded-lg px-2 sm:px-2.5 py-1 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg'
                      : 'text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink'
                  }`}
                >
                  {m.label}
                </a>
              );
            })}
          </div>

          {activeMode === 'classic' && difficulty && onDifficultyChange && (
            <div className="hidden sm:flex items-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-0.5">
              {[...Object.values(DIFFICULTIES), { key: 'flow', label: 'Flow' }].map((d) => (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => onDifficultyChange(d.key)}
                  className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    difficulty === d.key
                      ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg'
                      : 'text-paper-muted dark:text-graphite-muted'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Exit button: top-right on mobile row 1, far-right on desktop */}
        <button
          type="button"
          onClick={onExit}
          data-testid="exit-focus-mode-btn"
          aria-label="Exit Focus Mode"
          className="order-2 sm:order-3 shrink-0 whitespace-nowrap inline-flex h-8 items-center gap-1 rounded-lg bg-paper-ink dark:bg-graphite-ink px-2.5 sm:px-3 text-xs font-semibold text-paper-card dark:text-graphite-bg"
        >
          <Minimize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Exit</span>
        </button>

        {/* Row 2 on <sm: Metrics left + Compact Quick Tools right (always 2 rows max) */}
        <div
          data-testid="focus-hud-row-2"
          className="order-3 sm:order-2 w-full sm:w-auto sm:ml-auto flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2"
        >
          <div className="flex items-center gap-1 min-w-0">
            {timeLeft !== null && (
              <span className="whitespace-nowrap shrink-0 rounded-lg border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-2 py-1 font-mono text-[11px] sm:text-xs font-semibold tabular-nums">
                {timeLeft}s
              </span>
            )}
            <span className="whitespace-nowrap shrink-0 rounded-lg border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-2 py-1 font-mono text-[11px] sm:text-xs font-semibold tabular-nums">
              {score} pts
            </span>
            <span className="whitespace-nowrap shrink-0 rounded-lg border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-2 py-1 font-mono text-[11px] sm:text-xs font-medium tabular-nums">
              {streak} · {multiplier}x
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('ct-open-onboarding'))}
              data-testid="focus-guide-btn"
              aria-label="Open Lumi Guide"
              className="whitespace-nowrap shrink-0 inline-flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card"
            >
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => (onOpenVault ? onOpenVault() : window.dispatchEvent(new CustomEvent('ct-open-vault')))}
              data-testid="focus-vault-btn"
              aria-label="Open Power-Up Vault"
              className="whitespace-nowrap shrink-0 inline-flex h-7 sm:h-8 items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2 text-[11px] sm:text-xs font-semibold text-amber-700 dark:text-amber-300"
            >
              <Gift className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="font-mono tabular-nums">
                {(vault.hints || 0) + (vault.shields || 0) + (vault.boosters || 0)}
              </span>
            </button>

            {canHint && (
              <button
                type="button"
                disabled={hintUsed}
                onClick={onHint}
                aria-label={hintUsed ? '50/50 Hint Used' : 'Use 50/50 Hint'}
                className="whitespace-nowrap shrink-0 inline-flex h-7 sm:h-8 items-center gap-1 rounded-lg border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-2 text-xs font-semibold disabled:opacity-45"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">{hintUsed ? 'Used' : 'Hint'}</span>
              </button>
            )}

            {onToggleViewMode && (
              <button
                type="button"
                onClick={onToggleViewMode}
                aria-label="Toggle 3D or 2D mode"
                className="whitespace-nowrap shrink-0 inline-flex h-7 sm:h-8 items-center gap-1 rounded-lg border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-2 text-xs font-medium"
              >
                {viewMode === '3d' ? <Layers className="h-3.5 w-3.5 shrink-0" /> : <Eye className="h-3.5 w-3.5 shrink-0" />}
                <span className="hidden md:inline">{viewMode === '3d' ? '2D' : '3D'}</span>
              </button>
            )}

            {onToggleMute && (
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Unmute' : 'Mute'}
                className="whitespace-nowrap shrink-0 inline-flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card"
              >
                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Full-bleed responsive stage */}
      <main className="flex-1 min-h-0 flex flex-col p-3 sm:p-5 overflow-y-auto overscroll-none">
        <div className="mx-auto flex w-full max-w-[1100px] flex-1 min-h-0 flex-col justify-between gap-3 touch-none">
          {children}
          {bottomBar && (
            <div className="shrink-0 rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card/95 dark:bg-graphite-card/95 backdrop-blur px-4 py-3">
              {bottomBar}
            </div>
          )}
        </div>
      </main>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(overlayMarkup, document.body);
  }
  return overlayMarkup;
}
