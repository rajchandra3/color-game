import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SYMBOL_DECK,
  TILE_MATCH_MODES,
  TILE_MATCH_SUITS,
  bankTileMatchPot,
  computeMatchScore,
  computeStarRating,
  createMatchDeck,
  createTileMatchMechanicsState,
  evaluateMatchPair,
  getCardSuit,
  getTileMatchMode,
  openTileMatchPerkDraft,
  resolveTileSuitCollision,
  selectTileMatchPerk,
  spendTileMatchEnergy,
  stepTileMatchMechanics,
  tickTileMatchMechanics,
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

  it('integrates 20 game-feel mechanics: 3-suit cycle, golden shortcut, volatile pair, pot bank/bust, energy peek/surge, telegraph, and perks', () => {
    expect(Object.keys(TILE_MATCH_SUITS)).toEqual(['fire', 'frost', 'shock']);
    expect(getCardSuit('sun').id).toBe('fire');
    expect(getCardSuit('moon').id).toBe('frost');
    expect(getCardSuit('zap').id).toBe('shock');
    expect(resolveTileSuitCollision('frost', 'shock').collided).toBe(true);
    expect(resolveTileSuitCollision('fire', 'frost').label).toBe('Solar Melt');
    expect(resolveTileSuitCollision('fire', 'shock').label).toBe('Prism Arc');
    expect(resolveTileSuitCollision('fire', 'fire').collided).toBe(false);

    const deck = createMatchDeck('standard', () => 0.25);
    let mech = createTileMatchMechanicsState({ cards: deck, rng: () => 0.1 });
    mech = { ...mech, goldenPairKey: 'zap', riskPairKey: 'moon', lastSuitId: 'fire', lastMatchAtMs: 1000 };

    // Match volatile moon pair within rapid timing window -> triggers 3x risk, rapid chain, suit collision, and perk modal at 4 pairs
    const hit = stepTileMatchMechanics(mech, {
      matched: true,
      pairKey: 'moon',
      isWin: false,
      matchedPairs: 4,
      totalPairs: 8,
      nowMs: 2200,
      elapsedSec: 20,
      score: 400,
      bestScore: 1000,
      rng: () => 0.1,
    });
    expect(hit.riskResult?.risky).toBe(true);
    expect(hit.perfectTiming?.tier).toBe('perfect');
    expect(hit.reaction?.collided).toBe(true);
    expect(hit.mech.pendingPerks).toHaveLength(3);
    expect(hit.mech.pot.unbanked).toBeGreaterThan(0);

    // Golden shortcut match
    const golden = stepTileMatchMechanics(selectTileMatchPerk(hit.mech, hit.mech.pendingPerks[0]), {
      matched: true,
      pairKey: 'zap',
      isWin: false,
      matchedPairs: 5,
      totalPairs: 8,
      nowMs: 3400,
      elapsedSec: 22,
      score: 500,
      bestScore: 1000,
      rng: () => 0.1,
    });
    expect(golden.shortcutResult?.triggered).toBe(true);

    // Manual bank
    const banked = bankTileMatchPot(golden.mech);
    expect(banked.bankedDelta).toBeGreaterThan(0);

    // Two consecutive misses trigger telegraphed lock/shuffle warning
    const miss1 = stepTileMatchMechanics(banked.mech, { matched: false, nowMs: 4000, elapsedSec: 25 });
    const miss2 = stepTileMatchMechanics(miss1.mech, { matched: false, nowMs: 5000, elapsedSec: 26 });
    expect(miss2.mech.telegraph?.kind).toBe('shuffle-warning');

    // Dual-use energy: survive = 1.5s pulse peek, overdrive = Power Spike
    const charged = { ...miss2.mech, energy: { ...miss2.mech.energy, current: 100 } };
    const peekSpend = spendTileMatchEnergy(charged, 'survive');
    expect(peekSpend.spent).toBe(true);
    expect(peekSpend.triggerPeekMs).toBe(1500);

    const overSpend = spendTileMatchEnergy({ ...peekSpend.mech, energy: { ...peekSpend.mech.energy, current: 100 } }, 'overdrive');
    expect(overSpend.spent).toBe(true);
    expect(overSpend.mech.powerSpike.active).toBe(true);

    const drafted = openTileMatchPerkDraft(overSpend.mech, () => 0.2);
    expect(drafted.pendingPerks).toHaveLength(3);

    const ticked = tickTileMatchMechanics(drafted, 1, 30);
    expect(ticked.powerSpike.remainingSec).toBeLessThan(drafted.powerSpike.remainingSec);
  });
});

