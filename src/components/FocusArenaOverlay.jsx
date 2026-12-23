import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Eye,
  Gift,
  HelpCircle,
  Layers,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Music,
  Play,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getGameById } from '../config/gamesCatalog.js';
import { GameIdentityMark, getGameIdentitySpec } from './GameIdentityMark.jsx';
import { trackEvent } from '../services/analytics.js';
import { DIFFICULTIES } from '../services/colorEngine.js';
import {
  AUDIO_CHANGE_EVENT,
  isMusicMuted,
  startGameplayMusic,
  stopGameplayMusic,
  toggleMusicMuted,
} from '../services/music.js';
import { readLocalVault } from '../services/rewardsVault.js';

const FOCUS_MODES = [
  { key: 'classic', label: 'Classic', href: '/color-tile/?focus=1' },
  { key: 'daily', label: 'Daily', href: '/daily/?focus=1' },
  { key: 'blitz', label: 'Blitz', href: '/blitz/?focus=1' },
];

export function FocusArenaOverlay({
  open = false,
  chromeless = false,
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
  onPause = null,
  onEndGame,
  onExit,
  bottomBar = null,
  topBar = null,
  hudOverlay = null,
  lifecycleOverlay = null,
  autoNext = false,
  onToggleAutoNext,
  isNewBest = false,
  children,
}) {
  const containerRef = useRef(null);
  const moreRef = useRef(null);
  const enteredAtRef = useRef(null);
  const onPauseRef = useRef(onPause);
  onPauseRef.current = onPause;
  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;
  const [vault, setVault] = useState(() => readLocalVault());
  const [moreOpen, setMoreOpen] = useState(false);
  const [musicMuted, setMusicMutedState] = useState(() => isMusicMuted());

  useEffect(() => {
    const onVaultChange = (e) => {
      if (e?.detail) setVault(e.detail);
    };
    const onAudioChange = () => {
      setMusicMutedState(isMusicMuted());
    };
    window.addEventListener('ct-vault-change', onVaultChange);
    window.addEventListener(AUDIO_CHANGE_EVENT, onAudioChange);
    return () => {
      window.removeEventListener('ct-vault-change', onVaultChange);
      window.removeEventListener(AUDIO_CHANGE_EVENT, onAudioChange);
    };
  }, []);

  useEffect(() => {
    if (!open) {
      stopGameplayMusic();
      setMoreOpen(false);
      return undefined;
    }
    startGameplayMusic({ mood: 'focus' });
    return () => {
      stopGameplayMusic();
    };
  }, [open]);

  useEffect(() => {
    if (!moreOpen) return undefined;
    const onPointerDown = (e) => {
      if (moreRef.current && !moreRef.current.contains(e.target)) {
        setMoreOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [moreOpen]);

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
      if (e.key === 'Escape') {
        if (moreOpen) {
          e.preventDefault();
          setMoreOpen(false);
          return;
        }
        if (!document.querySelector('[role="dialog"], dialog[open]')) {
          e.preventDefault();
          if (chromeless && typeof onPauseRef.current === 'function') {
            onPauseRef.current();
            return;
          }
          onExitRef.current?.();
        }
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
  }, [open, activeMode, moreOpen]);

  if (!open) return null;

  const overlayMarkup = chromeless ? (
    <div
      ref={containerRef}
      data-testid="focus-arena-overlay"
      data-chromeless="true"
      role="region"
      aria-label="Full-screen Focus Arena"
      className="fixed inset-0 !m-0 z-[60] flex flex-col h-[100dvh] w-[100dvw] bg-[#f7f7f7] text-paper-ink dark:bg-[#161616] dark:text-graphite-ink overflow-hidden overscroll-none"
    >
      {hudOverlay}
      <div data-testid="focus-arena-body" className="relative flex-1 min-h-0 w-full flex items-stretch overflow-hidden">
        <main className="flex-1 min-w-0 min-h-0 flex flex-col pt-[calc(max(0.75rem,env(safe-area-inset-top))+4.25rem)] px-2.5 sm:px-5 pb-0 overflow-y-auto overscroll-none">
          <div
            data-testid="focus-stage-container"
            className="mx-auto flex w-full max-w-[1100px] min-h-full flex-1 flex-col justify-between gap-2 sm:gap-3 touch-pan-y"
          >
            {topBar}
            <div className="w-full flex-1 min-h-0 flex flex-col">{children}</div>
            {bottomBar && (
              <div
                data-testid="focus-bottom-bar"
                className="relative z-20 shrink-0 rounded-t-2xl sm:rounded-2xl border-t sm:border border-paper-border/85 dark:border-[#2E2E2E] bg-white/90 dark:bg-[#1E1E1E]/90 backdrop-blur-md px-3 py-2.5 mb-0 sm:mb-[max(0.75rem,env(safe-area-inset-bottom))] pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:px-4 sm:py-3"
              >
                {bottomBar}
              </div>
            )}
          </div>
        </main>
        {lifecycleOverlay}
      </div>
    </div>
  ) : (
    <div
      ref={containerRef}
      data-testid="focus-arena-overlay"
      role="region"
      aria-label="Full-screen Focus Arena"
      className="fixed inset-0 !m-0 z-[60] flex flex-col h-[100dvh] w-[100dvw] bg-[#f7f7f7] text-paper-ink dark:bg-[#161616] dark:text-graphite-ink sm:bg-paper-bg sm:dark:bg-graphite-bg overflow-hidden overscroll-none"
    >
      {/* Minimalist Focus HUD */}
      <header className="absolute inset-x-0 top-0 z-30 pointer-events-none flex items-center justify-between gap-1 sm:gap-1.5 flex-nowrap pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))] pt-[max(0.5rem,env(safe-area-inset-top))] pb-1.5 sm:relative sm:pointer-events-auto sm:flex-wrap sm:border-b sm:border-paper-border sm:dark:border-graphite-border sm:bg-paper-surface sm:dark:bg-graphite-surface sm:px-5 sm:py-2">
        <div className="order-1 hidden sm:flex items-center gap-2 min-w-0">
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
        </div>

        {/* Exit & optional End buttons: floating top-right pills on mobile, far-right buttons on desktop */}
        <div className="order-2 sm:order-3 pointer-events-auto flex items-center gap-1 sm:gap-1.5 shrink-0">
          {onEndGame && (
            <button
              type="button"
              onClick={onEndGame}
              data-testid="focus-end-game-btn"
              aria-label="End game"
              className="sb-touch-hit shrink-0 whitespace-nowrap inline-flex h-8 w-8 sm:w-auto items-center justify-center gap-1 rounded-full sm:rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-white/80 dark:bg-[#222222]/85 backdrop-blur-md shadow-sm sm:bg-paper-card sm:dark:bg-graphite-card sm:backdrop-blur-none sm:shadow-none px-0 sm:px-2.5 text-xs font-semibold text-paper-ink dark:text-graphite-ink"
            >
              <Square className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">End</span>
            </button>
          )}
          <button
            type="button"
            onClick={onExit}
            data-testid="exit-focus-mode-btn"
            aria-label="Exit Focus Mode"
            className="sb-touch-hit shrink-0 whitespace-nowrap inline-flex h-8 w-8 sm:w-auto items-center justify-center gap-1 rounded-full sm:rounded-lg bg-paper-ink/85 dark:bg-graphite-ink/85 backdrop-blur-md shadow-sm sm:bg-paper-ink sm:dark:bg-graphite-ink sm:backdrop-blur-none sm:shadow-none px-0 sm:px-3 text-xs font-semibold text-paper-card dark:text-graphite-bg"
          >
            <Minimize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Exit</span>
          </button>
        </div>

        {/* Single-row floating translucent metrics & controls on <sm, inline desktop row on >=sm */}
        <div
          data-testid="focus-hud-row-2"
          className="order-1 sm:order-2 flex-1 sm:flex-none sm:w-auto sm:ml-auto min-w-0 pointer-events-auto flex items-center justify-between sm:justify-end gap-1 sm:gap-2"
        >
          <div className="flex items-center gap-1 min-w-0">
            {timeLeft !== null && (
              <span className="whitespace-nowrap shrink-0 rounded-full sm:rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-white/80 dark:bg-[#222222]/85 backdrop-blur-md shadow-sm sm:bg-paper-card sm:dark:bg-graphite-card sm:backdrop-blur-none sm:shadow-none px-2 py-1 font-mono text-[11px] sm:text-xs font-semibold tabular-nums">
                {timeLeft}s
              </span>
            )}
            <span className="whitespace-nowrap shrink-0 rounded-full sm:rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-white/80 dark:bg-[#222222]/85 backdrop-blur-md shadow-sm sm:bg-paper-card sm:dark:bg-graphite-card sm:backdrop-blur-none sm:shadow-none px-2 py-1 font-mono text-[11px] sm:text-xs font-semibold tabular-nums">
              {score} pts
            </span>
            <span className="whitespace-nowrap shrink-0 rounded-full sm:rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-white/80 dark:bg-[#222222]/85 backdrop-blur-md shadow-sm sm:bg-paper-card sm:dark:bg-graphite-card sm:backdrop-blur-none sm:shadow-none px-2 py-1 font-mono text-[11px] sm:text-xs font-medium tabular-nums">
              {streak} · {multiplier}x
            </span>
            {isNewBest && (
              <span
                data-testid="new-best-pill"
                className="whitespace-nowrap shrink-0 rounded-full bg-amber-500/15 border border-amber-500/40 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300"
              >
                New best
              </span>
            )}
            {activeMode === 'classic' && streak >= 3 && (
              <span
                data-testid="fever-meter"
                className="hidden sm:inline-flex whitespace-nowrap shrink-0 rounded-full border border-amber-500/50 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300"
              >
                Fever x{multiplier}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0 relative" ref={moreRef}>
            <button
              type="button"
              onClick={() => setMusicMutedState(toggleMusicMuted())}
              data-testid="focus-music-btn"
              aria-pressed={!musicMuted}
              aria-label={musicMuted ? 'Unmute background music' : 'Mute background music'}
              className={`sb-touch-hit whitespace-nowrap shrink-0 inline-flex h-8 w-8 items-center justify-center rounded-full sm:rounded-lg border transition-colors backdrop-blur-md shadow-sm sm:backdrop-blur-none sm:shadow-none ${
                musicMuted
                  ? 'border-paper-border/80 dark:border-graphite-border/80 bg-white/80 dark:bg-[#222222]/85 sm:bg-paper-card sm:dark:bg-graphite-card text-paper-muted dark:text-graphite-muted'
                  : 'border-emerald-600/40 bg-emerald-600/15 sm:bg-emerald-600/10 text-emerald-800 dark:border-emerald-400/40 dark:text-emerald-300'
              }`}
            >
              {musicMuted ? (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Music className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            {canHint && !hintUsed && !bottomBar && (
              <button
                type="button"
                onClick={onHint}
                data-testid="focus-header-hint-btn"
                aria-label="Use 50/50 Hint"
                className="sb-touch-hit whitespace-nowrap shrink-0 inline-flex h-8 w-8 sm:w-auto items-center justify-center gap-1 rounded-full sm:rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-white/80 dark:bg-[#222222]/85 backdrop-blur-md shadow-sm sm:bg-paper-card sm:dark:bg-graphite-card sm:backdrop-blur-none sm:shadow-none px-0 sm:px-2 text-xs font-semibold"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Hint</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMoreOpen((prev) => !prev)}
              data-testid="focus-more-btn"
              aria-expanded={moreOpen}
              aria-haspopup="menu"
              aria-label="More Focus tools"
              className="sb-touch-hit whitespace-nowrap shrink-0 inline-flex h-8 w-8 sm:w-auto items-center justify-center gap-1 rounded-full sm:rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-white/80 dark:bg-[#222222]/85 backdrop-blur-md shadow-sm sm:bg-paper-card sm:dark:bg-graphite-card sm:backdrop-blur-none sm:shadow-none px-0 sm:px-2 text-xs font-medium text-paper-ink dark:text-graphite-ink"
            >
              <MoreHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">More</span>
            </button>

            {moreOpen && (
              <div
                role="menu"
                data-testid="focus-more-menu"
                aria-label="Focus arena options"
                className="absolute right-0 top-full mt-1.5 w-60 rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-2.5 shadow-lg space-y-2 z-50"
              >
                <div className="sm:hidden space-y-1">
                  <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted px-1">
                    Mode
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {FOCUS_MODES.map((m) => {
                      const active = m.key === activeMode;
                      return (
                        <a
                          key={m.key}
                          href={m.href}
                          className={`whitespace-nowrap text-center rounded-lg px-1.5 py-1 text-[11px] font-medium ${
                            active
                              ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg'
                              : 'bg-paper-surface dark:bg-graphite-surface text-paper-muted dark:text-graphite-muted'
                          }`}
                        >
                          {m.label}
                        </a>
                      );
                    })}
                  </div>
                </div>
                {activeMode === 'classic' && difficulty && onDifficultyChange && (
                  <div className="space-y-1">
                    <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted px-1">
                      Difficulty
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {[...Object.values(DIFFICULTIES), { key: 'flow', label: 'Flow' }].map((d) => (
                        <button
                          key={d.key}
                          type="button"
                          onClick={() => {
                            onDifficultyChange(d.key);
                            setMoreOpen(false);
                          }}
                          className={`whitespace-nowrap rounded-lg px-1.5 py-1 text-[11px] font-medium ${
                            difficulty === d.key
                              ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg'
                              : 'bg-paper-surface dark:bg-graphite-surface text-paper-muted dark:text-graphite-muted'
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {activeMode === 'classic' && typeof onToggleAutoNext === 'function' && (
                  <button
                    type="button"
                    data-testid="focus-auto-next-toggle"
                    aria-pressed={autoNext}
                    onClick={() => onToggleAutoNext()}
                    className={`w-full inline-flex h-8 items-center justify-between rounded-lg border px-2 text-xs font-medium ${
                      autoNext
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-muted dark:text-graphite-muted'
                    }`}
                  >
                    <span>Auto-Next (0.95s)</span>
                    <span className="font-mono text-[11px]">{autoNext ? 'On' : 'Off'}</span>
                  </button>
                )}

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      window.dispatchEvent(new CustomEvent('ct-open-onboarding'));
                    }}
                    data-testid="focus-guide-btn"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2 text-xs font-medium"
                  >
                    <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Guide</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      if (onOpenVault) onOpenVault();
                      else window.dispatchEvent(new CustomEvent('ct-open-vault'));
                    }}
                    data-testid="focus-vault-btn"
                    className="inline-flex h-8 items-center justify-between gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2 text-xs font-medium text-amber-700 dark:text-amber-300"
                  >
                    <span className="inline-flex items-center gap-1">
                      <Gift className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Vault</span>
                    </span>
                    <span className="font-mono tabular-nums">
                      {(vault.hints || 0) + (vault.shields || 0) + (vault.boosters || 0)}
                    </span>
                  </button>

                  {onToggleViewMode && (
                    <button
                      type="button"
                      onClick={() => {
                        onToggleViewMode();
                        setMoreOpen(false);
                      }}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2 text-xs font-medium"
                    >
                      {viewMode === '3d' ? (
                        <Layers className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <Eye className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>{viewMode === '3d' ? '2D Lite' : '3D Studio'}</span>
                    </button>
                  )}

                  {onToggleMute && (
                    <button
                      type="button"
                      onClick={() => {
                        onToggleMute();
                        setMoreOpen(false);
                      }}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2 text-xs font-medium"
                    >
                      {muted ? (
                        <VolumeX className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>{muted ? 'SFX Off' : 'SFX On'}</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Full-bleed responsive stage (100% ad-free while active) */}
      <div data-testid="focus-arena-body" className="flex-1 min-h-0 w-full flex items-stretch overflow-hidden">
        <main className="flex-1 min-w-0 min-h-0 flex flex-col pt-[calc(env(safe-area-inset-top)+3.25rem)] px-0 pb-0 sm:p-5 overflow-y-auto overscroll-none">
          <div
            data-testid="focus-stage-container"
            className="mx-auto flex w-full max-w-[1100px] min-h-full flex-1 flex-col justify-between gap-0 sm:gap-3 touch-pan-y"
          >
            {topBar}
            <div className="w-full flex-1 flex flex-col">{children}</div>
            {bottomBar && (
              <div
                data-testid="focus-bottom-bar"
                className="relative z-20 shrink-0 rounded-none border-t border-paper-border/80 dark:border-graphite-border/80 bg-white/85 dark:bg-[#1e1e1e]/85 backdrop-blur-md px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:rounded-2xl sm:border sm:bg-paper-card sm:dark:bg-graphite-card sm:backdrop-blur-none sm:px-4 sm:py-3"
              >
                {bottomBar}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(overlayMarkup, document.body);
  }
  return overlayMarkup;
}

export function FocusInlineGate({
  paused = false,
  gameId = 'color-tile',
  previewSrc = '',
  title = 'Color Tile 3D',
  onStart,
  onResume,
  onEndGame,
}) {
  const catalogGame = gameId ? getGameById(gameId) : null;
  const artworkSrc = previewSrc || catalogGame?.iconSrc || '';

  return (
    <div
      data-testid={paused ? 'focus-paused-overlay' : 'focus-inline-gate'}
      role="region"
      aria-label={paused ? 'Game paused' : 'Full screen required'}
      className="absolute inset-0 z-10 flex items-center justify-center overflow-hidden rounded-[20px] border border-paper-border dark:border-graphite-border bg-[#182B49] p-4"
    >
      {artworkSrc && (
        <>
          <img
            src={artworkSrc}
            alt=""
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 h-full w-full object-cover scale-105 opacity-100"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#182B49]/15 via-[#182B49]/25 to-[#182B49]/55"
          />
        </>
      )}

      {!paused && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-3 z-20 inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#182B49]/65 text-white/95 backdrop-blur-sm border border-white/20"
        >
          <Maximize2 className="h-4 w-4" aria-hidden="true" />
        </span>
      )}

      {paused ? (
        <div className="gh-card relative z-10 w-full max-w-[340px] p-5 text-center space-y-3.5">
          <div className="flex justify-center">
            <GameIdentityMark gameId={gameId || 'color-tile'} variant="mark" size={40} />
          </div>
          <div className="space-y-1">
            <div className="font-display text-lg sm:text-xl font-semibold text-paper-ink dark:text-graphite-ink">
              Game paused
            </div>
            <p className="text-xs leading-relaxed text-paper-muted dark:text-graphite-muted">
              Resume to continue, or end this game.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-0.5">
            <button
              type="button"
              data-testid="focus-resume-btn"
              onClick={() => (onResume ? onResume() : onStart?.())}
              className="gh-btn-primary min-h-[42px] px-5 py-2 text-sm"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>Resume</span>
            </button>
            {onEndGame && (
              <button
                type="button"
                data-testid="focus-inline-end-btn"
                onClick={() => onEndGame()}
                className="gh-btn-secondary min-h-[42px] px-4 py-2 text-xs"
              >
                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                <span>End Game</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="relative z-10 flex flex-col items-center justify-center gap-2.5 text-center px-4 py-5">
          <div aria-hidden="true" className="pointer-events-none flex flex-col items-center">
            <span className="inline-flex items-center rounded-full border border-white/20 bg-[#080F27]/75 px-3 py-0.5 text-[11px] font-bold tracking-wide text-[#FFE680] backdrop-blur-sm">
              {getGameIdentitySpec(gameId || 'color-tile').tagline}
            </span>
          </div>
          <button
            type="button"
            data-testid="focus-start-fullscreen-btn"
            onClick={() => onStart?.()}
            className="gh-btn-primary min-h-[50px] px-8 py-3 text-base tracking-tight shadow-[0_4px_16px_rgba(245,174,15,0.38),0_2px_0_#D99B16]"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>Play Now</span>
          </button>
        </div>
      )}
    </div>
  );
}
