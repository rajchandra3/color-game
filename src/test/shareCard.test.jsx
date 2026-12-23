import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CHALLENGE_STORAGE_PREFIX,
  SHARE_CARD_HEIGHT,
  SHARE_CARD_WIDTH,
  SHARE_GAMES,
  beatsTarget,
  buildChallengeUrl,
  buildShareFileName,
  buildShareMoment,
  buildWhatsAppUrl,
  canvasToBlob,
  captureChallengeFromUrl,
  clearActiveChallenge,
  copyShareText,
  downloadBlob,
  drawMotif,
  formatShareNumber,
  generateShareCardBlob,
  getShareGame,
  readActiveChallenge,
  renderShareCard,
  sanitizePlayerName,
  shareMoment,
} from '../services/shareCard.js';
import { ShareScoreButton, ShareScoreSheet } from '../components/ShareScoreButton.jsx';
import { ChallengeBanner } from '../components/ChallengeBanner.jsx';
import { getShareGameIdForRoute } from '../components/AppShell.jsx';

function makeFakeContext() {
  const calls = [];
  const gradient = { addColorStop: vi.fn() };
  const ctx = new Proxy(
    {
      measureText: (text) => ({ width: String(text).length * 20 }),
      createLinearGradient: () => gradient,
    },
    {
      get(target, prop) {
        if (prop in target) return target[prop];
        return (...args) => calls.push([prop, ...args]);
      },
      set(target, prop, value) {
        target[prop] = value;
        return true;
      },
    }
  );
  return { ctx, calls };
}

function makeFakeCanvas({ withCtx = true, blob = new Blob(['png'], { type: 'image/png' }) } = {}) {
  const { ctx, calls } = makeFakeContext();
  return {
    calls,
    width: 0,
    height: 0,
    getContext: () => (withCtx ? ctx : null),
    toBlob: (cb) => cb(blob),
  };
}

function setSearch(search) {
  window.history.replaceState({}, '', `/games/snake-zen/${search}`);
}

