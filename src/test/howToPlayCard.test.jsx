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
    expect(screen.getByText('Combine matching numbered tiles to reach 2048.')).toBeInTheDocument();
    expect(screen.getByText('Move tiles')).toBeInTheDocument();
    expect(screen.getByText('Arrow keys or WASD')).toBeInTheDocument();
    expect(screen.getByText('Swipe anywhere on the board on touch screens')).toBeInTheDocument();
    expect(screen.getByText('Keep your highest tile anchored in one corner.')).toBeInTheDocument();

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
});

describe('StudyBreakLogo and AppShell v4.0.0', () => {
  it('renders StudyBreakLogo with configurable size and compact/wordmark flags', () => {
    const { rerender } = render(<StudyBreakLogo size={36} showWordmark={true} />);
    const svg = screen.getByTestId('study-break-logo-svg');
    expect(svg).toHaveAttribute('width', '36');
    expect(screen.getByText('Study Break')).toBeInTheDocument();

    rerender(<StudyBreakLogo size={0} showWordmark={false} compact />);
    expect(screen.getByTestId('study-break-logo-svg')).toHaveAttribute('width', '28');
    expect(screen.queryByText('Study Break')).not.toBeInTheDocument();
  });

  it('renders 6-item nav, More dropdown, Quick-Switch rail on non-Color-Tile routes, and v5.0.0 footer without PromoCard', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('offline'));
    vi.stubGlobal('fetch', fetchMock);

    render(
      <AppShell routeKey="game-2048" contentGroup="study_break_2048" gameId="2048" showVaultRail={false}>
        <div data-testid="child-stage">Stage</div>
      </AppShell>
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });

    expect(screen.getByTestId('child-stage')).toBeInTheDocument();
    expect(screen.queryByTestId('promo-shuffle-card')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('quick-switch-games-card').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('v5.5.0')).toBeInTheDocument();

    const moreBtn = screen.getByTestId('nav-more-btn');
    fireEvent.click(moreBtn);
    expect(screen.getByTestId('nav-more-menu')).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Snake Zen/i })).toHaveAttribute('href', '/games/snake-zen/');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('nav-more-menu')).not.toBeInTheDocument();

    fireEvent.click(moreBtn);
    expect(screen.getByTestId('nav-more-menu')).toBeInTheDocument();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByTestId('nav-more-menu')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('sound-toggle-btn'));
    fireEvent.click(screen.getByTestId('theme-toggle-btn'));
    fireEvent.click(screen.getByTestId('mobile-menu-btn'));
    expect(screen.getByTestId('mobile-menu-drawer')).toBeInTheDocument();

    vi.unstubAllGlobals();
  });
});
