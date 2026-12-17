import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Clock, LogOut, RefreshCw, ShieldAlert } from 'lucide-react';
import { getAccessStatus } from '../services/api.js';
import {
  GAMING_HUB_SOFT_BLOCK_EVENT,
  clearSoftBlockState,
  formatRemainingCooldown,
  readSoftBlockState,
  setSoftBlockState,
} from '../services/softBlock.js';
import { getDrawerPortalTarget } from './StudioDrawer.jsx';

const EXEMPT_ROUTES = new Set(['how-to-play', 'leaderboard', 'profile']);
const RECHECK_THROTTLE_MS = 5000;

const SHARD_POLYGONS = [
  '50,38 14,0 44,0',
  '50,38 44,0 76,0',
  '50,38 76,0 100,18',
  '50,38 100,18 100,56',
  '50,38 100,56 82,100',
  '50,38 82,100 42,100',
  '50,38 42,100 6,100',
  '50,38 6,100 0,62',
  '50,38 0,62 0,20',
  '50,38 0,20 14,0',
];

const CRACK_LINES = [
  '50,38 14,0',
  '50,38 44,0',
  '50,38 76,0',
  '50,38 100,18',
  '50,38 100,56',
  '50,38 82,100',
  '50,38 42,100',
  '50,38 6,100',
  '50,38 0,62',
  '50,38 0,20',
  '34,21 48,14 63,21 74,34 69,56 47,63 29,51 26,33 34,21',
  '22,12 52,5 85,15 89,48 72,81 36,84 14,66 13,34 22,12',
];

function computeRemainingSeconds(blockState) {
  if (!blockState?.expiresAt) return 0;
  const expiresMs = Date.parse(blockState.expiresAt);
  if (!Number.isFinite(expiresMs)) return 0;
  return Math.max(0, Math.ceil((expiresMs - Date.now()) / 1000));
}