describe('GameTileMatchPage', () => {
  it('renders 4x4 Classic with 3D perspective card flip markup, opens GameIntroOverlay mode selector, and removes redundant header/restart bars', () => {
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

    // Clicking inline card does not enter fullscreen while locked; Play Now opens GameIntroOverlay with modeSelector
    fireEvent.click(screen.getByTestId('tile-match-card-0'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');

    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-edge-to-edge', 'true');
    expect(screen.queryByTestId('arena-fullscreen-header')).not.toBeInTheDocument();
    expect(screen.queryByTestId('tile-match-restart-btn')).not.toBeInTheDocument();
    expect(screen.getByTestId('tile-match-intro-overlay')).toBeInTheDocument();

    // Card clicks are blocked while GameIntroOverlay (!hasStarted) is open
    fireEvent.click(screen.getByTestId('tile-match-card-0'));
    expect(screen.getByTestId('tile-match-card-0')).toHaveAttribute('data-revealed', 'false');

    // Switch modes inside GameIntroOverlay modeSelector
    fireEvent.click(screen.getByTestId('tile-match-mode-relaxed'));
    expect(screen.getAllByTestId(/^tile-match-card-/)).toHaveLength(12);
    expect(screen.getByTestId('tile-match-card-0').className).toContain('aspect-[5/4]');

    fireEvent.click(screen.getByTestId('tile-match-mode-flow'));
    expect(screen.getAllByTestId(/^tile-match-card-/)).toHaveLength(24);

    fireEvent.click(screen.getByTestId('tile-match-mode-standard'));
    expect(screen.getAllByTestId(/^tile-match-card-/)).toHaveLength(16);

    // Start Board transitions from GameIntroOverlay to ArcadeGameplayHud + ArcadePauseButton
    fireEvent.click(screen.getByTestId('tile-match-start-btn'));
    expect(screen.queryByTestId('tile-match-intro-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('tile-match-hud')).toBeInTheDocument();
    expect(screen.getByTestId('tile-match-hud-pairs')).toHaveTextContent('0/8');
    expect(screen.getByTestId('tile-match-hud-moves')).toHaveTextContent('Moves0');
    expect(screen.getByTestId('tile-match-peek-btn')).toHaveTextContent('2s Peek');
    expect(screen.getByTestId('tile-match-pause-btn')).toBeInTheDocument();
    expect(screen.queryByTestId('tile-match-restart-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('arena-fullscreen-header')).not.toBeInTheDocument();

    // Pause -> Change Mode returns to GameIntroOverlay inside fullscreen
    fireEvent.click(screen.getByTestId('tile-match-card-0'));
    expect(screen.getByTestId('tile-match-card-0')).toHaveAttribute('data-revealed', 'true');
    fireEvent.click(screen.getByTestId('tile-match-pause-btn'));
    expect(screen.getByTestId('tile-match-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('tile-match-pause-mode-btn'));
    expect(screen.queryByTestId('tile-match-paused-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('tile-match-intro-overlay')).toBeInTheDocument();

    // Back button on GameIntroOverlay exits fullscreen to inline gate
    fireEvent.click(screen.getByTestId('arcade-intro-back-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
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

    // Open fullscreen -> verify timer does NOT tick while on GameIntroOverlay (!hasStarted)
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('tile-match-intro-overlay')).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    expect(trackGameStarted).not.toHaveBeenCalled();

    // Start Board -> mismatch pair: card 0 (sun-a) and card 1 (moon-a)
    fireEvent.click(screen.getByTestId('tile-match-start-btn'));
    fireEvent.click(screen.getByTestId('tile-match-card-0'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('tile-match-hud-moves')).toHaveTextContent('Moves');
    expect(screen.getByTestId('tile-match-hud-pairs')).toHaveTextContent('Pairs');
    expect(screen.getByTestId('tile-match-peek-btn')).toBeInTheDocument();
    expect(screen.queryByTestId('tile-match-restart-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('arena-fullscreen-header')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('tile-match-card-0')); // duplicate click ignored
    fireEvent.click(screen.getByTestId('tile-match-card-1'));

    // Escape pauses in-fullscreen, second Escape exits to inline paused gate, Resume restores fullscreen
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByTestId('tile-match-paused-overlay')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('arena-resume-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');

    expect(screen.getByTestId('tile-match-hud-moves')).toHaveTextContent('Moves1');
    expect(screen.getByTestId('tile-match-card-0')).toHaveAttribute('data-revealed', 'true');
    expect(screen.getByTestId('tile-match-card-0').querySelector('.sb-3d-card')).toHaveClass('is-flipped');
    expect(screen.getByTestId('tile-match-card-0')).toHaveClass('ct-loss-shake');
    expect(screen.getByTestId('tile-match-card-1')).toHaveClass('ct-loss-shake');

    // 3rd click while resolving mismatch is ignored
    fireEvent.click(screen.getByTestId('tile-match-card-2'));
    expect(screen.getByTestId('tile-match-card-2')).toHaveAttribute('data-revealed', 'false');

    // Advance past 650ms mismatch timeout + 1s timer tick (elapsedSec = 1, confirming 5s on intro was NOT counted)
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
        durationSec: 1,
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
    expect(screen.getByTestId('tile-match-hud-moves')).toHaveTextContent('Moves0');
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
    expect(screen.getByTestId('tile-match-hud-moves')).toHaveTextContent('Moves0');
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
    fireEvent.click(screen.getByTestId('tile-match-start-btn'));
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

  it('supports repeatable Rewarded Video 2s Peek in HUD rightSlot and freezes elapsedSec timer while RewardedVideoModal is open', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const deterministicDeck = [
      { id: 'sun-a', pairKey: 'sun', label: 'Sun', icon: 'Sun', color: '#E5484D', matched: false },
      { id: 'sun-b', pairKey: 'sun', label: 'Sun', icon: 'Sun', color: '#E5484D', matched: false },
    ];
    render(<GameTileMatchPage initialMode="relaxed" initialDeck={deterministicDeck} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('tile-match-start-btn'));

    // Let 3 seconds of active play elapse before opening the 10s ad modal
    await act(async () => {
      vi.advanceTimersByTime(3000);
    });

    expect(screen.getByTestId('tile-match-peek-btn')).toHaveTextContent('2s Peek');
    fireEvent.click(screen.getByTestId('tile-match-peek-btn'));
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByTestId('rewarded-video-modal')).toBeInTheDocument();

    // Advance 4s while ad modal is open, then dismiss early -> timer must remain frozen at 3s
    await act(async () => {
      vi.advanceTimersByTime(4000);
    });
    fireEvent.click(screen.getByTestId('rewarded-video-close-btn'));
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByTestId('tile-match-card-0')).toHaveAttribute('data-revealed', 'false');

    // Open 2s Peek again, watch full 10.5s ad break, and claim -> timer STILL frozen during entire 10.5s ad break!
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

    expect(screen.getByTestId('tile-match-peek-btn')).toHaveTextContent('Peeking…');
    expect(screen.getByTestId('tile-match-card-0')).toHaveAttribute('data-revealed', 'true');
    expect(screen.getByTestId('tile-match-card-1')).toHaveAttribute('data-revealed', 'true');

    // 2s peek expires -> button switches to repeatable "2s Peek+" (total active play time = 3s + 2s = 5s, NOT 19s!)
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByTestId('tile-match-card-0')).toHaveAttribute('data-revealed', 'false');
    expect(screen.getByTestId('tile-match-peek-btn')).toHaveTextContent('2s Peek+');

    // Solve pair and verify recorded durationSec excluded the 14.5s spent inside RewardedVideoModal
    fireEvent.click(screen.getByTestId('tile-match-card-0'));
    fireEvent.click(screen.getByTestId('tile-match-card-1'));
    expect(trackGameCompleted).toHaveBeenCalledWith(
      expect.objectContaining({
        gameId: 'tile-match',
        durationSec: 5,
      })
    );
    expect(screen.getByTestId('tile-match-win-card')).toHaveTextContent('5s');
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
    fireEvent.click(screen.getByTestId('tile-match-start-btn'));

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

  it('renders collapsible HowToPlayCard with repeatable 2s Peek copy, controls, tips, and persists state', () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<GameTileMatchPage />);

    const toggleBtn = screen.getByRole('button', { name: /how to play/i });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/clear all matching symbol pairs/i)).toBeInTheDocument();
    expect(screen.getByText(/4×3 Chill, 4×4 Classic, and 6×4 Flow/i)).toBeInTheDocument();
    expect(screen.getByText(/Watch a short break anytime to reveal all unmatched cards/i)).toBeInTheDocument();
    expect(screen.queryByText(/once per board/i)).not.toBeInTheDocument();
    expect(screen.getByText(/up to three stars/i)).toBeInTheDocument();

    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    expect(window.localStorage.getItem('sb_htp_tile-match')).toBe('0');

    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    expect(window.localStorage.getItem('sb_htp_tile-match')).toBe('1');
  });

  it('pauses via tile-match-pause-btn and handles Pause -> End Game at 0 progress vs >0 progress plus Restart', () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const deck = [
      { id: 'sun-a', pairKey: 'sun', icon: 'Sun', label: 'Sun', color: '#F59E0B', bgTint: 'rgba(245,158,11,0.14)', flipped: false, matched: false },
      { id: 'moon-a', pairKey: 'moon', icon: 'Moon', label: 'Moon', color: '#6366F1', bgTint: 'rgba(99,102,241,0.14)', flipped: false, matched: false },
      { id: 'sun-b', pairKey: 'sun', icon: 'Sun', label: 'Sun', color: '#F59E0B', bgTint: 'rgba(245,158,11,0.14)', flipped: false, matched: false },
      { id: 'moon-b', pairKey: 'moon', icon: 'Moon', label: 'Moon', color: '#6366F1', bgTint: 'rgba(99,102,241,0.14)', flipped: false, matched: false },
    ];
    render(<GameTileMatchPage initialMode="relaxed" initialDeck={deck} />);

    // Pause -> End Game at 0 progress exits fullscreen cleanly without rendering result card
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('tile-match-start-btn'));
    fireEvent.click(screen.getByTestId('tile-match-pause-btn'));
    expect(screen.getByTestId('tile-match-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('tile-match-pause-end-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.queryByTestId('tile-match-win-card')).not.toBeInTheDocument();
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();

    // Re-enter fullscreen, make progress (moves > 0), test Pause blocking clicks, Resume, Restart, and End Game > 0 progress
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('tile-match-start-btn'));
    fireEvent.click(screen.getByTestId('tile-match-card-0'));
    expect(screen.getByTestId('tile-match-card-0')).toHaveAttribute('data-revealed', 'true');

    fireEvent.click(screen.getByTestId('tile-match-pause-btn'));
    expect(screen.getByTestId('tile-match-paused-overlay')).toBeInTheDocument();

    // Card clicks are ignored while paused
    fireEvent.click(screen.getByTestId('tile-match-card-1'));
    expect(screen.getByTestId('tile-match-card-1')).toHaveAttribute('data-revealed', 'false');

    fireEvent.click(screen.getByTestId('tile-match-resume-btn'));
    expect(screen.queryByTestId('tile-match-paused-overlay')).not.toBeInTheDocument();

    // Complete 1 move (mismatch or match) so moves > 0, then Pause -> End Game renders Session Complete PostGameResultCard
    fireEvent.click(screen.getByTestId('tile-match-card-1'));
    expect(screen.getByTestId('tile-match-hud-moves')).toHaveTextContent('Moves1');

    fireEvent.click(screen.getByTestId('tile-match-pause-btn'));
    fireEvent.click(screen.getByTestId('tile-match-pause-end-btn'));
    const sessionCard = screen.getByTestId('tile-match-win-card');
    expect(sessionCard).toBeInTheDocument();
    expect(sessionCard).toHaveTextContent('Session Complete');
    expect(screen.queryByTestId('tile-match-next-board-btn')).not.toBeInTheDocument();

    // Play Again from Session Complete restarts cleanly, then Pause -> Restart resets revealed state, and Exit Fullscreen returns to game page
    fireEvent.click(screen.getByTestId('tile-match-play-again-btn'));
    expect(screen.queryByTestId('tile-match-win-card')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('tile-match-card-0'));
    fireEvent.click(screen.getByTestId('tile-match-pause-btn'));
    fireEvent.click(screen.getByTestId('game-pause-restart-btn'));
    expect(screen.queryByTestId('tile-match-paused-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('tile-match-card-0')).toHaveAttribute('data-revealed', 'false');

    // Clear 1 pair + another pair to win Round 1 (cumulativeScore > 0), start Next Board, and Pause -> End Game at moves=0 with cumulativeScore > 0
    const cards = screen.getAllByTestId(/^tile-match-card-/);
    const byPair = new Map();
    cards.forEach((el, idx) => {
      const key = el.getAttribute('data-pair-key');
      if (!byPair.has(key)) byPair.set(key, []);
      byPair.get(key).push(idx);
    });
    for (const [a, b] of byPair.values()) {
      fireEvent.click(screen.getByTestId(`tile-match-card-${a}`));
      fireEvent.click(screen.getByTestId(`tile-match-card-${b}`));
    }
    expect(screen.getByTestId('tile-match-win-card')).toHaveTextContent('Round 1 cleared');
    fireEvent.click(screen.getByTestId('tile-match-next-board-btn'));
    fireEvent.click(screen.getByTestId('tile-match-pause-btn'));
    fireEvent.click(screen.getByTestId('tile-match-pause-end-btn'));
    expect(screen.getByTestId('tile-match-win-card')).toHaveTextContent('Session Complete');
    fireEvent.click(screen.getByTestId('postgame-exit-fullscreen-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
  });

  it('renders MechanicsHudStrip and supports manual Bank pot on Tile Match page', () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const deck = [
      { id: 'sun-a', pairKey: 'sun', icon: 'Sun', label: 'Sun', color: '#F59E0B', bgTint: 'rgba(245,158,11,0.14)', flipped: false, matched: false },
      { id: 'moon-a', pairKey: 'moon', icon: 'Moon', label: 'Moon', color: '#6366F1', bgTint: 'rgba(99,102,241,0.14)', flipped: false, matched: false },
      { id: 'sun-b', pairKey: 'sun', icon: 'Sun', label: 'Sun', color: '#F59E0B', bgTint: 'rgba(245,158,11,0.14)', flipped: false, matched: false },
      { id: 'moon-b', pairKey: 'moon', icon: 'Moon', label: 'Moon', color: '#6366F1', bgTint: 'rgba(99,102,241,0.14)', flipped: false, matched: false },
    ];
    render(<GameTileMatchPage initialMode="relaxed" initialDeck={deck} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('tile-match-start-btn'));

    // Match 1st pair -> builds unbanked pot in MechanicsHudStrip
    fireEvent.click(screen.getByTestId('tile-match-card-0'));
    fireEvent.click(screen.getByTestId('tile-match-card-2'));
    expect(screen.getByTestId('mechanics-hud-strip')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('mechanics-bank-pot-btn'));
    expect(screen.queryByTestId('mechanics-bank-pot-btn')).not.toBeInTheDocument();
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
