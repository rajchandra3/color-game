import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '../components/AppShell.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
import { StudyBreakLogo } from '../components/StudyBreakLogo.jsx';
import { buildSignupUrl } from '../services/api.js';

beforeEach(() => {
  window.localStorage?.clear?.();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('HowToPlayCard', () => {
  it('renders goal, object & string controls, and tips, and toggles with localStorage persistence', () => {
    render(
      <HowToPlayCard
        storageKey="2048"
        goal="Combine matching numbered tiles to reach 2048."
        controls={[
          { label: 'Move tiles', value: 'Arrow keys or WASD' },
          'Swipe anywhere on the board on touch screens',
        ]}
        tips={['Keep your highest tile anchored in one corner.']}
      />
    );

    expect(screen.getByTestId('how-to-play-2048')).toBeInTheDocument();
    const toggle = screen.getByTestId('how-to-play-toggle-2048');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const goalEl = screen.getByText('Combine matching numbered tiles to reach 2048.');
    expect(goalEl).toBeInTheDocument();
    expect(goalEl).toHaveClass('text-[13px]', 'sm:text-sm', 'leading-relaxed');
    expect(screen.getByText('Move tiles')).toBeInTheDocument();
    const ctrlValue = screen.getByText('Arrow keys or WASD');
    expect(ctrlValue).toBeInTheDocument();
    const controlCardsList = screen.getByTestId('how-to-play-control-cards');
    expect(controlCardsList).toHaveClass('grid', 'gap-2.5');
    const controlCards = screen.getAllByTestId('how-to-play-control-card');
    expect(controlCards).toHaveLength(2);
    expect(controlCards[0]).toHaveClass('flex-col', 'items-center', 'text-center');
    expect(screen.getByText('Swipe anywhere on the board on touch screens')).toBeInTheDocument();
    const tipEl = screen.getByText('Keep your highest tile anchored in one corner.');
    expect(tipEl).toBeInTheDocument();
    expect(tipEl.closest('ul')).toHaveClass('text-[13px]', 'sm:text-sm', 'leading-relaxed');

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('how-to-play-body-2048')).not.toBeInTheDocument();
    expect(window.localStorage.getItem('sb_htp_2048')).toBe('0');

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(window.localStorage.getItem('sb_htp_2048')).toBe('1');
  });

  it('reads stored preference on mount, supports defaultOpen=false, and handles throwing storage', () => {
    window.localStorage.setItem('sb_htp_snake', '0');
    const { rerender } = render(
      <HowToPlayCard storageKey="snake" title="Snake rules" goal="Eat apples without hitting yourself." defaultOpen={true} />
    );
    expect(screen.getByTestId('how-to-play-toggle-snake')).toHaveAttribute('aria-expanded', 'false');

    window.localStorage.setItem('sb_htp_word-sprint', '1');
    rerender(
      <HowToPlayCard storageKey="word-sprint" title="Word rules" goal="Guess the five-letter word." defaultOpen={false} />
    );
    expect(screen.getByTestId('how-to-play-toggle-word-sprint')).toHaveAttribute('aria-expanded', 'true');

    const getSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const setSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    render(<HowToPlayCard goal="Simple goal" />);
    const fallbackToggle = screen.getByTestId('how-to-play-toggle');
    expect(fallbackToggle).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(fallbackToggle);
    expect(fallbackToggle).toHaveAttribute('aria-expanded', 'false');

    getSpy.mockRestore();
    setSpy.mockRestore();
  });

  it('renders 3+ control cards in responsive multi-column grid and resolves all icon categories', () => {
    render(
      <HowToPlayCard
        storageKey="icons"
        goal="Test all control icon resolvers."
        controls={[
          { label: 'Pause', value: 'Esc to pause' },
          { label: 'Jump', value: 'Space to jump' },
          { label: 'Undo', value: 'Undo last move' },
          { label: 'Move', value: 'Arrow keys' },
          { label: 'Type', value: 'Keyboard letters' },
          { label: 'Tap', value: 'Tap to swing' },
          { label: 'Misc', value: 'Special action' },
        ]}
      />
    );
    const list = screen.getByTestId('how-to-play-control-cards');
    expect(list).toHaveClass('grid-cols-2', 'lg:grid-cols-4');
    expect(screen.getAllByTestId('how-to-play-control-card')).toHaveLength(7);
  });
});

describe('StudyBreakLogo and AppShell v5.46.1', () => {
  it('renders StudyBreakLogo with Two Minutes Break wordmark, compact 2MB monogram, and icon variants', () => {
    const { rerender } = render(<StudyBreakLogo size={36} showWordmark={true} />);
    const svg = screen.getByTestId('study-break-logo-svg');
    expect(svg).toHaveAttribute('width', '36');
    expect(screen.getByText('Two Minutes Break')).toBeInTheDocument();

    rerender(<StudyBreakLogo size={24} variant="compact" />);
    expect(screen.getByTestId('brand-monogram-2mb')).toHaveTextContent('2MB');
    expect(screen.queryByText('Two Minutes Break')).not.toBeInTheDocument();

    rerender(<StudyBreakLogo size={0} showWordmark={false} compact />);
    expect(screen.getByTestId('study-break-logo-svg')).toHaveAttribute('width', '28');
    expect(screen.queryByText('Two Minutes Break')).not.toBeInTheDocument();
    expect(screen.queryByTestId('brand-monogram-2mb')).not.toBeInTheDocument();
  });

  it('builds auth signup URL with mode=signup and returnTo query parameter', () => {
    const url = new URL(buildSignupUrl('https://games.rajchandra.me/games/cube-runner-3d/'));
    expect(url.searchParams.get('mode')).toBe('signup');
    expect(url.searchParams.get('returnTo')).toBe('https://games.rajchandra.me/games/cube-runner-3d/');
  });

  it('renders 3-link guest nav, header Sign In CTA, mobile bottom nav, simplified guest drawer, and v5.46.1 footer', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('offline'));
    vi.stubGlobal('fetch', fetchMock);

    render(
      <AppShell routeKey="game-2048" contentGroup="gaming_hub_2048" gameId="2048" showVaultRail={false}>
        <div data-testid="child-stage">Stage</div>
      </AppShell>
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });

    expect(screen.getByTestId('child-stage')).toBeInTheDocument();
    expect(screen.queryByTestId('promo-shuffle-card')).not.toBeInTheDocument();
    expect(screen.queryByTestId('nav-more-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('onboarding-guide-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('header-vault-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('mobile-score-pill')).not.toBeInTheDocument();
    expect(screen.queryByTestId('ad-dummy-toggle-btn')).not.toBeInTheDocument();
    expect(screen.getByTestId('header-signin-btn')).toHaveTextContent('Sign In');
    expect(screen.getByTestId('mobile-header-signin-btn')).toHaveTextContent('Sign In');
    const mobileNav = screen.getByTestId('mobile-bottom-nav');
    expect(mobileNav).toHaveTextContent('Games');
    expect(mobileNav).toHaveTextContent('3D');
    expect(mobileNav).toHaveTextContent('Leaderboard');
    expect(screen.queryByTestId('sound-toggle-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('theme-toggle-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('account-dropdown-btn')).not.toBeInTheDocument();

    const rails = screen.getAllByTestId('quick-switch-games-card');
    expect(rails.length).toBeGreaterThanOrEqual(1);
    expect(rails[0]).not.toHaveTextContent('Break XP');
    expect(screen.getByText('v5.46.1')).toBeInTheDocument();
    expect(document.querySelectorAll('.ad-slot')).toHaveLength(0);

    fireEvent.click(screen.getByTestId('mobile-menu-btn'));
    const drawer = screen.getByTestId('mobile-menu-drawer');
    expect(drawer).toBeInTheDocument();
    expect(drawer).toHaveTextContent('Two Minutes Break');
    expect(screen.getByTestId('mobile-drawer-guest')).toHaveTextContent('Make your play count');
    expect(screen.getByTestId('drawer-signin-btn')).toBeInTheDocument();
    expect(screen.getByTestId('drawer-signup-btn')).toBeInTheDocument();
    expect(drawer).not.toHaveTextContent('Prism Rush');
    expect(drawer).not.toHaveTextContent('World Cricket League');
    fireEvent.click(screen.getByTestId('drawer-sound-toggle'));
    fireEvent.click(screen.getByTestId('mobile-theme-dark'));
    expect(screen.queryByTestId('mobile-guide-btn')).not.toBeInTheDocument();

    vi.unstubAllGlobals();
  });

  it('renders authenticated level pill, account dropdown, mobile avatar, and simplified authed drawer', async () => {
    const signOut = vi.fn();
    render(
      <AppShell
        routeKey="hub"
        contentGroup="gaming_hub_home"
        showVaultRail={false}
        auth={{
          isAuthenticated: true,
          user: { id: 'u-1', name: 'Raj Chandra', email: 'raj@example.com', level: 7 },
          signIn: vi.fn(),
          createAccount: vi.fn(),
          signOut,
        }}
        localSessionStats={{ streak: 4 }}
      >
        <div>Hub</div>
      </AppShell>
    );

    expect(screen.getByTestId('account-dropdown-btn')).toBeInTheDocument();
    expect(screen.getByTestId('header-level-pill')).toHaveTextContent('Lv 7');
    expect(screen.getByTestId('mobile-header-level-pill')).toHaveTextContent('Lv 7');
    expect(screen.getByTestId('mobile-header-avatar-link')).toHaveAttribute('href', '/profile/');
    expect(screen.queryByTestId('header-signin-btn')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('account-dropdown-btn'));
    const menu = screen.getByTestId('account-dropdown-menu');
    expect(menu).toHaveTextContent('View Profile');
    expect(menu).toHaveTextContent('Global Leaderboard');
    expect(screen.getByTestId('account-signout-btn')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('sound-toggle-btn'));
    fireEvent.click(screen.getByTestId('theme-toggle-btn'));

    fireEvent.click(screen.getByTestId('mobile-menu-btn'));
    const authedDrawer = screen.getByTestId('mobile-drawer-authed');
    expect(authedDrawer).toHaveTextContent('Raj Chandra');
    expect(authedDrawer).toHaveTextContent('Lv 7');
    expect(authedDrawer).toHaveTextContent('4d streak');
    expect(screen.getByTestId('drawer-view-profile-btn')).toHaveAttribute('href', '/profile/');
    expect(screen.getByTestId('drawer-signout-btn')).toBeInTheDocument();
    expect(screen.getByTestId('mobile-menu-drawer')).not.toHaveTextContent('Snake Zen');

    fireEvent.click(screen.getByTestId('drawer-signout-btn'));
    expect(signOut).toHaveBeenCalledTimes(1);
  });
});
