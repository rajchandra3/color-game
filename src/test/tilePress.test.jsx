import React from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Board2DLite } from '../components/Board2DLite.jsx';
import { StudioCanvas3D } from '../components/StudioCanvas3D.jsx';
import { useTilePress } from '../hooks/useTilePress.js';
import { BlitzPage } from '../pages/BlitzPage.jsx';
import { ClassicPage } from '../pages/ClassicPage.jsx';
import { DailyPage } from '../pages/DailyPage.jsx';
import { resetOnboardingSeen } from '../services/onboarding.js';
import * as soundSvc from '../services/sound.js';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('useTilePress tactile UI & 1-6 mechanical key presses across Classic, Daily & Blitz', () => {
  it('triggers sound, sets pressedTileId, resets overlapping presses, and clears after 160ms', () => {
    vi.useFakeTimers();
    const soundSpy = vi.spyOn(soundSvc, 'playTilePressSound').mockReturnValue(true);

    const { result, unmount } = renderHook(() => useTilePress(160));
    expect(result.current.pressedTileId).toBeNull();

    act(() => {
      result.current.triggerTilePress('tile-a', 0);
    });
    expect(result.current.pressedTileId).toBe('tile-a');
    expect(soundSpy).toHaveBeenCalledWith(0);

    // Overlapping second press clears previous timer and swaps to new tile
    act(() => {
      vi.advanceTimersByTime(100);
      result.current.triggerTilePress('tile-b', 2);
    });
    expect(result.current.pressedTileId).toBe('tile-b');
    expect(soundSpy).toHaveBeenCalledWith(2);

    // Still pressed 100ms later (not cleared by old timer), clears at 160ms
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(result.current.pressedTileId).toBe('tile-b');
    act(() => {
      vi.advanceTimersByTime(70);
    });
    expect(result.current.pressedTileId).toBeNull();

    act(() => {
      result.current.triggerTilePress('tile-c', 1);
    });
    unmount();
  });

  it('sets data-pressed and highlights keycap badge on StudioCanvas3D strip and Board2DLite', () => {
    const round = {
      roundId: 'press-r1',
      clue: {
        channels: [
          { channel: 'red', value: 200, percentage: 78 },
          { channel: 'green', value: 100, percentage: 39 },
          { channel: 'blue', value: 40, percentage: 16 },
        ],
      },
      tiles: [
        { id: 't1', rgb: { r: 200, g: 100, b: 40 } },
        { id: 't2', rgb: { r: 40, g: 100, b: 200 } },
      ],
    };

    const { rerender } = render(<Board2DLite round={round} pressedTileId="t2" />);
    expect(screen.getByTestId('tile-card-1')).toHaveAttribute('data-pressed', 'false');
    expect(screen.getByTestId('tile-card-2')).toHaveAttribute('data-pressed', 'true');

    // StudioCanvas3D passes pressedTileId through in 2D fallback (jsdom)
    rerender(<StudioCanvas3D round={round} pressedTileId="t1" />);
    expect(screen.getByTestId('tile-card-1')).toHaveAttribute('data-pressed', 'true');
  });

  it('supports 1-6 key presses in ClassicPage, ignores key repeat, plays tactile sound, and clears pressed state', async () => {
    resetOnboardingSeen();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const soundSpy = vi.spyOn(soundSvc, 'playTilePressSound').mockReturnValue(true);

    render(<ClassicPage />);
    await waitFor(() => {
      expect(screen.getByTestId('focus-start-fullscreen-btn')).toBeInTheDocument();
      expect(screen.getByTestId('tile-card-1')).toBeInTheDocument();
      expect(screen.getByTestId('tile-card-1')).not.toBeDisabled();
    });
    // Inline 1-6 keypress blocked outside Focus Mode
    fireEvent.keyDown(window, { key: '1', repeat: false });
    expect(soundSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('focus-arena-overlay')).toBeInTheDocument();
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    vi.useFakeTimers();

    // Repeat event is ignored
    fireEvent.keyDown(window, { key: '1', repeat: true });
    expect(soundSpy).not.toHaveBeenCalled();

    // Single press triggers tactile press + sound, and settles after 160ms
    await act(async () => {
      fireEvent.keyDown(window, { key: '1', repeat: false });
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(soundSpy).toHaveBeenCalledTimes(1);
    expect(soundSpy).toHaveBeenCalledWith(0);
    expect(screen.getByTestId('tile-card-1')).toHaveAttribute('data-pressed', 'true');

    act(() => {
      vi.advanceTimersByTime(170);
    });
    expect(screen.getByTestId('tile-card-1')).toHaveAttribute('data-pressed', 'false');
  });

  it('supports 1-6 number keys in DailyPage and BlitzPage with tactile press sound and no stale closures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const soundSpy = vi.spyOn(soundSvc, 'playTilePressSound').mockReturnValue(true);

    const { unmount: unmountDaily } = render(<DailyPage />);
    await waitFor(() => {
      expect(screen.getByTestId('focus-start-fullscreen-btn')).toBeInTheDocument();
      expect(screen.getByTestId('tile-card-1')).toBeInTheDocument();
      expect(screen.getByTestId('tile-card-1')).not.toBeDisabled();
    });
    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('focus-arena-overlay')).toBeInTheDocument();
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    fireEvent.keyDown(window, { key: '2', repeat: true });
    expect(soundSpy).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.keyDown(window, { key: '2', repeat: false });
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(soundSpy).toHaveBeenCalledWith(1);
    unmountDaily();

    soundSpy.mockClear();
    render(<BlitzPage />);
    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('focus-arena-overlay')).toBeInTheDocument();
      expect(screen.getByTestId('tile-card-1')).toBeInTheDocument();
      expect(screen.getByTestId('tile-card-1')).not.toBeDisabled();
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    fireEvent.keyDown(window, { key: '1', repeat: true });
    expect(soundSpy).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.keyDown(window, { key: '1', repeat: false });
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(soundSpy).toHaveBeenCalledWith(0);
  });
});