export function SoftBlockOverlay({ routeKey = 'hub', auth = null }) {
  const titleId = useId();
  const descId = useId();
  const cardRef = useRef(null);
  const lastRecheckRef = useRef(0);
  const [blockState, setBlockState] = useState(() =>
    EXEMPT_ROUTES.has(routeKey) ? null : readSoftBlockState()
  );
  const [remainingSec, setRemainingSec] = useState(() =>
    computeRemainingSeconds(blockState)
  );
  const [checking, setChecking] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const [, setFsTick] = useState(0);

  const isExempt = EXEMPT_ROUTES.has(routeKey);
  const isBlocked = Boolean(!isExempt && blockState?.blocked && remainingSec > 0);

  useEffect(() => {
    if (isExempt) {
      setBlockState(null);
      return undefined;
    }

    const syncFromStorage = () => {
      const next = readSoftBlockState();
      setBlockState(next);
      setRemainingSec(computeRemainingSeconds(next));
    };

    syncFromStorage();

    const onBlockChange = (evt) => {
      const next = evt?.detail?.blocked ? evt.detail : readSoftBlockState();
      setBlockState(next);
      setRemainingSec(computeRemainingSeconds(next));
      setStatusNote('');
    };

    const onStorage = (evt) => {
      if (!evt || evt.key === 'gaming_hub_soft_block_v1') {
        syncFromStorage();
      }
    };

    window.addEventListener(GAMING_HUB_SOFT_BLOCK_EVENT, onBlockChange);
    window.addEventListener('storage', onStorage);

    let active = true;
    getAccessStatus()
      .then((res) => {
        if (!active || !res || typeof res.blocked !== 'boolean') return;
        if (res.blocked) {
          setSoftBlockState(res);
        } else if (readSoftBlockState()) {
          clearSoftBlockState();
        }
      })
      .catch(() => {});

    return () => {
      active = false;
      window.removeEventListener(GAMING_HUB_SOFT_BLOCK_EVENT, onBlockChange);
      window.removeEventListener('storage', onStorage);
    };
  }, [isExempt, routeKey, auth?.isAuthenticated, auth?.user?.id]);

  useEffect(() => {
    if (!blockState?.blocked) return undefined;
    const updateTick = () => {
      const left = computeRemainingSeconds(blockState);
      setRemainingSec(left);
      if (left <= 0) {
        clearSoftBlockState();
      }
    };
    updateTick();
    const id = window.setInterval(updateTick, 15000);
    return () => window.clearInterval(id);
  }, [blockState]);

  useEffect(() => {
    if (!isBlocked) return undefined;

    const handleFsChange = () => setFsTick((t) => t + 1);
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);

    const handleKeyCapture = (e) => {
      const target = e.target;
      if (cardRef.current && target && cardRef.current.contains(target)) {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
        return;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
    };

    window.addEventListener('keydown', handleKeyCapture, true);
    return () => {
      window.removeEventListener('keydown', handleKeyCapture, true);
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, [isBlocked]);

  const handleRecheck = useCallback(async () => {
    const now = Date.now();
    if (now - lastRecheckRef.current < RECHECK_THROTTLE_MS) {
      setStatusNote('Please wait a few seconds before checking again.');
      return;
    }
    lastRecheckRef.current = now;
    setChecking(true);
    setStatusNote('');
    try {
      const res = await getAccessStatus();
      if (res && res.blocked === false) {
        clearSoftBlockState();
        return;
      }
      if (res && res.blocked === true) {
        setSoftBlockState(res);
        setStatusNote('Pause is still active.');
      } else {
        setStatusNote('Could not confirm status right now.');
      }
    } catch {
      setStatusNote('Unable to check status right now.');
    } finally {
      setChecking(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    clearSoftBlockState();
    await auth?.signOut?.();
  }, [auth]);

  if (!isBlocked) return null;

  const countdownLabel = formatRemainingCooldown(remainingSec);
  const portalTarget = getDrawerPortalTarget();
  const content = (
    <div
      data-testid="soft-block-overlay"
      data-scrollable="true"
      className="fixed inset-0 z-[95] flex items-center justify-center p-4 overflow-hidden overscroll-contain bg-paper-bg/75 dark:bg-graphite-bg/80 backdrop-blur-md gh-glass-shatter-in"
    >
      {/* Broken safety-glass vector crack web */}
      <svg
        data-testid="broken-glass-svg"
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full select-none"
      >
        <defs>
          <radialGradient id="gh-glass-impact" cx="50%" cy="38%" r="55%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.42)" />
            <stop offset="35%" stopColor="rgba(255,255,255,0.12)" />
            <stop offset="100%" stopColor="rgba(15,23,42,0.14)" />
          </radialGradient>
        </defs>
        <rect width="100" height="100" fill="url(#gh-glass-impact)" />
        {SHARD_POLYGONS.map((pts, idx) => (
          <polygon
            key={pts}
            points={pts}
            fill={
              idx % 2 === 0
                ? 'rgba(255,255,255,0.10)'
                : 'rgba(148,163,184,0.10)'
            }
          />
        ))}
        {CRACK_LINES.map((pts) => (
          <polyline
            key={pts}
            points={pts}
            fill="none"
            stroke="rgba(148,163,184,0.55)"
            strokeWidth="0.28"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        <circle
          cx="50"
          cy="38"
          r="2.2"
          fill="rgba(255,255,255,0.55)"
          stroke="rgba(148,163,184,0.75)"
          strokeWidth="0.35"
        />
      </svg>

      {/* Graceful soft-block card */}
      <div
        ref={cardRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        data-testid="soft-block-card"
        className="relative z-10 w-full max-w-md rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card/95 dark:bg-graphite-card/95 p-6 shadow-xl backdrop-blur-lg space-y-4 text-center"
      >
        <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <h2
            id={titleId}
            className="font-display text-xl font-medium text-paper-ink dark:text-graphite-ink"
          >
            Whoa — you broke the glass
          </h2>
          <p
            id={descId}
            className="text-sm leading-relaxed text-paper-muted dark:text-graphite-muted"
          >
            {blockState.message ||
              'Play is paused for 24 hours due to unusual activity. Please take a breather and come back later.'}
          </p>
        </div>

        <div className="flex justify-center">
          <span
            data-testid="soft-block-countdown"
            className="inline-flex items-center gap-1.5 rounded-full border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3.5 py-1.5 font-mono text-xs font-medium text-paper-ink dark:text-graphite-ink tabular-nums"
          >
            <Clock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" aria-hidden="true" />
            <span>Unlocks in {countdownLabel}</span>
          </span>
        </div>

        {statusNote && (
          <p
            data-testid="soft-block-status-note"
            className="text-xs text-paper-muted dark:text-graphite-muted"
          >
            {statusNote}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            data-testid="soft-block-recheck-btn"
            disabled={checking}
            onClick={handleRecheck}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-paper-ink px-4 py-2 text-xs font-semibold text-paper-card dark:bg-graphite-ink dark:text-graphite-bg hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{checking ? 'Checking...' : 'Check again'}</span>
          </button>

          <a
            href="/how-to-play/"
            data-testid="soft-block-guides-link"
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-4 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:bg-paper-surface/80"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Game guides</span>
          </a>

          {auth?.isAuthenticated && (
            <button
              type="button"
              data-testid="soft-block-signout-btn"
              onClick={handleSignOut}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3.5 py-2 text-xs font-medium text-paper-muted dark:text-graphite-muted hover:text-paper-ink dark:hover:text-graphite-ink"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return portalTarget ? createPortal(content, portalTarget) : content;
}
