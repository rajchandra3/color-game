import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '../components/AppShell.jsx';
import { LumiMascot } from '../components/LumiMascot.jsx';
import { OnboardingGuide } from '../components/OnboardingGuide.jsx';
import { ClassicPage } from '../pages/ClassicPage.jsx';
import {
  hasSeenOnboarding,
  markOnboardingSeen,
  resetOnboardingSeen,
  shouldAutoShowOnboarding,
} from '../services/onboarding.js';

beforeEach(() => {
  resetOnboardingSeen();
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
    expect(shouldAutoShowOnboarding({ routeKey: 'hub', search: '' })).toBe(false);
    expect(shouldAutoShowOnboarding({ routeKey: 'how-to-play', search: '' })).toBe(false);
    expect(shouldAutoShowOnboarding({ routeKey: 'classic', search: '?focus=1' })).toBe(false);
    expect(shouldAutoShowOnboarding({ routeKey: 'classic', search: '?play=1' })).toBe(false);
    expect(
      shouldAutoShowOnboarding({
        routeKey: 'classic',
        search: '',
        win: { location: { pathname: '/color-tile/play/' }, localStorage: window.localStorage },
      })
    ).toBe(false);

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

  it('keeps onboarding modal non-blocking on boot, opens on-demand via desktop & mobile menu drawer, and moves mobile top ad below stage', () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    render(
      <AppShell routeKey="classic" contentGroup="color_tile_classic" localSessionStats={{ score: 80, streak: 2 }}>
        <div>Studio Body</div>
      </AppShell>
    );

    // No blocking modal on boot; no mobile-score-pill or mobile-top-horizontal ad in description shell
    expect(screen.queryByTestId('onboarding-modal')).not.toBeInTheDocument();
    expect(screen.queryByTestId('mobile-score-pill')).not.toBeInTheDocument();
    expect(screen.queryByTestId('onboarding-guide-btn')).not.toBeInTheDocument();
    expect(document.querySelector('[data-ad-location="mobile-top-horizontal"]')).toBeNull();

    // Open on-demand via ct-open-onboarding (triggered from Focus More menu) & walk through 4-step tour
    act(() => {
      window.dispatchEvent(new CustomEvent('ct-open-onboarding'));
    });
    expect(screen.getByTestId('onboarding-modal')).toHaveAttribute('data-drawer', 'true');
    expect(screen.getByTestId('lumi-mascot')).toHaveAttribute('data-mood', 'wave');
    expect(screen.getByTestId('onboarding-modal').textContent).not.toMatch(/90%|85%|10%/);

    // Step 1 -> Step 2 (Practice pick)
    fireEvent.click(screen.getByTestId('onboarding-next-btn'));
    expect(screen.getByTestId('lumi-mascot')).toHaveAttribute('data-mood', 'explain');
    expect(screen.getByTestId('onboarding-practice-board').textContent).not.toMatch(/%/);
    expect(screen.getByTestId('onboarding-next-btn')).toBeDisabled();

    // Wrong tap -> Lumi oops + helpful hint, Next still blocked
    fireEvent.click(screen.getByTestId('onboarding-practice-ocean'));
    expect(screen.getByTestId('lumi-mascot')).toHaveAttribute('data-mood', 'oops');
    expect(screen.getByTestId('onboarding-practice-feedback')).toHaveTextContent(/Too much Blue/i);
    expect(screen.getByTestId('onboarding-next-btn')).toBeDisabled();

    // Right tap -> Lumi cheer + unlocks Next
    fireEvent.click(screen.getByTestId('onboarding-practice-coral'));
    expect(screen.getByTestId('lumi-mascot')).toHaveAttribute('data-mood', 'cheer');
    expect(screen.getByTestId('onboarding-next-btn')).not.toBeDisabled();

    // Step 2 -> Step 3 -> Back -> Step 3 -> Step 4
    fireEvent.click(screen.getByTestId('onboarding-next-btn'));
    expect(screen.getByTestId('lumi-mascot')).toHaveAttribute('data-mood', 'peek');
    expect(screen.getByTestId('onboarding-modal').textContent).not.toMatch(/Focus Mode/);
    expect(screen.getByTestId('onboarding-modal').textContent).not.toContain('!');
    fireEvent.click(screen.getByTestId('onboarding-back-btn'));
    fireEvent.click(screen.getByTestId('onboarding-next-btn'));
    fireEvent.click(screen.getByTestId('onboarding-next-btn'));
    expect(screen.getByTestId('lumi-mascot')).toHaveAttribute('data-mood', 'celebrate');
    expect(screen.getByTestId('onboarding-modal').textContent).not.toContain('!');

    fireEvent.click(screen.getByTestId('onboarding-complete-btn'));
    expect(hasSeenOnboarding()).toBe(true);
    expect(screen.queryByTestId('onboarding-modal')).not.toBeInTheDocument();

    // Mobile Menu Drawer opens cleanly without game-specific tools & toggles theme
    fireEvent.click(screen.getByTestId('mobile-menu-btn'));
    expect(screen.getByTestId('mobile-menu-drawer')).toHaveAttribute('data-drawer', 'true');
    fireEvent.click(screen.getByTestId('mobile-theme-dark'));
    expect(document.documentElement.dataset.theme).toBe('dark');
    fireEvent.click(screen.getByTestId('mobile-theme-auto'));
    expect(screen.queryByTestId('mobile-guide-btn')).not.toBeInTheDocument();
  });

  it('renders live non-blocking LumiCoach in ClassicPage for 2 rounds and marks onboarding complete', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    const { unmount } = render(<ClassicPage />);
    await waitFor(() => {
      expect(screen.getByTestId('focus-start-fullscreen-btn')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('lumi-coach')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('focus-arena-overlay')).toBeInTheDocument();
      expect(screen.getByTestId('classic-start-btn')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('classic-start-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('lumi-coach')).toBeInTheDocument();
    });
    const coach = screen.getByTestId('lumi-coach');
    expect(coach).toHaveAttribute('data-round', '1');
    expect(within(coach).getByTestId('lumi-mascot')).toHaveAttribute('data-mood', 'wave');

    // Answer Round 1
    fireEvent.click(screen.getByTestId('tile-card-1'));
    await waitFor(() => {
      expect(screen.getByTestId('next-round-btn')).toBeInTheDocument();
    });
    expect(['cheer', 'oops']).toContain(within(screen.getByTestId('lumi-coach')).getByTestId('lumi-mascot').getAttribute('data-mood'));

    // Advance to Round 2
    fireEvent.click(screen.getByTestId('next-round-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('lumi-coach')).toHaveAttribute('data-round', '2');
    });
    expect(within(screen.getByTestId('lumi-coach')).getByTestId('lumi-mascot')).toHaveAttribute('data-mood', 'peek');

    // Answer Round 2 -> celebrate + Got it!
    fireEvent.click(screen.getByTestId('tile-card-1'));
    await waitFor(() => {
      expect(screen.getByTestId('lumi-coach-done-btn')).toBeInTheDocument();
    });
    expect(within(screen.getByTestId('lumi-coach')).getByTestId('lumi-mascot')).toHaveAttribute('data-mood', 'celebrate');
    fireEvent.click(screen.getByTestId('lumi-coach-done-btn'));
    expect(hasSeenOnboarding()).toBe(true);
    expect(screen.queryByTestId('lumi-coach')).not.toBeInTheDocument();
    unmount();

    // Skip path inside Focus Mode also persists onboarding seen
    resetOnboardingSeen();
    render(<ClassicPage />);
    await waitFor(() => {
      expect(screen.getByTestId('focus-start-fullscreen-btn')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('classic-start-btn')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('classic-start-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('lumi-coach-skip-btn')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('lumi-coach-skip-btn'));
    expect(hasSeenOnboarding()).toBe(true);
    expect(screen.queryByTestId('lumi-coach')).not.toBeInTheDocument();
  });

  it('handles Skip and Escape close cleanly and marks seen', () => {
    const onClose = vi.fn();
    render(<OnboardingGuide open={true} routeKey="daily" source="manual" onClose={onClose} />);
    const modal = screen.getByTestId('onboarding-modal');
    expect(modal).toHaveAttribute('data-drawer', 'true');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(hasSeenOnboarding()).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);

    resetOnboardingSeen();
    fireEvent.click(screen.getByTestId('onboarding-skip-btn'));
    expect(hasSeenOnboarding()).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
