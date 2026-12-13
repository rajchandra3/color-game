import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SYMBOL_DECK,
  TILE_MATCH_MODES,
  computeMatchScore,
  computeStarRating,
  createMatchDeck,
  evaluateMatchPair,
  getTileMatchMode,
} from '../services/games/tileMatchEngine.js';
import { GameTileMatchPage } from '../pages/GameTileMatchPage.jsx';
import { markOnboardingSeen } from '../services/onboarding.js';

vi.mock('../services/adsManager.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    initAds: vi.fn(),
    unlockActionAds: vi.fn(),
  };
});

vi.mock('../services/h5Ads.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    initH5AdsPlacement: vi.fn(),
    requestInterRunBreak: vi.fn().mockResolvedValue({ supported: false, shown: false }),
    requestH5RewardedVideo: vi.fn().mockResolvedValue({ supported: false, granted: false, reason: 'disabled' }),
  };
});

vi.mock('../services/analytics.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    initAnalytics: vi.fn(),
    startSessionMilestones: vi.fn(() => () => {}),
    trackEvent: vi.fn(),
  };
});

import { unlockActionAds } from '../services/adsManager.js';
import { trackEvent } from '../services/analytics.js';
import { requestInterRunBreak } from '../services/h5Ads.js';

beforeEach(() => {
  window.localStorage?.clear?.();
  markOnboardingSeen();
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('tileMatchEngine', () => {
  it('defines relaxed (6 pairs), standard (8 pairs), and flow (12 pairs) modes plus 12 Lucide symbols', () => {
    expect(TILE_MATCH_MODES.relaxed.pairs).toBe(6);
    expect(TILE_MATCH_MODES.standard.pairs).toBe(8);
    expect(TILE_MATCH_MODES.flow.pairs).toBe(12);
    expect(getTileMatchMode('unknown').key).toBe('standard');
    expect(SYMBOL_DECK).toHaveLength(12);

    const icons = new Set(SYMBOL_DECK.map((s) => s.icon));
    expect(icons.size).toBe(12);
    for (const sym of SYMBOL_DECK) {
      expect(sym.color).toMatch(/^#/);
      expect(sym.label.length).toBeGreaterThan(0);
    }
  });

  it('creates decks of expected sizes and handles deterministic or edge rng values', () => {
    const relaxed = createMatchDeck('relaxed', () => 0.25);
    expect(relaxed).toHaveLength(12);
    expect(new Set(relaxed.map((c) => c.pairKey)).size).toBe(6);

    const standard = createMatchDeck('standard', () => NaN);
    expect(standard).toHaveLength(16);

    const flow = createMatchDeck('flow', () => 0.99);
    expect(flow).toHaveLength(24);
    expect(new Set(flow.map((c) => c.pairKey)).size).toBe(12);
  });

  it('evaluates matching and mismatching pairs and detects win', () => {
    expect(evaluateMatchPair([], 'a', 'b').matched).toBe(false);

    const deck = [
      { id: 'sun-a', pairKey: 'sun', matched: false, flipped: false },
      { id: 'sun-b', pairKey: 'sun', matched: false, flipped: false },
      { id: 'moon-a', pairKey: 'moon', matched: false, flipped: false },
      { id: 'moon-b', pairKey: 'moon', matched: false, flipped: false },
    ];

    expect(evaluateMatchPair(deck, 'sun-a', 'sun-a').matched).toBe(false);
    expect(evaluateMatchPair(deck, 'sun-a', 'missing').matched).toBe(false);

    const miss = evaluateMatchPair(deck, 'sun-a', 'moon-a');
    expect(miss.matched).toBe(false);
    expect(miss.isWin).toBe(false);

    const hit1 = evaluateMatchPair(deck, 'sun-a', 'sun-b');
    expect(hit1.matched).toBe(true);
    expect(hit1.pairKey).toBe('sun');
    expect(hit1.matchedPairs).toBe(1);
    expect(hit1.isWin).toBe(false);

    // Already matched guard
    expect(evaluateMatchPair(hit1.cards, 'sun-a', 'sun-b').matched).toBe(false);

    const hit2 = evaluateMatchPair(hit1.cards, 'moon-a', 'moon-b');
    expect(hit2.matched).toBe(true);
    expect(hit2.matchedPairs).toBe(2);
    expect(hit2.isWin).toBe(true);
  });

  it('computes star rating and match score accurately', () => {
    expect(computeStarRating(8, 6)).toBe(3);
    expect(computeStarRating(11, 6)).toBe(2);
    expect(computeStarRating(15, 6)).toBe(1);

    const fastHigh = computeMatchScore({ pairs: 8, moves: 9, comboMax: 4, elapsedSec: 18, mode: 'flow' });
    const slowLow = computeMatchScore({ pairs: 6, moves: 25, comboMax: 1, elapsedSec: 180, mode: 'relaxed' });
    expect(fastHigh).toBeGreaterThan(slowLow);
    expect(slowLow).toBeGreaterThanOrEqual(50);
  });
});

describe('GameTileMatchPage', () => {
  it('renders 4x4 Classic by default and switches between 4x3 Chill and 6x4 Flow', () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<GameTileMatchPage />);

    expect(screen.getAllByTestId(/^tile-match-card-/)).toHaveLength(16);
    expect(screen.getByTestId('tile-match-pairs')).toHaveTextContent('0 / 8');

    fireEvent.click(screen.getByTestId('tile-match-mode-relaxed'));
    expect(screen.getAllByTestId(/^tile-match-card-/)).toHaveLength(12);
    expect(screen.getByTestId('tile-match-pairs')).toHaveTextContent('0 / 6');

    fireEvent.click(screen.getByTestId('tile-match-mode-flow'));
    expect(screen.getAllByTestId(/^tile-match-card-/)).toHaveLength(24);
    expect(screen.getByTestId('tile-match-pairs')).toHaveTextContent('0 / 12');
  });

  it('handles mismatch cooldown, combo chaining, win celebration, ads, and Study Break XP', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    const deterministicDeck = [
      { id: 'sun-a', pairKey: 'sun', icon: 'Sun', label: 'Sun', color: '#F59E0B', bgTint: 'rgba(245,158,11,0.14)', flipped: false, matched: false },
      { id: 'moon-a', pairKey: 'moon', icon: 'Moon', label: 'Moon', color: '#6366F1', bgTint: 'rgba(99,102,241,0.14)', flipped: false, matched: false },
      { id: 'sun-b', pairKey: 'sun', icon: 'Sun', label: 'Sun', color: '#F59E0B', bgTint: 'rgba(245,158,11,0.14)', flipped: false, matched: false },
      { id: 'moon-b', pairKey: 'moon', icon: 'Moon', label: 'Moon', color: '#6366F1', bgTint: 'rgba(99,102,241,0.14)', flipped: false, matched: false },
    ];

    render(<GameTileMatchPage initialMode="relaxed" initialDeck={deterministicDeck} />);

    // Mismatch pair: card 0 (sun-a) and card 1 (moon-a)
    fireEvent.click(screen.getByTestId('tile-match-card-0'));
    // Clicking same card again should be ignored
    fireEvent.click(screen.getByTestId('tile-match-card-0'));
    fireEvent.click(screen.getByTestId('tile-match-card-1'));

    expect(screen.getByTestId('tile-match-moves')).toHaveTextContent('1');
    expect(screen.getByTestId('tile-match-card-0')).toHaveAttribute('data-revealed', 'true');
    expect(screen.getByTestId('tile-match-card-1')).toHaveAttribute('data-revealed', 'true');

    // 3rd click while resolving mismatch is ignored
    fireEvent.click(screen.getByTestId('tile-match-card-2'));
    expect(screen.getByTestId('tile-match-card-2')).toHaveAttribute('data-revealed', 'false');

    // Advance past 650ms mismatch timeout + 1s timer tick
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByTestId('tile-match-card-0')).toHaveAttribute('data-revealed', 'false');
    expect(screen.getByTestId('tile-match-timer')).toHaveTextContent('1s');

    // Match pair 1: sun-a + sun-b
    fireEvent.click(screen.getByTestId('tile-match-card-0'));
    fireEvent.click(screen.getByTestId('tile-match-card-2'));
    expect(screen.getByTestId('tile-match-combo')).toHaveTextContent('1x');

    // Match pair 2: moon-a + moon-b (2x streak + win)
    fireEvent.click(screen.getByTestId('tile-match-card-1'));
    fireEvent.click(screen.getByTestId('tile-match-card-3'));

    expect(screen.getByTestId('tile-match-win-card')).toBeInTheDocument();
    expect(screen.getByTestId('tile-match-stars')).toHaveAttribute('aria-label', '3 out of 3 stars');
    expect(screen.getByTestId('tile-match-new-best')).toBeInTheDocument();
    expect(unlockActionAds).toHaveBeenCalledWith({ trigger: 'tile_match_won' });
    expect(requestInterRunBreak).toHaveBeenCalledTimes(1);
    expect(trackEvent).toHaveBeenCalledWith('game_started', expect.objectContaining({ game_id: 'tile-match' }));
    expect(trackEvent).toHaveBeenCalledWith('game_completed', expect.objectContaining({ game_id: 'tile-match' }));

    // Play Again resets board
    fireEvent.click(screen.getByTestId('tile-match-play-again-btn'));
    expect(screen.queryByTestId('tile-match-win-card')).not.toBeInTheDocument();
    expect(screen.getByTestId('tile-match-moves')).toHaveTextContent('0');
  });

  it('supports Opt-in Rewarded Video 2s Peek and modal dismiss', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<GameTileMatchPage initialMode="relaxed" />);

    // Open rewarded modal and dismiss
    fireEvent.click(screen.getByTestId('tile-match-peek-btn'));
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByTestId('rewarded-video-modal')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('rewarded-video-close-btn'));
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByTestId('tile-match-card-0')).toHaveAttribute('data-revealed', 'false');

    // Open again, wait 8s showcase countdown, claim reward -> 2s peek reveals all cards
    fireEvent.click(screen.getByTestId('tile-match-peek-btn'));
    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      vi.advanceTimersByTime(8500);
    });
    fireEvent.click(screen.getByTestId('rewarded-video-claim-btn'));
    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByTestId('tile-match-card-0')).toHaveAttribute('data-revealed', 'true');
    expect(screen.getByTestId('tile-match-card-11')).toHaveAttribute('data-revealed', 'true');

    await act(async () => {
      vi.advanceTimersByTime(2100);
    });
    expect(screen.getByTestId('tile-match-card-0')).toHaveAttribute('data-revealed', 'false');

    // Restart and trigger mismatch + restart mid-resolve to exercise resolveTimer cleanup
    fireEvent.click(screen.getByTestId('tile-match-restart-btn'));
    expect(screen.getByTestId('tile-match-peek-btn')).not.toBeDisabled();

    // Trigger mismatch then restart mid-resolve to exercise resolveTimer cleanup
    const firstKey = screen.getByTestId('tile-match-card-0').getAttribute('data-pair-key');
    const diffIdx = [1, 2, 3, 4].find(
      (i) => screen.getByTestId(`tile-match-card-${i}`).getAttribute('data-pair-key') !== firstKey
    );
    fireEvent.click(screen.getByTestId('tile-match-card-0'));
    fireEvent.click(screen.getByTestId(`tile-match-card-${diffIdx}`));
    fireEvent.click(screen.getByTestId('tile-match-restart-btn'));
    expect(screen.getByTestId('tile-match-moves')).toHaveTextContent('0');
  });

  it('displays 1-star rating when solved with many moves', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    const deck = [
      { id: 'sun-a', pairKey: 'sun', icon: 'Sun', label: 'Sun', color: '#F59E0B', bgTint: 'rgba(245,158,11,0.14)', flipped: false, matched: false },
      { id: 'moon-a', pairKey: 'moon', icon: 'Moon', label: 'Moon', color: '#6366F1', bgTint: 'rgba(99,102,241,0.14)', flipped: false, matched: false },
      { id: 'sun-b', pairKey: 'sun', icon: 'Sun', label: 'Sun', color: '#F59E0B', bgTint: 'rgba(245,158,11,0.14)', flipped: false, matched: false },
      { id: 'moon-b', pairKey: 'moon', icon: 'Moon', label: 'Moon', color: '#6366F1', bgTint: 'rgba(99,102,241,0.14)', flipped: false, matched: false },
    ];

    render(<GameTileMatchPage initialMode="relaxed" initialDeck={deck} />);

    // Do 12 mismatches first so total moves > 2.0 * pairs (6 pairs -> >12 moves => 1 star)
    for (let i = 0; i < 11; i += 1) {
      fireEvent.click(screen.getByTestId('tile-match-card-0'));
      fireEvent.click(screen.getByTestId('tile-match-card-1'));
      await act(async () => {
        vi.advanceTimersByTime(700);
      });
    }

    fireEvent.click(screen.getByTestId('tile-match-card-0'));
    fireEvent.click(screen.getByTestId('tile-match-card-2'));
    fireEvent.click(screen.getByTestId('tile-match-card-1'));
    fireEvent.click(screen.getByTestId('tile-match-card-3'));

    expect(screen.getByTestId('tile-match-stars')).toHaveAttribute('aria-label', '1 out of 3 stars');
  });
});
