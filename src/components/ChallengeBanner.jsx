import React, { useEffect, useState } from 'react';
import { Swords, X } from 'lucide-react';
import {
  captureChallengeFromUrl,
  clearActiveChallenge,
  formatShareNumber,
  getShareGame,
  readActiveChallenge,
  SHARE_GAMES,
} from '../services/shareCard.js';
import { trackEvent } from '../services/analytics.js';

/**
 * Landing hook for friends who open a shared score link
 * (`?challenge=370&from=Raj`). Shows a slim "beat this" card above the game.
 */
export function ChallengeBanner({ gameId }) {
  const [challenge, setChallenge] = useState(null);

  useEffect(() => {
    if (!gameId || !Object.prototype.hasOwnProperty.call(SHARE_GAMES, gameId)) {
      setChallenge(null);
      return;
    }
    const fresh = captureChallengeFromUrl(gameId);
    if (fresh) {
      trackEvent('challenge_landing', {
        game_id: gameId,
        challenge_score: fresh.target,
        has_sender: Boolean(fresh.from),
      });
    }
    setChallenge(fresh || readActiveChallenge(gameId));
  }, [gameId]);

  if (!challenge) return null;
  const game = getShareGame(gameId);
  const target = `${formatShareNumber(challenge.target)}${game.lowerIsBetter ? ' ms' : ''}`;
  const who = challenge.from || 'A friend';

  return (
    <div
      data-testid="challenge-banner"
      className="flex items-center gap-3 rounded-2xl border px-4 py-3"
      style={{ borderColor: `${game.accent}55`, backgroundColor: `${game.accent}12` }}
    >
      <span
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white"
        style={{ backgroundColor: game.accent }}
      >
        <Swords className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-paper-ink dark:text-graphite-ink">
          {who} challenged you in {game.name}
        </p>
        <p className="text-xs text-paper-muted dark:text-graphite-muted">
          {game.lowerIsBetter ? `React faster than ${target} to win.` : `Score more than ${target} to win.`} Press Play to
          take the shot.
        </p>
      </div>
      <button
        type="button"
        data-testid="challenge-banner-dismiss"
        aria-label="Dismiss challenge"
        onClick={() => {
          clearActiveChallenge(gameId);
          setChallenge(null);
          trackEvent('challenge_dismissed', { game_id: gameId });
        }}
        className="rounded-lg p-1.5 text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
