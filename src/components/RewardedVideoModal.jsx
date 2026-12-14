import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Coffee, Gift, Volume2, VolumeX } from 'lucide-react';
import { AD_SLOTS, REWARDED_FILL_TIMEOUT_MS, mountAdSlot } from '../services/adsManager.js';
import { HOUSE_SHOWCASE_DURATION_SEC } from '../services/rewardedVideo.js';
import { AdSlot } from './AdSlot.jsx';
import { StudioDrawer } from './StudioDrawer.jsx';

const PLACEMENT_COPY = {
  rewarded_hint: {
    title: 'Short Break for 0%-Penalty 50/50 Hint',
    rewardLabel: 'Claim Free 50/50 Hint',
  },
  streak_revive: {
    title: 'Short Break to Revive Your Streak',
    rewardLabel: 'Revive Streak Now',
  },
  double_points: {
    title: 'Short Break for 2x Round Points',
    rewardLabel: 'Activate 2x Points',
  },
  mystery_crate: {
    title: 'Short Break & Spin Mystery Crate',
    rewardLabel: 'Open Mystery Crate',
  },
  hint_pack: {
    title: 'Short Break for +2 Prism Hints',
    rewardLabel: 'Claim +2 Hints',
  },
  streak_shield: {
    title: 'Short Break for +1 Streak Shield',
    rewardLabel: 'Claim +1 Shield',
  },
  double_points_pack: {
    title: 'Short Break for +2 Chromatic 2x Surges',
    rewardLabel: 'Claim +2 2x Surges',
  },
  extra_undo: {
    title: 'Short Break for Extra Undo',
    rewardLabel: 'Unlock Extra Undo',
  },
  peek_replay: {
    title: 'Short Break to Peek Sequence',
    rewardLabel: 'Replay Sequence',
  },
  second_chance: {
    title: 'Short Break for Second Chance',
    rewardLabel: 'Continue Run',
  },
  tile_peek: {
    title: 'Short Break for 2s Board Peek',
    rewardLabel: 'Activate 2s Peek',
  },
  refresh_tray: {
    title: 'Short Break to Refresh Block Tray',
    rewardLabel: 'Refresh Tray Now',
  },
  word_hint: {
    title: 'Short Break to Reveal 1 Letter',
    rewardLabel: 'Reveal 1 Letter',
  },
  snake_revive: {
    title: 'Short Break to Revive Snake Run',
    rewardLabel: 'Revive Snake',
  },
};

const PLACEMENT_TIPS = {
  rewarded_hint: 'Tip: Compare the strongest R, G, or B channel first to narrow tiles fast.',
  streak_revive: 'Tip: Keep accuracy steady on Flow rounds to scale your multiplier.',
  double_points: 'Tip: Combine a 2x round with an active streak for maximum score gain.',
  mystery_crate: 'Tip: Opening crates advances your daily quest toward bonus power-ups.',
  extra_undo: 'Tip: Keep your highest tile anchored in one corner while sliding.',
  peek_replay: 'Tip: Say each pad position rhythmically as you watch the sequence.',
  second_chance: 'Tip: Watch ahead two lanes on Cube Runner 3D to spot prism chains early.',
  tile_peek: 'Tip: Scan pairs from top-left to bottom-right during the 2-second peek.',
  refresh_tray: 'Tip: Save 3x3 pockets on the board before dropping large tray shapes.',
  word_hint: 'Tip: Common consonants like R, S, T, L, N narrow candidate words quickly.',
  snake_revive: 'Tip: Loop safely along outer walls when your tail grows long.',
};

const DEFAULT_FALLBACK_TIP = 'Tip: Take a deep breath — your reward will unlock in a moment.';
const CRATE_SPINNER_SLOTS = ['+2 Prism Hints', '+1 Streak Shield', '+2 2x Surges', 'Hint + Surge'];

