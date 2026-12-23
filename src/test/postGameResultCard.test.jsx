import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PostGameResultCard } from '../components/PostGameResultCard.jsx';
import { recordGameResult } from '../services/studyBreakProfile.js';

describe('PostGameResultCard', () => {
  beforeEach(() => {
    window.localStorage?.clear?.();
  });

  it('renders score, personal best, new-best badge, real XP bar, highlights, and action buttons', () => {
    recordGameResult({ gameId: 'cube-runner-3d', score: 1200, label: '1,200 pts', xpEarned: 80 });
    const onPlayAgain = vi.fn();
    const onRevive = vi.fn();

    render(
      <PostGameResultCard
        gameTitle="Cube Runner 3D"
        headline="Clipped a hurdle"
        score={4320}
        scoreUnit="pts"
        personalBest={4320}
        isNewBest={true}
        newBestTestId="cube-new-best"
        highlights={[
          { label: 'Distance', value: '1280m' },
          { label: 'Prisms', value: '24' },
        ]}
        playAgainLabel="Play Again"
        playAgainTestId="cube-play-again-btn"
        onPlayAgain={onPlayAgain}
        onRevive={onRevive}
        reviveTestId="cube-revive-btn"
      />
    );

    const card = screen.getByTestId('postgame-result-card');
    expect(card).toHaveTextContent('Clipped a hurdle');
    expect(card).toHaveTextContent('Cube Runner 3D');
    expect(card).toHaveTextContent('4,320');
    expect(screen.getByTestId('cube-new-best')).toHaveTextContent('New personal best');
    expect(card).toHaveTextContent('1280m');
    expect(card).toHaveTextContent('24');
    expect(card).toHaveTextContent('80 /');
    expect(screen.getByTestId('postgame-back-to-games-link')).toHaveAttribute('href', '/');

    fireEvent.click(screen.getByTestId('cube-play-again-btn'));
    expect(onPlayAgain).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('cube-revive-btn'));
    expect(onRevive).toHaveBeenCalledTimes(1);
  });

  it('omits optional personal best, new-best badge, highlights, revive, and back link cleanly, and supports onExitFullscreen + primaryAction with secondary Play Again', () => {
    const onExitFullscreen = vi.fn();
    const onPlayAgain = vi.fn();

    const { rerender } = render(
      <PostGameResultCard
        headline="Great Run"
        score="212"
        scoreUnit="ms"
        showBackToGames={false}
        onExitFullscreen={onExitFullscreen}
        exitFullscreenLabel="Game Page"
        primaryAction={<button type="button" data-testid="primary-next-btn">Next Stage</button>}
        onPlayAgain={onPlayAgain}
        playAgainLabel="Replay Stage"
      />
    );

    expect(screen.getByTestId('postgame-result-card')).toHaveTextContent('212');
    expect(screen.queryByTestId('postgame-new-best')).not.toBeInTheDocument();
    expect(screen.queryByTestId('postgame-back-to-games-link')).not.toBeInTheDocument();
    expect(screen.getByTestId('primary-next-btn')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('postgame-play-again-btn'));
    expect(onPlayAgain).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('postgame-exit-fullscreen-btn'));
    expect(onExitFullscreen).toHaveBeenCalledTimes(1);

    rerender(
      <PostGameResultCard
        variant="dark"
        headline="Dark Stage Cleared"
        score={900}
        personalBest="1,200"
        onExitFullscreen={onExitFullscreen}
        primaryAction={<button type="button" data-testid="dark-next-btn">Next</button>}
        onPlayAgain={onPlayAgain}
        onRevive={vi.fn()}
      />
    );
    fireEvent.click(screen.getByTestId('postgame-exit-fullscreen-btn'));
    expect(onExitFullscreen).toHaveBeenCalledTimes(2);
  });
});
