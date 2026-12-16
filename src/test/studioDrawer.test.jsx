import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDrawerPortalTarget, StudioDrawer } from '../components/StudioDrawer.jsx';

afterEach(() => {
  document.body.style.overflow = '';
  vi.restoreAllMocks();
});

describe('StudioDrawer portal, nested stack, scroll-gesture lock, and responsive sheet', () => {
  it('renders nothing when closed, portals into document.body, wraps title in h2, and locks body scroll when open', () => {
    const { container, rerender, unmount } = render(
      <StudioDrawer open={false} onClose={vi.fn()} title="Test Drawer" testId="sample-drawer">
        <div>Body</div>
      </StudioDrawer>
    );
    expect(screen.queryByTestId('sample-drawer')).not.toBeInTheDocument();

    rerender(
      <StudioDrawer
        open={true}
        onClose={vi.fn()}
        title="Test Drawer"
        titleId="sample-drawer-title"
        headerExtra={<span data-testid="drawer-extra">Extra</span>}
        footer={<div data-testid="drawer-footer">Footer</div>}
        testId="sample-drawer"
        closeButtonTestId="sample-close"
      >
        <div data-testid="drawer-content">Body Content</div>
      </StudioDrawer>
    );

    const backdrop = screen.getByTestId('sample-drawer-backdrop');
    expect(backdrop.parentElement).toBe(document.body);
    expect(container.querySelector('[data-testid="sample-drawer"]')).toBeNull();
    expect(backdrop.style.zIndex).toBe('70');

    const drawer = screen.getByTestId('sample-drawer');
    expect(drawer).toHaveAttribute('role', 'dialog');
    expect(drawer).toHaveAttribute('aria-modal', 'true');
    expect(drawer).toHaveAttribute('data-drawer', 'true');

    const heading = document.getElementById('sample-drawer-title');
    expect(heading?.tagName).toBe('H2');
    expect(heading).toHaveTextContent('Test Drawer');

    const bodyEl = screen.getByTestId('sample-drawer-body');
    expect(bodyEl).toHaveClass('ct-drawer-body', 'px-5', 'py-4', 'overflow-y-auto');

    expect(screen.getByTestId('drawer-extra')).toBeInTheDocument();
    expect(screen.getByTestId('drawer-footer')).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');

    unmount();
    expect(document.body.style.overflow).toBe('');
  });

  it('wraps node titles in h2 and supports close button, Escape key, and backdrop dismiss toggle', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <StudioDrawer
        open={true}
        onClose={onClose}
        title={<span>Custom Title Node</span>}
        titleId="node-drawer-title"
        testId="sample-drawer"
        closeButtonTestId="sample-close"
        backdropDismiss={true}
      >
        <div>Body</div>
      </StudioDrawer>
    );

    expect(document.getElementById('node-drawer-title')?.tagName).toBe('H2');

    // Click inside drawer panel -> does not trigger backdrop dismiss
    fireEvent.click(screen.getByTestId('sample-drawer'));
    expect(onClose).not.toHaveBeenCalled();

    // Backdrop click triggers dismiss when enabled
    fireEvent.click(screen.getByTestId('sample-drawer-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(1);

    // Close button triggers dismiss
    fireEvent.click(screen.getByTestId('sample-close'));
    expect(onClose).toHaveBeenCalledTimes(2);

    // Escape key triggers dismiss
    fireEvent.keyDown(window, { key: 'Enter' });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(3);

    // backdropDismiss={false} prevents backdrop dismiss
    rerender(
      <StudioDrawer
        open={true}
        onClose={onClose}
        title="Locked Drawer"
        testId="sample-drawer"
        backdropDismiss={false}
      >
        <div>Body</div>
      </StudioDrawer>
    );
    fireEvent.click(screen.getByTestId('sample-drawer-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('locks body gesture to scroll when scrolling up or horizontally first, while allowing downward drag from scrollTop === 0 and chrome handle/header drags', () => {
    const onClose = vi.fn();
    render(
      <StudioDrawer open={true} onClose={onClose} title="Swipe Drawer" testId="sample-drawer">
        <div data-testid="drawer-body-inner">Scrollable Body</div>
      </StudioDrawer>
    );

    const handle = screen.getByTestId('drawer-drag-handle');
    const drawer = screen.getByTestId('sample-drawer');
    const bodyScrollContainer = screen.getByTestId('sample-drawer-body');
    const nowSpy = vi.spyOn(Date, 'now');

    // Short slow drag < 80px on handle snaps back without closing
    nowSpy.mockReturnValue(1000);
    fireEvent.touchStart(handle, { touches: [{ clientY: 100 }] });
    nowSpy.mockReturnValue(1500);
    fireEvent.touchMove(handle, { touches: [{ clientY: 130 }] });
    expect(drawer.style.transform).toBe('translateY(30px)');
    fireEvent.touchEnd(handle);
    expect(onClose).not.toHaveBeenCalled();
    expect(drawer.style.transform).toBe('');

    // Upward drag on handle resets dragY and does not close
    nowSpy.mockReturnValue(2000);
    fireEvent.touchStart(handle, { touches: [{ clientY: 200 }] });
    fireEvent.touchMove(handle, { touches: [{ clientY: 160 }] });
    expect(drawer.style.transform).toBe('');
    fireEvent.touchCancel(handle);

    // Drag >= 80px via touch on handle closes drawer
    nowSpy.mockReturnValue(3000);
    fireEvent.touchStart(handle, { touches: [{ clientY: 100 }] });
    nowSpy.mockReturnValue(3250);
    fireEvent.touchMove(handle, { touches: [{ clientY: 195 }] });
    fireEvent.touchEnd(handle);
    expect(onClose).toHaveBeenCalledTimes(1);

    // Fast flick > 24px via mouse pointer events on handle closes drawer
    nowSpy.mockReturnValue(4000);
    fireEvent(
      handle,
      Object.assign(new MouseEvent('pointerdown', { bubbles: true, clientY: 100 }), {
        pointerType: 'mouse',
      })
    );
    nowSpy.mockReturnValue(4020);
    fireEvent(
      handle,
      Object.assign(new MouseEvent('pointermove', { bubbles: true, clientY: 140 }), {
        pointerType: 'mouse',
      })
    );
    fireEvent(
      handle,
      Object.assign(new MouseEvent('pointerup', { bubbles: true }), {
        pointerType: 'mouse',
      })
    );
    expect(onClose).toHaveBeenCalledTimes(2);

    // Scroll-first gesture lock on body: upward move (-12px) locks mode='scroll', then +120px downward does NOT close
    Object.defineProperty(bodyScrollContainer, 'scrollTop', { value: 0, writable: true });
    nowSpy.mockReturnValue(5000);
    fireEvent.touchStart(bodyScrollContainer, { touches: [{ clientX: 150, clientY: 200 }] });
    nowSpy.mockReturnValue(5060);
    fireEvent.touchMove(bodyScrollContainer, { touches: [{ clientX: 150, clientY: 188 }] });
    nowSpy.mockReturnValue(5140);
    fireEvent.touchMove(bodyScrollContainer, { touches: [{ clientX: 150, clientY: 320 }] });
    fireEvent.touchEnd(bodyScrollContainer);
    expect(onClose).toHaveBeenCalledTimes(2);

    // Horizontal move on body locks mode='scroll' and does NOT close
    nowSpy.mockReturnValue(5300);
    fireEvent.touchStart(bodyScrollContainer, { touches: [{ clientX: 150, clientY: 200 }] });
    fireEvent.touchMove(bodyScrollContainer, { touches: [{ clientX: 190, clientY: 202 }] });
    fireEvent.touchMove(bodyScrollContainer, { touches: [{ clientX: 190, clientY: 340 }] });
    fireEvent.touchEnd(bodyScrollContainer);
    expect(onClose).toHaveBeenCalledTimes(2);

    // Body drag skipped when scrollTop > 0
    bodyScrollContainer.scrollTop = 40;
    nowSpy.mockReturnValue(5500);
    fireEvent.touchStart(bodyScrollContainer, { touches: [{ clientX: 150, clientY: 100 }] });
    fireEvent.touchMove(bodyScrollContainer, { touches: [{ clientX: 150, clientY: 220 }] });
    fireEvent.touchEnd(bodyScrollContainer);
    expect(onClose).toHaveBeenCalledTimes(2);

    // Downward body drag from scrollTop === 0 (>= 10px threshold + >= 80px pull -> +110px) closes drawer
    bodyScrollContainer.scrollTop = 0;
    nowSpy.mockReturnValue(6000);
    fireEvent.touchStart(bodyScrollContainer, { touches: [{ clientX: 150, clientY: 100 }] });
    nowSpy.mockReturnValue(6200);
    fireEvent.touchMove(bodyScrollContainer, { touches: [{ clientX: 150, clientY: 210 }] });
    fireEvent.touchEnd(bodyScrollContainer);
    expect(onClose).toHaveBeenCalledTimes(3);

    // Cancel body touch resets dragY cleanly
    fireEvent.touchStart(bodyScrollContainer, { touches: [{ clientX: 150, clientY: 100 }] });
    fireEvent.touchMove(bodyScrollContainer, { touches: [{ clientX: 150, clientY: 130 }] });
    fireEvent.touchCancel(bodyScrollContainer);
    expect(drawer.style.transform).toBe('');

    // Touch starting on close button is ignored
    const closeBtn = screen.getByTestId('drawer-close-btn');
    fireEvent.touchStart(closeBtn, { touches: [{ clientY: 100 }] });
    fireEvent.touchMove(closeBtn, { touches: [{ clientY: 220 }] });
    fireEvent.touchEnd(closeBtn);
    expect(onClose).toHaveBeenCalledTimes(3);

    // Header swipe down >= 80px closes drawer
    const headerTitle = screen.getByText('Swipe Drawer');
    nowSpy.mockReturnValue(7000);
    fireEvent.touchStart(headerTitle, { touches: [{ clientY: 100 }] });
    nowSpy.mockReturnValue(7200);
    fireEvent.touchMove(headerTitle, { touches: [{ clientY: 200 }] });
    fireEvent.touchEnd(headerTitle);
    expect(onClose).toHaveBeenCalledTimes(4);
  });

  it('manages nested drawer stack: incremental z-index, Escape closes topmost only, and restores overflow only when last closes', () => {
    const onCloseOuter = vi.fn();
    const onCloseInner = vi.fn();

    document.body.style.overflow = 'auto';

    const { rerender } = render(
      <>
        <StudioDrawer open={true} onClose={onCloseOuter} title="Outer" testId="outer-drawer">
          <div>Outer Body</div>
        </StudioDrawer>
        <StudioDrawer open={true} onClose={onCloseInner} title="Inner" testId="inner-drawer">
          <div>Inner Body</div>
        </StudioDrawer>
      </>
    );

    expect(screen.getByTestId('outer-drawer-backdrop').style.zIndex).toBe('70');
    expect(screen.getByTestId('inner-drawer-backdrop').style.zIndex).toBe('80');
    expect(document.body.style.overflow).toBe('hidden');

    // Escape closes ONLY topmost (inner) drawer
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCloseInner).toHaveBeenCalledTimes(1);
    expect(onCloseOuter).not.toHaveBeenCalled();

    // Closing inner while outer stays open preserves body.style.overflow = 'hidden'
    rerender(
      <>
        <StudioDrawer open={true} onClose={onCloseOuter} title="Outer" testId="outer-drawer">
          <div>Outer Body</div>
        </StudioDrawer>
        <StudioDrawer open={false} onClose={onCloseInner} title="Inner" testId="inner-drawer">
          <div>Inner Body</div>
        </StudioDrawer>
      </>
    );
    expect(document.body.style.overflow).toBe('hidden');

    // Escape now closes outer
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCloseOuter).toHaveBeenCalledTimes(1);

    // Closing last drawer restores saved body overflow ('auto')
    rerender(
      <>
        <StudioDrawer open={false} onClose={onCloseOuter} title="Outer" testId="outer-drawer">
          <div>Outer Body</div>
        </StudioDrawer>
        <StudioDrawer open={false} onClose={onCloseInner} title="Inner" testId="inner-drawer">
          <div>Inner Body</div>
        </StudioDrawer>
      </>
    );
    expect(document.body.style.overflow).toBe('auto');
  });

  it('portals into document.fullscreenElement container and re-portals on fullscreenchange', () => {
    const fsContainer = document.createElement('div');
    fsContainer.setAttribute('data-testid', 'fs-host');
    document.body.appendChild(fsContainer);

    let activeFs = fsContainer;
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => activeFs,
    });

    const { unmount } = render(
      <StudioDrawer open={true} onClose={vi.fn()} title="FS Drawer" testId="fs-drawer">
        <div>Inside Fullscreen</div>
      </StudioDrawer>
    );

    expect(fsContainer.contains(screen.getByTestId('fs-drawer'))).toBe(true);

    // Simulate exiting native fullscreen
    activeFs = null;
    fireEvent(document, new Event('fullscreenchange'));

    const drawer = screen.getByTestId('fs-drawer');
    expect(fsContainer.contains(drawer)).toBe(false);
    expect(document.body.contains(drawer)).toBe(true);

    unmount();
    delete document.fullscreenElement;
    fsContainer.remove();
  });

  it('falls back to document.body when fullscreenElement is a non-container leaf element', () => {
    const canvas = document.createElement('canvas');
    const video = document.createElement('video');
    expect(getDrawerPortalTarget({ fullscreenElement: canvas, body: document.body })).toBe(document.body);
    expect(getDrawerPortalTarget({ webkitFullscreenElement: video, body: document.body })).toBe(document.body);
    expect(getDrawerPortalTarget(null)).toBeNull();
  });

  it('never restores a stale hidden body scroll lock when GamePlayArena exited fullscreen before drawer closes, while preserving hidden if an arena is still fullscreen', () => {
    // Case 1: Drawer opens while GamePlayArena is fullscreen (body.overflow === 'hidden'),
    // arena exits fullscreen (data-fullscreen="false"), then drawer closes -> body.overflow must unlock to ''
    const arenaEl = document.createElement('div');
    arenaEl.setAttribute('data-testid', 'game-play-arena');
    arenaEl.setAttribute('data-fullscreen', 'true');
    document.body.appendChild(arenaEl);
    document.body.style.overflow = 'hidden';

    const { rerender, unmount } = render(
      <StudioDrawer open={true} onClose={vi.fn()} title="Race Drawer" testId="race-drawer">
        <div>Drawer Content</div>
      </StudioDrawer>
    );

    expect(document.body.style.overflow).toBe('hidden');

    // Arena exits fullscreen while drawer is still open
    arenaEl.setAttribute('data-fullscreen', 'false');
    document.body.style.overflow = '';

    // Drawer closes -> MUST NOT restore stale 'hidden'
    rerender(
      <StudioDrawer open={false} onClose={vi.fn()} title="Race Drawer" testId="race-drawer">
        <div>Drawer Content</div>
      </StudioDrawer>
    );
    expect(document.body.style.overflow).toBe('');

    // Case 2: Drawer opens & closes while GamePlayArena is STILL fullscreen -> MUST preserve 'hidden'
    arenaEl.setAttribute('data-fullscreen', 'true');
    document.body.style.overflow = 'hidden';

    rerender(
      <StudioDrawer open={true} onClose={vi.fn()} title="Race Drawer" testId="race-drawer">
        <div>Drawer Content</div>
      </StudioDrawer>
    );
    expect(document.body.style.overflow).toBe('hidden');

    rerender(
      <StudioDrawer open={false} onClose={vi.fn()} title="Race Drawer" testId="race-drawer">
        <div>Drawer Content</div>
      </StudioDrawer>
    );
    expect(document.body.style.overflow).toBe('hidden');

    // Case 3: Unmounting drawer after arena is completely removed unlocks stale 'hidden' to ''
    rerender(
      <StudioDrawer open={true} onClose={vi.fn()} title="Race Drawer" testId="race-drawer">
        <div>Drawer Content</div>
      </StudioDrawer>
    );
    arenaEl.remove();
    unmount();
    expect(document.body.style.overflow).toBe('');
  });
});
