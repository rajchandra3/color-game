import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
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
import { GameTileMatchPage, buildTileMatchShareMoment } from '../pages/GameTileMatchPage.jsx';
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
    startGameUsageTracker: vi.fn(() => () => {}),
    trackEvent: vi.fn(),
    trackGameStarted: vi.fn(),
    trackGameCompleted: vi.fn(),
    trackUsageAction: vi.fn(),
  };
});

import { unlockActionAds } from '../services/adsManager.js';
import {
  trackGameCompleted,
  trackGameStarted,
} from '../services/analytics.js';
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
  it('renders 4x4 Classic with 3D perspective card flip markup and switches modes cleanly without outside action buttons', () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<GameTileMatchPage />);

    expect(screen.queryByTestId('tile-match-fullscreen-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('tile-match-restart-btn')).not.toBeInTheDocument();

    const cards = screen.getAllByTestId(/^tile-match-card-/);
    expect(cards).toHaveLength(16);
    expect(cards[0]).toHaveClass('sb-3d-scene');
    expect(cards[0].querySelector('.sb-3d-card')).toBeTruthy();
    expect(cards[0].querySelector('.sb-3d-face')).toBeTruthy();
    expect(cards[0].querySelector('.sb-3d-face-back')).toBeTruthy();
    expect(screen.queryByTestId('tile-match-pairs')).not.toBeInTheDocument();
    expect(screen.queryByTestId('tile-match-mode-relaxed')).not.toBeInTheDocument();

    // Clicking inline card does not enter fullscreen while locked; Play Full Screen unlocks play & mode tabs
    fireEvent.click(screen.getByTestId('tile-match-card-0'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('0/8');

    fireEvent.click(screen.getByTestId('tile-match-mode-relaxed'));
    expect(screen.getAllByTestId(/^tile-match-card-/)).toHaveLength(12);
    expect(screen.getByTestId('tile-match-card-0').className).toContain('aspect-[5/4]');
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('0/6');

    fireEvent.click(screen.getByTestId('tile-match-mode-flow'));
    expect(screen.getAllByTestId(/^tile-match-card-/)).toHaveLength(24);
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('0/12');

    fireEvent.click(screen.getByTestId('tile-match-card-0'));
    expect(screen.getByTestId('tile-match-card-0')).toHaveAttribute('data-revealed', 'true');
    fireEvent.click(screen.getByTestId('arena-exit-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-paused-overlay')).toBeInTheDocument();

    // Switching mode inside fullscreen resets cleanly; End Game exits to inline gate
    fireEvent.click(screen.getByTestId('arena-resume-btn'));
    fireEvent.click(screen.getByTestId('tile-match-mode-standard'));
    expect(screen.getAllByTestId(/^tile-match-card-/)).toHaveLength(16);
    fireEvent.click(screen.getByTestId('arena-hud-end-btn'));
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();
  });

  it('handles 3D flip, mismatch ct-loss-shake, combo popup, CelebrationBurst, ads, and GA4', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    const deterministicDeck = [
      { id: 'sun-a', pairKey: 'sun', icon: 'Sun', label: 'Sun', color: '#F59E0B', bgTint: 'rgba(245,158,11,0.14)', flipped: false, matched: false },
      { id: 'moon-a', pairKey: 'moon', icon: 'Moon', label: 'Moon', color: '#6366F1', bgTint: 'rgba(99,102,241,0.14)', flipped: false, matched: false },
      { id: 'sun-b', pairKey: 'sun', icon: 'Sun', label: 'Sun', color: '#F59E0B', bgTint: 'rgba(245,158,11,0.14)', flipped: false, matched: false },
      { id: 'moon-b', pairKey: 'moon', icon: 'Moon', label: 'Moon', color: '#6366F1', bgTint: 'rgba(99,102,241,0.14)', flipped: false, matched: false },
    ];

    render(<GameTileMatchPage initialMode="relaxed" initialDeck={deterministicDeck} />);

    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('tile-match-grid')).toHaveClass('sb-play-surface', 'touch-none', 'overscroll-none');

    // Unlock full screen then mismatch pair: card 0 (sun-a) and card 1 (moon-a)
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('tile-match-card-0'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Moves');
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Pairs');
    expect(screen.getByTestId('arena-music-btn')).toBeInTheDocument();
    expect(screen.queryByTestId('arena-native-fs-btn')).not.toBeInTheDocument();
    expect(screen.getByTestId('tile-match-peek-btn')).toBeInTheDocument();
    expect(screen.getByTestId('tile-match-restart-btn')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('tile-match-card-0')); // duplicate click ignored
    fireEvent.click(screen.getByTestId('tile-match-card-1'));

    // Exit fullscreen auto-pauses inline, then Resume Full Screen unlocks again
    fireEvent.click(screen.getByTestId('arena-exit-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('arena-resume-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');

    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Moves1');
    expect(screen.getByTestId('tile-match-card-0')).toHaveAttribute('data-revealed', 'true');
    expect(screen.getByTestId('tile-match-card-0').querySelector('.sb-3d-card')).toHaveClass('is-flipped');
    expect(screen.getByTestId('tile-match-card-0')).toHaveClass('ct-loss-shake');
    expect(screen.getByTestId('tile-match-card-1')).toHaveClass('ct-loss-shake');

    // 3rd click while resolving mismatch is ignored
    fireEvent.click(screen.getByTestId('tile-match-card-2'));
    expect(screen.getByTestId('tile-match-card-2')).toHaveAttribute('data-revealed', 'false');

    // Advance past 650ms mismatch timeout + 1s timer tick
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByTestId('tile-match-card-0')).toHaveAttribute('data-revealed', 'false');
    expect(screen.getByTestId('tile-match-card-0').querySelector('.sb-3d-card')).not.toHaveClass('is-flipped');

    // Match pair 1: sun-a + sun-b
    fireEvent.click(screen.getByTestId('tile-match-card-0'));
    fireEvent.click(screen.getByTestId('tile-match-card-2'));
    expect(screen.getByTestId('tile-match-card-0')).toHaveClass('sb-merge-spring');

    // Match pair 2: moon-a + moon-b (2x combo popup + CelebrationBurst + win)
    fireEvent.click(screen.getByTestId('tile-match-card-1'));
    fireEvent.click(screen.getByTestId('tile-match-card-3'));

    expect(screen.getByTestId('tile-match-combo-popup')).toHaveTextContent('2x combo');
    expect(screen.getByTestId('celebration-burst')).toBeInTheDocument();
    expect(screen.getByTestId('tile-match-win-card')).toBeInTheDocument();
    expect(screen.getByTestId('tile-match-win-card')).toHaveTextContent('Round 1 cleared');
    expect(screen.getByTestId('tile-match-next-board-btn')).toBeInTheDocument();
    expect(screen.getByTestId('tile-match-stars')).toHaveAttribute('aria-label', '3 out of 3 stars');
    expect(screen.getByTestId('tile-match-new-best')).toBeInTheDocument();
    expect(unlockActionAds).toHaveBeenCalledWith({ trigger: 'tile_match_won' });
    expect(requestInterRunBreak).toHaveBeenCalledTimes(1);
    expect(trackGameStarted).toHaveBeenCalledWith({ gameId: 'tile-match', mode: 'relaxed', restart: false });
    expect(trackGameCompleted).toHaveBeenCalledWith(
      expect.objectContaining({
        gameId: 'tile-match',
        mode: 'relaxed',
        won: true,
        isNewBest: true,
      })
    );

    // Let match/combo timers expire cleanly, then Next Board advances Round 1 -> 2 carrying cumulative score
    await act(async () => {
      vi.advanceTimersByTime(1100);
    });
    fireEvent.click(screen.getByTestId('tile-match-next-board-btn'));
    expect(screen.queryByTestId('tile-match-win-card')).not.toBeInTheDocument();
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Round 2');
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Moves0');
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getAllByTestId(/^tile-match-card-/)).toHaveLength(12);

    // Clear Round 2 and verify cumulative score carried, then Play Again resets to Round 1
    const r2Cards = screen.getAllByTestId(/^tile-match-card-/);
    const byPair = new Map();
    r2Cards.forEach((el, idx) => {
      const key = el.getAttribute('data-pair-key');
      if (!byPair.has(key)) byPair.set(key, []);
      byPair.get(key).push(idx);
    });
    for (const [a, b] of byPair.values()) {
      fireEvent.click(screen.getByTestId(`tile-match-card-${a}`));
      fireEvent.click(screen.getByTestId(`tile-match-card-${b}`));
    }
    expect(screen.getByTestId('tile-match-win-card')).toHaveTextContent('Round 2 cleared');
    expect(screen.getByTestId('tile-match-win-card')).toHaveTextContent('Total');
    expect(screen.getByTestId('tile-match-share-btn')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('tile-match-play-again-btn'));
    expect(screen.queryByTestId('tile-match-win-card')).not.toBeInTheDocument();
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Tile Match');
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Moves0');
    expect(trackGameStarted).toHaveBeenCalledWith({ gameId: 'tile-match', mode: 'relaxed', restart: true });
  });

  it('opens share-score-sheet from tile-match-share-btn on win overlay', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const deterministicDeck = [
      { id: 'sun-a', pairKey: 'sun', label: 'Sun', icon: 'Sun', color: '#E5484D', matched: false },
      { id: 'sun-b', pairKey: 'sun', label: 'Sun', icon: 'Sun', color: '#E5484D', matched: false },
    ];
    render(<GameTileMatchPage initialMode="relaxed" initialDeck={deterministicDeck} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('tile-match-card-0'));
    fireEvent.click(screen.getByTestId('tile-match-card-1'));

    const shareBtn = screen.getByTestId('tile-match-share-btn');
    expect(shareBtn).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(shareBtn);
      await Promise.resolve();
    });

    const sheet = screen.getByTestId('share-score-sheet');
    expect(sheet).toBeInTheDocument();
    expect(sheet).toHaveTextContent('Flawless memory sweep');
  });

  it('supports Opt-in Rewarded Video 2s Peek and modal dismiss', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<GameTileMatchPage initialMode="relaxed" />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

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

    fireEvent.click(screen.getByTestId('tile-match-peek-btn'));
    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      vi.advanceTimersByTime(10500);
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

    fireEvent.click(screen.getByTestId('tile-match-restart-btn'));
    expect(screen.getByTestId('tile-match-peek-btn')).not.toBeDisabled();

    const firstKey = screen.getByTestId('tile-match-card-0').getAttribute('data-pair-key');
    const diffIdx = [1, 2, 3, 4].find(
      (i) => screen.getByTestId(`tile-match-card-${i}`).getAttribute('data-pair-key') !== firstKey
    );
    fireEvent.click(screen.getByTestId('tile-match-card-0'));
    fireEvent.click(screen.getByTestId(`tile-match-card-${diffIdx}`));
    fireEvent.click(screen.getByTestId('arena-exit-btn'));
    fireEvent.click(screen.getByTestId('arena-resume-btn'));
    fireEvent.click(screen.getByTestId('tile-match-restart-btn'));
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Moves0');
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
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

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

  it('renders collapsible HowToPlayCard with goal, controls, tips, and persists state', () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<GameTileMatchPage />);

    const toggleBtn = screen.getByRole('button', { name: /how to play/i });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/clear all matching symbol pairs/i)).toBeInTheDocument();
    expect(screen.getByText(/4×3 Chill, 4×4 Classic, and 6×4 Flow/i)).toBeInTheDocument();
    expect(screen.getByText(/up to three stars/i)).toBeInTheDocument();

    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    expect(window.localStorage.getItem('sb_htp_tile-match')).toBe('0');

    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    expect(window.localStorage.getItem('sb_htp_tile-match')).toBe('1');
  });

  it('pauses in-fullscreen via arena-pause-btn and resumes or restarts from tile-match-paused-overlay', () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<GameTileMatchPage initialMode="relaxed" />);

    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('tile-match-card-0'));
    expect(screen.getByTestId('tile-match-card-0')).toHaveAttribute('data-revealed', 'true');

    fireEvent.click(screen.getByTestId('arena-pause-btn'));
    expect(screen.getByTestId('tile-match-paused-overlay')).toBeInTheDocument();

    // Card clicks are ignored while paused
    fireEvent.click(screen.getByTestId('tile-match-card-1'));
    expect(screen.getByTestId('tile-match-card-1')).toHaveAttribute('data-revealed', 'false');

    fireEvent.click(screen.getByTestId('tile-match-resume-btn'));
    expect(screen.queryByTestId('tile-match-paused-overlay')).not.toBeInTheDocument();

    // Pause again and restart from pause overlay
    fireEvent.click(screen.getByTestId('arena-pause-btn'));
    fireEvent.click(screen.getByTestId('game-pause-restart-btn'));
    expect(screen.queryByTestId('tile-match-paused-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('tile-match-card-0')).toHaveAttribute('data-revealed', 'false');
  });
});

