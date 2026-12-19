import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '../components/AppShell.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
import { StudyBreakLogo } from '../components/StudyBreakLogo.jsx';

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
    expect(list).toHaveClass('grid-cols-2', 'sm:grid-cols-3');
    expect(screen.getAllByTestId('how-to-play-control-card')).toHaveLength(7);
  });
});

describe('StudyBreakLogo and AppShell v5.7.0', () => {
  it('renders StudyBreakLogo with Gaming Hub wordmark and configurable size/compact flags', () => {
    const { rerender } = render(<StudyBreakLogo size={36} showWordmark={true} />);
    const svg = screen.getByTestId('study-break-logo-svg');
    expect(svg).toHaveAttribute('width', '36');
    expect(screen.getByText('Gaming Hub')).toBeInTheDocument();

    rerender(<StudyBreakLogo size={0} showWordmark={false} compact />);
    expect(screen.getByTestId('study-break-logo-svg')).toHaveAttribute('width', '28');
    expect(screen.queryByText('Gaming Hub')).not.toBeInTheDocument();
  });

  it('renders 5-link primary nav, Games rail on non-Color-Tile routes, gates Guide/Vault, and renders v5.40.0 footer', async () => {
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

    const rails = screen.getAllByTestId('quick-switch-games-card');
    expect(rails.length).toBeGreaterThanOrEqual(1);
    expect(rails[0]).not.toHaveTextContent('Break XP');
    expect(screen.getByText('v5.40.0')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('sound-toggle-btn'));
    fireEvent.click(screen.getByTestId('theme-toggle-btn'));
    fireEvent.click(screen.getByTestId('mobile-menu-btn'));
    const drawer = screen.getByTestId('mobile-menu-drawer');
    expect(drawer).toBeInTheDocument();
    expect(drawer).toHaveTextContent('Gaming Hub');
    expect(screen.queryByTestId('mobile-guide-btn')).not.toBeInTheDocument();

    vi.unstubAllGlobals();
  });
});
