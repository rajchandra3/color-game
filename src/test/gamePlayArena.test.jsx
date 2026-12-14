import React, { useEffect, useRef } from 'react';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FocusArenaOverlay } from '../components/FocusArenaOverlay.jsx';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
import { useGameFullscreen } from '../hooks/useGameFullscreen.js';
import { isMusicMuted, resetMusicEngineForTest, setMusicMuted } from '../services/music.js';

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

    act(() => {
      result.current.requestAutoFullscreen();
    });
    expect(result.current.isFullscreen).toBe(false);

    act(() => {
      result.current.enterFullscreen();
    });
    expect(result.current.isFullscreen).toBe(true);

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
  beforeEach(() => {
    resetMusicEngineForTest();
    window.localStorage?.clear?.();
    document.documentElement.style.overflow = 'auto';
    document.body.style.overflow = 'scroll';
    document.documentElement.style.overscrollBehavior = 'auto';
    document.body.style.overscrollBehavior = 'contain';
  });

  afterEach(() => {
    resetMusicEngineForTest();
    vi.restoreAllMocks();
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    document.documentElement.style.overscrollBehavior = '';
    document.body.style.overscrollBehavior = '';
  });

  it('promotes inline to fullscreen via CSS without remounting child DOM node, caps HUD metrics at 2, and locks/restores html & body scroll', () => {
    const onMount = vi.fn();
    const onUnmount = vi.fn();
    const onExit = vi.fn();
    const resizeSpy = vi.fn();
    const scrollToSpy = vi.fn();
    window.addEventListener('resize', resizeSpy);
    window.scrollTo = scrollToSpy;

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
          { label: 'Extra', value: 99 },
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
          { label: 'Extra', value: 99 },
        ]}
        headerActions={<button type="button">Restart</button>}
        controls={<div data-testid="bottom-pad">Pad</div>}
        onExit={onExit}
        stageClassName="sb-play-surface"
        musicMood="arcade"
        musicPlaying={true}
      >
        <NodeCapture />
      </GamePlayArena>
    );

    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('game-play-arena')).toHaveClass('!m-0');
    expect(scrollToSpy).toHaveBeenCalledWith(0, 0);
    const header = screen.getByTestId('arena-fullscreen-header');
    expect(header).toBeInTheDocument();
    expect(header).toHaveClass('bg-paper-surface');
    expect(screen.getByTestId('arena-metrics')).toHaveClass('min-w-0', 'overflow-hidden');
    expect(screen.queryByTestId('arena-native-fs-btn')).not.toBeInTheDocument();

    // Capped at 2 metrics
    expect(screen.getByText('Floor')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('Streak')).toBeInTheDocument();
    expect(screen.queryByText('Extra')).not.toBeInTheDocument();

    // Music toggle button works & updates aria-pressed
    const musicBtn = screen.getByTestId('arena-music-btn');
    expect(musicBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(musicBtn);
    expect(musicBtn).toHaveAttribute('aria-pressed', 'false');
    expect(isMusicMuted()).toBe(true);
    act(() => {
      setMusicMuted(false);
    });
    expect(musicBtn).toHaveAttribute('aria-pressed', 'true');

    // Child DOM ref preserved without remount
    expect(screen.getByTestId('arena-probe-child')).toBe(initialNode);
    expect(onMount).toHaveBeenCalledTimes(1);
    expect(onUnmount).not.toHaveBeenCalled();
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.documentElement.style.overscrollBehavior).toBe('none');
    expect(document.body.style.overscrollBehavior).toBe('none');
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

  it('dispatches resize synchronously when requestAnimationFrame is unavailable and handles FocusArenaOverlay More popover & music toggle', () => {
    const origRaf = window.requestAnimationFrame;
    window.requestAnimationFrame = undefined;
    window.scrollTo = () => {
      throw new Error('scrollTo unsupported');
    };
    const resizeSpy = vi.fn();
    window.addEventListener('resize', resizeSpy);

    const { unmount } = render(
      <GamePlayArena active={true} title="" musicPlaying={false} onExit={vi.fn()}>
        <div>Stage</div>
      </GamePlayArena>
    );
    expect(resizeSpy).toHaveBeenCalled();
    unmount();

    window.requestAnimationFrame = origRaf;
    window.removeEventListener('resize', resizeSpy);

    const onExit = vi.fn();
    const onDifficultyChange = vi.fn();
    const onToggleViewMode = vi.fn();
    const onToggleMute = vi.fn();
    const onHint = vi.fn();

    const { rerender } = render(
      <FocusArenaOverlay
        open={true}
        activeMode="classic"
        difficulty="easy"
        onDifficultyChange={onDifficultyChange}
        viewMode="3d"
        onToggleViewMode={onToggleViewMode}
        muted={false}
        onToggleMute={onToggleMute}
        canHint={true}
        hintUsed={false}
        onHint={onHint}
        onExit={onExit}
      >
        <div>Focus Child</div>
      </FocusArenaOverlay>
    );

    const stageContainer = screen.getByTestId('focus-stage-container');
    expect(stageContainer).toHaveClass('min-h-full', 'touch-pan-y');
    expect(stageContainer).not.toHaveClass('min-h-0');
    expect(screen.getByTestId('focus-header-hint-btn')).toBeInTheDocument();

    rerender(
      <FocusArenaOverlay
        open={true}
        activeMode="classic"
        difficulty="easy"
        onDifficultyChange={onDifficultyChange}
        viewMode="3d"
        onToggleViewMode={onToggleViewMode}
        muted={false}
        onToggleMute={onToggleMute}
        canHint={true}
        hintUsed={false}
        onHint={onHint}
        bottomBar={<div>Bottom Hint Bar</div>}
        onExit={onExit}
      >
        <div>Focus Child</div>
      </FocusArenaOverlay>
    );

    expect(screen.queryByTestId('focus-header-hint-btn')).not.toBeInTheDocument();
    expect(screen.getByTestId('focus-bottom-bar')).toHaveTextContent('Bottom Hint Bar');

    const focusMusicBtn = screen.getByTestId('focus-music-btn');
    expect(focusMusicBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(focusMusicBtn);
    expect(focusMusicBtn).toHaveAttribute('aria-pressed', 'false');

    // Secondary buttons live inside More popover
    expect(screen.queryByTestId('focus-more-menu')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('focus-more-btn'));
    expect(screen.getByTestId('focus-more-menu')).toBeInTheDocument();
    expect(screen.getByTestId('focus-guide-btn')).toBeInTheDocument();
    expect(screen.getByTestId('focus-vault-btn')).toBeInTheDocument();

    // Escape closes More popover without exiting Focus Mode
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('focus-more-menu')).not.toBeInTheDocument();
    expect(onExit).not.toHaveBeenCalled();

    // Reopen and click difficulty inside More
    fireEvent.click(screen.getByTestId('focus-more-btn'));
    fireEvent.click(screen.getByText('Hard'));
    expect(onDifficultyChange).toHaveBeenCalledWith('hard');
    expect(screen.queryByTestId('focus-more-menu')).not.toBeInTheDocument();
  });
});
