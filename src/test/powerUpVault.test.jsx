import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Board2DLite } from '../components/Board2DLite.jsx';
import { PowerUpVaultModal, VaultRailCard } from '../components/PowerUpVault.jsx';
import { resetRewardsVaultForTest, writeLocalVault } from '../services/rewardsVault.js';

beforeEach(() => {
  resetRewardsVaultForTest();
  HTMLDialogElement.prototype.showModal = HTMLDialogElement.prototype.showModal || function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = HTMLDialogElement.prototype.close || function () {
    this.open = false;
  };
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('PowerUpVault UI & 2D skin framing', () => {
  it('renders VaultRailCard with live counts and opens PowerUpVaultModal', () => {
    const onOpen = vi.fn();
    render(
      <VaultRailCard
        vault={{
          hints: 3,
          shields: 2,
          boosters: 1,
          activeSkin: 'brass',
          dailyQuest: { current: 4, target: 5, bonusClaimed: false },
        }}
        onOpen={onOpen}
      />
    );
    expect(screen.getByTestId('rail-vault-hints')).toHaveTextContent('3');
    expect(screen.getByTestId('rail-vault-shields')).toHaveTextContent('2');
    expect(screen.getByTestId('rail-vault-boosters')).toHaveTextContent('1');
    expect(screen.getByText('Brushed Brass')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('open-vault-rail-btn'));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('plays Studio Reel for Mystery Crate, claims Daily Quest 5/5 bonus, and equips unlocked 3D skins', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.05);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    writeLocalVault({
      hints: 1,
      shields: 0,
      boosters: 0,
      videosWatchedToday: 4,
      totalVideosWatched: 4,
      unlockedSkins: ['classic', 'brass', 'obsidian'],
      activeSkin: 'classic',
      dailyQuest: { current: 4, target: 5, bonusClaimed: false },
    });

    const onClose = vi.fn();
    render(<PowerUpVaultModal open={true} onClose={onClose} bestStreak={5} />);

    // Watch video for Mystery Crate (fake timers for 8s Studio Reel)
    vi.useFakeTimers();
    fireEvent.click(screen.getByTestId('vault-mystery-crate-btn'));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByTestId('rewarded-video-modal')).toHaveAttribute('open');

    act(() => {
      vi.advanceTimersByTime(8000);
    });
    vi.useRealTimers();

    expect(screen.getByTestId('rewarded-video-claim-btn')).not.toBeDisabled();
    fireEvent.click(screen.getByTestId('rewarded-video-claim-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('crate-result-label')).toBeInTheDocument();
      expect(screen.getByTestId('daily-quest-counter')).toHaveTextContent('5/5');
    });

    // Claim 5/5 Daily Quest Bonus Chest
    fireEvent.click(screen.getByTestId('claim-daily-quest-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('vault-status-notice')).toHaveTextContent(/Daily Quest Bonus Chest opened/i);
    });

    // Equip Brushed Brass skin
    fireEvent.click(screen.getByTestId('equip-skin-brass'));
    await waitFor(() => {
      expect(screen.getByTestId('vault-status-notice')).toHaveTextContent(/Equipped Brushed Brass/i);
    });

    // Direct picker & close modal
    const hintsBeforePack = Number(screen.getByTestId('modal-vault-hints').textContent);
    vi.useFakeTimers();
    fireEvent.click(screen.getByTestId('vault-picker-hint_pack'));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    act(() => {
      vi.advanceTimersByTime(8000);
    });
    vi.useRealTimers();
    fireEvent.click(screen.getByTestId('rewarded-video-claim-btn'));
    await waitFor(() => {
      expect(Number(screen.getByTestId('modal-vault-hints').textContent)).toBe(hintsBeforePack + 2);
    });

    fireEvent.click(screen.getByTestId('close-vault-btn'));
    expect(onClose).toHaveBeenCalled();
  });

  it('applies active skin attribute and frame accent in Board2DLite and updates on ct-skin-change', () => {
    const round = {
      roundId: 'skin-r1',
      clue: {
        channels: [
          { channel: 'red', value: 120, percentage: 47, showPercentage: true },
          { channel: 'green', value: 80, percentage: 31, showPercentage: true },
          { channel: 'blue', value: 200, percentage: 78, showPercentage: true },
        ],
      },
      tiles: [
        { id: 't1', rgb: { r: 120, g: 80, b: 200 } },
        { id: 't2', rgb: { r: 20, g: 200, b: 40 } },
      ],
    };
    const { rerender } = render(<Board2DLite round={round} skinId="brass" />);
    expect(screen.getByTestId('board-2d-lite')).toHaveAttribute('data-skin', 'brass');
    expect(screen.getByTestId('tile-card-1')).toHaveClass('ring-amber-500/45');

    rerender(<Board2DLite round={round} />);
    act(() => {
      window.dispatchEvent(new CustomEvent('ct-skin-change', { detail: { skinId: 'prism' } }));
    });
    expect(screen.getByTestId('board-2d-lite')).toHaveAttribute('data-skin', 'prism');
  });
});
