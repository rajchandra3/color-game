import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Gift, Sparkles, Volume2, VolumeX } from 'lucide-react';
import {
  FIRST_PARTY_PROMOS,
  PERSONAL_PROMOS_ENABLED,
  resolvePromoLinkRel,
} from '../services/promos.js';
import { HOUSE_SHOWCASE_DURATION_SEC } from '../services/rewardedVideo.js';
import { StudioDrawer } from './StudioDrawer.jsx';

const PLACEMENT_COPY = {
  rewarded_hint: {
    title: 'Watch Showcase for 0%-Penalty 50/50 Hint',
    rewardLabel: 'Claim Free 50/50 Hint',
  },
  streak_revive: {
    title: 'Watch Showcase to Revive Your Streak',
    rewardLabel: 'Revive Streak Now',
  },
  double_points: {
    title: 'Watch Showcase for 2x Round Points',
    rewardLabel: 'Activate 2x Points',
  },
  mystery_crate: {
    title: 'Watch Showcase & Spin Mystery Crate',
    rewardLabel: 'Open Mystery Crate',
  },
  hint_pack: {
    title: 'Watch Showcase for +2 Prism Hints',
    rewardLabel: 'Claim +2 Hints',
  },
  streak_shield: {
    title: 'Watch Showcase for +1 Streak Shield',
    rewardLabel: 'Claim +1 Shield',
  },
  double_points_pack: {
    title: 'Watch Showcase for +2 Chromatic 2x Surges',
    rewardLabel: 'Claim +2 2x Surges',
  },
  extra_undo: {
    title: 'Watch Showcase for Extra Undo',
    rewardLabel: 'Unlock Extra Undo',
  },
  peek_replay: {
    title: 'Watch Showcase to Peek Sequence',
    rewardLabel: 'Replay Sequence',
  },
  second_chance: {
    title: 'Watch Showcase for Second Chance',
    rewardLabel: 'Continue Run',
  },
  tile_peek: {
    title: 'Watch Showcase for 2s Board Peek',
    rewardLabel: 'Activate 2s Peek',
  },
  refresh_tray: {
    title: 'Watch Showcase to Refresh Block Tray',
    rewardLabel: 'Refresh Tray Now',
  },
  word_hint: {
    title: 'Watch Showcase to Reveal 1 Letter',
    rewardLabel: 'Reveal 1 Letter',
  },
  snake_revive: {
    title: 'Watch Showcase to Revive Snake Run',
    rewardLabel: 'Revive Snake',
  },
};

