import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Home,
  Music,
  Pause,
  Play,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Square,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GameIdentityMark, getGameIdentitySpec } from './GameIdentityMark.jsx';
import { StudyBreakLogo } from './StudyBreakLogo.jsx';
import { buildDirectPlayUrl } from '../hooks/useGameFullscreen.js';
import { AUDIO_CHANGE_EVENT, isMusicMuted, toggleMusicMuted } from '../services/music.js';
import { isSoundMuted, playClickSound, playTilePressSound, setSoundMuted } from '../services/sound.js';

const COUNTDOWN_STEPS = Object.freeze(['3', '2', '1', 'GO!']);

/**
 * Reusable 3 -> 2 -> 1 -> GO! resume countdown hook with duplicate-timer
 * protection and automatic browser tab-blur cancellation.
 */
export function useGameResumeCountdown({
  numberMs = 680,
  goMs = 340,
  onComplete,
  onTabHidden,
} = {}) {
  const [isCountingDown, setIsCountingDown] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const timerRef = useRef(null);
  const tokenRef = useRef(0);
  const activeRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const onTabHiddenRef = useRef(onTabHidden);
  onTabHiddenRef.current = onTabHidden;

  const cancelCountdown = useCallback(() => {
    tokenRef.current += 1;
    activeRef.current = false;
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIsCountingDown(false);
    setStepIdx(0);
  }, []);

  const startCountdown = useCallback(() => {
    if (activeRef.current) return;
    tokenRef.current += 1;
    const activeToken = tokenRef.current;
    activeRef.current = true;
    setStepIdx(0);
    setIsCountingDown(true);

    const scheduleNext = (idx) => {
      const delay = idx < 3 ? numberMs : goMs;
      timerRef.current = setTimeout(() => {
        if (tokenRef.current !== activeToken || !activeRef.current) return;
        const nextIdx = idx + 1;
        if (nextIdx < COUNTDOWN_STEPS.length) {
          setStepIdx(nextIdx);
          playTilePressSound(nextIdx === 3 ? 4 : 1);
          scheduleNext(nextIdx);
        } else {
          timerRef.current = null;
          activeRef.current = false;
          setIsCountingDown(false);
          setStepIdx(0);
          onCompleteRef.current?.();
        }
      }, delay);
    };

    scheduleNext(0);
  }, [goMs, numberMs]);

  useEffect(() => {
    const onVis = () => {
      if (document.hidden && activeRef.current) {
        cancelCountdown();
        onTabHiddenRef.current?.();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      tokenRef.current += 1;
      activeRef.current = false;
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [cancelCountdown]);

  return {
    isCountingDown,
    countdownStep: COUNTDOWN_STEPS[stepIdx] || '3',
    countdownProgress: (stepIdx + 1) / COUNTDOWN_STEPS.length,
    startCountdown,
    cancelCountdown,
  };
}

export function DirectPlayShareButton({
  gameId = 'cube-runner-3d',
  gameTitle = '',
  testId = 'arcade-intro-share-btn',
  pillClass = 'border-white/15 bg-[#0D1738]/80 text-[#F7F9FF]',
}) {
  const [copied, setCopied] = useState(false);
  const copyResetRef = useRef(null);

  useEffect(
    () => () => {
      if (copyResetRef.current) clearTimeout(copyResetRef.current);
    },
    []
  );

  const handleSharePlayLink = async () => {
    playClickSound();
    const url = buildDirectPlayUrl(typeof window !== 'undefined' ? window : null, { gameId });
    const resolvedTitle = gameTitle || getGameIdentitySpec(gameId).title;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: `Play ${resolvedTitle} — Two Minute Break`,
          url,
        });
        return;
      }
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.clipboard?.writeText === 'function') {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        if (copyResetRef.current) clearTimeout(copyResetRef.current);
        copyResetRef.current = setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={copied ? 'Direct play link copied' : `Share direct link to ${gameTitle || 'game'}`}
      title={copied ? 'Link copied' : 'Share direct play link'}
      onClick={handleSharePlayLink}
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border backdrop-blur-md transition-colors hover:brightness-105 ${pillClass}`}
    >
      {copied ? (
        <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
      ) : (
        <Share2 className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}

/**
 * Shared Screen 1: Full-Screen Start / Mode Selection overlay.
 */
export function GameIntroOverlay({
  gameId = 'cube-runner-3d',
  testId = 'game-intro-overlay',
  startTestId = 'arcade-intro-start-btn',
  backTestId = 'arcade-intro-back-btn',
  brandTestId = 'arcade-intro-brand',
  shareTestId = 'arcade-intro-share-btn',
  startLabel = 'Start Game',
  heading = '',
  objective = '',
  controlsHint = '',
  modeSelector = null,
  detailsSlot = null,
  onStart,
  onBack = null,
  surface = 'dark', // 'dark' | 'adaptive' | 'neutral'
}) {
  const spec = getGameIdentitySpec(gameId);
  const isDarkSurface = surface === 'dark';
  const isNeutralSurface = surface === 'neutral';

  const backdropClass = isDarkSurface
    ? 'bg-gradient-to-b from-[#080F27]/85 via-[#080F27]/75 to-[#080F27]/95 text-[#F7F9FF]'
    : isNeutralSurface
      ? 'bg-[#f7f7f7]/95 dark:bg-[#161616]/95 text-paper-ink dark:text-[#F7F9FF]'
      : 'bg-paper-bg/95 dark:bg-[#0D1530]/95 text-paper-ink dark:text-[#F7F9FF]';

  const cardClass = isDarkSurface
    ? 'border-[#986BFF]/40 bg-[#0D1638]/90 text-[#D7E0F8] shadow-[0_14px_34px_rgba(4,8,22,0.68)]'
    : isNeutralSurface
      ? 'border-paper-border dark:border-[#333333] bg-white/95 dark:bg-[#202020]/95 text-paper-ink dark:text-[#E5E7EB] shadow-sm'
      : 'border-paper-border dark:border-[#986BFF]/35 bg-paper-card/95 dark:bg-[#111B3D]/95 text-paper-ink dark:text-[#D7E0F8] shadow-sm';

  const topPillClass = isDarkSurface
    ? 'border-white/15 bg-[#0D1738]/80 text-[#F7F9FF]'
    : isNeutralSurface
      ? 'border-paper-border dark:border-[#333333] bg-white/90 dark:bg-[#222222]/90 text-paper-ink dark:text-[#F7F9FF]'
      : 'border-paper-border dark:border-white/15 bg-paper-card/90 dark:bg-[#0D1738]/80 text-paper-ink dark:text-[#F7F9FF]';

  return (
    <div
      data-testid={testId}
      className={`absolute inset-0 z-20 flex flex-col overflow-y-auto pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] backdrop-blur-md ${backdropClass}`}
    >
      {/* Top Safe-Area Navigation + Brand + Direct Share Bar */}
      <div className="mx-auto flex w-full max-w-md items-center justify-between gap-2 shrink-0">
        {onBack ? (
          <button
            type="button"
            data-testid={backTestId}
            aria-label="Back to game page"
            onClick={() => {
              playClickSound();
              onBack();
            }}
            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border backdrop-blur-md transition-colors hover:brightness-105 ${topPillClass}`}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : (
          <span aria-hidden="true" className="h-11 w-11 shrink-0" />
        )}

        <div
          data-testid={brandTestId}
          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 backdrop-blur-md ${topPillClass}`}
        >
          <StudyBreakLogo size={20} showWordmark={false} />
          <span className="font-display text-xs sm:text-sm font-bold tracking-tight">
            Two Minute Break
          </span>
        </div>

        <DirectPlayShareButton
          gameId={gameId}
          gameTitle={spec.title}
          testId={shareTestId}
          pillClass={topPillClass}
        />
      </div>

      {/* Centered Identity + Mode Picker + Primary Start CTA UP + Details Card BELOW */}
      <div className="my-auto mx-auto flex w-full max-w-[388px] flex-col items-center gap-3.5 py-4 text-center">
        <GameIdentityMark gameId={gameId} variant="lockup" size={50} showTagline={true} />
        {heading ? <span className="sr-only">{heading}</span> : null}
        {modeSelector ? <div className="w-full">{modeSelector}</div> : null}

        <button
          type="button"
          data-testid={startTestId}
          onClick={() => {
            playClickSound();
            onStart?.();
          }}
          className="gh-btn-primary min-h-[52px] w-full max-w-[380px] px-8 py-3 text-base sm:text-lg shadow-[0_4px_0_#C48200,0_10px_24px_rgba(255,201,40,0.34)]"
        >
          <Play className="h-5 w-5 fill-current" aria-hidden="true" />
          <span>{startLabel || `Start ${spec.title}`}</span>
        </button>

        {detailsSlot ? <div className="w-full max-w-[380px]">{detailsSlot}</div> : null}

        {(objective || controlsHint) && (
          <div
            data-testid="arcade-intro-details"
            className={`w-full max-w-[380px] rounded-[20px] border px-4 py-3 text-center space-y-1.5 backdrop-blur-md ${cardClass}`}
          >
            {objective && (
              <p style={{ textWrap: 'pretty' }} className="text-xs font-semibold leading-snug">
                {objective}
              </p>
            )}
            {controlsHint && (
              <p
                style={{ textWrap: 'pretty' }}
                className={`text-[11px] leading-snug ${
                  isDarkSurface ? 'text-[#A8B3CE]' : 'text-paper-muted dark:text-[#A8B3CE]'
                }`}
              >
                {controlsHint}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Shared Screen 2: Chromeless Full-Screen Gameplay HUD
 * (Top-left secondary pill, genuinely centered primary score/progress pill, optional top-right boost/pause slot).
 */
export function ArcadeGameplayHud({
  testId = 'arcade-playing-hud',
  dimmed = false,
  surface = 'dark', // 'dark' | 'adaptive' | 'neutral'
  leftMetric = null,
  centerMetric = null,
  rightSlot = null,
}) {
  const isDarkSurface = surface === 'dark';
  const isNeutralSurface = surface === 'neutral';

  const leftPillClass = isDarkSurface
    ? 'border-[#00E5FF]/45 bg-[#091330]/85 text-[#F7F9FF] shadow-[0_0_18px_rgba(0,229,255,0.18)]'
    : isNeutralSurface
      ? 'border-paper-border/90 dark:border-[#333333] bg-white/90 dark:bg-[#202020]/90 text-paper-ink dark:text-[#F7F9FF] shadow-sm'
      : 'border-paper-border/90 dark:border-[#00E5FF]/40 bg-paper-card/90 dark:bg-[#091330]/85 text-paper-ink dark:text-[#F7F9FF] shadow-sm';

  const centerPillClass = isDarkSurface
    ? 'border-[#00E5FF]/70 bg-[#091330]/90 text-[#F7F9FF] shadow-[0_0_24px_rgba(0,229,255,0.28)]'
    : isNeutralSurface
      ? 'border-paper-border dark:border-[#3A3A3A] bg-white/95 dark:bg-[#202020]/95 text-paper-ink dark:text-[#F7F9FF] shadow-md'
      : 'border-[#E5A91A]/65 dark:border-[#00E5FF]/65 bg-paper-card/95 dark:bg-[#091330]/90 text-paper-ink dark:text-[#F7F9FF] shadow-md';

  const labelClass = isDarkSurface
    ? 'text-[#A8B3CE]'
    : 'text-paper-muted dark:text-[#A8B3CE]';

  const heroValClass = isDarkSurface
    ? 'text-[#00F0FF] drop-shadow-[0_0_10px_rgba(0,240,255,0.38)]'
    : isNeutralSurface
      ? 'text-paper-ink dark:text-[#F7F9FF]'
      : 'text-paper-ink dark:text-[#00F0FF]';

  const CenterIcon = centerMetric?.icon === null ? null : centerMetric?.icon || Trophy;

  return (
    <div
      data-testid={testId}
      aria-hidden={dimmed ? 'true' : undefined}
      className={`pointer-events-none absolute inset-x-0 top-0 z-20 h-20 transition-opacity duration-200 ${
        dimmed ? 'opacity-45 blur-[1.5px]' : 'opacity-100'
      }`}
    >
      {leftMetric && (
        <div
          data-testid={leftMetric.testId || 'arcade-hud-left'}
          className={`absolute left-[max(0.75rem,env(safe-area-inset-left))] top-[max(0.75rem,env(safe-area-inset-top))] inline-flex items-center gap-1.5 rounded-full border px-2.5 sm:px-3 py-1.5 backdrop-blur-md ${leftPillClass}`}
        >
          <span className="flex flex-col leading-tight">
            <span className={`text-[10px] font-semibold tracking-wide ${labelClass}`}>
              {leftMetric.label}
            </span>
            <span
              ref={leftMetric.valueRef || undefined}
              data-testid={leftMetric.valueTestId || undefined}
              className="font-mono text-xs sm:text-sm font-bold tabular-nums whitespace-nowrap"
            >
              {leftMetric.value}
            </span>
          </span>
        </div>
      )}

      {centerMetric && (
        <div
          data-testid={centerMetric.testId || 'arcade-hud-score'}
          className={`absolute left-1/2 -translate-x-1/2 top-[max(0.75rem,env(safe-area-inset-top))] inline-flex min-w-[88px] sm:min-w-[132px] items-center justify-center gap-1.5 sm:gap-2 rounded-full border px-3 sm:px-4 py-1.5 backdrop-blur-md ${centerPillClass}`}
        >
          {CenterIcon ? (
            <CenterIcon
              className="h-4 w-4 sm:h-4.5 sm:w-4.5 shrink-0 text-[#E5A91A] dark:text-[#FFC928]"
              aria-hidden="true"
            />
          ) : null}
          <span className="flex flex-col items-start leading-none">
            <span className={`text-[10px] font-semibold tracking-wide ${labelClass}`}>
              {centerMetric.label}
            </span>
            <span
              ref={centerMetric.valueRef || undefined}
              data-testid={centerMetric.valueTestId || undefined}
              className={`font-display text-base sm:text-2xl font-bold leading-tight tabular-nums whitespace-nowrap ${heroValClass}`}
            >
              {centerMetric.value}
            </span>
          </span>
        </div>
      )}

      {rightSlot && (
        <div
          data-testid="arcade-hud-right"
          className="pointer-events-auto absolute right-[max(0.75rem,env(safe-area-inset-right))] top-[max(0.75rem,env(safe-area-inset-top))] flex items-center gap-1.5"
        >
          {rightSlot}
        </div>
      )}
    </div>
  );
}

/**
 * Shared Screen 2: Tactile Circular Yellow Pause Button
 * ('bottom-right' floating thumb-zone 56x56px or 'inline' 44x44px top-right when bottom dock is active).
 */
export function ArcadePauseButton({
  onClick,
  testId = 'arcade-pause-btn',
  placement = 'bottom-right',
  ariaLabel = 'Pause game',
}) {
  const isInline = placement === 'inline';

  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={ariaLabel}
      onClick={(e) => {
        e.stopPropagation();
        playClickSound();
        onClick?.();
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      className={
        isInline
          ? 'inline-flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full border-2 border-[#FFF1A8]/90 bg-gradient-to-b from-[#FFE055] to-[#FFB81C] text-[#080F27] shadow-[0_3px_0_#C48200,0_4px_14px_rgba(255,201,40,0.42)] transition-transform duration-150 hover:brightness-105 active:translate-y-0.5 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00E5FF]'
          : 'absolute right-[max(1.125rem,env(safe-area-inset-right))] bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-20 inline-flex h-14 w-14 min-h-[56px] min-w-[56px] items-center justify-center rounded-full border-2 border-[#FFF1A8]/85 bg-gradient-to-b from-[#FFE055] to-[#FFB81C] text-[#080F27] shadow-[0_4px_0_#C48200,0_0_24px_rgba(255,201,40,0.48)] transition-transform duration-150 hover:brightness-105 active:translate-y-0.5 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00E5FF]'
      }
    >
      <Pause
        className={isInline ? 'h-5 w-5 fill-current stroke-[2.4]' : 'h-6 w-6 fill-current stroke-[2.4]'}
        aria-hidden="true"
      />
    </button>
  );
}

/**
 * Shared Screen 3: Pause Menu overlay with Music/SFX toggles, Resume, optional Restart,
 * optional Change Mode / Stage, End Game, and Exit to Games.
 */
export function GamePauseOverlay({
  gameId = 'cube-runner-3d',
  testId = 'game-paused-overlay',
  resumeTestId = 'game-resume-btn',
  restartTestId = 'game-pause-restart-btn',
  changeModeTestId = 'game-pause-mode-btn',
  changeModeLabel = 'Change Mode',
  endGameTestId = 'game-pause-end-btn',
  exitTestId = 'game-pause-exit-btn',
  onResume,
  onRestart = null,
  onChangeMode = null,
  onEndGame = null,
  onExit = null,
  exitHref = '/',
  extraControls = null,
  surface = 'dark', // 'dark' | 'adaptive' | 'neutral'
}) {
  const isDarkSurface = surface === 'dark';
  const [musicMuted, setMusicMutedState] = useState(() => isMusicMuted());
  const [sfxMuted, setSfxMutedState] = useState(() => isSoundMuted());

  useEffect(() => {
    const onAudioChange = () => setMusicMutedState(isMusicMuted());
    window.addEventListener(AUDIO_CHANGE_EVENT, onAudioChange);
    return () => window.removeEventListener(AUDIO_CHANGE_EVENT, onAudioChange);
  }, []);

  const secondaryBtnClass = isDarkSurface
    ? 'inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#986BFF]/45 bg-[#121A3F]/90 px-5 py-2 text-sm font-semibold text-[#F7F9FF] transition-colors hover:border-[#00E5FF]/60 hover:bg-[#1A2454]'
    : 'gh-btn-secondary min-h-[44px] w-full px-5 py-2 text-sm';

  const audioChipClass = (active) =>
    isDarkSurface
      ? active
        ? 'border-[#34D399]/55 bg-[#065F46]/65 text-[#D1FAE5]'
        : 'border-[#986BFF]/35 bg-[#101737]/85 text-[#A8B3CE]'
      : active
        ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
        : 'border-paper-border dark:border-[#986BFF]/35 bg-paper-surface dark:bg-[#101737]/85 text-paper-muted dark:text-[#A8B3CE]';

  return (
    <div
      data-testid={testId}
      role="region"
      aria-label="Game paused"
      onClick={(e) => e.stopPropagation()}
      className={`absolute inset-0 z-30 flex items-center justify-center overflow-y-auto px-5 py-4 backdrop-blur-md ${
        isDarkSurface ? 'bg-[#060C22]/75' : 'bg-[#080F27]/55 dark:bg-[#060C22]/75'
      }`}
    >
      <div
        className={`my-auto w-full max-w-[324px] rounded-[26px] border p-5 sm:p-6 text-center shadow-[0_20px_50px_rgba(4,8,22,0.55)] ${
          isDarkSurface
            ? 'border-[#00E5FF]/45 bg-gradient-to-b from-[#17214C]/95 to-[#0D1433]/95 text-[#F7F9FF]'
            : 'border-paper-border dark:border-[#00E5FF]/40 bg-paper-card dark:bg-[#111B3D]/95 text-paper-ink dark:text-[#F7F9FF]'
        }`}
      >
        <div className="mx-auto mb-2 flex items-center justify-center gap-2">
          <GameIdentityMark gameId={gameId} variant="mark" size={34} />
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#986BFF]/75 bg-[#1B2252] text-[#F7F9FF]">
            <Pause className="h-5 w-5 fill-current" aria-hidden="true" />
          </span>
        </div>

        <h2 style={{ textWrap: 'balance' }} className="font-display text-2xl font-bold mb-0.5">
          Paused
        </h2>
        <p
          className={`text-xs mb-3.5 ${
            isDarkSurface ? 'text-[#A8B3CE]' : 'text-paper-muted dark:text-[#A8B3CE]'
          }`}
        >
          Your progress is saved for this session.
        </p>

        {/* Quick Audio Toggles (Music + SFX) */}
        <div className="mb-3.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            data-testid="pause-music-toggle"
            aria-pressed={!musicMuted}
            onClick={() => setMusicMutedState(toggleMusicMuted())}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${audioChipClass(!musicMuted)}`}
          >
            {musicMuted ? (
              <VolumeX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Music className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{musicMuted ? 'Music Off' : 'Music On'}</span>
          </button>

          <button
            type="button"
            data-testid="pause-sfx-toggle"
            aria-pressed={!sfxMuted}
            onClick={() => {
              const next = !sfxMuted;
              setSoundMuted(next);
              setSfxMutedState(next);
            }}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${audioChipClass(!sfxMuted)}`}
          >
            {sfxMuted ? (
              <VolumeX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{sfxMuted ? 'SFX Off' : 'SFX On'}</span>
          </button>
        </div>

        {extraControls ? <div className="mb-3.5">{extraControls}</div> : null}

        <div className="space-y-2">
          <button
            type="button"
            data-testid={resumeTestId}
            onClick={() => {
              playClickSound();
              onResume?.();
            }}
            className="gh-btn-primary min-h-[46px] w-full px-6 py-2.5 text-base"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>Resume</span>
          </button>

          {onRestart && (
            <button
              type="button"
              data-testid={restartTestId}
              onClick={() => {
                playClickSound();
                onRestart();
              }}
              className={secondaryBtnClass}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Restart</span>
            </button>
          )}

          {onChangeMode && (
            <button
              type="button"
              data-testid={changeModeTestId}
              onClick={() => {
                playClickSound();
                onChangeMode();
              }}
              className={secondaryBtnClass}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>{changeModeLabel}</span>
            </button>
          )}

          {onEndGame && (
            <button
              type="button"
              data-testid={endGameTestId}
              onClick={() => {
                playClickSound();
                onEndGame();
              }}
              className={secondaryBtnClass}
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              <span>End Game</span>
            </button>
          )}

          {onExit ? (
            <button
              type="button"
              data-testid={exitTestId}
              onClick={() => {
                playClickSound();
                onExit();
              }}
              className={
                isDarkSurface
                  ? 'inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#986BFF]/35 bg-[#101737]/85 px-5 py-2 text-sm font-semibold text-[#D6E0FA] transition-colors hover:border-[#00E5FF]/55 hover:bg-[#18224E]'
                  : 'gh-btn-secondary min-h-[44px] w-full px-5 py-2 text-sm'
              }
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>Exit Full Screen</span>
            </button>
          ) : (
            <a
              href={exitHref}
              data-testid={exitTestId}
              onClick={() => playClickSound()}
              className={
                isDarkSurface
                  ? 'inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#986BFF]/35 bg-[#101737]/85 px-5 py-2 text-sm font-semibold text-[#D6E0FA] transition-colors hover:border-[#00E5FF]/55 hover:bg-[#18224E]'
                  : 'gh-btn-secondary min-h-[44px] w-full px-5 py-2 text-sm'
              }
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>Exit to Games</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Shared Screen 4: 3 -> 2 -> 1 -> GO! Resume Countdown overlay.
 */
export function GameCountdownOverlay({
  step = '3',
  progressFraction = 0.25,
  testId = 'game-countdown-overlay',
  valueTestId = 'game-countdown-value',
}) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - Math.min(1, Math.max(0, progressFraction)));

  return (
    <div
      data-testid={testId}
      role="status"
      aria-live="assertive"
      className="pointer-events-auto absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#060C22]/55 px-5 backdrop-blur-sm"
    >
      <div className="mb-3 font-display text-2xl sm:text-3xl font-bold italic tracking-tight text-[#F7F9FF] drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
        Get Ready!
      </div>

      <div className="relative flex h-36 w-36 items-center justify-center">
        <svg
          width="140"
          height="140"
          viewBox="0 0 140 140"
          aria-hidden="true"
          className="-rotate-90 drop-shadow-[0_0_18px_rgba(255,201,40,0.65)]"
        >
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="rgba(8, 15, 39, 0.78)"
            stroke="rgba(255, 201, 40, 0.22)"
            strokeWidth="7"
          />
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="#FFC928"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-[stroke-dashoffset] duration-200 ease-out"
          />
        </svg>
        <span
          key={step}
          data-testid={valueTestId}
          className={`absolute font-display font-extrabold text-[#F7F9FF] drop-shadow-[0_0_14px_rgba(255,224,102,0.6)] ${
            step === 'GO!' ? 'text-4xl text-[#FFE055]' : 'text-5xl'
          }`}
        >
          {step}
        </span>
      </div>
    </div>
  );
}
