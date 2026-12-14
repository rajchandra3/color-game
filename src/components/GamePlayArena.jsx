import React, { useEffect, useRef } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';

export function GamePlayArena({
  active = false,
  title = '',
  metrics = [],
  headerActions = null,
  controls = null,
  onExit,
  stageClassName = '',
  children,
}) {
  const containerRef = useRef(null);
  const stageRef = useRef(null);
  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;

  // Lock document/body scroll + block touchmove scroll inside active stage
  useEffect(() => {
    if (!active || typeof document === 'undefined') return undefined;

    const htmlStyle = document.documentElement.style;
    const bodyStyle = document.body.style;
    const prevHtmlOverflow = htmlStyle.overflow;
    const prevBodyOverflow = bodyStyle.overflow;
    const prevHtmlOverscroll = htmlStyle.overscrollBehavior;
    const prevBodyOverscroll = bodyStyle.overscrollBehavior;

    htmlStyle.overflow = 'hidden';
    bodyStyle.overflow = 'hidden';
    htmlStyle.overscrollBehavior = 'none';
    bodyStyle.overscrollBehavior = 'none';

    const stageEl = stageRef.current;
    const preventStageScroll = (e) => {
      if (e.cancelable) {
        e.preventDefault();
      }
    };
    if (stageEl) {
      stageEl.addEventListener('touchmove', preventStageScroll, { passive: false });
    }

    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !document.querySelector('[role="dialog"], dialog[open]')) {
        e.preventDefault();
        onExitRef.current?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      htmlStyle.overflow = prevHtmlOverflow;
      bodyStyle.overflow = prevBodyOverflow;
      htmlStyle.overscrollBehavior = prevHtmlOverscroll;
      bodyStyle.overscrollBehavior = prevBodyOverscroll;
      if (stageEl) {
        stageEl.removeEventListener('touchmove', preventStageScroll);
      }
      window.removeEventListener('keydown', onKeyDown);
      if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
        Promise.resolve(document.exitFullscreen()).catch(() => {});
      }
    };
  }, [active]);

  // Notify ResizeObserver / resize listeners when promoting or restoring layout
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const dispatchResize = () => {
      window.dispatchEvent(new Event('resize'));
    };
    if (typeof window.requestAnimationFrame === 'function') {
      const rafId = window.requestAnimationFrame(dispatchResize);
      return () => window.cancelAnimationFrame?.(rafId);
    }
    dispatchResize();
    return undefined;
  }, [active]);

  const canNativeFullscreen = typeof document !== 'undefined' && Boolean(document.fullscreenEnabled);

  const handleNativeFullscreen = () => {
    const el = containerRef.current;
    if (!el || typeof el.requestFullscreen !== 'function') return;
    if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
      Promise.resolve(document.exitFullscreen()).catch(() => {});
      return;
    }
    Promise.resolve(el.requestFullscreen()).catch(() => {});
  };

  return (
    <div
      ref={containerRef}
      data-testid="game-play-arena"
      data-fullscreen={active ? 'true' : 'false'}
      role={active ? 'region' : undefined}
      aria-label={active ? (title ? `${title} Full-Screen Arena` : 'Full-Screen Game Arena') : undefined}
      className={
        active
          ? 'fixed inset-0 z-[60] flex flex-col h-[100dvh] w-screen overflow-hidden overscroll-none bg-paper-bg text-paper-ink dark:bg-graphite-bg dark:text-graphite-ink'
          : 'relative space-y-3'
      }
    >
      {active ? (
        <header
          data-testid="arena-fullscreen-header"
          className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/95 dark:bg-graphite-surface/95 backdrop-blur px-3 py-2 sm:px-5"
        >
          <div className="flex items-center gap-2 min-w-0">
            {title && (
              <h2 className="font-display text-sm sm:text-base font-medium text-paper-ink dark:text-graphite-ink truncate">
                {title}
              </h2>
            )}
            {Array.isArray(metrics) && metrics.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {metrics.map((m, idx) => (
                  <span
                    key={`${m.label}-${idx}`}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-mono text-[11px] sm:text-xs tabular-nums ${
                      m.accent
                        ? 'border-emerald-600/40 bg-emerald-600/10 text-emerald-800 dark:border-emerald-400/40 dark:text-emerald-300'
                        : 'border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card text-paper-ink dark:text-graphite-ink'
                    }`}
                  >
                    <span className="text-paper-muted dark:text-graphite-muted">{m.label}</span>
                    <span className="font-medium">{m.value}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {headerActions}
            {canNativeFullscreen && (
              <button
                type="button"
                onClick={handleNativeFullscreen}
                data-testid="arena-native-fs-btn"
                aria-label="Toggle browser fullscreen"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40"
              >
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onExit?.()}
              data-testid="arena-exit-btn"
              aria-label="Exit full screen"
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-paper-ink dark:bg-graphite-ink px-2.5 sm:px-3 text-xs font-medium text-paper-card dark:text-graphite-bg hover:opacity-90"
            >
              <Minimize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Exit</span>
            </button>
          </div>
        </header>
      ) : null}

      <div
        ref={stageRef}
        data-testid="arena-stage"
        className={
          active
            ? `flex-1 min-h-0 w-full flex items-center justify-center p-2 sm:p-4 touch-none overscroll-none overflow-hidden ${stageClassName}`.trim()
            : stageClassName || undefined
        }
      >
        {children}
      </div>

      {controls ? (
        <div
          data-testid="arena-controls"
          className={
            active ? 'shrink-0 px-3 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))]' : undefined
          }
        >
          {controls}
        </div>
      ) : null}
    </div>
  );
}
