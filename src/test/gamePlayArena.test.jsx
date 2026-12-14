import React, { useEffect, useRef } from 'react';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
import { useGameFullscreen } from '../hooks/useGameFullscreen.js';

function ChildProbe({ onMount, onUnmount, nodeRef }) {
  useEffect(() => {
    onMount();
    return () => onUnmount();
  }, [onMount, onUnmount]);
  return <div ref={nodeRef} data-testid="arena-probe-child">WebGL Canvas Placeholder</div>;
}

describe('useGameFullscreen', () => {
  it('supports enter, exit, requestAutoFullscreen respect, and resetExitPreference', () => {
    const { result: initTrue } = renderHook(() => useGameFullscreen(true));
    expect(initTrue.current.isFullscreen).toBe(true);

    const { result } = renderHook(() => useGameFullscreen(false));
    expect(result.current.isFullscreen).toBe(false);

    act(() => {
      result.current.requestAutoFullscreen();
    });
    expect(result.current.isFullscreen).toBe(true);

    act(() => {
      result.current.exitFullscreen();
    });
    expect(result.current.isFullscreen).toBe(false);

    // Respects user exit preference on subsequent auto requests
    act(() => {
      result.current.requestAutoFullscreen();
    });
    expect(result.current.isFullscreen).toBe(false);

    // Explicit enter clears exit preference
    act(() => {
      result.current.enterFullscreen();
    });
    expect(result.current.isFullscreen).toBe(true);

    // Exit again, then resetExitPreference allows auto fullscreen again
    act(() => {
      result.current.exitFullscreen();
    });
    expect(result.current.isFullscreen).toBe(false);

    act(() => {
      result.current.resetExitPreference();
      result.current.requestAutoFullscreen();
    });
    expect(result.current.isFullscreen).toBe(true);
  });
});