describe('shareCard service', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    setSearch('');
  });

  it('exposes a registry for all 14 shareable surfaces and safe fallbacks', () => {
    expect(Object.keys(SHARE_GAMES)).toHaveLength(14);
    expect(getShareGame('reaction-tap').lowerIsBetter).toBe(true);
    expect(getShareGame('unknown').name).toBe('Snake Zen');
    expect(getShareGame('2048').path).toBe('/games/2048/');
  });

  it('sanitizes names, formats numbers, and compares challenge targets', () => {
    expect(sanitizePlayerName('  Raj Chandra ')).toBe('Raj');
    expect(sanitizePlayerName({ firstName: 'Raj', lastName: 'Chandra', fullName: 'Raj Chandra' })).toBe('Raj');
    expect(sanitizePlayerName({ fullName: 'Anjali Gupta' })).toBe('Anjali');
    expect(sanitizePlayerName({ name: { fullName: 'Priya Nair' } })).toBe('Priya');
    expect(sanitizePlayerName({})).toBe('');
    expect(sanitizePlayerName('object')).toBe('');
    expect(sanitizePlayerName('<script>alert(1)</script>')).toBe('scriptalert1script'.slice(0, 18));
    expect(sanitizePlayerName(null)).toBe('');
    expect(formatShareNumber(12345.6)).toBe('12,346');
    expect(formatShareNumber('abc')).toBe('0');
    expect(beatsTarget('snake-zen', 400, 370)).toBe(true);
    expect(beatsTarget('snake-zen', 300, 370)).toBe(false);
    expect(beatsTarget('reaction-tap', 180, 210)).toBe(true);
    expect(beatsTarget('reaction-tap', 0, 210)).toBe(false);
    expect(beatsTarget('snake-zen', 10, 0)).toBe(false);
  });

  it('builds challenge URLs with attribution and optional sender', () => {
    const url = buildChallengeUrl({ gameId: 'snake-zen', score: 370.4, playerName: 'Raj Chandra' });
    expect(url).toContain('https://games.rajchandra.me/games/snake-zen/?challenge=370');
    expect(url).toContain('from=Raj');
    expect(url).toContain('utm_source=share');
    expect(url).toContain('utm_campaign=snake-zen');
    const anon = buildChallengeUrl({ gameId: 'reaction-tap', score: -5 });
    expect(anon).toContain('challenge=0');
    expect(anon).not.toContain('from=');
  });

  it('captures, reads, and clears session challenges from the URL', () => {
    expect(captureChallengeFromUrl('snake-zen')).toBeNull();
    setSearch('?challenge=370&from=Priya');
    const captured = captureChallengeFromUrl('snake-zen');
    expect(captured).toEqual({ gameId: 'snake-zen', target: 370, from: 'Priya' });
    expect(readActiveChallenge('snake-zen')).toEqual(captured);
    setSearch('?challenge=-1');
    expect(captureChallengeFromUrl('snake-zen')).toBeNull();
    clearActiveChallenge('snake-zen');
    expect(readActiveChallenge('snake-zen')).toBeNull();
    window.sessionStorage.setItem(`${CHALLENGE_STORAGE_PREFIX}snake-zen`, '{bad json');
    expect(readActiveChallenge('snake-zen')).toBeNull();
    window.sessionStorage.setItem(`${CHALLENGE_STORAGE_PREFIX}snake-zen`, JSON.stringify({ target: 0 }));
    expect(readActiveChallenge('snake-zen')).toBeNull();
    expect(readActiveChallenge('')).toBeNull();
    expect(captureChallengeFromUrl('', window)).toBeNull();
  });

  it('builds share moments with new best, challenge-beaten, and default headlines', () => {
    const plain = buildShareMoment({ gameId: 'snake-zen', score: 120, challenge: null });
    expect(plain.headline).toBe('Solid run');
    expect(plain.ribbon).toBe('');
    expect(plain.text).toContain('Can you beat 120?');
    expect(plain.text).not.toContain('!');

    const best = buildShareMoment({
      gameId: '2048',
      score: 4096,
      isNewBest: true,
      highlight: 'Reached the 512 tile',
      stats: [
        { label: 'Max tile', value: 512 },
        { label: 'Moves', value: 210 },
        { label: '', value: 'x' },
        { label: 'Undo', value: '' },
        { label: 'Time', value: '3:10' },
        { label: 'Extra', value: 1 },
      ],
      challenge: null,
    });
    expect(best.headline).toBe('New personal best');
    expect(best.ribbon).toBe('New personal best');
    expect(best.stats).toHaveLength(3);
    expect(best.scoreText).toBe('4,096');

    const beat = buildShareMoment({
      gameId: 'reaction-tap',
      score: 180,
      challenge: { gameId: 'reaction-tap', target: 210, from: 'Priya' },
      playerName: 'Raj',
    });
    expect(beat.beatChallenge).toBe(true);
    expect(beat.headline).toBe('Beat Priya');
    expect(beat.ribbon).toBe("Beat Priya's 210");
    expect(beat.challengeLine).toBe('Can you react faster than 180 ms?');
    expect(beat.url).toContain('from=Raj');

    const anonBeat = buildShareMoment({ gameId: 'snake-zen', score: 500, challenge: { target: 400, from: '' } });
    expect(anonBeat.headline).toBe('Challenge beaten');
    expect(anonBeat.ribbon).toBe('Beat the 400 challenge');

    setSearch('?challenge=50');
    captureChallengeFromUrl('snake-zen');
    const fromSession = buildShareMoment({ gameId: 'snake-zen', score: 60, headline: 'Length 32 snake' });
    expect(fromSession.beatChallenge).toBe(true);
    expect(fromSession.headline).toBe('Length 32 snake');
    expect(buildShareMoment().gameName).toBe('Snake Zen');
  });

  it('renders the 1080x1350 card on a 2D canvas for every motif and handles missing contexts', () => {
    for (const id of Object.keys(SHARE_GAMES)) {
      const canvas = makeFakeCanvas();
      const moment = buildShareMoment({
        gameId: id,
        score: 9999999,
        isNewBest: id === 'snake-zen',
        highlight: 'A very long highlight line that should shrink down to fit inside the card width cleanly',
        stats: [{ label: 'Stat', value: '12' }],
        challenge: null,
      });
      expect(renderShareCard(canvas, moment)).toBe(true);
      expect(canvas.width).toBe(SHARE_CARD_WIDTH);
      expect(canvas.height).toBe(SHARE_CARD_HEIGHT);
      expect(canvas.calls.length).toBeGreaterThan(20);
    }
    const { ctx } = makeFakeContext();
    expect(() => drawMotif(ctx, 'unknown', 50, 50, 100, 'not-a-hex')).not.toThrow();
    expect(renderShareCard(makeFakeCanvas({ withCtx: false }), buildShareMoment({ challenge: null }))).toBe(false);
    expect(renderShareCard(null, null)).toBe(false);
    const throwing = { getContext: () => { throw new Error('nope'); } };
    expect(renderShareCard(throwing, buildShareMoment({ challenge: null }))).toBe(false);
  });

  it('converts canvases to blobs and generates card blobs with font waiting', async () => {
    expect(await canvasToBlob({})).toBeNull();
    expect(await canvasToBlob({ toBlob: () => { throw new Error('x'); } })).toBeNull();
    expect(await canvasToBlob({ toBlob: (cb) => cb(null) })).toBeNull();
    const blob = new Blob(['x']);
    expect(await canvasToBlob({ toBlob: (cb) => cb(blob) })).toBe(blob);

    const moment = buildShareMoment({ gameId: 'block-fit', score: 900, challenge: null });
    const fakeCanvas = makeFakeCanvas({ blob });
    const doc = { fonts: { ready: Promise.resolve() }, createElement: () => fakeCanvas };
    expect(await generateShareCardBlob(moment, doc)).toBe(blob);
    expect(await generateShareCardBlob(moment, { createElement: () => makeFakeCanvas({ withCtx: false }) })).toBeNull();
    expect(await generateShareCardBlob(moment, null)).toBeNull();
    const badFonts = { get fonts() { throw new Error('no fonts'); }, createElement: () => makeFakeCanvas({ blob }) };
    expect(await generateShareCardBlob(moment, badFonts)).toBe(blob);
  });

  it('runs the share waterfall across file share, text share, clipboard, cancel, and failure', async () => {
    const moment = buildShareMoment({ gameId: 'snake-zen', score: 370, challenge: null });
    const blob = new Blob(['png'], { type: 'image/png' });
    expect(buildShareFileName(moment)).toBe('two-minute-break-snake-zen-370.png');
    expect(buildShareFileName(null)).toBe('two-minute-break-game-0.png');
    expect(buildWhatsAppUrl(moment)).toContain('https://wa.me/?text=');
    expect(buildWhatsAppUrl(null)).toBe('https://wa.me/?text=');

    const fileNav = { share: vi.fn().mockResolvedValue(), canShare: () => true };
    expect(await shareMoment(moment, blob, fileNav)).toBe('web_share_image');
    expect(fileNav.share.mock.calls[0][0].files[0].name).toBe('two-minute-break-snake-zen-370.png');

    const textNav = { share: vi.fn().mockResolvedValue(), canShare: () => false };
    expect(await shareMoment(moment, blob, textNav)).toBe('web_share_text');

    const cancelNav = { share: vi.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' })) };
    expect(await shareMoment(moment, null, cancelNav)).toBe('cancelled');

    const clipNav = {
      share: vi.fn().mockRejectedValue(new Error('denied')),
      clipboard: { writeText: vi.fn().mockResolvedValue() },
    };
    expect(await shareMoment(moment, null, clipNav)).toBe('clipboard');
    expect(await shareMoment(moment, null, {})).toBe('failed');
    expect(await shareMoment(null, null, {})).toBe('failed');
    expect(await copyShareText(moment, { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('x')) } })).toBe(false);
  });

  it('downloads blobs through a temporary anchor and fails safely without inputs', () => {
    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:card');
    URL.revokeObjectURL = vi.fn();
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    try {
      expect(downloadBlob(new Blob(['x']), 'card.png')).toBe(true);
      expect(clickSpy).toHaveBeenCalled();
      expect(downloadBlob(null, 'card.png')).toBe(false);
      const brokenDoc = { createElement: () => { throw new Error('x'); } };
      expect(downloadBlob(new Blob(['x']), 'card.png', brokenDoc)).toBe(false);
    } finally {
      clickSpy.mockRestore();
      URL.createObjectURL = origCreate;
      URL.revokeObjectURL = origRevoke;
    }
  });
});

