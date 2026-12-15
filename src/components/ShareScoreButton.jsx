import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download, Link2, MessageCircle, Share2 } from 'lucide-react';
import { StudioDrawer } from './StudioDrawer.jsx';
import {
  buildShareFileName,
  buildShareMoment,
  buildWhatsAppUrl,
  copyShareText,
  downloadBlob,
  generateShareCardBlob,
  shareMoment,
  trackShareEvent,
} from '../services/shareCard.js';

/**
 * Celebratory score-card share entry point used by every game-over overlay.
 *
 * Props: gameId, score, unit?, isNewBest?, headline?, highlight?, stats?, playerName?,
 * testId?, label?, emphasize? (defaults to isNewBest), className?
 */
export function ShareScoreButton({
  gameId,
  score,
  unit,
  isNewBest = false,
  headline = '',
  highlight = '',
  stats = [],
  playerName = '',
  testId = 'share-score-btn',
  label = 'Share score',
  emphasize,
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const statsKey = JSON.stringify(stats || []);
  const moment = useMemo(
    () => buildShareMoment({ gameId, score, unit, isNewBest, headline, highlight, stats, playerName }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gameId, score, unit, isNewBest, headline, highlight, statsKey, playerName, open]
  );
  const strong = typeof emphasize === 'boolean' ? emphasize : Boolean(isNewBest || moment.beatChallenge);

  const handleOpen = (e) => {
    e?.stopPropagation?.();
    setOpen(true);
    trackShareEvent('score_share_opened', moment);
  };

  return (
    <>
      <button
        type="button"
        data-testid={testId}
        onClick={handleOpen}
        onPointerDown={(e) => e.stopPropagation()}
        className={
          strong
            ? `inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 ${className}`
            : `inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3.5 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink transition-colors hover:bg-paper-surface dark:hover:bg-graphite-surface ${className}`
        }
        style={strong ? { backgroundColor: moment.accent } : undefined}
      >
        <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{label}</span>
      </button>
      <ShareScoreSheet open={open} moment={moment} onClose={() => setOpen(false)} />
    </>
  );
}

export function ShareScoreSheet({ open, moment, onClose }) {
  const [blob, setBlob] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [status, setStatus] = useState('idle'); // idle | rendering | ready | unavailable
  const [notice, setNotice] = useState('');
  const urlRef = useRef('');

  useEffect(() => {
    if (!open || !moment) return undefined;
    let cancelled = false;
    setStatus('rendering');
    setNotice('');
    generateShareCardBlob(moment).then((b) => {
      if (cancelled) return;
      setBlob(b);
      if (b && typeof URL?.createObjectURL === 'function') {
        const url = URL.createObjectURL(b);
        urlRef.current = url;
        setPreviewUrl(url);
        setStatus('ready');
      } else {
        setPreviewUrl('');
        setStatus('unavailable');
      }
    });
    return () => {
      cancelled = true;
      if (urlRef.current) {
        URL.revokeObjectURL?.(urlRef.current);
        urlRef.current = '';
      }
    };
  }, [open, moment]);

  const flash = useCallback((msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 2200);
  }, []);

  const handleShare = async () => {
    const method = await shareMoment(moment, blob);
    if (method === 'cancelled') return;
    trackShareEvent('score_shared', moment, { method });
    if (method === 'clipboard') flash('Challenge link copied');
    else if (method === 'failed') flash('Sharing is not available here');
  };

  const handleWhatsApp = () => {
    trackShareEvent('score_shared', moment, { method: 'whatsapp' });
    window.open?.(buildWhatsAppUrl(moment), '_blank', 'noopener,noreferrer');
  };

  const handleCopy = async () => {
    const ok = await copyShareText(moment);
    trackShareEvent('score_shared', moment, { method: ok ? 'copy_link' : 'copy_failed' });
    flash(ok ? 'Challenge link copied' : 'Copy is not available here');
  };

  const handleDownload = () => {
    const ok = downloadBlob(blob, buildShareFileName(moment));
    trackShareEvent('score_shared', moment, { method: ok ? 'download' : 'download_failed' });
    if (ok) flash('Image saved');
  };

  if (!moment) return null;

  return (
    <StudioDrawer
      open={open}
      onClose={onClose}
      title="Share your run"
      titleId="share-score-title"
      testId="share-score-sheet"
      closeButtonTestId="share-score-close-btn"
      maxWidthClass="md:w-[min(92vw,440px)]"
      footer={
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            data-testid="share-score-native-btn"
            onClick={handleShare}
            className="col-span-2 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white hover:opacity-90 transition-opacity"
            style={{ backgroundColor: moment.accent }}
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span>Share with friends</span>
          </button>
          <button
            type="button"
            data-testid="share-score-whatsapp-btn"
            onClick={handleWhatsApp}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border px-3 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:bg-paper-surface dark:hover:bg-graphite-surface"
          >
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>WhatsApp</span>
          </button>
          <button
            type="button"
            data-testid="share-score-copy-btn"
            onClick={handleCopy}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border px-3 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:bg-paper-surface dark:hover:bg-graphite-surface"
          >
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Copy link</span>
          </button>
          <button
            type="button"
            data-testid="share-score-download-btn"
            onClick={handleDownload}
            disabled={!blob}
            className="col-span-2 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-paper-muted dark:text-graphite-muted hover:text-paper-ink dark:hover:text-graphite-ink disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Save image</span>
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        <div
          data-testid="share-score-preview"
          className="relative mx-auto w-full max-w-[340px] overflow-hidden rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface"
          style={{ aspectRatio: '4 / 5' }}
        >
          {status === 'ready' && previewUrl ? (
            <img
              src={previewUrl}
              alt={`${moment.gameName} score card showing ${moment.scoreText} ${moment.unit}`}
              className="h-full w-full object-cover"
            />
          ) : status === 'unavailable' ? (
            <div
              data-testid="share-score-text-fallback"
              className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center"
            >
              <span className="text-xs font-medium text-paper-muted dark:text-graphite-muted">{moment.gameName}</span>
              <span className="font-display text-lg text-paper-ink dark:text-graphite-ink">{moment.headline}</span>
              <span className="font-mono text-4xl tabular-nums" style={{ color: moment.accent }}>
                {moment.scoreText}
              </span>
              <span className="text-xs text-paper-muted dark:text-graphite-muted">{moment.unit}</span>
            </div>
          ) : (
            <div data-testid="share-score-rendering" className="h-full w-full animate-pulse bg-paper-border/40 dark:bg-graphite-border/40" />
          )}
        </div>
        <p className="text-center text-xs text-paper-muted dark:text-graphite-muted">
          Friends who open your link get a direct challenge to beat {moment.scoreText}.
        </p>
        {notice && (
          <p
            data-testid="share-score-notice"
            role="status"
            className="inline-flex w-full items-center justify-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{notice}</span>
          </p>
        )}
      </div>
    </StudioDrawer>
  );
}