describe('GamePlayArena', () => {
  const origFullscreenEnabled = Object.getOwnPropertyDescriptor(document, 'fullscreenEnabled');
  const origFullscreenElement = Object.getOwnPropertyDescriptor(document, 'fullscreenElement');
  const origExitFullscreen = document.exitFullscreen;

  beforeEach(() => {
    document.documentElement.style.overflow = 'auto';
    document.body.style.overflow = 'scroll';
    document.documentElement.style.overscrollBehavior = 'auto';
    document.body.style.overscrollBehavior = 'contain';
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    document.documentElement.style.overscrollBehavior = '';
    document.body.style.overscrollBehavior = '';
    if (origFullscreenEnabled) {
      Object.defineProperty(document, 'fullscreenEnabled', origFullscreenEnabled);
    } else {
      delete document.fullscreenEnabled;
    }
    if (origFullscreenElement) {
      Object.defineProperty(document, 'fullscreenElement', origFullscreenElement);
    } else {
      delete document.fullscreenElement;
    }
    document.exitFullscreen = origExitFullscreen;
    document.body.innerHTML = '';
  });

  it('promotes inline to fullscreen via CSS without remounting child DOM node and locks/restores html & body scroll', () => {
    const onMount = vi.fn();
    const onUnmount = vi.fn();
    const onExit = vi.fn();
    const resizeSpy = vi.fn();
    window.addEventListener('resize', resizeSpy);

    let capturedNode = null;
    const NodeCapture = () => {
      const ref = useRef(null);
      useEffect(() => {
        capturedNode = ref.current;
      }, []);
      return <ChildProbe onMount={onMount} onUnmount={onUnmount} nodeRef={ref} />;
    };

    const { rerender, unmount } = render(
      <GamePlayArena
        active={false}
        title="Stack Tower 3D"
        metrics={[
          { label: 'Floor', value: 5 },
          { label: 'Streak', value: 3, accent: true },
        ]}
        headerActions={<button type="button">Restart</button>}
        controls={<div data-testid="bottom-pad">Pad</div>}
        onExit={onExit}
        stageClassName="sb-play-surface"
      >
        <NodeCapture />
      </GamePlayArena>
    );

    const initialNode = screen.getByTestId('arena-probe-child');
    expect(capturedNode).toBe(initialNode);
    expect(onMount).toHaveBeenCalledTimes(1);
    expect(onUnmount).not.toHaveBeenCalled();
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.queryByTestId('arena-fullscreen-header')).not.toBeInTheDocument();

    rerender(
      <GamePlayArena
        active={true}
        title="Stack Tower 3D"
        metrics={[
          { label: 'Floor', value: 5 },
          { label: 'Streak', value: 3, accent: true },
        ]}
        headerActions={<button type="button">Restart</button>}
        controls={<div data-testid="bottom-pad">Pad</div>}
        onExit={onExit}
        stageClassName="sb-play-surface"
      >
        <NodeCapture />
      </GamePlayArena>
    );

    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('arena-fullscreen-header')).toBeInTheDocument();
    expect(screen.getByTestId('arena-probe-child')).toBe(initialNode);
    expect(onMount).toHaveBeenCalledTimes(1);
    expect(onUnmount).not.toHaveBeenCalled();
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.documentElement.style.overscrollBehavior).toBe('none');
    expect(document.body.style.overscrollBehavior).toBe('none');
    expect(screen.getByText('Floor')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByTestId('bottom-pad')).toBeInTheDocument();

    // touchmove on stage prevents scrolling when cancelable
    const stage = screen.getByTestId('arena-stage');
    const cancelableTouch = new Event('touchmove', { bubbles: true, cancelable: true });
    stage.dispatchEvent(cancelableTouch);
    expect(cancelableTouch.defaultPrevented).toBe(true);

    const nonCancelableTouch = new Event('touchmove', { bubbles: true, cancelable: false });
    stage.dispatchEvent(nonCancelableTouch);
    expect(nonCancelableTouch.defaultPrevented).toBe(false);

    // Escape key exits unless dialog is open
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    document.body.appendChild(dialog);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onExit).not.toHaveBeenCalled();

    dialog.remove();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onExit).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('arena-exit-btn'));
    expect(onExit).toHaveBeenCalledTimes(2);

    // Restores scroll styles on exit
    rerender(
      <GamePlayArena active={false} title="Stack Tower 3D" onExit={onExit}>
        <NodeCapture />
      </GamePlayArena>
    );
    expect(screen.getByTestId('arena-probe-child')).toBe(initialNode);
    expect(onMount).toHaveBeenCalledTimes(1);
    expect(document.documentElement.style.overflow).toBe('auto');
    expect(document.body.style.overflow).toBe('scroll');
    expect(document.documentElement.style.overscrollBehavior).toBe('auto');
    expect(document.body.style.overscrollBehavior).toBe('contain');

    unmount();
    expect(onUnmount).toHaveBeenCalledTimes(1);
    window.removeEventListener('resize', resizeSpy);
  });

  it('supports native browser fullscreen button and synchronous resize fallback when requestAnimationFrame is unavailable', () => {
    const requestFullscreen = vi.fn().mockResolvedValue(undefined);
    const exitFullscreen = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: true });
    let activeFsEl = null;
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => activeFsEl,
    });
    document.exitFullscreen = exitFullscreen;

    const origRaf = window.requestAnimationFrame;
    window.requestAnimationFrame = undefined;
    const resizeSpy = vi.fn();
    window.addEventListener('resize', resizeSpy);

    const { unmount } = render(
      <GamePlayArena active={true} title="" onExit={vi.fn()}>
        <div>Stage</div>
      </GamePlayArena>
    );

    expect(resizeSpy).toHaveBeenCalled();

    const root = screen.getByTestId('game-play-arena');
    root.requestFullscreen = requestFullscreen;

    const nativeBtn = screen.getByTestId('arena-native-fs-btn');
    fireEvent.click(nativeBtn);
    expect(requestFullscreen).toHaveBeenCalledTimes(1);

    activeFsEl = root;
    fireEvent.click(nativeBtn);
    expect(exitFullscreen).toHaveBeenCalledTimes(1);

    unmount();
    expect(exitFullscreen).toHaveBeenCalledTimes(2);

    window.requestAnimationFrame = origRaf;
    window.removeEventListener('resize', resizeSpy);
  });
});
