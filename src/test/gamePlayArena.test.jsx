import React, { useEffect, useRef } from 'react';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FocusArenaOverlay, FocusInlineGate } from '../components/FocusArenaOverlay.jsx';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
import { AdSlot } from '../components/AdSlot.jsx';
import {
  PLAYABLE_BASE_PATHS,
  buildDirectPlayUrl,
  isDirectPlayLocation,
  resolvePlayableRoute,
  syncPlayUrl,
  useFocusPlayUrlSync,
  useGameFullscreen,
} from '../hooks/useGameFullscreen.js';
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

  it('supports direct /play/ URLs, pushState/replaceState URL sync, popstate navigation, and useFocusPlayUrlSync across all 14 game routes', () => {
    expect(PLAYABLE_BASE_PATHS).toHaveLength(14);
    expect(resolvePlayableRoute('')).toBeNull();
    expect(resolvePlayableRoute('/leaderboard/')).toBeNull();
    expect(resolvePlayableRoute('games/snake-zen/index.html')).toEqual({
      basePath: '/games/snake-zen/',
      playPath: '/games/snake-zen/play/',
      isPlayPath: false,
    });
    expect(resolvePlayableRoute('/games/snake-zen/play')).toEqual({
      basePath: '/games/snake-zen/',
      playPath: '/games/snake-zen/play/',
      isPlayPath: true,
    });

    expect(isDirectPlayLocation(null)).toBe(false);
    expect(
      buildDirectPlayUrl({ location: { pathname: '/', origin: 'null' } }, { gameId: 'world-cricket-league' })
    ).toBe('https://games.rajchandra.me/games/world-cricket-league/play/');

    // Mount directly on /games/snake-zen/play/?challenge=370
    window.history.replaceState({}, '', '/games/snake-zen/play/?challenge=370#go');
    expect(isDirectPlayLocation(window)).toBe(true);
    expect(buildDirectPlayUrl(window, { gameId: 'snake-zen' })).toContain(
      '/games/snake-zen/play/?challenge=370#go'
    );

    const onPopExit = vi.fn();
    const { result, unmount } = renderHook(() => useGameFullscreen(false, { onPopExit }));
    expect(result.current.isFullscreen).toBe(true);

    // Exiting fullscreen returns URL to /games/snake-zen/?challenge=370#go
    act(() => {
      result.current.exitFullscreen();
    });
    expect(result.current.isFullscreen).toBe(false);
    expect(window.location.pathname).toBe('/games/snake-zen/');
    expect(window.location.search).toBe('?challenge=370');
    expect(window.location.hash).toBe('#go');

    // Entering fullscreen pushes /games/snake-zen/play/?challenge=370#go
    act(() => {
      result.current.enterFullscreen();
    });
    expect(result.current.isFullscreen).toBe(true);
    expect(window.location.pathname).toBe('/games/snake-zen/play/');
    expect(window.location.search).toBe('?challenge=370');

    // Duplicate syncPlayUrl call is a no-op
    expect(syncPlayUrl(true, window)).toBe(false);
    expect(syncPlayUrl(true, null)).toBe(false);

    // Browser Back (popstate) to /games/snake-zen/ exits fullscreen and invokes onPopExit
    act(() => {
      window.history.replaceState({}, '', '/games/snake-zen/?challenge=370');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(result.current.isFullscreen).toBe(false);
    expect(onPopExit).toHaveBeenCalledTimes(1);

    // Browser Forward (popstate) to /games/snake-zen/play/ re-enters fullscreen
    act(() => {
      window.history.replaceState({}, '', '/games/snake-zen/play/?challenge=370');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(result.current.isFullscreen).toBe(true);

    // requestAutoFullscreen cleans ?focus=1 into /play/
    act(() => {
      result.current.exitFullscreen();
      window.history.replaceState({}, '', '/games/snake-zen/?focus=1&utm_source=x');
      result.current.resetExitPreference();
      result.current.requestAutoFullscreen();
    });
    expect(window.location.pathname).toBe('/games/snake-zen/play/');
    expect(window.location.search).toBe('?utm_source=x');
    unmount();

    // useFocusPlayUrlSync for Color Tile modes (/daily/ <-> /daily/play/)
    window.history.replaceState({}, '', '/daily/');
    const onFocusPopExit = vi.fn();
    function FocusHarness() {
      const [focus, setFocus] = React.useState(() => isDirectPlayLocation());
      useFocusPlayUrlSync(focus, setFocus, { onPopExit: onFocusPopExit });
      return (
        <button type="button" data-testid="toggle-focus" onClick={() => setFocus((p) => !p)}>
          {String(focus)}
        </button>
      );
    }
    const { unmount: unmountFocus } = render(<FocusHarness />);
    expect(screen.getByTestId('toggle-focus')).toHaveTextContent('false');
    fireEvent.click(screen.getByTestId('toggle-focus'));
    expect(window.location.pathname).toBe('/daily/play/');

    act(() => {
      window.history.replaceState({}, '', '/daily/');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(screen.getByTestId('toggle-focus')).toHaveTextContent('false');
    expect(onFocusPopExit).toHaveBeenCalledTimes(1);
    unmountFocus();

    // Restore default root URL for subsequent tests
    window.history.replaceState({}, '', '/');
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
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-edge-to-edge', 'false');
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
    const reqFs = vi.fn().mockResolvedValue(undefined);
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
    // Must NEVER trigger Android Chrome native Fullscreen API toast popup automatically
    expect(reqFs).not.toHaveBeenCalled();
    expect(screen.getByTestId('arena-controls')).toHaveClass('absolute', 'bottom-0', 'pointer-events-none');
    unmount();
    expect(exitFs).not.toHaveBeenCalled();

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

    // Cover vault update event, pointerdown outside More menu, mode switcher click, onOpenVault, viewMode='2d', muted=true, and absence of native requestFullscreen popup
    const onOpenVault = vi.fn();
    const focusReqFs = vi.fn().mockResolvedValue(undefined);
    const focusExitFs = vi.fn().mockResolvedValue(undefined);
    HTMLElement.prototype.requestFullscreen = focusReqFs;
    document.exitFullscreen = focusExitFs;

    rerender(
      <FocusArenaOverlay
        open={true}
        activeMode="classic"
        difficulty="easy"
        onDifficultyChange={onDifficultyChange}
        viewMode="2d"
        onToggleViewMode={onToggleViewMode}
        muted={true}
        onToggleMute={onToggleMute}
        onOpenVault={onOpenVault}
        onExit={onExit}
      >
        <div>Focus Child</div>
      </FocusArenaOverlay>
    );

    act(() => {
      window.dispatchEvent(new CustomEvent('ct-vault-change', { detail: { hints: 2, shields: 1, boosters: 1 } }));
    });
    fireEvent.click(screen.getByTestId('focus-more-btn'));
    expect(screen.getByTestId('focus-vault-btn')).toHaveTextContent('4');
    expect(screen.getByText('3D Studio')).toBeInTheDocument();
    expect(screen.getByText('SFX Off')).toBeInTheDocument();

    // Pointer down outside closes More popover
    fireEvent.pointerDown(document.body);
    expect(screen.queryByTestId('focus-more-menu')).not.toBeInTheDocument();

    // Reopen and click Vault with explicit onOpenVault callback
    fireEvent.click(screen.getByTestId('focus-more-btn'));
    fireEvent.click(screen.getByTestId('focus-vault-btn'));
    expect(onOpenVault).toHaveBeenCalledTimes(1);

    // Click mode switcher links (both inactive & active) without navigating jsdom
    const dailyLink = screen.getAllByText('Daily')[0].closest('a');
    const classicLink = screen.getAllByText('Classic')[0].closest('a');
    dailyLink.addEventListener('click', (e) => e.preventDefault());
    classicLink.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(dailyLink);
    fireEvent.click(classicLink);

    // Escape exits when More popover is closed
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onExit).toHaveBeenCalledTimes(1);
    expect(focusReqFs).not.toHaveBeenCalled();

    rerender(
      <FocusArenaOverlay open={false} activeMode="classic" onExit={onExit}>
        <div>Focus Child</div>
      </FocusArenaOverlay>
    );
    expect(focusExitFs).not.toHaveBeenCalled();
    delete HTMLElement.prototype.requestFullscreen;
    delete document.exitFullscreen;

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

  it('renders GamePlayArena 100% ad-free across mobile and wide desktop viewports without remounting children', () => {
    const origInnerWidth = window.innerWidth;
    const onMount = vi.fn();
    const onUnmount = vi.fn();
    window.adsbygoogle = [];

    try {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });

      const { rerender, unmount } = render(
        <GamePlayArena active={false} title="Block Fit" onExit={vi.fn()}>
          <ChildProbe onMount={onMount} onUnmount={onUnmount} />
        </GamePlayArena>
      );

      expect(screen.queryByTestId('arena-left-ad-rail')).not.toBeInTheDocument();
      expect(screen.queryByTestId('arena-right-ad-rail')).not.toBeInTheDocument();
      expect(screen.queryByTestId('zen-left-ad-slot')).not.toBeInTheDocument();
      expect(screen.queryByTestId('zen-right-ad-slot')).not.toBeInTheDocument();
      expect(screen.getByTestId('game-play-arena').querySelectorAll('.ad-slot, ins.adsbygoogle, aside')).toHaveLength(0);

      rerender(
        <GamePlayArena active={true} title="Block Fit" onExit={vi.fn()}>
          <ChildProbe onMount={onMount} onUnmount={onUnmount} />
        </GamePlayArena>
      );

      const arena = screen.getByTestId('game-play-arena');
      expect(screen.queryByTestId('arena-left-ad-rail')).not.toBeInTheDocument();
      expect(screen.queryByTestId('arena-right-ad-rail')).not.toBeInTheDocument();
      expect(screen.queryByTestId('zen-left-ad-slot')).not.toBeInTheDocument();
      expect(screen.queryByTestId('zen-right-ad-slot')).not.toBeInTheDocument();
      expect(arena.querySelectorAll('.ad-slot, ins.adsbygoogle, aside')).toHaveLength(0);
      expect(window.adsbygoogle).toHaveLength(0);

      // Widening window >= 1280px while active still mounts zero ads
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
      act(() => {
        window.dispatchEvent(new Event('resize'));
      });

      expect(screen.queryByTestId('arena-left-ad-rail')).not.toBeInTheDocument();
      expect(screen.queryByTestId('arena-right-ad-rail')).not.toBeInTheDocument();
      expect(arena.querySelectorAll('.ad-slot, ins.adsbygoogle, aside')).toHaveLength(0);
      expect(window.adsbygoogle).toHaveLength(0);

      // Exiting and re-entering fullscreen preserves child without mounting any ad slots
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

      expect(screen.getByTestId('arena-body').children).toHaveLength(1);
      expect(screen.getByTestId('arena-body').firstElementChild).toBe(screen.getByTestId('arena-center'));
      expect(arena.querySelectorAll('.ad-slot, ins.adsbygoogle, aside')).toHaveLength(0);
      expect(window.adsbygoogle).toHaveLength(0);
      expect(onMount).toHaveBeenCalledTimes(1);
      expect(onUnmount).not.toHaveBeenCalled();

      unmount();
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: origInnerWidth });
      delete window.adsbygoogle;
    }
  });

  it('renders FocusArenaOverlay 100% ad-free across mobile and wide desktop viewports', () => {
    const origInnerWidth = window.innerWidth;
    window.adsbygoogle = [];

    try {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
      const { rerender, unmount } = render(
        <FocusArenaOverlay open={true} activeMode="blitz" onExit={vi.fn()}>
          <div>Focus Swatch Stage</div>
        </FocusArenaOverlay>
      );

      const overlay = screen.getByTestId('focus-arena-overlay');
      expect(screen.queryByTestId('focus-left-ad-rail')).not.toBeInTheDocument();
      expect(screen.queryByTestId('focus-right-ad-rail')).not.toBeInTheDocument();
      expect(screen.queryByTestId('focus-left-ad-slot')).not.toBeInTheDocument();
      expect(screen.queryByTestId('focus-right-ad-slot')).not.toBeInTheDocument();
      expect(overlay.querySelectorAll('.ad-slot, ins.adsbygoogle, aside')).toHaveLength(0);
      expect(window.adsbygoogle).toHaveLength(0);

      // Resize to wide desktop -> still zero ad rails or ad slots
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
      act(() => {
        window.dispatchEvent(new Event('resize'));
      });
      expect(screen.queryByTestId('focus-left-ad-rail')).not.toBeInTheDocument();
      expect(screen.queryByTestId('focus-right-ad-rail')).not.toBeInTheDocument();
      expect(overlay.querySelectorAll('.ad-slot, ins.adsbygoogle, aside')).toHaveLength(0);
      expect(window.adsbygoogle).toHaveLength(0);

      // Close and reopen at wide desktop -> still 100% ad-free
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
      const reopenedOverlay = screen.getByTestId('focus-arena-overlay');
      expect(screen.getByTestId('focus-arena-body').children).toHaveLength(1);
      expect(reopenedOverlay.querySelectorAll('.ad-slot, ins.adsbygoogle, aside')).toHaveLength(0);
      expect(window.adsbygoogle).toHaveLength(0);

      unmount();
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: origInnerWidth });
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
        controls={<div data-testid="locked-controls">Pad</div>}
      >
        <div data-testid="inner-board">Board</div>
      </GamePlayArena>
    );

    expect(screen.getByTestId('arena-inline-gate')).not.toHaveTextContent('Tap Play to jump in.');
    expect(screen.getByTestId('arena-stage')).toHaveClass('pointer-events-none', 'select-none');
    expect(screen.queryByTestId('arena-controls')).not.toBeInTheDocument();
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

    expect(screen.getByTestId('focus-inline-gate')).not.toHaveTextContent('Tap Play to jump in.');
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

  it('supports edgeToEdge={true} 100% fullscreen floating header, p-0 stage, and floating controls on both desktop (1440px) and mobile (390px) while preserving edgeToEdge={false} layout', () => {
    const origInnerWidth = window.innerWidth;
    const onEndGame = vi.fn();
    const onExit = vi.fn();

    try {
      for (const viewportWidth of [1440, 390]) {
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: viewportWidth });

        const { rerender, unmount } = render(
          <GamePlayArena
            active={false}
            edgeToEdge={true}
            overlayControls={true}
            title="World Cricket League"
            metrics={[
              { label: 'Score', value: '49-1' },
              { label: 'Target', value: '55', accent: true },
            ]}
            headerActions={
              <button type="button" data-testid="custom-header-action">
                Setup
              </button>
            }
            controls={<div data-testid="broadcast-strip">Broadcast Strip</div>}
            onEndGame={onEndGame}
            onExit={onExit}
          >
            <div data-testid="stadium-canvas">3D Stadium</div>
          </GamePlayArena>
        );

        expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-edge-to-edge', 'true');
        expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');

        rerender(
          <GamePlayArena
            active={true}
            edgeToEdge={true}
            overlayControls={true}
            title="World Cricket League"
            metrics={[
              { label: 'Score', value: '49-1' },
              { label: 'Target', value: '55', accent: true },
            ]}
            headerActions={
              <button type="button" data-testid="custom-header-action">
                Setup
              </button>
            }
            controls={<div data-testid="broadcast-strip">Broadcast Strip</div>}
            onEndGame={onEndGame}
            onExit={onExit}
          >
            <div data-testid="stadium-canvas">3D Stadium</div>
          </GamePlayArena>
        );

        const arena = screen.getByTestId('game-play-arena');
        expect(arena).toHaveAttribute('data-fullscreen', 'true');
        expect(arena).toHaveAttribute('data-edge-to-edge', 'true');

        // Header stays floating absolute + pointer-events-none on ALL viewports (no opaque md: bar)
        const header = screen.getByTestId('arena-fullscreen-header');
        expect(header).toHaveClass('absolute', 'inset-x-0', 'top-0', 'z-30', 'pointer-events-none');
        expect(header).not.toHaveClass(
          'md:relative',
          'md:h-11',
          'md:border-b',
          'md:bg-paper-surface',
          'md:dark:bg-graphite-surface',
          'md:pointer-events-auto'
        );

        // Title pill, metrics, and buttons stay floating, translucent, and pointer-events-auto
        expect(screen.getByText('World Cricket League')).toHaveClass('backdrop-blur-md', 'shadow-sm');
        expect(screen.getByText('Score').parentElement).toHaveClass('backdrop-blur-md', 'shadow-sm');
        expect(screen.getByText('Score').parentElement).not.toHaveClass('md:backdrop-blur-none', 'md:shadow-none');
        expect(screen.getByText('Target').parentElement).toHaveClass('backdrop-blur-md', 'shadow-sm');
        expect(screen.getByText('Target').parentElement).not.toHaveClass('md:backdrop-blur-none', 'md:shadow-none');

        const musicBtn = screen.getByTestId('arena-music-btn');
        const endBtn = screen.getByTestId('arena-hud-end-btn');
        const exitBtn = screen.getByTestId('arena-exit-btn');
        expect(screen.getByTestId('custom-header-action').parentElement).toHaveClass('pointer-events-auto');
        expect(musicBtn).toHaveClass('backdrop-blur-md', 'shadow-sm');
        expect(musicBtn).not.toHaveClass('md:backdrop-blur-none', 'md:shadow-none');
        expect(endBtn).toHaveClass('backdrop-blur-md', 'shadow-sm');
        expect(endBtn).not.toHaveClass('md:backdrop-blur-none', 'md:shadow-none', 'md:bg-paper-card');
        expect(exitBtn).toHaveClass('backdrop-blur-md', 'shadow-sm');
        expect(exitBtn).not.toHaveClass('md:backdrop-blur-none', 'md:shadow-none', 'md:bg-paper-ink');

        // Toggle music muted state to exercise muted edgeToEdge classes too
        fireEvent.click(musicBtn);
        expect(musicBtn).toHaveAttribute('aria-pressed', 'false');
        expect(musicBtn).toHaveClass('bg-paper-card/75');
        expect(musicBtn).not.toHaveClass('md:bg-paper-card');
        fireEvent.click(musicBtn);
        expect(musicBtn).toHaveAttribute('aria-pressed', 'true');

        // Stage fills 100% with ZERO md:p-4 padding
        const stage = screen.getByTestId('arena-stage');
        expect(stage).toHaveClass(
          'flex-1',
          'min-h-0',
          'w-full',
          'h-full',
          'flex',
          'items-center',
          'justify-center',
          'p-0',
          'touch-none',
          'overscroll-none',
          'overflow-hidden'
        );
        expect(stage).not.toHaveClass('md:p-4');

        // Controls stay floating absolute bottom-0 p-0 with NO md:static box
        const controls = screen.getByTestId('arena-controls');
        expect(controls).toHaveClass('absolute', 'inset-x-0', 'bottom-0', 'z-20', 'pointer-events-none', 'p-0');
        expect(controls).not.toHaveClass('md:static', 'md:pointer-events-auto', 'md:px-3');

        // Switching edgeToEdge={false} restores existing desktop bar, md:p-4 stage, and md:static overlay controls
        rerender(
          <GamePlayArena
            active={true}
            edgeToEdge={false}
            overlayControls={true}
            title="World Cricket League"
            metrics={[{ label: 'Score', value: '49-1' }]}
            controls={<div data-testid="broadcast-strip">Broadcast Strip</div>}
            onEndGame={onEndGame}
            onExit={onExit}
          >
            <div data-testid="stadium-canvas">3D Stadium</div>
          </GamePlayArena>
        );

        expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-edge-to-edge', 'false');
        expect(screen.getByTestId('arena-fullscreen-header')).toHaveClass('md:relative', 'md:h-11', 'md:border-b', 'md:bg-paper-surface');
        expect(screen.getByTestId('arena-stage')).toHaveClass('p-0', 'md:p-4');
        expect(screen.getByTestId('arena-controls')).toHaveClass('md:static', 'md:pointer-events-auto');

        unmount();
      }
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: origInnerWidth });
    }
  });

  it('renders modals inside [data-testid="game-play-arena"] outside stageRef for native fullscreen Top-Layer visibility', () => {
    const { rerender, unmount } = render(
      <GamePlayArena
        active={true}
        title="World Cricket League"
        onExit={vi.fn()}
        modals={
          <div role="dialog" data-testid="top-layer-modal" className="fixed inset-0 z-[70]">
            <div data-testid="modal-scroll-body" className="overflow-y-auto">
              Scorecard Content
            </div>
          </div>
        }
      >
        <canvas data-testid="stage-canvas" />
      </GamePlayArena>
    );

    const arena = screen.getByTestId('game-play-arena');
    const arenaBody = screen.getByTestId('arena-body');
    const stage = screen.getByTestId('arena-stage');
    const modal = screen.getByTestId('top-layer-modal');
    const modalScrollBody = screen.getByTestId('modal-scroll-body');

    expect(arena.contains(modal)).toBe(true);
    expect(arenaBody.contains(modal)).toBe(false);
    expect(stage.contains(modal)).toBe(false);

    // Touch scrolling inside the Top-Layer modal is never blocked
    const modalTouch = new Event('touchmove', { bubbles: true, cancelable: true });
    modalScrollBody.dispatchEvent(modalTouch);
    expect(modalTouch.defaultPrevented).toBe(false);

    // Also stays mounted inside containerRef when inline (active={false})
    rerender(
      <GamePlayArena
        active={false}
        title="World Cricket League"
        onExit={vi.fn()}
        modals={
          <div role="dialog" data-testid="top-layer-modal">
            Inline Modal
          </div>
        }
      >
        <canvas data-testid="stage-canvas" />
      </GamePlayArena>
    );
    expect(screen.getByTestId('game-play-arena').contains(screen.getByTestId('top-layer-modal'))).toBe(true);
    unmount();
  });

  it('allows touchmove scrolling inside [data-scrollable="true"], [role="dialog"], and .overflow-y-auto within stage while preventing bare canvas touchmove', () => {
    const { unmount } = render(
      <GamePlayArena active={true} title="World Cricket League" onExit={vi.fn()}>
        <div data-testid="stage-root">
          <canvas data-testid="bare-canvas" />
          <div data-scrollable="true">
            <span data-testid="scrollable-child">Scrollable scorecard</span>
          </div>
          <div role="dialog">
            <span data-testid="dialog-child">In-stage dialog</span>
          </div>
          <div className="overflow-y-auto">
            <span data-testid="overflow-child">Overflow list</span>
          </div>
        </div>
      </GamePlayArena>
    );

    const canvasTouch = new Event('touchmove', { bubbles: true, cancelable: true });
    screen.getByTestId('bare-canvas').dispatchEvent(canvasTouch);
    expect(canvasTouch.defaultPrevented).toBe(true);

    for (const testId of ['scrollable-child', 'dialog-child', 'overflow-child']) {
      const touchEvt = new Event('touchmove', { bubbles: true, cancelable: true });
      screen.getByTestId(testId).dispatchEvent(touchEvt);
      expect(touchEvt.defaultPrevented).toBe(false);
    }

    unmount();
  });

  it('never leaves scroll stuck locked on cleanup or active: true -> false even when previous overflow was hidden / overscrollBehavior was none', () => {
    // Case 1: Defensive guard when mounting/rendering with active={false} while stale lock exists
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overscrollBehavior = 'none';
    document.body.style.overscrollBehavior = 'none';

    const { unmount: unmountInactive } = render(
      <GamePlayArena active={false} title="Cricket" onExit={vi.fn()}>
        <div>Stage</div>
      </GamePlayArena>
    );

    expect(document.documentElement.style.overflow).toBe('');
    expect(document.body.style.overflow).toBe('');
    expect(document.documentElement.style.overscrollBehavior).toBe('');
    expect(document.body.style.overscrollBehavior).toBe('');
    unmountInactive();

    // Case 2: Stale 'hidden' / 'none' captured as prev when entering active={true} is NEVER restored on cleanup
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overscrollBehavior = 'none';
    document.body.style.overscrollBehavior = 'none';

    const { rerender, unmount } = render(
      <GamePlayArena active={true} title="Cricket" onExit={vi.fn()}>
        <div>Stage</div>
      </GamePlayArena>
    );

    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.documentElement.style.overscrollBehavior).toBe('none');
    expect(document.body.style.overscrollBehavior).toBe('none');

    rerender(
      <GamePlayArena active={false} title="Cricket" onExit={vi.fn()}>
        <div>Stage</div>
      </GamePlayArena>
    );

    expect(document.documentElement.style.overflow).toBe('');
    expect(document.body.style.overflow).toBe('');
    expect(document.documentElement.style.overscrollBehavior).toBe('');
    expect(document.body.style.overscrollBehavior).toBe('');
    unmount();
  });

  it('syncs native fullscreenchange exit (e.g. Android Back button) by invoking onExit and unlocking page scroll', () => {
    const onExit = vi.fn();

    const { rerender, unmount } = render(
      <GamePlayArena active={true} title="World Cricket League" onExit={onExit}>
        <div>Stage</div>
      </GamePlayArena>
    );

    const arena = screen.getByTestId('game-play-arena');

    try {
      // Spurious fullscreenchange before entering native fullscreen does NOT call onExit
      Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: null });
      act(() => {
        document.dispatchEvent(new Event('fullscreenchange'));
      });
      expect(onExit).not.toHaveBeenCalled();

      // Browser enters native fullscreen on arena container
      Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: arena });
      act(() => {
        document.dispatchEvent(new Event('fullscreenchange'));
      });
      expect(onExit).not.toHaveBeenCalled();

      // User exits native fullscreen via Android Back / swipe down
      Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: null });
      act(() => {
        document.dispatchEvent(new Event('fullscreenchange'));
      });
      expect(onExit).toHaveBeenCalledTimes(1);

      // Repeated fullscreenchange while not in native fullscreen does not double-fire onExit
      act(() => {
        document.dispatchEvent(new Event('fullscreenchange'));
      });
      expect(onExit).toHaveBeenCalledTimes(1);

      // Parent responds to onExit by setting active={false} -> page scroll unlocks cleanly
      rerender(
        <GamePlayArena active={false} title="World Cricket League" onExit={onExit}>
          <div>Stage</div>
        </GamePlayArena>
      );
      expect(document.documentElement.style.overflow).toBe('auto');
      expect(document.body.style.overflow).toBe('scroll');
      expect(document.documentElement.style.overscrollBehavior).toBe('auto');
      expect(document.body.style.overscrollBehavior).toBe('contain');
    } finally {
      Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: null });
      unmount();
    }
  });

  it('ignores Escape when already defaultPrevented by an open modal handler', () => {
    const onExit = vi.fn();
    const modalEscapeHandler = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', modalEscapeHandler);

    const { unmount } = render(
      <GamePlayArena active={true} title="World Cricket League" onExit={onExit}>
        <div>Stage</div>
      </GamePlayArena>
    );

    try {
      // Even without a [role="dialog"] element in DOM, a defaultPrevented Escape must NOT exit fullscreen
      const handledEscape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
      window.dispatchEvent(handledEscape);
      expect(handledEscape.defaultPrevented).toBe(true);
      expect(onExit).not.toHaveBeenCalled();

      // Once modal handler is removed, Escape exits fullscreen normally
      window.removeEventListener('keydown', modalEscapeHandler);
      const unhandledEscape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
      window.dispatchEvent(unhandledEscape);
      expect(onExit).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener('keydown', modalEscapeHandler);
      unmount();
    }
  });

  it('switches arena-stage from touch-none to touch-pan-y and allows stage touchmove when ended={true}', () => {
    const { rerender, unmount } = render(
      <GamePlayArena active={true} ended={false} title="World Cricket League" onExit={vi.fn()}>
        <div data-testid="post-game-summary">Summary</div>
      </GamePlayArena>
    );

    const stage = screen.getByTestId('arena-stage');
    expect(stage).toHaveClass('touch-none');
    expect(stage).not.toHaveClass('touch-pan-y');

    const activeTouch = new Event('touchmove', { bubbles: true, cancelable: true });
    screen.getByTestId('post-game-summary').dispatchEvent(activeTouch);
    expect(activeTouch.defaultPrevented).toBe(true);

    rerender(
      <GamePlayArena active={true} ended={true} title="World Cricket League" onExit={vi.fn()}>
        <div data-testid="post-game-summary">Summary</div>
      </GamePlayArena>
    );

    expect(stage).toHaveClass('touch-pan-y');
    expect(stage).not.toHaveClass('touch-none');

    const endedTouch = new Event('touchmove', { bubbles: true, cancelable: true });
    screen.getByTestId('post-game-summary').dispatchEvent(endedTouch);
    expect(endedTouch.defaultPrevented).toBe(false);

    unmount();
  });

  it('splits wide headerActions onto a second mobile grid row when metrics are present to prevent top-panel overlap', () => {
    const { rerender, unmount } = render(
      <GamePlayArena
        active={true}
        title="Cube Runner 3D"
        metrics={[
          { label: 'Dist', value: '0m' },
          { label: 'Score', value: 0, accent: true },
        ]}
        headerActions={
          <div data-testid="cube-modes-pill">
            <span>Zen Glide</span>
            <span>Sprint 1.5x</span>
          </div>
        }
        onEndGame={vi.fn()}
        onExit={vi.fn()}
      >
        <div>Runway</div>
      </GamePlayArena>
    );

    const header = screen.getByTestId('arena-fullscreen-header');
    expect(header).toHaveClass('grid', 'grid-cols-[minmax(0,1fr)_auto]', 'md:flex', 'md:flex-nowrap');

    const metricsParent = screen.getByTestId('arena-metrics').parentElement;
    expect(metricsParent).toHaveClass('col-start-1', 'row-start-1', 'justify-self-start');

    const actionsRow = screen.getByTestId('arena-header-actions');
    expect(actionsRow).toContainElement(screen.getByTestId('cube-modes-pill'));
    expect(actionsRow).toHaveClass(
      'pointer-events-auto',
      'col-span-2',
      'row-start-2',
      'justify-self-center',
      'md:ml-auto'
    );

    const controlsGroup = screen.getByTestId('arena-music-btn').parentElement;
    expect(controlsGroup).toHaveClass('col-start-2', 'row-start-1', 'justify-self-end');

    // When metrics are empty (e.g. World Cricket League), stays single-row flex without a second mobile row
    rerender(
      <GamePlayArena
        active={true}
        edgeToEdge={true}
        title="World Cricket League"
        metrics={[]}
        headerActions={<button type="button" data-testid="wcl-help-btn">Help</button>}
        onEndGame={vi.fn()}
        onExit={vi.fn()}
      >
        <div>Stadium</div>
      </GamePlayArena>
    );

    expect(screen.getByTestId('arena-fullscreen-header')).toHaveClass('flex', 'items-center', 'justify-between', 'flex-nowrap');
    expect(screen.queryByTestId('arena-header-actions')).not.toBeInTheDocument();
    expect(screen.getByTestId('arena-music-btn').parentElement).toContainElement(
      screen.getByTestId('wcl-help-btn')
    );

    unmount();
  });

  it('shows non-blocking post-game guest nudge only when active, ended, not paused, and unauthenticated', () => {
    const onSignIn = vi.fn();
    const { rerender } = render(
      <GamePlayArena
        active={true}
        ended={true}
        paused={false}
        isAuthenticated={false}
        onSignIn={onSignIn}
        title="Cube Runner 3D"
        onExit={vi.fn()}
      >
        <div>Run ended</div>
      </GamePlayArena>
    );

    expect(screen.getByTestId('arena-guest-save-nudge')).toHaveTextContent(
      'Sign in to save your progress and compete on the leaderboard.'
    );
    fireEvent.click(screen.getByTestId('arena-guest-signin-btn'));
    expect(onSignIn).toHaveBeenCalledTimes(1);

    rerender(
      <GamePlayArena
        active={true}
        ended={true}
        paused={false}
        isAuthenticated={true}
        onSignIn={onSignIn}
        title="Cube Runner 3D"
        onExit={vi.fn()}
      >
        <div>Run ended</div>
      </GamePlayArena>
    );
    expect(screen.queryByTestId('arena-guest-save-nudge')).not.toBeInTheDocument();

    rerender(
      <GamePlayArena
        active={true}
        ended={true}
        paused={true}
        isAuthenticated={false}
        onSignIn={onSignIn}
        title="Cube Runner 3D"
        onExit={vi.fn()}
      >
        <div>Run paused</div>
      </GamePlayArena>
    );
    expect(screen.queryByTestId('arena-guest-save-nudge')).not.toBeInTheDocument();
  });

  it('suppresses floating headerActions row and gameplay controls on ended/paused screens and clips inline preview', () => {
    const { rerender } = render(
      <GamePlayArena
        active={false}
        requireFullscreen={true}
        ended={true}
        gameId="word-sprint"
        title="Word Sprint"
        metrics={[{ label: 'Tries', value: '5/6' }]}
        headerActions={<button type="button" data-testid="mode-pill">Daily</button>}
        controls={<div data-testid="dpad-controls">D-Pad</div>}
        onEndGame={vi.fn()}
        onExit={vi.fn()}
      >
        <div>Stage preview</div>
      </GamePlayArena>
    );

    expect(screen.getByTestId('arena-center')).toHaveClass('overflow-hidden', 'rounded-[20px]');
    expect(screen.getByTestId('arena-inline-gate')).toHaveClass('z-30');
    expect(screen.queryByTestId('arena-controls')).not.toBeInTheDocument();

    rerender(
      <GamePlayArena
        active={true}
        requireFullscreen={true}
        paused={true}
        ended={false}
        gameId="2048"
        title="2048 Chill"
        metrics={[{ label: 'Score', value: 1200 }]}
        headerActions={<button type="button" data-testid="undo-pill">Undo</button>}
        controls={<div data-testid="dpad-controls">D-Pad</div>}
        onEndGame={vi.fn()}
        onExit={vi.fn()}
      >
        <div>Paused board</div>
      </GamePlayArena>
    );
    expect(screen.queryByTestId('arena-controls')).not.toBeInTheDocument();

    rerender(
      <GamePlayArena
        active={true}
        requireFullscreen={true}
        paused={false}
        ended={true}
        gameId="2048"
        title="2048 Chill"
        metrics={[{ label: 'Score', value: 1200 }]}
        headerActions={<button type="button" data-testid="undo-pill">Undo</button>}
        controls={<div data-testid="dpad-controls">D-Pad</div>}
        onEndGame={vi.fn()}
        onExit={vi.fn()}
      >
        <div>Game Over card</div>
      </GamePlayArena>
    );

    expect(screen.getByTestId('arena-metrics')).toBeInTheDocument();
    expect(screen.queryByTestId('arena-header-actions')).not.toBeInTheDocument();
    expect(screen.queryByTestId('undo-pill')).not.toBeInTheDocument();
    expect(screen.queryByTestId('arena-controls')).not.toBeInTheDocument();
    expect(screen.getByTestId('arena-hud-end-btn')).toBeInTheDocument();
    expect(screen.getByTestId('arena-music-btn')).toBeInTheDocument();
    expect(screen.getByTestId('arena-exit-btn')).toBeInTheDocument();
  });
});
