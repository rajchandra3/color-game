import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Home, Pause, Play, RotateCcw } from 'lucide-react';
import { GameIdentityMark, getGameIdentitySpec } from './GameIdentityMark.jsx';
import { playClickSound, playTilePressSound } from '../services/sound.js';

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
    // Prevent duplicate countdown timers if already counting down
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

/**
 * Shared Game Introduction overlay (Screen 1) displaying the bespoke vector
 * game lockup, brief objective, controls summary, optional mode selector, and Start CTA.
 */
export function GameIntroOverlay({
  gameId = 'cube-runner-3d',
  testId = 'game-intro-overlay',
  startTestId = 'arcade-intro-start-btn',
  startLabel = 'Start Game',
  heading = '',
  objective = '',
  controlsHint = '',
  modeSelector = null,
  onStart,
  surface = 'dark', // 'dark' | 'adaptive'
}) {
  const spec = getGameIdentitySpec(gameId);
  const isDarkSurface = surface === 'dark';

  return (
    <div
      data-testid={testId}
      className={`absolute inset-0 z-20 flex flex-col items-center justify-center gap-3.5 px-5 py-6 text-center backdrop-blur-md ${
        isDarkSurface
          ? 'bg-[#080F27]/80 text-[#F7F9FF]'
          : 'bg-paper-card/90 dark:bg-[#0D1530]/90 text-paper-ink dark:text-[#F7F9FF]'
      }`}
    >
      <GameIdentityMark gameId={gameId} variant="lockup" size={50} showTagline={true} />

      {heading && (
        <span className="sr-only">{heading}</span>
      )}

      {modeSelector && <div className="pt-0.5">{modeSelector}</div>}

      {(objective || controlsHint) && (
        <div
          className={`w-full max-w-[320px] rounded-2xl border px-4 py-3 text-center space-y-1.5 ${
            isDarkSurface
              ? 'border-[#986BFF]/35 bg-[#0E173B]/90 text-[#D7E0F8]'
              : 'border-paper-border dark:border-[#986BFF]/35 bg-paper-surface/90 dark:bg-[#111B3D]/90 text-paper-ink dark:text-[#D7E0F8]'
          }`}
        >
          {objective && (
            <p className="text-xs font-semibold leading-snug">{objective}</p>
          )}
          {controlsHint && (
            <p
              className={`text-[11px] leading-snug ${
                isDarkSurface ? 'text-[#A8B3CE]' : 'text-paper-muted dark:text-[#A8B3CE]'
              }`}
            >
              {controlsHint}
            </p>
          )}
        </div>
      )}

      <button
        type="button"
        data-testid={startTestId}
        onClick={() => {
          playClickSound();
          onStart?.();
        }}
        className="gh-btn-primary min-h-[48px] min-w-[200px] px-7 py-2.5 text-base shadow-[0_4px_0_#C48200,0_10px_24px_rgba(255,201,40,0.34)]"
      >
        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
        <span>{startLabel || `Start ${spec.title}`}</span>
      </button>
    </div>
  );
}

/**
 * Shared Pause Menu overlay (Screen 3) with Resume, optional Restart, and Exit to Games.
 */
export function GamePauseOverlay({
  gameId = 'cube-runner-3d',
  testId = 'game-paused-overlay',
  resumeTestId = 'game-resume-btn',
  restartTestId = 'game-pause-restart-btn',
  exitTestId = 'game-pause-exit-btn',
  onResume,
  onRestart = null,
  onExit = null,
  exitHref = '/',
  surface = 'dark',
}) {
  const isDarkSurface = surface === 'dark';

  return (
    <div
      data-testid={testId}
      role="region"
      aria-label="Game paused"
      className={`absolute inset-0 z-30 flex items-center justify-center px-5 backdrop-blur-md ${
        isDarkSurface ? 'bg-[#060C22]/75' : 'bg-[#080F27]/55 dark:bg-[#060C22]/75'
      }`}
    >
      <div
        className={`w-full max-w-[312px] rounded-[26px] border p-6 text-center shadow-[0_20px_50px_rgba(4,8,22,0.55)] ${
          isDarkSurface
            ? 'border-[#00E5FF]/45 bg-gradient-to-b from-[#17214C]/95 to-[#0D1433]/95 text-[#F7F9FF]'
            : 'border-paper-border dark:border-[#00E5FF]/40 bg-paper-card dark:bg-[#111B3D]/95 text-paper-ink dark:text-[#F7F9FF]'
        }`}
      >
        <div className="mx-auto mb-2.5 flex items-center justify-center gap-2">
          <GameIdentityMark gameId={gameId} variant="mark" size={34} />
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#986BFF]/75 bg-[#1B2252] text-[#F7F9FF]">
            <Pause className="h-5 w-5 fill-current" aria-hidden="true" />
          </span>
        </div>

        <h2 className="font-display text-2xl font-bold mb-1">Paused</h2>
        <p
          className={`text-xs mb-4 ${
            isDarkSurface ? 'text-[#A8B3CE]' : 'text-paper-muted dark:text-[#A8B3CE]'
          }`}
        >
          Your progress is saved for this session.
        </p>

        <div className="space-y-2.5">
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
              className={
                isDarkSurface
                  ? 'inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#986BFF]/45 bg-[#121A3F]/90 px-5 py-2 text-sm font-semibold text-[#F7F9FF] transition-colors hover:border-[#00E5FF]/60 hover:bg-[#1A2454]'
                  : 'gh-btn-secondary min-h-[44px] w-full px-5 py-2 text-sm'
              }
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Restart</span>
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
 * Shared 3 -> 2 -> 1 -> GO! Resume Countdown overlay (Screen 4).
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
