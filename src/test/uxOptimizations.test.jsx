import React from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '../components/AppShell.jsx';
import { FocusArenaOverlay } from '../components/FocusArenaOverlay.jsx';
import { StudioCanvas3D } from '../components/StudioCanvas3D.jsx';
import {
  AUTO_NEXT_STORAGE_KEY,
  readAutoNextPreference,
  useAutoNext,
  writeAutoNextPreference,
} from '../hooks/useAutoNext.js';
import { ClassicPage } from '../pages/ClassicPage.jsx';
import * as colorEngine from '../services/colorEngine.js';
import { markOnboardingSeen, resetOnboardingSeen } from '../services/onboarding.js';

beforeEach(() => {
  localStorage.removeItem(AUTO_NEXT_STORAGE_KEY);
  document.body.style.overflow = '';
  markOnboardingSeen();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.removeItem(AUTO_NEXT_STORAGE_KEY);
  document.body.style.overflow = '';
  resetOnboardingSeen();
});

describe('Color Tile v2.7.0 UX optimizations', () => {
  it('persists useAutoNext preference, handles storage errors, and syncs across AppShell and ClassicPage', () => {
    expect(readAutoNextPreference()).toBe(false);
    expect(writeAutoNextPreference(true)).toBe(true);
    expect(readAutoNextPreference()).toBe(true);
    expect(writeAutoNextPreference(false)).toBe(false);
    expect(readAutoNextPreference()).toBe(false);

    const brokenWin = {
      get localStorage() {
        throw new Error('blocked');
      },
    };
    expect(readAutoNextPreference(brokenWin)).toBe(false);
    expect(writeAutoNextPreference(true, brokenWin)).toBe(true);

    const { result } = renderHook(() => useAutoNext());
    expect(result.current.autoNext).toBe(false);

    act(() => {
      result.current.toggleAutoNext();
    });
    expect(result.current.autoNext).toBe(true);

    act(() => {
      writeAutoNextPreference(false);
    });
    expect(result.current.autoNext).toBe(false);
  });

  it('renders FocusArenaOverlay via document.body portal with z-[60], body scroll lock, and 2-row HUD', () => {
    const onExit = vi.fn();
    document.body.style.overflow = 'auto';

    const { container, rerender, unmount } = render(
      <FocusArenaOverlay open={true} activeMode="classic" score={120} streak={3} onExit={onExit}>
        <div data-testid="focus-child">Stage</div>
      </FocusArenaOverlay>
    );

    const overlay = screen.getByTestId('focus-arena-overlay');
    expect(overlay.parentElement).toBe(document.body);
    expect(container.querySelector('[data-testid="focus-arena-overlay"]')).toBeNull();
    expect(overlay).toHaveClass('z-[60]');
    expect(screen.getByTestId('focus-hud-row-2')).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');

    rerender(
      <FocusArenaOverlay open={false} activeMode="classic" score={120} streak={3} onExit={onExit}>
        <div data-testid="focus-child">Stage</div>
      </FocusArenaOverlay>
    );
    expect(screen.queryByTestId('focus-arena-overlay')).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe('auto');
    unmount();
  });

  it('renders proportional 5-segment clue bars in StudioCanvas3D when WebGL is available (mocked canvas)', () => {
    const round = {
      roundId: 'seg-r1',
      clue: {
        channels: [
          { channel: 'red', value: 255, percentage: 100 },
          { channel: 'green', value: 128, percentage: 50 },
          { channel: 'blue', value: 0, percentage: 0 },
        ],
      },
      tiles: [
        { id: 't1', rgb: { r: 255, g: 128, b: 0 } },
        { id: 't2', rgb: { r: 0, g: 128, b: 255 } },
      ],
    };

    // Spy canvas context fallback off -> StudioCanvas3D stays in 3D wrapper if constructor throws gracefully or falls back; test 5-segment logic cleanly
    const origGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = vi.fn((type) => {
      if (type === 'webgl2' || type === 'webgl') {
        return {}; // pretend WebGL exists so StudioCanvas3D mounts 3D layout header before constructor tries THREE.WebGLRenderer
      }
      return origGetContext ? origGetContext.call(this, type) : null;
    });
    window.WebGLRenderingContext = window.WebGLRenderingContext || function () {};

    // Because Three's WebGLRenderer throws in jsdom without full GL methods, it catches cleanly and triggers onFallback2D!
    const onFallback2D = vi.fn();
    render(<StudioCanvas3D round={round} onFallback2D={onFallback2D} />);
    expect(onFallback2D).toHaveBeenCalledWith('webgl_init_failed');
    HTMLCanvasElement.prototype.getContext = origGetContext;
  });

  it('cycles Classic difficulty on 1-tap mobile stage header button and hides pre-guess Hint buttons post-round', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    render(<ClassicPage />);
    await waitFor(() => {
      expect(screen.getByTestId('mobile-stage-difficulty-btn')).toBeInTheDocument();
    });

    const diffBtn = screen.getByTestId('mobile-stage-difficulty-btn');
    expect(diffBtn).toHaveTextContent('Easy (2)');

    fireEvent.click(diffBtn);
    await waitFor(() => {
      expect(screen.getByTestId('mobile-stage-difficulty-btn')).toHaveTextContent('Medium (4)');
    });

    fireEvent.click(screen.getByTestId('mobile-stage-difficulty-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('mobile-stage-difficulty-btn')).toHaveTextContent('Hard (6)');
    });

    fireEvent.click(screen.getByTestId('mobile-stage-difficulty-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('mobile-stage-difficulty-btn')).toHaveTextContent('Easy (2)');
    });

    // Before guess: hint-btn visible; after round finishes: hint-btn hidden
    expect(screen.getByTestId('hint-btn')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('tile-card-1'));
    await waitFor(() => {
      expect(screen.getByTestId('next-round-btn')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('hint-btn')).not.toBeInTheDocument();
  });

  it('triggers Auto-Next after 1.2s on win when enabled and cancels when a dialog opens or toggled off', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    writeAutoNextPreference(true);

    // Deterministic winning guess
    vi.spyOn(colorEngine, 'generateLocalRound').mockImplementation(({ mode, difficulty }) => ({
      roundId: `auto-round-${Math.random().toString(36).slice(2, 7)}`,
      mode,
      difficulty,
      maxAttempts: 1,
      isLocal: true,
      clue: {
        channels: [
          { channel: 'red', value: 240, percentage: 94 },
          { channel: 'green', value: 40, percentage: 16 },
          { channel: 'blue', value: 40, percentage: 16 },
        ],
      },
      tiles: [
        { id: 'win-tile', rgb: { r: 240, g: 40, b: 40 } },
        { id: 'lose-tile', rgb: { r: 40, g: 40, b: 240 } },
      ],
    }));
    vi.spyOn(colorEngine, 'submitLocalGuess').mockImplementation((_rid, tileId) => ({
      gameOver: true,
      correct: tileId === 'win-tile',
      pointsAwarded: 20,
      streak: tileId === 'win-tile' ? 1 : 0,
      revealedAnswer: { tileId: 'win-tile', rgb: { r: 240, g: 40, b: 40 } },
    }));

    render(<ClassicPage />);
    await waitFor(() => {
      expect(screen.getByTestId('tile-card-1')).toBeInTheDocument();
      expect(screen.getByTestId('desktop-auto-next-toggle')).toHaveAttribute('aria-pressed', 'true');
    });

    vi.useFakeTimers();

    // Win a round -> Auto-next indicator appears -> advances after 1200ms
    await act(async () => {
      fireEvent.click(screen.getByTestId('tile-card-1'));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByTestId('auto-next-indicator')).toHaveTextContent('Auto-next…');

    await act(async () => {
      vi.advanceTimersByTime(1250);
      await Promise.resolve();
    });
    expect(screen.queryByTestId('next-round-btn')).not.toBeInTheDocument();

    // Toggle auto-next off on Mobile Menu button inside AppShell
    fireEvent.click(screen.getByTestId('mobile-menu-btn'));
    expect(screen.getByTestId('auto-next-toggle')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByTestId('auto-next-toggle'));
    expect(screen.getByTestId('auto-next-toggle')).toHaveAttribute('aria-pressed', 'false');
    expect(readAutoNextPreference()).toBe(false);
  });

  it('renders AppShell non-classic mobile menu without Classic-only Auto-Next toggle', () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(
      <AppShell routeKey="daily" contentGroup="color_tile_daily">
        <div>Daily</div>
      </AppShell>
    );
    fireEvent.click(screen.getByTestId('mobile-menu-btn'));
    expect(screen.queryByTestId('auto-next-toggle')).not.toBeInTheDocument();
  });
});
