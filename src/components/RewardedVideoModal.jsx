import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Coffee, Gift, Volume2, VolumeX } from 'lucide-react';
import { AD_SLOTS, mountAdSlot } from '../services/adsManager.js';
import { HOUSE_SHOWCASE_DURATION_SEC } from '../services/rewardedVideo.js';
import { AdSlot } from './AdSlot.jsx';
import { StudioDrawer } from './StudioDrawer.jsx';

const REWARDED_RETRY_TIMEOUT_MS = 3200;
const REWARDED_AD_SLOT_WATERFALL = [
  { slot: AD_SLOTS.desktopRightRail, format: 'rectangle' },
  { slot: AD_SLOTS.horizontalSecondary, format: 'auto' },
  { slot: AD_SLOTS.desktopLeftRail, format: 'rectangle' },
];

const PLACEMENT_COPY = {
  rewarded_hint: {
    title: 'Short Break for 0%-Penalty 50/50 Hint',
    rewardLabel: 'Claim Free 50/50 Hint',
    perkSummary: 'Eliminate half the wrong color tiles without losing round points.',
  },
  streak_revive: {
    title: 'Short Break to Revive Your Streak',
    rewardLabel: 'Revive Streak Now',
    perkSummary: 'Restore your active streak and multiplier for the next round.',
  },
  blitz_extra_time: {
    title: 'Short Break for +15s Extra Time',
    rewardLabel: 'Resume Blitz (+15s)',
    perkSummary: 'Add 15 bonus seconds to your Blitz clock and keep your score climbing.',
  },
  double_points: {
    title: 'Short Break for 2x Round Points',
    rewardLabel: 'Activate 2x Points',
    perkSummary: 'Double all points earned on this round.',
  },
  mystery_crate: {
    title: 'Short Break & Spin Mystery Crate',
    rewardLabel: 'Open Mystery Crate',
    perkSummary: 'Unlock bonus hints, streak shields, or 2x surges for your vault.',
  },
  hint_pack: {
    title: 'Short Break for +2 Prism Hints',
    rewardLabel: 'Claim +2 Hints',
    perkSummary: 'Add 2 penalty-free 50/50 hints to your Power-Up Vault.',
  },
  streak_shield: {
    title: 'Short Break for +1 Streak Shield',
    rewardLabel: 'Claim +1 Shield',
    perkSummary: 'Automatically protect your streak on your next missed tile.',
  },
  double_points_pack: {
    title: 'Short Break for +2 Chromatic 2x Surges',
    rewardLabel: 'Claim +2 2x Surges',
    perkSummary: 'Add 2 on-demand 2x score boosters to your Power-Up Vault.',
  },
  extra_undo: {
    title: 'Short Break for Extra Undo',
    rewardLabel: 'Unlock Extra Undo',
    perkSummary: 'Step back from a stuck board and keep merging toward 2048+.',
  },
  peek_replay: {
    title: 'Short Break to Peek Sequence',
    rewardLabel: 'Replay Sequence',
    perkSummary: 'Watch the current Memory Pulse pattern again before tapping.',
  },
  second_chance: {
    title: 'Short Break for Second Chance',
    rewardLabel: 'Continue Run',
    perkSummary: 'Replay this level’s pattern and keep your Memory Pulse streak alive.',
  },
  tile_peek: {
    title: 'Short Break for 2s Board Peek',
    rewardLabel: 'Activate 2s Peek',
    perkSummary: 'Flip every unmatched card face-up for 2 seconds.',
  },
  refresh_tray: {
    title: 'Short Break to Rescue Block Tray',
    rewardLabel: 'Deal Rescue Tray',
    perkSummary: 'Deal a fresh 3-piece tray guaranteed to fit your current board.',
  },
  word_hint: {
    title: 'Short Break to Reveal 1 Letter',
    rewardLabel: 'Reveal 1 Letter',
    perkSummary: 'Lock in one unguessed target letter in its exact slot.',
  },
  word_extra_guess: {
    title: 'Short Break for +1 Extra Try',
    rewardLabel: 'Unlock Extra Try',
    perkSummary: 'Reopen your board with 1 bonus guess plus a revealed letter clue.',
  },
  snake_revive: {
    title: 'Short Break to Revive Snake Run',
    rewardLabel: 'Revive Snake',
    perkSummary: 'Clear a safe path ahead and resume with a 3-2-1 countdown.',
  },
  prism_revive: {
    title: 'Short Break to Revive Prism Rush',
    rewardLabel: 'Revive & Continue',
    perkSummary: 'Clear obstacles ahead and resume your run at full score & distance.',
  },
  stack_revive: {
    title: 'Short Break to Revive Tower',
    rewardLabel: 'Revive Tower',
    perkSummary: 'Stabilize your top slab and resume building with a 3-2-1 countdown.',
  },
  pulse_ring_revive: {
    title: 'Short Break to Revive Pulse Streak',
    rewardLabel: 'Revive Pulse Run',
    perkSummary: 'Restore your score and combo streak with a 3-2-1 countdown.',
  },
  marble_star_magnet: {
    title: 'Short Break to Collect Stage Stars',
    rewardLabel: 'Activate Star Magnet',
    perkSummary: 'Pull all remaining golden stars on this stage straight to your marble.',
  },
};

