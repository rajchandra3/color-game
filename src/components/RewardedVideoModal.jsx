import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Volume2, VolumeX, X } from 'lucide-react';
import { FIRST_PARTY_PROMOS, resolvePromoLinkRel } from '../services/promos.js';
import { HOUSE_SHOWCASE_DURATION_SEC } from '../services/rewardedVideo.js';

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
};

export function RewardedVideoModal({
  open = false,
  placement = 'rewarded_hint',
  onComplete,
  onDismiss,
}) {
  const dialogRef = useRef(null);
  const canvasRef = useRef(null);
  const [secondsLeft, setSecondsLeft] = useState(HOUSE_SHOWCASE_DURATION_SEC);
  const [muted, setMuted] = useState(false);
  const [promoIdx] = useState(() => Math.floor(Math.random() * FIRST_PARTY_PROMOS.length));

  const promo = FIRST_PARTY_PROMOS[promoIdx % FIRST_PARTY_PROMOS.length];
  const copy = PLACEMENT_COPY[placement] || PLACEMENT_COPY.rewarded_hint;
  const completed = secondsLeft <= 0;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    if (open && !dialog.open) {
      setSecondsLeft(HOUSE_SHOWCASE_DURATION_SEC);
      dialog.showModal?.();
    } else if (!open && dialog.open) {
      dialog.close?.();
    }
    return undefined;
  }, [open]);

  // 8-second countdown timer
  useEffect(() => {
    if (!open || completed) return undefined;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, completed]);

  // Animated RGB showcase canvas
  useEffect(() => {
    if (!open) return undefined;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext?.('2d');
    if (!canvas || !ctx) return undefined;

    let rafId = null;
    let phase = 0;
    const renderFrame = () => {
      phase += 0.03;
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#121316';
      ctx.fillRect(0, 0, w, h);

      const bars = [
        { color: '#E5484D', y: 40, amp: 0.5 + 0.4 * Math.sin(phase) },
        { color: '#2F9E66', y: 92, amp: 0.5 + 0.4 * Math.sin(phase + 2.1) },
        { color: '#2563EB', y: 144, amp: 0.5 + 0.4 * Math.sin(phase + 4.2) },
      ];
      for (const b of bars) {
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(28, b.y, w - 56, 26);
        ctx.fillStyle = b.color;
        ctx.fillRect(28, b.y, Math.max(24, (w - 56) * b.amp), 26);
      }
      rafId = requestAnimationFrame(renderFrame);
    };
    rafId = requestAnimationFrame(renderFrame);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [open]);

  const handleCloseEarly = () => {
    dialogRef.current?.close?.();
    onDismiss?.({ granted: false, reason: 'dismissed' });
  };

  const handleClaim = () => {
    if (!completed) return;
    dialogRef.current?.close?.();
    onComplete?.({ granted: true, reason: 'completed' });
  };

  const progressPct = Math.round(
    ((HOUSE_SHOWCASE_DURATION_SEC - secondsLeft) / HOUSE_SHOWCASE_DURATION_SEC) * 100
  );

  return (
    <dialog
      ref={dialogRef}
      closedby="none"
      aria-labelledby="rewarded-video-title"
      data-testid="rewarded-video-modal"
      className="m-auto w-[min(94vw,460px)] rounded-2xl border border-paper-border dark:border-graphite-border p-0 shadow-2xl overflow-hidden"
    >
      <div className="flex items-center justify-between border-b border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-4 py-3">
        <h1 id="rewarded-video-title" className="font-display text-sm font-bold">
          {copy.title}
        </h1>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Unmute showcase' : 'Mute showcase'}
            className="rounded-lg p-1.5 text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={handleCloseEarly}
            aria-label="Close rewarded showcase"
            data-testid="rewarded-video-close-btn"
            className="rounded-lg p-1.5 text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="relative overflow-hidden rounded-xl border border-graphite-border bg-graphite-bg">
          <canvas ref={canvasRef} width={420} height={200} className="block w-full h-[170px]" />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-3 text-white">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-white/75">
              Featured Studio App · {promo.name}
            </div>
            <div className="font-display text-sm font-bold">{promo.title}</div>
          </div>
          <div className="absolute right-2.5 top-2.5 rounded-full bg-black/75 px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-white">
            {completed ? 'Reward ready' : `${secondsLeft}s`}
          </div>
        </div>

        {/* Progress bar */}
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-paper-border dark:bg-graphite-border">
          <div
            className="h-full bg-pigment-green transition-[width] duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <a
            href={promo.ctaUrl}
            target="_blank"
            rel={resolvePromoLinkRel(promo.ctaUrl)}
            className="inline-flex items-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border px-3 py-2 text-xs font-semibold hover:border-paper-ink/40"
          >
            <span>{promo.ctaLabel}</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>

          <button
            type="button"
            disabled={!completed}
            onClick={handleClaim}
            data-testid="rewarded-video-claim-btn"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-45 disabled:cursor-not-allowed hover:bg-emerald-500 transition-colors"
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{completed ? copy.rewardLabel : `Wait ${secondsLeft}s…`}</span>
          </button>
        </div>
      </div>
    </dialog>
  );
}
