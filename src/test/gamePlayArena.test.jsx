import React, { useEffect, useRef } from 'react';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FocusArenaOverlay, FocusInlineGate } from '../components/FocusArenaOverlay.jsx';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
import { AdSlot } from '../components/AdSlot.jsx';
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
    expect(header).toHaveClass('md:bg-paper-surface', 'absolute', 'pointer-events-none');
    const metricsContainer = screen.getByTestId('arena-metrics');
    expect(metricsContainer).toHaveClass('min-w-0');
    expect(metricsContainer).not.toHaveClass('overflow-hidden');
    expect(screen.getByText('Floor')).not.toHaveClass('truncate');
    expect(screen.getByText('Floor').parentElement).toHaveClass('flex-col', 'shrink-0', 'md:flex-row');
    expect(screen.getByTestId('arena-music-btn')).toHaveClass('h-8', 'w-8');
    expect(screen.getByTestId('arena-exit-btn')).toHaveClass('h-8', 'w-8');
    expect(screen.getByTestId('arena-stage')).toHaveClass('p-0', 'md:p-4');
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

    const origInnerWidth = window.innerWidth;
    const origMatchMedia = window.matchMedia;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    window.matchMedia = () => ({ matches: true });
    const reqFs = vi.fn().mockRejectedValue(new Error('denied'));
    const exitFs = vi.fn().mockResolvedValue(undefined);
    HTMLElement.prototype.requestFullscreen = reqFs;
    document.exitFullscreen = exitFs;

    const { unmount } = render(
      <GamePlayArena
        active={true}
        overlayControls={true}
        controls={<div data-testid="floating-controls">Pad</div>}
        title=""
        musicPlaying={false}
        onExit={vi.fn()}
      >
        <div>Stage</div>
      </GamePlayArena>
    );
    expect(resizeSpy).toHaveBeenCalled();
    expect(reqFs).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('arena-controls')).toHaveClass('absolute', 'bottom-0', 'pointer-events-none');
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      value: screen.getByTestId('game-play-arena'),
    });
    unmount();
    expect(exitFs).toHaveBeenCalledTimes(1);

    Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: null });
    delete HTMLElement.prototype.requestFullscreen;
    delete document.exitFullscreen;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: origInnerWidth });
    window.matchMedia = origMatchMedia;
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
        activeMode="blitz"
        difficulty="easy"
        onDifficultyChange={onDifficultyChange}
        score={1250}
        streak={5}
        multiplier="1.5"
        timeLeft={42}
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
    expect(stageContainer).toHaveClass('min-h-full', 'flex-1', 'touch-pan-y');
    expect(stageContainer).not.toHaveClass('min-h-0');
    expect(screen.getByTestId('focus-arena-overlay')).toHaveClass('bg-[#f7f7f7]', 'dark:bg-[#161616]');
    expect(screen.getByTestId('focus-hud-row-2')).toHaveClass('order-1', 'sm:order-2', 'gap-1');
    expect(screen.getByText('42s')).toHaveClass('px-2', 'py-1', 'text-[11px]', 'shrink-0');
    expect(screen.getByText('1250 pts')).toHaveClass('px-2', 'py-1', 'text-[11px]', 'shrink-0');
    expect(screen.getByText('5 · 1.5x')).toHaveClass('px-2', 'py-1', 'text-[11px]', 'shrink-0');
    expect(screen.getByTestId('focus-music-btn')).toHaveClass('h-8', 'w-8');
    expect(screen.getByTestId('focus-more-btn')).toHaveClass('h-8', 'w-8');
    expect(screen.getByTestId('exit-focus-mode-btn')).toHaveClass('h-8', 'w-8');
    expect(screen.getByTestId('focus-header-hint-btn')).toHaveClass('h-8', 'w-8');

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

    // Reopen and click difficulty, Guide, Vault, ViewMode, and SFX inside More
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
    fireEvent.click(screen.getByTestId('focus-more-btn'));
    fireEvent.click(screen.getByText('Hard'));
    expect(onDifficultyChange).toHaveBeenCalledWith('hard');
    expect(screen.queryByTestId('focus-more-menu')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('focus-more-btn'));
    fireEvent.click(screen.getByTestId('focus-guide-btn'));
    fireEvent.click(screen.getByTestId('focus-more-btn'));
    fireEvent.click(screen.getByTestId('focus-vault-btn'));
    fireEvent.click(screen.getByTestId('focus-more-btn'));
    fireEvent.click(screen.getByText('2D Lite'));
    expect(onToggleViewMode).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('focus-more-btn'));
    fireEvent.click(screen.getByText('SFX On'));
    expect(onToggleMute).toHaveBeenCalledTimes(1);

    // Explicit AdSlot prop variations (placeholder & fullWidthResponsive)
    const { container } = render(
      <AdSlot
        testId="custom-ad-slot"
        location="custom-loc"
        slot="12345"
        format="auto"
        minWidth={320}
        maxWidth={960}
        placeholder={true}
        fullWidthResponsive={true}
      />
    );
    const customSlot = container.querySelector('[data-testid="custom-ad-slot"]');
    expect(customSlot).toHaveAttribute('data-ad-placeholder', 'true');
    expect(customSlot).toHaveAttribute('data-ad-full-width', 'true');
    expect(customSlot).toHaveAttribute('data-ad-min-width', '320');
    expect(customSlot).toHaveAttribute('data-ad-max-width', '960');
  });

  it('mounts desktop-only (>=1280px) vertical Zen ad rails without remounting children or double-pushing on re-entry', () => {
    const origInnerWidth = window.innerWidth;
    const origOffsetWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
    const origRaf = window.requestAnimationFrame;
    const origCancelRaf = window.cancelAnimationFrame;
    const onMount = vi.fn();
    const onUnmount = vi.fn();

    window.requestAnimationFrame = (cb) => {
      cb();
      return 1;
    };
    window.cancelAnimationFrame = vi.fn();
    window.adsbygoogle = [];
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
      configurable: true,
      get() {
        if (this.classList?.contains('ad-slot') && window.innerWidth >= 1280) {
          return 160;
        }
        return 0;
      },
    });

    try {
      // Narrow (< 1280px): rails stay hidden and never push ads
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });

      const { rerender, unmount } = render(
        <GamePlayArena active={false} title="Block Fit" onExit={vi.fn()}>
          <ChildProbe onMount={onMount} onUnmount={onUnmount} />
        </GamePlayArena>
      );

      const leftRail = screen.getByTestId('arena-left-ad-rail');
      const rightRail = screen.getByTestId('arena-right-ad-rail');
      const leftSlot = leftRail.querySelector('.ad-slot');
      const rightSlot = rightRail.querySelector('.ad-slot');

      expect(leftRail).toHaveClass('hidden');
      expect(leftRail).toHaveAttribute('aria-hidden', 'true');
      expect(rightRail).toHaveClass('hidden');
      expect(leftSlot).toHaveAttribute('data-ad-min-width', '1280');
      expect(leftSlot).toHaveAttribute('data-ad-slot', '7637288848');
      expect(leftSlot).toHaveAttribute('data-ad-format', 'auto');
      expect(leftSlot).toHaveAttribute('data-ad-permanent', 'true');
      expect(leftSlot).toHaveAttribute('data-ad-managed', 'zen');
      expect(rightSlot).toHaveAttribute('data-ad-slot', '6993669367');
      expect(rightSlot).toHaveAttribute('data-ad-format', 'auto');
      expect(rightSlot).toHaveAttribute('data-ad-permanent', 'true');

      rerender(
        <GamePlayArena active={true} title="Block Fit" onExit={vi.fn()}>
          <ChildProbe onMount={onMount} onUnmount={onUnmount} />
        </GamePlayArena>
      );

      expect(leftRail).toHaveClass('hidden', 'xl:flex', 'w-[240px]', 'min-[1440px]:w-[340px]');
      expect(leftRail).toHaveAttribute('aria-hidden', 'false');
      expect(leftRail).toHaveTextContent('Advertisement');
      expect(rightRail).toHaveTextContent('Advertisement');
      expect(leftRail.querySelector('.ad-size-badge')).toBeNull();
      expect(leftRail.textContent).not.toMatch(/Half Page|300×600|Responsive/i);
      expect(leftSlot).not.toHaveAttribute('data-ad-placeholder');
      expect(window.adsbygoogle).toHaveLength(0);
      expect(leftSlot.querySelectorAll('ins.adsbygoogle')).toHaveLength(0);

      // Widening window >= 1280px while active mounts both vertical rails once
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
      act(() => {
        window.dispatchEvent(new Event('resize'));
      });

      expect(leftSlot.querySelectorAll('ins.adsbygoogle')).toHaveLength(1);
      expect(rightSlot.querySelectorAll('ins.adsbygoogle')).toHaveLength(1);
      expect(window.adsbygoogle).toHaveLength(2);

      // Exiting and re-entering fullscreen reuses existing AdSense slots without double-push or remount
      rerender(
        <GamePlayArena active={false} title="Block Fit" onExit={vi.fn()}>
          <ChildProbe onMount={onMount} onUnmount={onUnmount} />
        </GamePlayArena>
      );
      rerender(
        <GamePlayArena active={true} title="Block Fit" onExit={vi.fn()}>
          <ChildProbe onMount={onMount} onUnmount={onUnmount} />
        </GamePlayArena>
      );

      expect(leftSlot.querySelectorAll('ins.adsbygoogle')).toHaveLength(1);
      expect(rightSlot.querySelectorAll('ins.adsbygoogle')).toHaveLength(1);
      expect(window.adsbygoogle).toHaveLength(2);
      expect(onMount).toHaveBeenCalledTimes(1);
      expect(onUnmount).not.toHaveBeenCalled();

      unmount();
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: origInnerWidth });
      if (origOffsetWidth) {
        Object.defineProperty(HTMLElement.prototype, 'offsetWidth', origOffsetWidth);
      } else {
        delete HTMLElement.prototype.offsetWidth;
      }
      window.requestAnimationFrame = origRaf;
      window.cancelAnimationFrame = origCancelRaf;
      delete window.adsbygoogle;
    }
  });

  it('mounts desktop-only (>=1280px) vertical rails inside FocusArenaOverlay and skips mobile', () => {
    const origInnerWidth = window.innerWidth;
    const origOffsetWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
    const origRaf = window.requestAnimationFrame;

    window.requestAnimationFrame = undefined;
    window.adsbygoogle = [];
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
      configurable: true,
      get() {
        if (this.classList?.contains('ad-slot') && window.innerWidth >= 1280) {
          return 160;
        }
        return 0;
      },
    });

    try {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
      const { rerender, unmount } = render(
        <FocusArenaOverlay open={true} activeMode="blitz" onExit={vi.fn()}>
          <div>Focus Swatch Stage</div>
        </FocusArenaOverlay>
      );

      const leftRail = screen.getByTestId('focus-left-ad-rail');
      const rightRail = screen.getByTestId('focus-right-ad-rail');
      expect(leftRail).toHaveClass('hidden', 'xl:flex', 'w-[240px]', 'min-[1440px]:w-[340px]');
      expect(rightRail).toHaveClass('hidden', 'xl:flex', 'min-[1440px]:w-[340px]');
      expect(leftRail).toHaveTextContent('Advertisement');
      expect(rightRail).toHaveTextContent('Advertisement');
      expect(leftRail.querySelector('.ad-size-badge')).toBeNull();
      expect(leftRail.textContent).not.toMatch(/Half Page|300×600|Responsive/i);
      expect(leftRail.querySelector('.ad-slot')).toHaveAttribute('data-ad-min-width', '1280');
      expect(leftRail.querySelector('.ad-slot')).toHaveAttribute('data-ad-slot', '7637288848');
      expect(leftRail.querySelector('.ad-slot')).toHaveAttribute('data-ad-format', 'auto');
      expect(leftRail.querySelector('.ad-slot')).toHaveAttribute('data-ad-permanent', 'true');
      expect(rightRail.querySelector('.ad-slot')).toHaveAttribute('data-ad-slot', '6993669367');
      expect(rightRail.querySelector('.ad-slot')).toHaveAttribute('data-ad-format', 'auto');
      expect(rightRail.querySelector('.ad-slot')).toHaveAttribute('data-ad-permanent', 'true');
      expect(window.adsbygoogle).toHaveLength(0);

      // Resize to wide desktop -> mounts once
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
      act(() => {
        window.dispatchEvent(new Event('resize'));
      });
      expect(window.adsbygoogle).toHaveLength(2);
      expect(leftRail.querySelectorAll('ins.adsbygoogle')).toHaveLength(1);
      expect(rightRail.querySelectorAll('ins.adsbygoogle')).toHaveLength(1);

      // Also cover synchronous RAF path when RAF exists
      window.requestAnimationFrame = (cb) => {
        cb();
        return 7;
      };
      rerender(
        <FocusArenaOverlay open={false} activeMode="blitz" onExit={vi.fn()}>
          <div>Focus Swatch Stage</div>
        </FocusArenaOverlay>
      );
      rerender(
        <FocusArenaOverlay open={true} activeMode="blitz" onExit={vi.fn()}>
          <div>Focus Swatch Stage</div>
        </FocusArenaOverlay>
      );
      expect(screen.getByTestId('focus-left-ad-rail').querySelectorAll('ins.adsbygoogle')).toHaveLength(1);

      unmount();
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: origInnerWidth });
      if (origOffsetWidth) {
        Object.defineProperty(HTMLElement.prototype, 'offsetWidth', origOffsetWidth);
      } else {
        delete HTMLElement.prototype.offsetWidth;
      }
      window.requestAnimationFrame = origRaf;
      delete window.adsbygoogle;
    }
  });

  it('enforces fullscreen gameplay lock, auto-pause overlay, resume, and end game controls', () => {
    const onStartFullscreen = vi.fn();
    const onResume = vi.fn();
    const onEndGame = vi.fn();
    const onExitFullscreen = vi.fn();

    const { rerender } = render(
      <GamePlayArena
        gameId="2048"
        title="2048"
        active={false}
        requireFullscreen={true}
        paused={false}
        ended={false}
        onStartFullscreen={onStartFullscreen}
        onResume={onResume}
        onEndGame={onEndGame}
        onExit={onExitFullscreen}
      >
        <div data-testid="inner-board">Board</div>
      </GamePlayArena>
    );

    expect(screen.getByTestId('arena-inline-gate')).toHaveTextContent('Tap Play to jump in.');
    expect(screen.getByTestId('arena-stage')).toHaveClass('pointer-events-none', 'select-none');
    expect(screen.getByTestId('arena-start-fullscreen-btn')).toHaveTextContent('Play');
    expect(screen.getByTestId('arena-start-fullscreen-btn')).not.toHaveTextContent('Full Screen');
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(onStartFullscreen).toHaveBeenCalledTimes(1);

    rerender(
      <GamePlayArena
        gameId="2048"
        title="2048"
        active={false}
        requireFullscreen={true}
        paused={true}
        ended={false}
        onStartFullscreen={onStartFullscreen}
        onResume={onResume}
        onEndGame={onEndGame}
        onExit={onExitFullscreen}
      >
        <div data-testid="inner-board">Board</div>
      </GamePlayArena>
    );

    expect(screen.getByTestId('arena-paused-overlay')).toHaveTextContent('Resume to continue, or end this game.');
    expect(screen.getByTestId('arena-resume-btn')).toHaveTextContent('Resume');
    expect(screen.getByTestId('arena-resume-btn')).not.toHaveTextContent('Full Screen');
    fireEvent.click(screen.getByTestId('arena-resume-btn'));
    expect(onResume).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('arena-end-game-btn'));
    expect(onEndGame).toHaveBeenCalledTimes(1);

    rerender(
      <GamePlayArena
        gameId="2048"
        title="2048"
        active={true}
        requireFullscreen={true}
        paused={false}
        ended={false}
        onStartFullscreen={onStartFullscreen}
        onResume={onResume}
        onEndGame={onEndGame}
        onExit={onExitFullscreen}
      >
        <div data-testid="inner-board">Board</div>
      </GamePlayArena>
    );

    expect(screen.queryByTestId('arena-inline-gate')).not.toBeInTheDocument();
    expect(screen.getByTestId('arena-stage')).not.toHaveClass('pointer-events-none');
    expect(screen.getByTestId('arena-hud-end-btn')).toHaveClass('h-8', 'w-8');
    fireEvent.click(screen.getByTestId('arena-hud-end-btn'));
    expect(onEndGame).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByTestId('arena-exit-btn'));
    expect(onExitFullscreen).toHaveBeenCalledTimes(1);
  });

  it('supports FocusArenaOverlay End button and FocusInlineGate paused/ready overlays', () => {
    const onEndGame = vi.fn();
    const onStartFocus = vi.fn();
    const onResumeFocus = vi.fn();
    const onExit = vi.fn();

    render(
      <>
        <FocusInlineGate paused={false} onStart={onStartFocus} onResume={onResumeFocus} onEndGame={onEndGame} />
        <FocusArenaOverlay open={true} activeMode="blitz" onExit={onExit} onEndGame={onEndGame}>
          <div>Swatch Board</div>
        </FocusArenaOverlay>
      </>
    );

    expect(screen.getByTestId('focus-inline-gate')).toHaveTextContent('Tap Play to jump in.');
    expect(screen.getByTestId('focus-start-fullscreen-btn')).toHaveTextContent('Play');
    expect(screen.getByTestId('focus-start-fullscreen-btn')).not.toHaveTextContent('Full Screen');
    fireEvent.click(screen.getByTestId('focus-start-fullscreen-btn'));
    expect(onStartFocus).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('focus-end-game-btn')).toHaveClass('h-8', 'w-8');
    fireEvent.click(screen.getByTestId('focus-end-game-btn'));
    expect(onEndGame).toHaveBeenCalledTimes(1);

    const { rerender } = render(
      <FocusInlineGate paused={true} onStart={onStartFocus} onResume={onResumeFocus} onEndGame={onEndGame} />
    );
    expect(screen.getByTestId('focus-paused-overlay')).toHaveTextContent('Resume to continue, or end this game.');
    expect(screen.getByTestId('focus-resume-btn')).toHaveTextContent('Resume');
    expect(screen.getByTestId('focus-resume-btn')).not.toHaveTextContent('Full Screen');
    fireEvent.click(screen.getByTestId('focus-resume-btn'));
    expect(onResumeFocus).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('focus-inline-end-btn'));
    expect(onEndGame).toHaveBeenCalledTimes(2);
    rerender(<FocusInlineGate paused={false} ended={true} onStart={onStartFocus} onResume={onResumeFocus} onEndGame={onEndGame} />);
  });
});
