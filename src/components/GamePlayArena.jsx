import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, Music, Pause, Play, Square, VolumeX } from 'lucide-react';
import { GameIdentityMark, getGameIdentitySpec } from './GameIdentityMark.jsx';
import { getGameById } from '../config/gamesCatalog.js';
import {
  AUDIO_CHANGE_EVENT,
  isMusicMuted,
  startGameplayMusic,
  stopGameplayMusic,
  toggleMusicMuted,
} from '../services/music.js';

export function GamePlayArena({
  active = false,
  requireFullscreen = false,
  paused = false,
  ended = false,
  overlayControls = false,
  edgeToEdge = false,
  hideFullscreenHeader = false,
  hideGuestSaveNudge = false,
  gameId = '',
  previewSrc = '',
  title = '',
  metrics = [],
  headerActions = null,
  controls = null,
  modals = null,
  onStartFullscreen,
  onPause = null,
  onResume,
  onEndGame,
  onExit,
  isAuthenticated = null,
  onSignIn = null,
  stageClassName = '',
  musicPlaying = active,
  musicMood = 'chill',
  children,
}) {
  const containerRef = useRef(null);
  const stageRef = useRef(null);
  const enteredNativeFsRef = useRef(false);
  const endedRef = useRef(ended);
  endedRef.current = ended;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const onPauseRef = useRef(onPause);
  onPauseRef.current = onPause;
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
    if (typeof document === 'undefined') return undefined;

    const htmlStyle = document.documentElement.style;
    const bodyStyle = document.body.style;

    if (!active) {
      enteredNativeFsRef.current = false;
      if (htmlStyle.overflow === 'hidden') htmlStyle.overflow = '';
      if (bodyStyle.overflow === 'hidden') bodyStyle.overflow = '';
      if (htmlStyle.overscrollBehavior === 'none') htmlStyle.overscrollBehavior = '';
      if (bodyStyle.overscrollBehavior === 'none') bodyStyle.overscrollBehavior = '';
      return undefined;
    }

    const prevHtmlOverflow = htmlStyle.overflow;
    const prevBodyOverflow = bodyStyle.overflow;
    const prevHtmlOverscroll = htmlStyle.overscrollBehavior;
    const prevBodyOverscroll = bodyStyle.overscrollBehavior;

    htmlStyle.overflow = 'hidden';
    bodyStyle.overflow = 'hidden';
    htmlStyle.overscrollBehavior = 'none';
    bodyStyle.overscrollBehavior = 'none';

    const el = containerRef.current;
    enteredNativeFsRef.current = Boolean(el && document.fullscreenElement === el);

    const onFullscreenChange = () => {
      if (el && document.fullscreenElement === el) {
        enteredNativeFsRef.current = true;
      } else if (enteredNativeFsRef.current) {
        enteredNativeFsRef.current = false;
        onExitRef.current?.();
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);

    const isMobileViewport =
      typeof window !== 'undefined' &&
      (window.innerWidth < 768 || Boolean(window.matchMedia?.('(pointer: coarse)')?.matches));
    if (isMobileViewport && el && typeof el.requestFullscreen === 'function' && !document.fullscreenElement) {
      el.requestFullscreen().catch(() => {});
    }

    try {
      window.scrollTo?.(0, 0);
    } catch {
      // Ignore jsdom scrollTo limitations
    }

    const stageEl = stageRef.current;
    const preventStageScroll = (e) => {
      if (endedRef.current) {
        return;
      }
      if (
        e.target &&
        typeof e.target.closest === 'function' &&
        e.target.closest('[role="dialog"], [data-scrollable="true"], .overflow-y-auto')
      ) {
        return;
      }
      if (e.cancelable) {
        e.preventDefault();
      }
    };
    if (stageEl) {
      stageEl.addEventListener('touchmove', preventStageScroll, { passive: false });
    }

    const onKeyDown = (e) => {
      if (e.defaultPrevented) return;
      if (e.key === 'Escape' && !document.querySelector('[role="dialog"], dialog[open]')) {
        e.preventDefault();
        if (hideFullscreenHeader && !pausedRef.current && !endedRef.current && typeof onPauseRef.current === 'function') {
          onPauseRef.current();
          return;
        }
        onExitRef.current?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      enteredNativeFsRef.current = false;
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      htmlStyle.overflow = prevHtmlOverflow === 'hidden' ? '' : prevHtmlOverflow;
      bodyStyle.overflow = prevBodyOverflow === 'hidden' ? '' : prevBodyOverflow;
      htmlStyle.overscrollBehavior = prevHtmlOverscroll === 'none' ? '' : prevHtmlOverscroll;
      bodyStyle.overscrollBehavior = prevBodyOverscroll === 'none' ? '' : prevBodyOverscroll;
      if (stageEl) {
        stageEl.removeEventListener('touchmove', preventStageScroll);
      }
      window.removeEventListener('keydown', onKeyDown);
      if (document.fullscreenElement === el && typeof document.exitFullscreen === 'function') {
        document.exitFullscreen().catch(() => {});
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

  const visibleMetrics = Array.isArray(metrics) ? metrics.slice(0, 2) : [];
  const effectiveHeaderActions = ended ? null : headerActions;
  const splitMobileHeaderRow = visibleMetrics.length > 0 && Boolean(effectiveHeaderActions);
  const lockedInline = !active && requireFullscreen;
  const catalogGame = gameId ? getGameById(gameId) : null;
  const artworkSrc = previewSrc || catalogGame?.iconSrc || '';

  return (
    <div
      ref={containerRef}
      data-testid="game-play-arena"
      data-fullscreen={active ? 'true' : 'false'}
      data-edge-to-edge={edgeToEdge ? 'true' : 'false'}
      role={active ? 'region' : undefined}
      aria-label={active ? (title ? `${title} Full-Screen Arena` : 'Full-Screen Game Arena') : undefined}
      className={
        active
          ? 'fixed inset-0 !m-0 z-[60] flex flex-col h-[100dvh] w-[100dvw] overflow-hidden overscroll-none bg-paper-bg text-paper-ink dark:bg-graphite-bg dark:text-graphite-ink'
          : 'relative space-y-3'
      }
    >
      {active && !hideFullscreenHeader ? (
        <header
          data-testid="arena-fullscreen-header"
          className={`${
            splitMobileHeaderRow
              ? 'absolute inset-x-0 top-0 z-30 pointer-events-none grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1.5 md:flex md:items-center md:justify-between md:gap-2 md:flex-nowrap'
              : 'absolute inset-x-0 top-0 z-30 pointer-events-none flex items-center justify-between gap-2 flex-nowrap'
          } pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))] pt-[max(0.5rem,env(safe-area-inset-top))] pb-1.5${
            edgeToEdge
              ? ''
              : ' md:relative md:pointer-events-auto md:shrink-0 md:h-11 md:px-5 md:py-0 md:border-b md:border-paper-border md:dark:border-graphite-border md:bg-paper-surface md:dark:bg-graphite-surface'
          }`}
        >
          <div
            className={`pointer-events-auto flex items-center gap-2 min-w-0 flex-nowrap ${
              splitMobileHeaderRow ? 'col-start-1 row-start-1 justify-self-start' : ''
            }`.trim()}
          >
            {title && (
              <>
                {gameId ? (
                  <span className="hidden md:inline-flex shrink-0">
                    <GameIdentityMark gameId={gameId} variant="mark" size={20} />
                  </span>
                ) : null}
                <h2
                  className={
                    edgeToEdge
                      ? 'hidden md:inline-flex items-center rounded-full border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/75 dark:bg-graphite-card/75 backdrop-blur-md shadow-sm px-3 py-1 font-display text-xs font-semibold text-paper-ink dark:text-graphite-ink truncate'
                      : 'hidden md:inline font-display text-sm font-semibold text-paper-ink dark:text-graphite-ink truncate'
                  }
                >
                  {title}
                </h2>
              </>
            )}
            {visibleMetrics.length > 0 && (
              <div
                data-testid="arena-metrics"
                className="min-w-0 flex items-center gap-1.5 flex-nowrap"
              >
                {visibleMetrics.map((m, idx) => (
                  <span
                    key={`${m.label}-${idx}`}
                    className={`inline-flex flex-col items-start leading-none gap-0.5 px-2 py-1 rounded-xl shrink-0 md:flex-row md:items-center md:gap-1.5 md:rounded-lg md:py-0.5 whitespace-nowrap border font-mono tabular-nums ${
                      m.accent
                        ? edgeToEdge
                          ? 'border-emerald-600/40 bg-emerald-600/15 text-emerald-800 dark:border-emerald-400/40 dark:text-emerald-300 backdrop-blur-md shadow-sm'
                          : 'border-emerald-600/40 bg-emerald-600/15 md:bg-emerald-600/10 text-emerald-800 dark:border-emerald-400/40 dark:text-emerald-300 backdrop-blur-md shadow-sm md:backdrop-blur-none md:shadow-none'
                        : edgeToEdge
                          ? 'border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/75 dark:bg-graphite-card/75 backdrop-blur-md shadow-sm text-paper-ink dark:text-graphite-ink'
                          : 'border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/75 dark:bg-graphite-card/75 backdrop-blur-md shadow-sm md:bg-paper-card md:dark:bg-graphite-card md:backdrop-blur-none md:shadow-none text-paper-ink dark:text-graphite-ink'
                    }`}
                  >
                    <span className="text-[9px] md:text-xs leading-none text-paper-muted dark:text-graphite-muted">
                      {m.label}
                    </span>
                    <span className="text-xs font-medium tabular-nums shrink-0">{m.value}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {splitMobileHeaderRow ? (
            <div
              data-testid="arena-header-actions"
              className="pointer-events-auto col-span-2 row-start-2 justify-self-center flex flex-wrap items-center justify-center gap-1.5 max-w-full md:ml-auto md:shrink-0 md:flex-nowrap"
            >
              {effectiveHeaderActions}
            </div>
          ) : null}

          <div
            className={`pointer-events-auto flex items-center gap-1.5 shrink-0 flex-nowrap ${
              splitMobileHeaderRow ? 'col-start-2 row-start-1 justify-self-end' : ''
            }`.trim()}
          >
            {!splitMobileHeaderRow ? effectiveHeaderActions : null}
            {onPause && !paused && !ended && (
              <button
                type="button"
                onClick={() => onPause()}
                data-testid="arena-pause-btn"
                aria-label="Pause game"
                className={
                  edgeToEdge
                    ? 'sb-touch-hit inline-flex h-8 w-8 md:w-auto items-center justify-center gap-1 whitespace-nowrap rounded-full border border-[#E5A91A] bg-[#FFC943] shadow-sm px-0 md:px-2.5 text-xs font-bold text-[#182B49] hover:brightness-105'
                    : 'sb-touch-hit inline-flex h-8 w-8 md:w-auto items-center justify-center gap-1 whitespace-nowrap rounded-full md:rounded-lg border border-[#E5A91A] bg-[#FFC943] shadow-sm md:shadow-none px-0 md:px-2.5 text-xs font-bold text-[#182B49] hover:brightness-105'
                }
              >
                <Pause className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true" />
                <span className="hidden md:inline">Pause</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setMusicMutedState(toggleMusicMuted())}
              data-testid="arena-music-btn"
              aria-pressed={!musicMuted}
              aria-label={musicMuted ? 'Unmute background music' : 'Mute background music'}
              className={`sb-touch-hit inline-flex h-8 w-8 items-center justify-center ${
                edgeToEdge
                  ? 'rounded-full border transition-colors backdrop-blur-md shadow-sm'
                  : 'rounded-full md:rounded-lg border transition-colors backdrop-blur-md shadow-sm md:backdrop-blur-none md:shadow-none'
              } ${
                musicMuted
                  ? edgeToEdge
                    ? 'border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/75 dark:bg-graphite-card/75 text-paper-muted dark:text-graphite-muted'
                    : 'border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/75 dark:bg-graphite-card/75 md:bg-paper-card md:dark:bg-graphite-card text-paper-muted dark:text-graphite-muted'
                  : edgeToEdge
                    ? 'border-emerald-600/40 bg-emerald-600/15 text-emerald-800 dark:border-emerald-400/40 dark:text-emerald-300'
                    : 'border-emerald-600/40 bg-emerald-600/15 md:bg-emerald-600/10 text-emerald-800 dark:border-emerald-400/40 dark:text-emerald-300'
              }`}
            >
              {musicMuted ? (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Music className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
            {onEndGame && (
              <button
                type="button"
                onClick={() => onEndGame()}
                data-testid="arena-hud-end-btn"
                aria-label="End game"
                className={
                  edgeToEdge
                    ? 'sb-touch-hit inline-flex h-8 w-8 md:w-auto items-center justify-center gap-1 whitespace-nowrap rounded-full border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/75 dark:bg-graphite-card/75 backdrop-blur-md shadow-sm px-0 md:px-2.5 text-xs font-medium text-paper-ink dark:text-graphite-ink hover:opacity-90'
                    : 'sb-touch-hit inline-flex h-8 w-8 md:w-auto items-center justify-center gap-1 whitespace-nowrap rounded-full md:rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/75 dark:bg-graphite-card/75 md:bg-paper-card md:dark:bg-graphite-card backdrop-blur-md shadow-sm md:backdrop-blur-none md:shadow-none px-0 md:px-2.5 text-xs font-medium text-paper-ink dark:text-graphite-ink hover:opacity-90'
                }
              >
                <Square className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="hidden md:inline">End</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onExit?.()}
              data-testid="arena-exit-btn"
              aria-label="Exit full screen"
              className={
                edgeToEdge
                  ? 'sb-touch-hit inline-flex h-8 w-8 md:w-auto items-center justify-center gap-1 whitespace-nowrap rounded-full bg-paper-ink/85 dark:bg-graphite-ink/85 backdrop-blur-md shadow-sm px-0 md:px-3 text-xs font-medium text-paper-card dark:text-graphite-bg hover:opacity-90'
                  : 'sb-touch-hit inline-flex h-8 w-8 md:w-auto items-center justify-center gap-1 whitespace-nowrap rounded-full md:rounded-lg bg-paper-ink/85 dark:bg-graphite-ink/85 backdrop-blur-md shadow-sm md:bg-paper-ink md:dark:bg-graphite-ink md:backdrop-blur-none md:shadow-none px-0 md:px-3 text-xs font-medium text-paper-card dark:text-graphite-bg hover:opacity-90'
              }
            >
              <Minimize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Exit</span>
            </button>
          </div>
        </header>
      ) : null}

      <div
        data-testid="arena-body"
        className={active ? 'flex-1 min-h-0 w-full flex items-stretch overflow-hidden' : 'space-y-3'}
      >
        <div
          data-testid="arena-center"
          className={
            active
              ? 'relative flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden'
              : `relative ${lockedInline ? 'min-h-[240px] max-h-[320px] overflow-hidden rounded-[20px]' : 'space-y-3'}`.trim()
          }
        >
          <div
            ref={stageRef}
            data-testid="arena-stage"
            aria-hidden={lockedInline ? 'true' : undefined}
            className={
              active
                ? `flex-1 min-h-0 w-full h-full flex items-center justify-center p-0 ${edgeToEdge ? '' : 'md:p-4 '}${ended ? 'touch-pan-y' : 'touch-none'} overscroll-none overflow-hidden ${stageClassName}`.trim()
                : `${stageClassName} ${lockedInline ? 'relative max-h-[320px] overflow-hidden pointer-events-none select-none opacity-45' : ''}`.trim() || undefined
            }
          >
            {children}
          </div>

          {active && !ended && !paused && controls ? (
            <div
              data-testid="arena-controls"
              aria-hidden={lockedInline ? 'true' : undefined}
              className={
                active
                  ? edgeToEdge
                    ? 'absolute inset-x-0 bottom-0 z-20 pointer-events-none p-0'
                    : overlayControls
                      ? 'absolute inset-x-0 bottom-0 z-20 pointer-events-none pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 md:static md:pointer-events-auto md:shrink-0 md:px-3 md:pt-1'
                      : 'shrink-0 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:px-3'
                  : lockedInline
                    ? 'pointer-events-none select-none opacity-45'
                    : undefined
              }
            >
              {controls}
            </div>
          ) : null}

          {active && !hideGuestSaveNudge && ended && !paused && isAuthenticated === false && (
            <div
              data-testid="arena-guest-save-nudge"
              className="shrink-0 mx-auto mb-[max(0.75rem,env(safe-area-inset-bottom))] mt-1 flex max-w-md flex-wrap items-center justify-center gap-2 rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card/95 dark:bg-graphite-card/95 px-3.5 py-2 text-center shadow-sm"
            >
              <span className="text-xs text-paper-muted dark:text-graphite-muted">
                Sign in to save your progress and compete on the leaderboard.
              </span>
              {onSignIn ? (
                <button
                  type="button"
                  data-testid="arena-guest-signin-btn"
                  onClick={onSignIn}
                  className="gh-btn-primary min-h-[30px] px-3 py-1 text-[11px]"
                >
                  Sign In
                </button>
              ) : null}
            </div>
          )}

          {lockedInline && (
            <div
              data-testid={paused ? 'arena-paused-overlay' : 'arena-inline-gate'}
              role="region"
              aria-label={paused ? 'Game paused' : 'Full screen required'}
              className="!m-0 absolute inset-0 z-30 flex items-center justify-center overflow-hidden rounded-[20px] border border-paper-border dark:border-graphite-border bg-[#182B49] p-4"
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
                  {gameId && (
                    <div className="flex justify-center">
                      <GameIdentityMark gameId={gameId} variant="mark" size={40} />
                    </div>
                  )}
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
                      data-testid="arena-resume-btn"
                      onClick={() => (onResume ? onResume() : onStartFullscreen?.())}
                      className="gh-btn-primary min-h-[42px] px-5 py-2 text-sm"
                    >
                      <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                      <span>Resume</span>
                    </button>
                    {onEndGame && (
                      <button
                        type="button"
                        data-testid="arena-end-game-btn"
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
                  {gameId && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none flex flex-col items-center gap-1"
                    >
                      <span className="inline-flex items-center rounded-full border border-white/20 bg-[#080F27]/75 px-3 py-0.5 text-[11px] font-bold tracking-wide text-[#FFE680] backdrop-blur-sm">
                        {getGameIdentitySpec(gameId).tagline}
                      </span>
                    </div>
                  )}
                  <button
                    type="button"
                    data-testid="arena-start-fullscreen-btn"
                    onClick={() => onStartFullscreen?.()}
                    className="gh-btn-primary min-h-[50px] px-8 py-3 text-base tracking-tight shadow-[0_4px_16px_rgba(245,174,15,0.38),0_2px_0_#D99B16]"
                  >
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>Play Now</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      {modals ? <div className="!m-0">{modals}</div> : null}
    </div>
  );
}