describe('buildTileMatchShareMoment', () => {
  it('covers perfect, new best, 3-star, combo, efficiency, and standard branches', () => {
    const perfect = buildTileMatchShareMoment({
      pairs: 6,
      moves: 6,
      elapsedSec: 18,
      comboMax: 6,
      stars: 3,
      roundNumber: 1,
      isNewBest: true,
    });
    expect(perfect.headline).toBe('Flawless memory sweep');
    expect(perfect.highlight).toBe('Zero misses on 12 cards in 18s');
    expect(perfect.stats).toEqual([
      { label: 'Moves', value: '6 (100%)' },
      { label: 'Time', value: '18s' },
      { label: 'Board', value: '12 cards' },
    ]);

    const newBestCombo = buildTileMatchShareMoment({
      pairs: 8,
      moves: 10,
      elapsedSec: 42,
      comboMax: 4,
      stars: 2,
      roundNumber: 2,
      isNewBest: true,
    });
    expect(newBestCombo.headline).toBe('New personal best');
    expect(newBestCombo.highlight).toBe('4x match streak across 8 pairs in 10 moves');

    const threeStarEfficient = buildTileMatchShareMoment({
      pairs: 8,
      moves: 10,
      elapsedSec: 35,
      comboMax: 2,
      stars: 3,
      roundNumber: 3,
      isNewBest: false,
    });
    expect(threeStarEfficient.headline).toBe('Three-star board clear');
    expect(threeStarEfficient.highlight).toBe('Cleared 8 pairs in 10 moves (80% accuracy)');

    const standardRun = buildTileMatchShareMoment({
      pairs: 8,
      moves: 16,
      elapsedSec: 65,
      comboMax: 2,
      stars: 1,
      roundNumber: 4,
      isNewBest: false,
    });
    expect(standardRun.headline).toBe('Round 4 cleared');
    expect(standardRun.highlight).toBe('Matched all 8 pairs in 16 moves (1:05)');
  });
});
