import React from 'react';
import { fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSwipeNextRound } from '../hooks/useSwipeNextRound.js';
import { ClassicPage } from '../pages/ClassicPage.jsx';
import { resetOnboardingSeen } from '../services/onboarding.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('useSwipeNextRound gesture hook & ClassicPage integration', () => {
  it('fires onNextRound for right-to-left and bottom-to-up swipes when enabled and enforces guards', () => {
    const onNextRound = vi.fn();
    const { result, rerender } = renderHook(
      ({ enabled }) => useSwipeNextRound({ enabled, onNextRound, mode: 'classic' }),
      { initialProps: { enabled: false } }
    );

    // Disabled -> ignored
    result.current.onTouchStart({ touches: [{ clientX: 250, clientY: 300 }] });
    result.current.onTouchEnd({ changedTouches: [{ clientX: 100, clientY: 300 }] });
    expect(onNextRound).not.toHaveBeenCalled();

    rerender({ enabled: true });
    const nowSpy = vi.spyOn(Date, 'now');

    // Right-to-left swipe >= 56px triggers swipe_left
    nowSpy.mockReturnValue(1000);
    result.current.onTouchStart({ touches: [{ clientX: 260, clientY: 300 }] });
    nowSpy.mockReturnValue(1200);
    result.current.onTouchEnd({ changedTouches: [{ clientX: 180, clientY: 310 }] });
    expect(onNextRound).toHaveBeenNthCalledWith(1, 'swipe_left');

    // Bottom-to-up swipe >= 64px triggers swipe_up
    nowSpy.mockReturnValue(2000);
    result.current.onTouchStart({ touches: [{ clientX: 200, clientY: 350 }] });
    nowSpy.mockReturnValue(2220);
    result.current.onTouchEnd({ changedTouches: [{ clientX: 210, clientY: 260 }] });
    expect(onNextRound).toHaveBeenNthCalledWith(2, 'swipe_up');

    // Left-to-right or top-to-down or short swipe -> ignored
    nowSpy.mockReturnValue(3000);
    result.current.onTouchStart({ touches: [{ clientX: 100, clientY: 300 }] });
    nowSpy.mockReturnValue(3150);
    result.current.onTouchEnd({ changedTouches: [{ clientX: 220, clientY: 300 }] });
    expect(onNextRound).toHaveBeenCalledTimes(2);

    nowSpy.mockReturnValue(3500);
    result.current.onTouchStart({ touches: [{ clientX: 200, clientY: 300 }] });
    nowSpy.mockReturnValue(3650);
    result.current.onTouchEnd({ changedTouches: [{ clientX: 170, clientY: 295 }] });
    expect(onNextRound).toHaveBeenCalledTimes(2);

    // Slow swipe > 1200ms -> ignored
    nowSpy.mockReturnValue(4000);
    result.current.onTouchStart({ touches: [{ clientX: 260, clientY: 300 }] });
    nowSpy.mockReturnValue(5500);
    result.current.onTouchEnd({ changedTouches: [{ clientX: 140, clientY: 300 }] });
    expect(onNextRound).toHaveBeenCalledTimes(2);

    // Multi-touch & input target & touchCancel -> ignored
    result.current.onTouchStart({ touches: [{ clientX: 260, clientY: 300 }, { clientX: 280, clientY: 310 }] });
    result.current.onTouchEnd({ changedTouches: [{ clientX: 120, clientY: 300 }] });
    result.current.onTouchStart({ touches: [{ clientX: 260, clientY: 300 }], target: { tagName: 'INPUT' } });
    result.current.onTouchEnd({ changedTouches: [{ clientX: 120, clientY: 300 }] });
    result.current.onTouchStart({ touches: [{ clientX: 260, clientY: 300 }] });
    result.current.onTouchCancel();
    result.current.onTouchEnd({ changedTouches: [{ clientX: 120, clientY: 300 }] });
    expect(onNextRound).toHaveBeenCalledTimes(2);

    // Open role="dialog" suppresses swipe
    const dlg = document.createElement('div');
    dlg.setAttribute('role', 'dialog');
    document.body.appendChild(dlg);
    nowSpy.mockReturnValue(6000);
    result.current.onTouchStart({ touches: [{ clientX: 260, clientY: 300 }] });
    nowSpy.mockReturnValue(6150);
    result.current.onTouchEnd({ changedTouches: [{ clientX: 120, clientY: 300 }] });
    dlg.remove();
    expect(onNextRound).toHaveBeenCalledTimes(2);
  });

  it('shows mobile swipe cue pill after Classic round resolution and advances on left swipe', async () => {
    resetOnboardingSeen();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    render(<ClassicPage />);
    await waitFor(() => {
      expect(screen.getByTestId('tile-card-1')).toBeInTheDocument();
    });

    // Not resolved yet -> no swipe hint pill
    expect(screen.queryByTestId('mobile-swipe-next-hint')).not.toBeInTheDocument();

    // Open Focus Mode full screen and start from the intro screen before playing tiles
    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('focus-arena-overlay')).toBeInTheDocument();
      expect(screen.getByTestId('classic-start-btn')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('classic-start-btn'));

    // Pick first tile until round completes (Easy has 2 tiles, 1 attempt)
    fireEvent.click(screen.getByTestId('tile-card-1'));
    await waitFor(() => {
      expect(screen.getByTestId('next-round-btn')).toBeInTheDocument();
    });

    expect(screen.getByTestId('mobile-swipe-next-hint')).toHaveTextContent(/Swipe/i);

    const stageCard = screen.getByTestId('classic-focus-stage');
    fireEvent.touchStart(stageCard, { touches: [{ clientX: 280, clientY: 220 }] });
    fireEvent.touchEnd(stageCard, { changedTouches: [{ clientX: 160, clientY: 225 }] });

    await waitFor(() => {
      expect(screen.queryByTestId('next-round-btn')).not.toBeInTheDocument();
    });
  });
});