describe('ShareScoreButton, ShareScoreSheet, ChallengeBanner, and route mapping', () => {
  let origCreate;
  let origRevoke;
  let origGetContext;
  let origToBlob;

  beforeEach(() => {
    window.sessionStorage.clear();
    setSearch('');
    origCreate = URL.createObjectURL;
    origRevoke = URL.revokeObjectURL;
    origGetContext = HTMLCanvasElement.prototype.getContext;
    origToBlob = HTMLCanvasElement.prototype.toBlob;
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    URL.createObjectURL = origCreate;
    URL.revokeObjectURL = origRevoke;
    HTMLCanvasElement.prototype.getContext = origGetContext;
    HTMLCanvasElement.prototype.toBlob = origToBlob;
    delete navigator.share;
    delete navigator.canShare;
  });

  it('maps app routes to share game ids', () => {
    expect(getShareGameIdForRoute('classic')).toBe('color-tile');
    expect(getShareGameIdForRoute('daily')).toBe('color-tile-daily');
    expect(getShareGameIdForRoute('blitz')).toBe('color-tile-blitz');
    expect(getShareGameIdForRoute('game-snake-zen')).toBe('snake-zen');
    expect(getShareGameIdForRoute('hub')).toBe('');
    expect(getShareGameIdForRoute()).toBe('');
  });

  it('opens the share sheet with a rendered image preview and runs every action', async () => {
    const { ctx } = makeFakeContext();
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ctx);
    HTMLCanvasElement.prototype.toBlob = function toBlob(cb) {
      cb(new Blob(['png'], { type: 'image/png' }));
    };
    navigator.share = vi.fn().mockResolvedValue();
    navigator.canShare = () => true;
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue() } });

    render(
      <ShareScoreButton
        gameId="snake-zen"
        score={370}
        isNewBest
        highlight="Length 32 snake"
        stats={[{ label: 'Apples', value: 30 }]}
        testId="snake-share-btn"
      />
    );
    const btn = screen.getByTestId('snake-share-btn');
    expect(btn).toHaveTextContent('Share score');
    expect(btn.getAttribute('style')).toContain('background-color');
    fireEvent.pointerDown(btn);
    fireEvent.click(btn);

    await waitFor(() => expect(screen.getByRole('img')).toBeInTheDocument());
    expect(screen.getByRole('img').getAttribute('alt')).toContain('370');
    expect(screen.getByTestId('share-score-sheet')).toHaveTextContent('Friends who open your link get a direct challenge to beat 370.');

    await act(async () => {
      fireEvent.click(screen.getByTestId('share-score-native-btn'));
    });
    expect(navigator.share).toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('share-score-whatsapp-btn'));
    expect(openSpy.mock.calls[0][0]).toContain('https://wa.me/?text=');

    await act(async () => {
      fireEvent.click(screen.getByTestId('share-score-copy-btn'));
    });
    expect(screen.getByTestId('share-score-notice')).toHaveTextContent('Challenge link copied');

    fireEvent.click(screen.getByTestId('share-score-download-btn'));
    expect(clickSpy).toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('share-score-close-btn'));
    openSpy.mockRestore();
    clickSpy.mockRestore();
  });

  it('falls back to a text preview when canvas is unavailable and reports share failures', async () => {
    HTMLCanvasElement.prototype.getContext = vi.fn(() => null);
    Object.assign(navigator, { clipboard: undefined });
    render(<ShareScoreButton gameId="reaction-tap" score={184} label="Share time" />);
    const btn = screen.getByTestId('share-score-btn');
    expect(btn.getAttribute('style')).toBeNull();
    fireEvent.click(btn);
    expect(screen.getByTestId('share-score-rendering')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('share-score-text-fallback')).toHaveTextContent('184'));
    expect(screen.getByTestId('share-score-download-btn')).toBeDisabled();

    await act(async () => {
      fireEvent.click(screen.getByTestId('share-score-native-btn'));
    });
    expect(screen.getByTestId('share-score-notice')).toHaveTextContent('Sharing is not available here');

    await act(async () => {
      fireEvent.click(screen.getByTestId('share-score-copy-btn'));
    });
    expect(screen.getByTestId('share-score-notice')).toHaveTextContent('Copy is not available here');
  });

  it('shows clipboard notice when native share is missing and ignores cancelled shares', async () => {
    HTMLCanvasElement.prototype.getContext = vi.fn(() => null);
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue() } });
    const { unmount } = render(<ShareScoreButton gameId="2048" score={2048} emphasize={false} isNewBest />);
    fireEvent.click(screen.getByTestId('share-score-btn'));
    await waitFor(() => expect(screen.getByTestId('share-score-text-fallback')).toBeInTheDocument());
    await act(async () => {
      fireEvent.click(screen.getByTestId('share-score-native-btn'));
    });
    expect(screen.getByTestId('share-score-notice')).toHaveTextContent('Challenge link copied');
    unmount();

    navigator.share = vi.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' }));
    render(<ShareScoreButton gameId="2048" score={10} />);
    fireEvent.click(screen.getByTestId('share-score-btn'));
    await waitFor(() => expect(screen.getByTestId('share-score-text-fallback')).toBeInTheDocument());
    await act(async () => {
      fireEvent.click(screen.getByTestId('share-score-native-btn'));
    });
    expect(screen.queryByTestId('share-score-notice')).not.toBeInTheDocument();
  });

  it('renders nothing for a missing moment', () => {
    const { container } = render(<ShareScoreSheet open={false} moment={null} onClose={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows and dismisses the challenge banner for shared links', () => {
    setSearch('?challenge=370&from=Priya');
    const { unmount } = render(<ChallengeBanner gameId="snake-zen" />);
    expect(screen.getByTestId('challenge-banner')).toHaveTextContent('Priya challenged you in Snake Zen');
    expect(screen.getByTestId('challenge-banner')).toHaveTextContent('Score more than 370 to win.');
    fireEvent.click(screen.getByTestId('challenge-banner-dismiss'));
    expect(screen.queryByTestId('challenge-banner')).not.toBeInTheDocument();
    expect(readActiveChallenge('snake-zen')).toBeNull();
    unmount();

    setSearch('?challenge=210');
    const second = render(<ChallengeBanner gameId="reaction-tap" />);
    expect(screen.getByTestId('challenge-banner')).toHaveTextContent('A friend challenged you in Reaction Tap');
    expect(screen.getByTestId('challenge-banner')).toHaveTextContent('React faster than 210 ms to win.');
    second.unmount();

    setSearch('');
    const persisted = render(<ChallengeBanner gameId="reaction-tap" />);
    expect(screen.getByTestId('challenge-banner')).toBeInTheDocument();
    persisted.unmount();

    const none = render(<ChallengeBanner gameId="" />);
    expect(none.container).toBeEmptyDOMElement();
    none.unmount();
    const hub = render(<ChallengeBanner gameId="hub" />);
    expect(hub.container).toBeEmptyDOMElement();
  });
});
