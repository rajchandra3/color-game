import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StudioDrawer } from '../components/StudioDrawer.jsx';

afterEach(() => {
  document.body.style.overflow = '';
  vi.restoreAllMocks();
});

describe('StudioDrawer unified bottom-sheet / slide-in drawer', () => {
  it('renders nothing when closed and locks body scroll when open', () => {
    const { rerender, unmount } = render(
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

    const drawer = screen.getByTestId('sample-drawer');
    expect(drawer).toHaveAttribute('role', 'dialog');
    expect(drawer).toHaveAttribute('aria-modal', 'true');
    expect(drawer).toHaveAttribute('data-drawer', 'true');
    expect(screen.getByText('Test Drawer')).toBeInTheDocument();
    expect(screen.getByTestId('drawer-extra')).toBeInTheDocument();
    expect(screen.getByTestId('drawer-footer')).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');

    unmount();
    expect(document.body.style.overflow).toBe('');
  });

  it('supports close button, Escape key, and backdrop dismiss toggle', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <StudioDrawer
        open={true}
        onClose={onClose}
        title={<span>Custom Title Node</span>}
        testId="sample-drawer"
        closeButtonTestId="sample-close"
        backdropDismiss={true}
      >
        <div>Body</div>
      </StudioDrawer>
    );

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

  it('supports mobile swipe-down drag on handle, header, and top of body while ignoring upward/short drags and scrolled body', () => {
    const onClose = vi.fn();
    render(
      <StudioDrawer open={true} onClose={onClose} title="Swipe Drawer" testId="sample-drawer">
        <div data-testid="drawer-body-inner">Scrollable Body</div>
      </StudioDrawer>
    );

    const handle = screen.getByTestId('drawer-drag-handle');
    const drawer = screen.getByTestId('sample-drawer');

    // Short slow drag < 80px should snap back without closing
    const nowSpy = vi.spyOn(Date, 'now');
    nowSpy.mockReturnValue(1000);
    fireEvent.touchStart(handle, { touches: [{ clientY: 100 }] });
    nowSpy.mockReturnValue(1500);
    fireEvent.touchMove(handle, { touches: [{ clientY: 130 }] });
    expect(drawer.style.transform).toBe('translateY(30px)');
    fireEvent.touchEnd(handle);
    expect(onClose).not.toHaveBeenCalled();
    expect(drawer.style.transform).toBe('');

    // Upward drag resets dragY to 0 and does not close
    nowSpy.mockReturnValue(2000);
    fireEvent.touchStart(handle, { touches: [{ clientY: 200 }] });
    fireEvent.touchMove(handle, { touches: [{ clientY: 160 }] });
    expect(drawer.style.transform).toBe('');
    fireEvent.touchCancel(handle);

    // Drag >= 80px via touch closes drawer
    nowSpy.mockReturnValue(3000);
    fireEvent.touchStart(handle, { touches: [{ clientY: 100 }] });
    nowSpy.mockReturnValue(3250);
    fireEvent.touchMove(handle, { touches: [{ clientY: 195 }] });
    fireEvent.touchEnd(handle);
    expect(onClose).toHaveBeenCalledTimes(1);

    // Fast flick > 24px via mouse pointer events also closes drawer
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

    // Body drag works when scrollTop === 0, skipped when scrollTop > 0
    const bodyInner = screen.getByTestId('drawer-body-inner');
    const bodyScrollContainer = bodyInner.parentElement;
    Object.defineProperty(bodyScrollContainer, 'scrollTop', { value: 40, writable: true });
    nowSpy.mockReturnValue(5000);
    fireEvent.touchStart(bodyScrollContainer, { touches: [{ clientY: 100 }] });
    fireEvent.touchMove(bodyScrollContainer, { touches: [{ clientY: 220 }] });
    fireEvent.touchEnd(bodyScrollContainer);
    expect(onClose).toHaveBeenCalledTimes(2);

    Object.defineProperty(bodyScrollContainer, 'scrollTop', { value: 0, writable: true });
    nowSpy.mockReturnValue(6000);
    fireEvent.touchStart(bodyScrollContainer, { touches: [{ clientY: 100 }] });
    nowSpy.mockReturnValue(6200);
    fireEvent.touchMove(bodyScrollContainer, { touches: [{ clientY: 200 }] });
    fireEvent.touchEnd(bodyScrollContainer);
    expect(onClose).toHaveBeenCalledTimes(3);

    // Touch starting on close button should be ignored by drag handler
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
});