const PLACEMENT_TIPS = {
  rewarded_hint: 'Tip: Compare the strongest R, G, or B channel first to narrow tiles fast.',
  streak_revive: 'Tip: Keep accuracy steady on Flow rounds to scale your multiplier.',
  blitz_extra_time: 'Tip: Every 2+ match streak adds +2 extra seconds automatically.',
  double_points: 'Tip: Combine a 2x round with an active streak for maximum score gain.',
  mystery_crate: 'Tip: Opening crates advances your daily quest toward bonus power-ups.',
  extra_undo: 'Tip: Keep your highest tile anchored in one corner while sliding.',
  peek_replay: 'Tip: Say each pad position rhythmically as you watch the sequence.',
  second_chance: 'Tip: Group long patterns into 3-pad chunks so they are easier to recall.',
  tile_peek: 'Tip: Scan pairs from top-left to bottom-right during the 2-second peek.',
  refresh_tray: 'Tip: Save 3x3 pockets on the board before dropping large tray shapes.',
  word_hint: 'Tip: Common consonants like R, S, T, L, N narrow candidate words quickly.',
  word_extra_guess: 'Tip: Check yellow letters carefully — they belong in a different slot.',
  snake_revive: 'Tip: Loop safely along outer walls when your tail grows long.',
  prism_revive: 'Tip: Look two waves ahead along the neon lanes to line up prism chains.',
  stack_revive: 'Tip:Five consecutive perfect drops widen your slab automatically.',
  pulse_ring_revive: 'Tip: Tap right as the cyan ring enters the outer edge of the gold band.',
  marble_star_magnet: 'Tip: Use gentle counter-tilts to brake smoothly before the moss goal.',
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
  const [retryAttempt, setRetryAttempt] = useState(0);

  const isDirectVideo = mode === 'direct_video' && Boolean(videoUrl);
  const elapsedSec = HOUSE_SHOWCASE_DURATION_SEC - secondsLeft;
  const baseCopy = PLACEMENT_COPY[placement] || PLACEMENT_COPY.rewarded_hint;
  const copy = {
    title: title || baseCopy.title,
    rewardLabel: rewardLabel || baseCopy.rewardLabel,
    perkSummary: baseCopy.perkSummary || 'Watch a short opt-in break to unlock your in-game boost.',
  };
  const fallbackTip = PLACEMENT_TIPS[placement] || DEFAULT_FALLBACK_TIP;
  const completed = isDirectVideo ? videoEnded : secondsLeft <= 0;
  const activeAdConfig =
    REWARDED_AD_SLOT_WATERFALL[Math.min(retryAttempt, REWARDED_AD_SLOT_WATERFALL.length - 1)];

  useEffect(() => {
    if (!open) return undefined;
    setSecondsLeft(HOUSE_SHOWCASE_DURATION_SEC);
    setVideoProgressPct(0);
    setVideoEnded(false);
    setAdState('loading');
    setRetryAttempt(0);
    return undefined;
  }, [open, videoUrl, mode]);

  // Countdown timer for AdSense / calm fallback break indicator
  useEffect(() => {
    if (!open || isDirectVideo || secondsLeft <= 0) return undefined;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, isDirectVideo, secondsLeft]);

  // Layout-ready mount for AdSense break drawer with multi-slot auto-retry on unfill
  useEffect(() => {
    if (!open || isDirectVideo || adState === 'fallback' || adState === 'filled') return undefined;

    let cancelled = false;
    let rafId = null;
    let resizeObs = null;
    let mounted = false;
    let attempts = 0;

    const handleSlotFailure = (blocked) => {
      if (cancelled) return;
      if (!blocked && retryAttempt < REWARDED_AD_SLOT_WATERFALL.length - 1) {
        setRetryAttempt((prev) => prev + 1);
        return;
      }
      setAdState('fallback');
    };

    const attemptMount = () => {
      if (cancelled || mounted) return true;
      const el = adSlotRef.current;
      if (!el) return false;
      const width = typeof el.offsetWidth === 'number' ? el.offsetWidth : 0;
      if (width <= 0) return false;

      mounted = true;
      resizeObs?.disconnect?.();

      const res = mountAdSlot(el, {
        trigger: `rewarded_break_attempt_${retryAttempt + 1}`,
        fillTimeoutMs: REWARDED_RETRY_TIMEOUT_MS,
        onStatusChange: (status) => {
          if (cancelled) return;
          if (status === 'filled') {
            setAdState('filled');
          } else if (status === 'blocked') {
            handleSlotFailure(true);
          } else if (status === 'unfilled') {
            handleSlotFailure(false);
          }
        },
      });

      if (res?.blocked) {
        handleSlotFailure(true);
      } else if (!res?.activated) {
        handleSlotFailure(false);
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

    return () => {
      cancelled = true;
      if (rafId !== null) window.cancelAnimationFrame?.(rafId);
      resizeObs?.disconnect?.();
    };
  }, [open, isDirectVideo, retryAttempt, adState]);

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
            {isDirectVideo ? 'Sponsored Video Feed' : 'Opt-in Reward · Zero page ads'}
          </span>

          <button
            type="button"
            disabled={!completed}
            onClick={handleClaim}
            data-testid="rewarded-video-claim-btn"
            className="gh-btn-primary inline-flex min-h-[42px] items-center gap-1.5 px-4 py-2 text-xs font-bold disabled:opacity-45 disabled:cursor-not-allowed"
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
        <div
          data-testid="rewarded-perk-banner"
          className="rounded-xl border border-[#E5A91A]/45 bg-[#FFF6D6]/85 dark:bg-[#2A2416]/85 px-3 py-2 text-xs font-medium text-[#7A4B00] dark:text-[#FFE066]"
        >
          {copy.perkSummary}
        </div>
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
        ) : (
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
                key={`rewarded-slot-${retryAttempt}`}
                slotRef={adSlotRef}
                testId="rewarded-fallback-ad-slot"
                managed="rewarded"
                load="rewarded"
                location="rewarded-fallback-ad"
                slot={activeAdConfig.slot}
                format={activeAdConfig.format}
                fullWidthResponsive="false"
                variant="rewarded"
              />
            )}
            <div className="mt-2 flex items-center justify-between px-1 text-xs text-paper-muted dark:text-graphite-muted">
              <span>
                {adState === 'fallback'
                  ? 'No ad available right now'
                  : adState === 'filled'
                    ? 'Sponsored break'
                    : retryAttempt > 0
                      ? `Retrying ad (${retryAttempt + 1}/${REWARDED_AD_SLOT_WATERFALL.length})…`
                      : 'Loading ad'}
              </span>
              <span className="font-mono font-semibold tabular-nums text-paper-ink dark:text-graphite-ink">
                {secondsLeft > 0 ? `${secondsLeft}s` : 'Ready'}
              </span>
            </div>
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