const STUDIO_REEL_APPS = FIRST_PARTY_PROMOS.slice(0, 5);
const CRATE_SPINNER_SLOTS = ['+2 Prism Hints', '+1 Streak Shield', '+2 2x Surges', 'Hint + Surge'];
const RECHARGE_DOT_COLORS = ['#E5484D', '#2F9E66', '#2563EB', '#F59E0B'];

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
  const canvasRef = useRef(null);
  const videoRef = useRef(null);
  const [secondsLeft, setSecondsLeft] = useState(HOUSE_SHOWCASE_DURATION_SEC);
  const [videoProgressPct, setVideoProgressPct] = useState(0);
  const [videoEnded, setVideoEnded] = useState(false);
  const [muted, setMuted] = useState(false);
  const [startOffset] = useState(() => Math.floor(Math.random() * STUDIO_REEL_APPS.length));

  const isDirectVideo = mode === 'direct_video' && Boolean(videoUrl);
  const elapsedSec = HOUSE_SHOWCASE_DURATION_SEC - secondsLeft;
  const sceneIndex = (startOffset + Math.floor(elapsedSec / 2)) % STUDIO_REEL_APPS.length;
  const promo = STUDIO_REEL_APPS[sceneIndex];
  const baseCopy = PLACEMENT_COPY[placement] || PLACEMENT_COPY.rewarded_hint;
  const copy = {
    title: title || baseCopy.title,
    rewardLabel: rewardLabel || baseCopy.rewardLabel,
  };
  const completed = isDirectVideo ? videoEnded : secondsLeft <= 0;

  useEffect(() => {
    if (!open) return undefined;
    setSecondsLeft(HOUSE_SHOWCASE_DURATION_SEC);
    setVideoProgressPct(0);
    setVideoEnded(false);
    return undefined;
  }, [open, videoUrl, mode]);

  // 8-second countdown timer for Tier 4 Studio Reel
  useEffect(() => {
    if (!open || isDirectVideo || completed) return undefined;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, isDirectVideo, completed]);

  // Animated RGB prism showcase canvas (Tier 4 Studio Reel)
  useEffect(() => {
    if (!open || isDirectVideo) return undefined;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext?.('2d');
    if (!canvas || !ctx) return undefined;

    let rafId = null;
    let phase = 0;
    const renderFrame = () => {
      phase += 0.035;
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#121316';
      ctx.fillRect(0, 0, w, h);

      const bars = [
        { color: '#E5484D', y: 34, amp: 0.5 + 0.4 * Math.sin(phase) },
        { color: '#2F9E66', y: 78, amp: 0.5 + 0.4 * Math.sin(phase + 2.1) },
        { color: '#2563EB', y: 122, amp: 0.5 + 0.4 * Math.sin(phase + 4.2) },
      ];
      for (const b of bars) {
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(28, b.y, w - 56, 22);
        ctx.fillStyle = b.color;
        ctx.fillRect(28, b.y, Math.max(24, (w - 56) * b.amp), 22);
      }
      rafId = requestAnimationFrame(renderFrame);
    };
    rafId = requestAnimationFrame(renderFrame);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [open, isDirectVideo]);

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
        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          aria-label={muted ? 'Unmute showcase' : 'Mute showcase'}
          className="rounded-lg p-1.5 text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink"
        >
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          {!isDirectVideo ? (
            PERSONAL_PROMOS_ENABLED ? (
              <a
                href={promo.ctaUrl}
                target="_blank"
                rel={resolvePromoLinkRel(promo.ctaUrl)}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border px-3 py-2 text-xs font-semibold hover:border-paper-ink/40"
              >
                <span>{promo.ctaLabel}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            ) : (
              <span className="text-xs font-medium text-paper-muted dark:text-graphite-muted">
                Study Break Recharge
              </span>
            )
          ) : (
            <span className="text-xs text-paper-muted dark:text-graphite-muted">
              Sponsored Video Feed
            </span>
          )}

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
        <div className="relative overflow-hidden rounded-xl border border-graphite-border bg-graphite-bg">
          {isDirectVideo ? (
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
          ) : (
            <>
              <canvas ref={canvasRef} width={420} height={190} className="block w-full h-[176px]" />
              {PERSONAL_PROMOS_ENABLED ? (
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent p-3 text-white space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/80">
                      <Sparkles className="h-3 w-3 text-amber-400" aria-hidden="true" />
                      Studio Reel · {promo.name}
                    </span>
                    <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-white">
                      {promo.badge}
                    </span>
                  </div>
                  <div className="font-display text-sm font-bold">{promo.title}</div>
                  <div className="flex items-center gap-1" aria-hidden="true">
                    {STUDIO_REEL_APPS.map((item, idx) => (
                      <span
                        key={item.id}
                        className={`h-1 rounded-full transition-all ${
                          idx === sceneIndex ? 'w-5 bg-white' : 'w-2 bg-white/30'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              ) : (
                <div
                  data-testid="study-break-recharge-overlay"
                  className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent p-3 text-white space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/80">
                      <Sparkles className="h-3 w-3 text-amber-400" aria-hidden="true" />
                      Study Break Recharge
                    </span>
                    <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-white">
                      Focus Reset
                    </span>
                  </div>
                  <div className="font-display text-sm font-bold">
                    Take a quick breather — charging your next boost
                  </div>
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    {RECHARGE_DOT_COLORS.map((hex, idx) => {
                      const active = elapsedSec % RECHARGE_DOT_COLORS.length === idx;
                      return (
                        <span
                          key={hex}
                          className={`h-1.5 rounded-full transition-all ${active ? 'w-5' : 'w-2 opacity-50'}`}
                          style={{ backgroundColor: hex }}
                        />
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
          <div className="absolute right-2.5 top-2.5 rounded-full bg-black/75 px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-white">
            {completed ? 'Reward ready' : isDirectVideo ? `${videoProgressPct}%` : `${secondsLeft}s`}
          </div>
        </div>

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
              <span>{completed ? 'Locked & ready!' : 'Rolling odds…'}</span>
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
