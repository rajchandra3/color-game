import React, { useEffect, useState } from 'react';
import {
  PRESENCE_HEARTBEAT_INTERVAL_MS,
  derivePresenceLabel,
  heartbeatGamePresence,
  sendPresenceLeaveBeacon,
} from '../services/presence.js';

export function LivePresencePill({ gameId, auth, className = '' }) {
  const [presence, setPresence] = useState(null);
  const label = derivePresenceLabel(auth);

  useEffect(() => {
    const safeGameId = String(gameId || '').trim().toLowerCase();
    if (!safeGameId) {
      setPresence(null);
      return undefined;
    }

    let cancelled = false;

    const ping = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const snap = await heartbeatGamePresence({ gameId: safeGameId, label });
      if (!cancelled && snap) {
        setPresence(snap);
      }
    };

    ping();
    const intervalId = window.setInterval(ping, PRESENCE_HEARTBEAT_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        ping();
      }
    };

    const handlePageHide = () => {
      sendPresenceLeaveBeacon(safeGameId);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
      sendPresenceLeaveBeacon(safeGameId);
    };
  }, [gameId, label]);

  if (!presence || presence.activeCount < 1) {
    return null;
  }

  const visiblePlayers = presence.players.slice(0, 4);
  const overflowCount = Math.max(0, presence.activeCount - visiblePlayers.length);
  const statusText =
    presence.activeCount === 1
      ? '1 player active'
      : presence.activeCount === 2
        ? '1 playing with you'
        : `${presence.activeCount - 1} playing with you`;

  return (
    <div
      data-testid="live-presence-pill"
      aria-live="polite"
      className={`inline-flex items-center gap-2.5 rounded-full border border-paper-border dark:border-graphite-border bg-paper-card/95 dark:bg-graphite-card/95 px-3 py-1.5 text-xs font-medium text-paper-muted dark:text-graphite-muted shadow-sm backdrop-blur-md ${className}`.trim()}
    >
      <div className="flex items-center -space-x-2" aria-hidden="true">
        {visiblePlayers.map((player, idx) => (
          <span
            key={player.id || `${player.initials}-${idx}`}
            data-testid="live-presence-avatar"
            style={{ backgroundColor: player.color }}
            className="inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-[10px] font-semibold tracking-tight text-white ring-2 ring-paper-card dark:ring-graphite-card"
          >
            {player.initials}
          </span>
        ))}
        {overflowCount > 0 && (
          <span
            data-testid="live-presence-overflow"
            className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-full bg-paper-surface dark:bg-graphite-surface px-1 font-mono text-[10px] font-semibold text-paper-ink dark:text-graphite-ink ring-2 ring-paper-card dark:ring-graphite-card"
          >
            +{overflowCount}
          </span>
        )}
      </div>

      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <span className="relative flex h-2 w-2" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
        </span>
        <span className="tabular-nums text-paper-ink dark:text-graphite-ink">{statusText}</span>
      </span>
    </div>
  );
}
