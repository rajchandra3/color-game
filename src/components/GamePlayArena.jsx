import React, { useEffect, useRef, useState } from 'react';
import { Minimize2, Music, VolumeX } from 'lucide-react';
import { AD_SLOTS, DESKTOP_BREAKPOINT, mountAdSlot } from '../services/adsManager.js';
import { AdSlot } from './AdSlot.jsx';
import {
  AUDIO_CHANGE_EVENT,
  isMusicMuted,
  startGameplayMusic,
  stopGameplayMusic,
  toggleMusicMuted,
} from '../services/music.js';

export function GamePlayArena({
  active = false,
  title = '',
  metrics = [],
  headerActions = null,
  controls = null,
  onExit,
  stageClassName = '',
  musicPlaying = active,
  musicMood = 'chill',
  children,
}) {
  const containerRef = useRef(null);
  const stageRef = useRef(null);
  const leftAdSlotRef = useRef(null);
  const rightAdSlotRef = useRef(null);
  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;

  const [musicMuted, setMusicMutedState] = useState(() => isMusicMuted());

  useEffect(() => {
    const onAudioChange = () => {
      setMusicMutedState(isMusicMuted());
    };
    window.addEventListener(AUDIO_CHANGE_EVENT, onAudioChange);
    return () => window.removeEventListener(AUDIO_CHANGE_EVENT, onAudioChange);
  }, []);

  useEffect(() => {
    if (active && musicPlaying) {
      startGameplayMusic({ mood: musicMood });
    } else {
      stopGameplayMusic();
    }
    return () => {
      stopGameplayMusic();
    };
  }, [active, musicPlaying, musicMood]);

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

    try {
      window.scrollTo?.(0, 0);
    } catch {
      // Ignore jsdom scrollTo limitations
    }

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

  // Mount desktop-only (>= 1280px) vertical Zen side-rail ads once per DOM node
  useEffect(() => {
    if (!active || typeof window === 'undefined') return undefined;
    const mountZenRails = () => {
      if (window.innerWidth < DESKTOP_BREAKPOINT) return;
      if (leftAdSlotRef.current) {
        mountAdSlot(leftAdSlotRef.current, { trigger: 'zen_arena_enter' });
      }
      if (rightAdSlotRef.current) {
        mountAdSlot(rightAdSlotRef.current, { trigger: 'zen_arena_enter' });
      }
    };
    let rafId;
    if (typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(mountZenRails);
    } else {
      mountZenRails();
    }
    window.addEventListener('resize', mountZenRails);
    return () => {
      if (rafId !== undefined) {
        window.cancelAnimationFrame?.(rafId);
      }
      window.removeEventListener('resize', mountZenRails);
    };
  }, [active]);

  const visibleMetrics = Array.isArray(metrics) ? metrics.slice(0, 2) : [];

  return (
    <div
      ref={containerRef}
      data-testid="game-play-arena"
      data-fullscreen={active ? 'true' : 'false'}
      role={active ? 'region' : undefined}
      aria-label={active ? (title ? `${title} Full-Screen Arena` : 'Full-Screen Game Arena') : undefined}
      className={
        active
          ? 'fixed inset-0 !m-0 z-[60] flex flex-col h-[100dvh] w-screen overflow-hidden overscroll-none bg-paper-bg text-paper-ink dark:bg-graphite-bg dark:text-graphite-ink'
          : 'relative space-y-3'
      }
    >
      {active ? (
        <header
          data-testid="arena-fullscreen-header"
          className="shrink-0 h-11 px-3 sm:px-5 flex items-center justify-between gap-2 flex-nowrap border-b border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface"
        >
          <div className="flex items-center gap-2 min-w-0 flex-nowrap overflow-hidden">
            {title && (
              <h2 className="hidden sm:inline font-display text-sm font-medium text-paper-ink dark:text-graphite-ink truncate">
                {title}
              </h2>
            )}
            {visibleMetrics.length > 0 && (
              <div
                data-testid="arena-metrics"
                className="min-w-0 flex items-center gap-1.5 flex-nowrap overflow-hidden"
              >
                {visibleMetrics.map((m, idx) => (
                  <span
                    key={`${m.label}-${idx}`}
                    className={`inline-flex items-center gap-1 min-w-0 whitespace-nowrap rounded-lg border px-2 py-0.5 font-mono text-[11px] sm:text-xs tabular-nums ${
                      m.accent
                        ? 'border-emerald-600/40 bg-emerald-600/10 text-emerald-800 dark:border-emerald-400/40 dark:text-emerald-300'
                        : 'border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card text-paper-ink dark:text-graphite-ink'
                    }`}
                  >
                    <span className="text-paper-muted dark:text-graphite-muted truncate">{m.label}</span>
                    <span className="font-medium shrink-0">{m.value}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0 flex-nowrap">
            {headerActions}
            <button
              type="button"
              onClick={() => setMusicMutedState(toggleMusicMuted())}
              data-testid="arena-music-btn"
              aria-pressed={!musicMuted}
              aria-label={musicMuted ? 'Unmute background music' : 'Mute background music'}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                musicMuted
                  ? 'border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card text-paper-muted dark:text-graphite-muted'
                  : 'border-emerald-600/40 bg-emerald-600/10 text-emerald-800 dark:border-emerald-400/40 dark:text-emerald-300'
              }`}
            >
              {musicMuted ? (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Music className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onExit?.()}
              data-testid="arena-exit-btn"
              aria-label="Exit full screen"
              className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-lg bg-paper-ink dark:bg-graphite-ink px-2.5 sm:px-3 text-xs font-medium text-paper-card dark:text-graphite-bg hover:opacity-90"
            >
              <Minimize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Exit</span>
            </button>
          </div>
        </header>
      ) : null}

      <div
        data-testid="arena-body"
        className={active ? 'flex-1 min-h-0 w-full flex items-stretch overflow-hidden' : 'space-y-3'}
      >
        <aside
          data-testid="arena-left-ad-rail"
          aria-label="Advertisement"
          aria-hidden={!active}
          className={
            active
              ? 'sb-zen-ad-rail hidden xl:flex w-[224px] min-[1440px]:w-[324px] shrink-0 flex-col items-center justify-center px-3 py-3 overflow-hidden'
              : 'hidden'
          }
        >
          <AdSlot
            slotRef={leftAdSlotRef}
            testId="zen-left-ad-slot"
            managed="zen"
            load="zen"
            location="zen-arena-left"
            slot={AD_SLOTS.desktopRail}
            minWidth={DESKTOP_BREAKPOINT}
            format="vertical"
            variant="zen-rail"
            title="Zen Left Rail"
            sizeLabel="300×600 Half Page"
          />
        </aside>

        <div
          data-testid="arena-center"
          className={active ? 'flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden' : 'space-y-3'}
        >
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

        <aside
          data-testid="arena-right-ad-rail"
          aria-label="Advertisement"
          aria-hidden={!active}
          className={
            active
              ? 'sb-zen-ad-rail hidden xl:flex w-[224px] min-[1440px]:w-[324px] shrink-0 flex-col items-center justify-center px-3 py-3 overflow-hidden'
              : 'hidden'
          }
        >
          <AdSlot
            slotRef={rightAdSlotRef}
            testId="zen-right-ad-slot"
            managed="zen"
            load="zen"
            location="zen-arena-right"
            slot={AD_SLOTS.desktopRail}
            minWidth={DESKTOP_BREAKPOINT}
            format="vertical"
            variant="zen-rail"
            title="Zen Right Rail"
            sizeLabel="300×600 Half Page"
          />
        </aside>
      </div>
    </div>
  );
}