export function RewardedVideoModal({
  open = false,
  placement = 'rewarded_hint',
  videoUrl = '',
  mode = 'house_showcase',
  title,
  rewardLabel,
  onComplete,
  onDismiss,
}) {
  const adSlotRef = useRef(null);
  const videoRef = useRef(null);
  const [secondsLeft, setSecondsLeft] = useState(HOUSE_SHOWCASE_DURATION_SEC);
  const [videoProgressPct, setVideoProgressPct] = useState(0);
  const [videoEnded, setVideoEnded] = useState(false);
  const [muted, setMuted] = useState(false);
  const [adState, setAdState] = useState('loading'); // 'loading' | 'filled' | 'fallback'

  const isDirectVideo = mode === 'direct_video' && Boolean(videoUrl);
  const elapsedSec = HOUSE_SHOWCASE_DURATION_SEC - secondsLeft;
  const baseCopy = PLACEMENT_COPY[placement] || PLACEMENT_COPY.rewarded_hint;
  const copy = {
    title: title || baseCopy.title,
    rewardLabel: rewardLabel || baseCopy.rewardLabel,
  };
  const fallbackTip = PLACEMENT_TIPS[placement] || DEFAULT_FALLBACK_TIP;
  const completed = isDirectVideo ? videoEnded : secondsLeft <= 0;

  useEffect(() => {
    if (!open) return undefined;
    setSecondsLeft(HOUSE_SHOWCASE_DURATION_SEC);
    setVideoProgressPct(0);
    setVideoEnded(false);
    setAdState('loading');
    return undefined;
  }, [open, videoUrl, mode]);

  // Countdown timer for AdSense / calm fallback break
  useEffect(() => {
    if (!open || isDirectVideo || completed) return undefined;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, isDirectVideo, completed]);

  // Layout-ready mount for AdSense break drawer across Chrome/Safari/Firefox/WebViews
  useEffect(() => {
    if (!open || isDirectVideo || completed) return undefined;

    let cancelled = false;
    let rafId = null;
    let fallbackTimer = null;
    let resizeObs = null;
    let mounted = false;
    let attempts = 0;

    const triggerFallbackCountdown = () => {
      if (cancelled) return;
      setAdState('fallback');
      setSecondsLeft((prev) => Math.min(prev, 2));
    };

    const attemptMount = () => {
      if (cancelled || mounted) return true;
      const el = adSlotRef.current;
      if (!el) return false;
      const width = typeof el.offsetWidth === 'number' ? el.offsetWidth : 0;
      if (width <= 0) return false;

      mounted = true;
      resizeObs?.disconnect?.();
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }

      const res = mountAdSlot(el, {
        trigger: 'rewarded_fallback_break',
        fillTimeoutMs: REWARDED_FILL_TIMEOUT_MS,
        onStatusChange: (status) => {
          if (cancelled) return;
          if (status === 'filled') {
            setAdState('filled');
          } else if (status === 'blocked' || status === 'unfilled') {
            triggerFallbackCountdown();
          }
        },
      });

      if (res?.blocked || !res?.activated) {
        triggerFallbackCountdown();
      } else if (res?.preview) {
        setAdState('filled');
      }
      return true;
    };

    const scheduleCheck = () => {
      if (attemptMount() || cancelled) return;
      attempts += 1;
      if (attempts < 8 && typeof window?.requestAnimationFrame === 'function') {
        rafId = window.requestAnimationFrame(scheduleCheck);
      }
    };

    scheduleCheck();

    if (!mounted && adSlotRef.current && typeof window?.ResizeObserver === 'function') {
      resizeObs = new window.ResizeObserver(() => {
        attemptMount();
      });
      resizeObs.observe(adSlotRef.current);
    }

    if (!mounted && typeof window?.setTimeout === 'function') {
      fallbackTimer = window.setTimeout(() => {
        if (!mounted && !attemptMount()) {
          triggerFallbackCountdown();
        }
      }, 500);
    }

    return () => {
      cancelled = true;
      if (rafId !== null) window.cancelAnimationFrame?.(rafId);
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
      resizeObs?.disconnect?.();
    };
  }, [open, isDirectVideo, completed]);

  const handleCloseEarly = () => {
    onDismiss?.({ granted: false, reason: 'dismissed' });
  };

  const handleClaim = () => {
    if (!completed) return;
    onComplete?.({ granted: true, reason: 'completed' });
  };

  const progressPct = isDirectVideo
    ? videoProgressPct
    : Math.round(((HOUSE_SHOWCASE_DURATION_SEC - secondsLeft) / HOUSE_SHOWCASE_DURATION_SEC) * 100);
  const spinnerIdx = elapsedSec % CRATE_SPINNER_SLOTS.length;

  return (
    <StudioDrawer
      open={open}
      onClose={handleCloseEarly}
      title={copy.title}
      titleId="rewarded-video-title"
      testId="rewarded-video-modal"
      closeButtonTestId="rewarded-video-close-btn"
      backdropDismiss={false}
      maxWidthClass="md:w-[min(90vw,420px)]"
      headerExtra={
        isDirectVideo ? (
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Unmute break' : 'Mute break'}
            className="rounded-lg p-1.5 text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        ) : null
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-paper-muted dark:text-graphite-muted">
            {isDirectVideo ? 'Sponsored Video Feed' : 'Gaming Hub Break'}
          </span>

          <button
            type="button"
            disabled={!completed}
            onClick={handleClaim}
            data-testid="rewarded-video-claim-btn"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-45 disabled:cursor-not-allowed hover:bg-emerald-500 transition-colors"
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {completed
                ? copy.rewardLabel
                : isDirectVideo
                  ? 'Watching video…'
                  : `Wait ${secondsLeft}s…`}
            </span>
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {isDirectVideo ? (
          <div className="relative overflow-hidden rounded-xl border border-graphite-border bg-graphite-bg">
            <video
              ref={videoRef}
              src={videoUrl}
              muted={muted}
              playsInline
              autoPlay
              data-testid="rewarded-direct-video"
              onTimeUpdate={(e) => {
                const el = e.currentTarget;
                if (el.duration > 0) {
                  setVideoProgressPct(Math.min(100, Math.round((el.currentTime / el.duration) * 100)));
                }
              }}
              onEnded={() => {
                setVideoProgressPct(100);
                setVideoEnded(true);
              }}
              onError={() => {
                onDismiss?.({ granted: false, reason: 'video_error' });
              }}
              className="block w-full h-[180px] object-cover bg-black"
            />
            <div className="absolute right-2.5 top-2.5 rounded-full bg-black/75 px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-white">
              {completed ? 'Reward ready' : `${videoProgressPct}%`}
            </div>
          </div>
        ) : !completed ? (
          <div
            data-testid="rewarded-ad-break-panel"
            className="relative overflow-hidden rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-2"
          >
            {adState === 'fallback' ? (
              <div
                data-testid="rewarded-fallback-notice"
                className="flex flex-col items-center justify-center gap-2 rounded-lg border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-4 py-6 text-center"
              >
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-paper-surface dark:bg-graphite-surface text-[var(--accent-primary)]">
                  <Coffee className="h-4 w-4" aria-hidden="true" />
                </div>
                <p className="text-xs sm:text-sm font-medium text-paper-ink dark:text-graphite-ink">
                  No ad available in this browser right now
                </p>
                <p className="text-xs text-paper-muted dark:text-graphite-muted max-w-[30ch]">
                  {fallbackTip}
                </p>
              </div>
            ) : (
              <AdSlot
                slotRef={adSlotRef}
                testId="rewarded-fallback-ad-slot"
                managed="rewarded"
                load="rewarded"
                location="rewarded-fallback-ad"
                slot={AD_SLOTS.desktopRail}
                format="auto"
                fullWidthResponsive="true"
                variant="rewarded"
              />
            )}
            <div className="mt-2 flex items-center justify-between px-1 text-xs text-paper-muted dark:text-graphite-muted">
              <span>{adState === 'fallback' ? 'Finishing short break' : 'Break timer'}</span>
              <span className="font-mono font-semibold tabular-nums text-paper-ink dark:text-graphite-ink">
                {secondsLeft}s
              </span>
            </div>
          </div>
        ) : (
          <div
            data-testid="rewarded-break-complete-panel"
            className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-300"
          >
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Break complete · Reward ready</span>
            </span>
            <span className="font-mono tabular-nums">100%</span>
          </div>
        )}

        {placement === 'mystery_crate' && (
          <div
            data-testid="mystery-crate-preview"
            className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-2.5 space-y-1.5"
          >
            <div className="flex items-center justify-between text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              <span className="inline-flex items-center gap-1">
                <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                Mystery Crate Spin Preview
              </span>
              <span>{completed ? 'Ready' : 'Rolling odds…'}</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[0, 1, 2].map((slotOffset) => {
                const label = CRATE_SPINNER_SLOTS[(spinnerIdx + slotOffset) % CRATE_SPINNER_SLOTS.length];
                const isCenter = slotOffset === 1;
                return (
                  <div
                    key={slotOffset}
                    className={`rounded-lg border px-2 py-1.5 text-center font-mono text-[10px] font-semibold transition-all ${
                      isCenter
                        ? 'border-amber-500 bg-paper-card dark:bg-graphite-card text-paper-ink dark:text-graphite-ink shadow-sm'
                        : 'border-paper-border/60 dark:border-graphite-border/60 bg-paper-surface/70 dark:bg-graphite-surface/70 text-paper-muted dark:text-graphite-muted opacity-70'
                    }`}
                  >
                    {label}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Progress bar */}
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-paper-border dark:bg-graphite-border">
          <div
            className="h-full bg-pigment-green transition-[width] duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>
    </StudioDrawer>
  );
}
