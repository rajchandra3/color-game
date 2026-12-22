import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RewardedVideoModal } from '../components/RewardedVideoModal.jsx';
import {
  getDirectRewardedVideoUrl,
  getGamRewardedUnitPath,
  isDirectRewardedVideoConfigured,
  isGamRewardedConfigured,
  requestGamRewardedVideo,
  startRewardedVideoWaterfall,
} from '../services/rewardedVideo.js';

afterEach(() => {
  vi.useRealTimers();
});

describe('rewardedVideo 3-tier waterfall & RewardedVideoModal', () => {
  it('validates GAM unit path configuration', () => {
    expect(getGamRewardedUnitPath({ VITE_GAM_REWARDED_UNIT_PATH: ' /1234/rewarded ' })).toBe('/1234/rewarded');
    expect(isGamRewardedConfigured('/1234/rewarded')).toBe(true);
    expect(isGamRewardedConfigured('')).toBe(false);
  });

  it('uses Tier 1 Google H5 adBreak when enabled and available', async () => {
    const win = {
      location: { hostname: 'games.rajchandra.me', search: '' },
      navigator: { webdriver: false },
      dataLayer: [],
      adBreak: vi.fn((cfg) => {
        cfg.beforeReward(() => {});
        cfg.adViewed();
      }),
    };
    const res = await startRewardedVideoWaterfall({
      placement: 'double_points',
      win,
      doc: document,
      env: { VITE_H5_ADS_ENABLED: 'true' },
    });
    expect(res).toEqual({ granted: true, provider: 'h5_adbreak', reason: 'viewed' });
  });

  it('uses Tier 2 GAM GPT OutOfPage REWARDED when configured', async () => {
    const listeners = {};
    const slot = { addService: vi.fn() };
    const pubads = {
      addEventListener: vi.fn((ev, cb) => {
        listeners[ev] = cb;
      }),
    };
    const win = {
      location: { hostname: 'localhost', search: '' },
      navigator: { webdriver: false },
      googletag: {
        cmd: [],
        enums: { OutOfPageFormat: { REWARDED: 'REWARDED' } },
        defineOutOfPageSlot: vi.fn(() => slot),
        pubads: () => pubads,
        enableServices: vi.fn(),
        display: vi.fn(() => {
          listeners.rewardedSlotReady?.({ makeRewardedVisible: vi.fn() });
          listeners.rewardedSlotGranted?.();
          listeners.rewardedSlotClosed?.();
        }),
        destroySlots: vi.fn(),
      },
    };

    const promise = startRewardedVideoWaterfall({
      placement: 'rewarded_hint',
      win,
      doc: document,
      env: { VITE_H5_ADS_ENABLED: 'false', VITE_GAM_REWARDED_UNIT_PATH: '/21775744923/example/rewarded' },
    });
    await Promise.resolve();
    for (const fn of win.googletag.cmd) fn();
    const res = await promise;
    expect(res).toEqual({ granted: true, provider: 'gam_rewarded', reason: 'viewed' });

    const notConfigured = await requestGamRewardedVideo({ unitPath: '', doc: document, win });
    expect(notConfigured).toEqual({ supported: false, granted: false, reason: 'not_configured' });

    // Script blocked error path
    document.head.innerHTML = '';
    const errWin = { ...win, googletag: { cmd: [] } };
    const errPromise = requestGamRewardedVideo({ unitPath: '/123/blocked', doc: document, win: errWin });
    const gptScript = document.querySelector('script[src*="gpt.js"]');
    gptScript.dispatchEvent(new Event('error'));
    expect(await errPromise).toEqual({ supported: true, granted: false, reason: 'script_blocked' });
  });

  it('falls back to Tier 3 House Showcase Modal and handles completion and dismissal', async () => {
    const win = { location: { hostname: 'localhost', search: '' }, navigator: { webdriver: false } };
    const granted = await startRewardedVideoWaterfall({
      placement: 'rewarded_hint',
      openHouseShowcase: async () => ({ granted: true, reason: 'completed' }),
      win,
      doc: document,
      env: { VITE_H5_ADS_ENABLED: 'false' },
    });
    expect(granted).toEqual({ granted: true, provider: 'house_showcase', reason: 'completed' });

    const dismissed = await startRewardedVideoWaterfall({
      placement: 'streak_revive',
      streak: 4,
      openHouseShowcase: async () => ({ granted: false, reason: 'dismissed' }),
      win,
      doc: document,
      env: { VITE_H5_ADS_ENABLED: 'false' },
    });
    expect(dismissed).toEqual({ granted: false, provider: 'house_showcase', reason: 'dismissed' });

    const noHandler = await startRewardedVideoWaterfall({
      placement: 'rewarded_hint',
      win,
      doc: document,
      env: { VITE_H5_ADS_ENABLED: 'false' },
    });
    expect(noHandler).toEqual({ granted: false, provider: 'none', reason: 'no_showcase_handler' });

    // Tier 1 dismissed path stops waterfall
    const h5DismissWin = {
      ...win,
      adBreak: (cfg) => cfg.adDismissed?.(),
    };
    const h5Dismissed = await startRewardedVideoWaterfall({
      placement: 'rewarded_hint',
      win: h5DismissWin,
      doc: document,
      env: { VITE_H5_ADS_ENABLED: 'true' },
    });
    expect(h5Dismissed).toEqual({ granted: false, provider: 'h5_adbreak', reason: 'dismissed' });

    // Tier 2 closed without reward falls back or returns dismissed
    const gamClosedListeners = {};
    const gamClosedWin = {
      ...win,
      googletag: {
        cmd: [],
        enums: { OutOfPageFormat: { REWARDED: 'REWARDED' } },
        defineOutOfPageSlot: () => ({ addService: vi.fn() }),
        pubads: () => ({ addEventListener: (ev, cb) => { gamClosedListeners[ev] = cb; } }),
        enableServices: vi.fn(),
        display: () => gamClosedListeners.rewardedSlotClosed?.(),
        destroySlots: vi.fn(),
      },
    };
    const gamClosedPromise = startRewardedVideoWaterfall({
      placement: 'rewarded_hint',
      win: gamClosedWin,
      doc: document,
      env: { VITE_H5_ADS_ENABLED: 'false', VITE_GAM_REWARDED_UNIT_PATH: '/123/unit' },
    });
    await Promise.resolve();
    for (const fn of gamClosedWin.googletag.cmd) fn();
    expect(await gamClosedPromise).toEqual({ granted: false, provider: 'gam_rewarded', reason: 'dismissed' });

    // Tier 2 unsupported slot falls through to Tier 3
    const gamUnsupportedWin = {
      ...win,
      googletag: {
        cmd: [],
        defineOutOfPageSlot: () => null,
      },
    };
    const gamFallbackPromise = startRewardedVideoWaterfall({
      placement: 'rewarded_hint',
      openHouseShowcase: async () => ({ granted: true, reason: 'completed' }),
      win: gamUnsupportedWin,
      doc: document,
      env: { VITE_H5_ADS_ENABLED: 'false', VITE_GAM_REWARDED_UNIT_PATH: '/123/unit' },
    });
    await Promise.resolve();
    for (const fn of gamUnsupportedWin.googletag.cmd) fn();
    expect(await gamFallbackPromise).toEqual({ granted: true, provider: 'house_showcase', reason: 'completed' });
  });

  it('gates RewardedVideoModal claim button behind 10s countdown without auto-collapsing the ad panel', () => {
    vi.useFakeTimers();
    HTMLDialogElement.prototype.showModal = HTMLDialogElement.prototype.showModal || function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = HTMLDialogElement.prototype.close || function () {
      this.open = false;
    };

    const onComplete = vi.fn();
    const onDismiss = vi.fn();

    render(
      <RewardedVideoModal
        open={true}
        placement="double_points"
        onComplete={onComplete}
        onDismiss={onDismiss}
      />
    );

    const claimBtn = screen.getByTestId('rewarded-video-claim-btn');
    expect(claimBtn).toBeDisabled();
    expect(claimBtn).toHaveTextContent('Wait 10s…');
    expect(screen.queryByLabelText('Mute break')).not.toBeInTheDocument();
    expect(screen.getByTestId('rewarded-ad-break-panel')).toBeInTheDocument();
    expect(screen.getByTestId('rewarded-fallback-ad-slot')).toBeInTheDocument();

    // Early click cannot skip the countdown
    fireEvent.click(claimBtn);
    expect(onComplete).not.toHaveBeenCalled();

    // Advancing 5s still keeps the button gated
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(claimBtn).toBeDisabled();
    expect(claimBtn).toHaveTextContent('Wait 5s…');

    // Advancing past full 10s duration unlocks claim WITHOUT auto-collapsing the ad panel
    act(() => {
      vi.advanceTimersByTime(5500);
    });

    expect(screen.getByTestId('rewarded-ad-break-panel')).toBeInTheDocument();
    expect(screen.queryByTestId('rewarded-break-complete-panel')).not.toBeInTheDocument();
    expect(claimBtn).not.toBeDisabled();
    expect(claimBtn).toHaveTextContent('Activate 2x Points');
    fireEvent.click(claimBtn);
    expect(onComplete).toHaveBeenCalledWith({ granted: true, reason: 'completed' });

    fireEvent.click(screen.getByTestId('rewarded-video-close-btn'));
    expect(onDismiss).toHaveBeenCalledWith({ granted: false, reason: 'dismissed' });
    vi.useRealTimers();
  });

  it('supports Tier 3 Direct <video> Sponsor Feed, video_error fallback to Tier 4 Studio Reel, and Mystery Crate spinner', async () => {
    expect(getDirectRewardedVideoUrl({ VITE_REWARDED_VIDEO_URL: ' https://cdn.example.com/ad.mp4 ' })).toBe(
      'https://cdn.example.com/ad.mp4'
    );
    expect(isDirectRewardedVideoConfigured('https://cdn.example.com/ad.mp4')).toBe(true);
    expect(isDirectRewardedVideoConfigured('')).toBe(false);

    const win = { location: { hostname: 'localhost', search: '' }, navigator: { webdriver: false } };
    const directGranted = await startRewardedVideoWaterfall({
      placement: 'mystery_crate',
      openDirectVideo: async ({ videoUrl }) => {
        expect(videoUrl).toBe('https://cdn.example.com/ad.mp4');
        return { granted: true, reason: 'completed' };
      },
      openHouseShowcase: async () => ({ granted: false, reason: 'should_not_run' }),
      win,
      doc: document,
      env: { VITE_H5_ADS_ENABLED: 'false', VITE_REWARDED_VIDEO_URL: 'https://cdn.example.com/ad.mp4' },
    });
    expect(directGranted).toEqual({ granted: true, provider: 'direct_video', reason: 'completed' });

    const directDismissed = await startRewardedVideoWaterfall({
      placement: 'hint_pack',
      openDirectVideo: async () => ({ granted: false, reason: 'dismissed' }),
      win,
      doc: document,
      env: { VITE_H5_ADS_ENABLED: 'false', VITE_REWARDED_VIDEO_URL: 'https://cdn.example.com/ad.mp4' },
    });
    expect(directDismissed).toEqual({ granted: false, provider: 'direct_video', reason: 'dismissed' });

    const fallbackReel = await startRewardedVideoWaterfall({
      placement: 'mystery_crate',
      openDirectVideo: async () => ({ granted: false, reason: 'video_error' }),
      openHouseShowcase: async () => ({ granted: true, reason: 'completed' }),
      win,
      doc: document,
      env: { VITE_H5_ADS_ENABLED: 'false', VITE_REWARDED_VIDEO_URL: 'https://cdn.example.com/ad.mp4' },
    });
    expect(fallbackReel).toEqual({ granted: true, provider: 'house_showcase', reason: 'completed' });

    // Modal UI for direct_video and mystery_crate preview
    HTMLDialogElement.prototype.showModal = HTMLDialogElement.prototype.showModal || function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = HTMLDialogElement.prototype.close || function () {
      this.open = false;
    };
    const onComplete = vi.fn();
    const onDismiss = vi.fn();
    const { rerender } = render(
      <RewardedVideoModal
        open={true}
        placement="mystery_crate"
        mode="house_showcase"
        onComplete={onComplete}
        onDismiss={onDismiss}
      />
    );
    expect(screen.getByTestId('mystery-crate-preview')).toBeInTheDocument();

    rerender(
      <RewardedVideoModal
        open={true}
        placement="mystery_crate"
        mode="direct_video"
        videoUrl="https://cdn.example.com/ad.mp4"
        onComplete={onComplete}
        onDismiss={onDismiss}
      />
    );
    const videoEl = screen.getByTestId('rewarded-direct-video');
    expect(videoEl).toHaveAttribute('src', 'https://cdn.example.com/ad.mp4');
    Object.defineProperty(videoEl, 'duration', { configurable: true, value: 10 });
    Object.defineProperty(videoEl, 'currentTime', { configurable: true, value: 5 });
    fireEvent.timeUpdate(videoEl);
    expect(screen.getByText('50%')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Mute break'));
    expect(screen.getByLabelText('Unmute break')).toBeInTheDocument();

    fireEvent.error(videoEl);
    expect(onDismiss).toHaveBeenCalledWith({ granted: false, reason: 'video_error' });

    fireEvent.ended(videoEl);
    fireEvent.click(screen.getByTestId('rewarded-video-claim-btn'));
    expect(onComplete).toHaveBeenCalledWith({ granted: true, reason: 'completed' });
  });

  it('renders timed AdSlot break with zero personal promos or dimension labels across all placements', () => {
    const origRaf = window.requestAnimationFrame;
    window.requestAnimationFrame = undefined;
    HTMLDialogElement.prototype.showModal = HTMLDialogElement.prototype.showModal || function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = HTMLDialogElement.prototype.close || function () {
      this.open = false;
    };

    try {
      const { rerender } = render(
        <RewardedVideoModal
          open={true}
          placement="tile_peek"
          mode="house_showcase"
          onComplete={vi.fn()}
          onDismiss={vi.fn()}
        />
      );

      const modal = screen.getByTestId('rewarded-video-modal');
      expect(modal).toHaveTextContent('Short Break for 2s Board Peek');
      expect(screen.queryByTestId('rewarded-perk-banner')).not.toBeInTheDocument();
      expect(modal.textContent).not.toMatch(/Opt-in Reward|Zero page ads/i);
      expect(screen.getByTestId('rewarded-video-claim-btn')).toHaveClass('w-full', 'whitespace-nowrap');
      expect(screen.getByTestId('rewarded-ad-break-panel')).toBeInTheDocument();
      const adSlot = screen.getByTestId('rewarded-fallback-ad-slot');
      expect(adSlot).toHaveAttribute('data-ad-format', 'rectangle');
      expect(adSlot).toHaveAttribute('data-ad-full-width', 'false');
      expect(adSlot.querySelector('.ad-rewarded-loading')).toHaveTextContent('Loading sponsored break');
      expect(adSlot.querySelector('.ad-size-badge')).toBeNull();
      expect(modal.textContent).not.toMatch(
        /Study Break|Watch Showcase|Day20|ForkFolio|CGPA Calculator|Lia|Interact|rajchandra\.me|Half Page|300×250/i
      );
      expect(modal.querySelectorAll('a[href]')).toHaveLength(0);

      rerender(
        <RewardedVideoModal
          open={true}
          placement="refresh_tray"
          mode="house_showcase"
          onComplete={vi.fn()}
          onDismiss={vi.fn()}
        />
      );
      expect(modal).toHaveTextContent('Short Break to Rescue Block Tray');

      rerender(
        <RewardedVideoModal
          open={true}
          placement="word_hint"
          mode="house_showcase"
          onComplete={vi.fn()}
          onDismiss={vi.fn()}
        />
      );
      expect(modal).toHaveTextContent('Short Break to Reveal 1 Letter');

      rerender(
        <RewardedVideoModal
          open={true}
          placement="snake_revive"
          mode="house_showcase"
          onComplete={vi.fn()}
          onDismiss={vi.fn()}
        />
      );
      expect(modal).toHaveTextContent('Short Break to Revive Snake Run');

      rerender(
        <RewardedVideoModal
          open={true}
          placement="prism_revive"
          mode="house_showcase"
          onComplete={vi.fn()}
          onDismiss={vi.fn()}
        />
      );
      expect(modal).toHaveTextContent('Short Break to Revive Prism Rush');

      rerender(
        <RewardedVideoModal
          open={true}
          placement="extra_undo"
          title="Custom Short Break"
          rewardLabel="Claim Bonus"
          mode="house_showcase"
          onComplete={vi.fn()}
          onDismiss={vi.fn()}
        />
      );
      expect(modal).toHaveTextContent('Custom Short Break');
    } finally {
      window.requestAnimationFrame = origRaf;
    }
  });
});
