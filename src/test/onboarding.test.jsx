import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '../components/AppShell.jsx';
import { LumiMascot } from '../components/LumiMascot.jsx';
import { OnboardingGuide } from '../components/OnboardingGuide.jsx';
import {
  hasSeenOnboarding,
  markOnboardingSeen,
  resetOnboardingSeen,
  shouldAutoShowOnboarding,
} from '../services/onboarding.js';

beforeEach(() => {
  resetOnboardingSeen();
  HTMLDialogElement.prototype.showModal = HTMLDialogElement.prototype.showModal || function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = HTMLDialogElement.prototype.close || function () {
    this.open = false;
  };
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('LumiMascot, onboarding service & OnboardingGuide', () => {
  it('persists seen flag, gates routes, and suppresses auto-open on ?focus=1 or storage errors', () => {
    expect(hasSeenOnboarding()).toBe(false);
    expect(shouldAutoShowOnboarding({ routeKey: 'classic', search: '' })).toBe(true);
    expect(shouldAutoShowOnboarding({ routeKey: 'daily', search: '' })).toBe(true);
    expect(shouldAutoShowOnboarding({ routeKey: 'blitz', search: '' })).toBe(true);
    expect(shouldAutoShowOnboarding({ routeKey: 'leaderboard', search: '' })).toBe(false);
    expect(shouldAutoShowOnboarding({ routeKey: 'how-to-play', search: '' })).toBe(false);
    expect(shouldAutoShowOnboarding({ routeKey: 'classic', search: '?focus=1' })).toBe(false);

    markOnboardingSeen();
    expect(hasSeenOnboarding()).toBe(true);
    expect(shouldAutoShowOnboarding({ routeKey: 'classic', search: '' })).toBe(false);

    resetOnboardingSeen();
    expect(hasSeenOnboarding()).toBe(false);

    const brokenWin = {
      get localStorage() {
        throw new Error('blocked');
      },
    };
    expect(hasSeenOnboarding(brokenWin)).toBe(false);
    expect(markOnboardingSeen(brokenWin)).toBe(false);
    expect(resetOnboardingSeen(brokenWin)).toBe(false);
  });

  it('renders LumiMascot across all mood expressions safely', () => {
    const { rerender } = render(<LumiMascot mood="wave" />);
    expect(screen.getByTestId('lumi-mascot')).toHaveAttribute('data-mood', 'wave');

    for (const mood of ['explain', 'peek', 'cheer', 'oops', 'celebrate']) {
      rerender(<LumiMascot mood={mood} size={64} />);
      expect(screen.getByTestId('lumi-mascot')).toHaveAttribute('data-mood', mood);
    }

    rerender(<LumiMascot mood="unknown_mood" />);
    expect(screen.getByTestId('lumi-mascot')).toHaveAttribute('data-mood', 'wave');
  });

  it('auto-opens after 350ms on first visit, completes 4-step tour with live practice, stays closed on reload, and reopens via Guide button', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    const { unmount } = render(
      <AppShell routeKey="classic" contentGroup="color_tile_classic">
        <div>Studio Body</div>
      </AppShell>
    );

    expect(screen.getByTestId('onboarding-modal')).not.toHaveAttribute('open');

    act(() => {
      vi.advanceTimersByTime(360);
    });
    expect(screen.getByTestId('onboarding-modal')).toHaveAttribute('open');
    expect(screen.getByTestId('lumi-mascot')).toHaveAttribute('data-mood', 'wave');

    // Step 1 -> Step 2 (Practice pick)
    fireEvent.click(screen.getByTestId('onboarding-next-btn'));
    expect(screen.getByTestId('lumi-mascot')).toHaveAttribute('data-mood', 'explain');
    expect(screen.getByTestId('onboarding-next-btn')).toBeDisabled();

    // Wrong tap -> Lumi oops + helpful hint, Next still blocked
    fireEvent.click(screen.getByTestId('onboarding-practice-ocean'));
    expect(screen.getByTestId('lumi-mascot')).toHaveAttribute('data-mood', 'oops');
    expect(screen.getByTestId('onboarding-practice-feedback')).toHaveTextContent(/Too much Blue/i);
    expect(screen.getByTestId('onboarding-next-btn')).toBeDisabled();

    // Right tap -> Lumi cheer + unlocks Next
    fireEvent.click(screen.getByTestId('onboarding-practice-coral'));
    expect(screen.getByTestId('lumi-mascot')).toHaveAttribute('data-mood', 'cheer');
    expect(screen.getByTestId('onboarding-practice-feedback')).toHaveTextContent(/Spot on!/i);
    expect(screen.getByTestId('onboarding-next-btn')).not.toBeDisabled();

    // Step 2 -> Step 3 -> Back -> Step 3 -> Step 4
    fireEvent.click(screen.getByTestId('onboarding-next-btn'));
    expect(screen.getByTestId('lumi-mascot')).toHaveAttribute('data-mood', 'peek');
    fireEvent.click(screen.getByTestId('onboarding-back-btn'));
    expect(screen.getByTestId('lumi-mascot')).toHaveAttribute('data-mood', 'cheer');
    fireEvent.click(screen.getByTestId('onboarding-next-btn'));
    fireEvent.click(screen.getByTestId('onboarding-next-btn'));
    expect(screen.getByTestId('lumi-mascot')).toHaveAttribute('data-mood', 'celebrate');

    // Complete tour
    fireEvent.click(screen.getByTestId('onboarding-complete-btn'));
    expect(hasSeenOnboarding()).toBe(true);
    expect(screen.getByTestId('onboarding-modal')).not.toHaveAttribute('open');

    // Reload stays closed
    unmount();
    render(
      <AppShell routeKey="classic" contentGroup="color_tile_classic">
        <div>Studio Body</div>
      </AppShell>
    );
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.getByTestId('onboarding-modal')).not.toHaveAttribute('open');

    // Reopen manually via Guide button
    fireEvent.click(screen.getByTestId('onboarding-guide-btn'));
    expect(screen.getByTestId('onboarding-modal')).toHaveAttribute('open');
  });

  it('handles Skip and Esc/Cancel close cleanly and marks seen', () => {
    const onClose = vi.fn();
    render(<OnboardingGuide open={true} routeKey="daily" source="manual" onClose={onClose} />);
    const modal = screen.getByTestId('onboarding-modal');
    expect(modal).toHaveAttribute('open');

    fireEvent(modal, new Event('cancel', { cancelable: true }));
    expect(hasSeenOnboarding()).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);

    resetOnboardingSeen();
    fireEvent.click(screen.getByTestId('onboarding-skip-btn'));
    expect(hasSeenOnboarding()).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
