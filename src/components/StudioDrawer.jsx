import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

export function StudioDrawer({
  open = false,
  onClose,
  title,
  titleId,
  headerExtra = null,
  footer = null,
  testId,
  closeButtonTestId,
  backdropDismiss = true,
  maxWidthClass = 'md:w-[min(94vw,460px)]',
  children,
}) {
  const bodyRef = useRef(null);
  const dragRef = useRef({ active: false, startY: 0, startTime: 0, currentY: 0 });
  const [dragY, setDragY] = useState(0);

  useEffect(() => {
    if (!open) {
      setDragY(0);
      return undefined;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const startDrag = (clientY, target, checkBodyScroll = false) => {
    if (target?.closest?.('button, a, input, select, textarea')) return;
    if (checkBodyScroll && bodyRef.current && bodyRef.current.scrollTop > 0) return;
    dragRef.current = {
      active: true,
      startY: clientY,
      startTime: Date.now(),
      currentY: 0,
    };
  };

  const moveDrag = (clientY) => {
    if (!dragRef.current.active) return;
    const deltaY = clientY - dragRef.current.startY;
    if (deltaY > 0) {
      dragRef.current.currentY = deltaY;
      setDragY(deltaY);
    } else {
      dragRef.current.currentY = 0;
      setDragY(0);
    }
  };

  const endDrag = () => {
    if (!dragRef.current.active) return;
    const { currentY, startTime } = dragRef.current;
    const elapsed = Math.max(1, Date.now() - startTime);
    const velocity = currentY / elapsed;
    dragRef.current.active = false;
    setDragY(0);
    if (currentY >= 80 || (currentY > 24 && velocity > 0.5)) {
      onClose?.();
    }
  };

  const cancelDrag = () => {
    dragRef.current.active = false;
    setDragY(0);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end md:items-stretch md:justify-end bg-black/50 backdrop-blur-[2px]"
      data-testid={testId ? `${testId}-backdrop` : undefined}
      onClick={(e) => {
        if (backdropDismiss && e.target === e.currentTarget) {
          onClose?.();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid={testId}
        data-drawer="true"
        className={`ct-drawer-panel w-full max-h-[85dvh] rounded-t-3xl border-t border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card flex flex-col shadow-2xl overflow-hidden md:h-dvh md:max-h-dvh md:rounded-none md:rounded-l-2xl md:border-t-0 md:border-l ${maxWidthClass}`}
        style={
          dragY > 0
            ? { transform: `translateY(${dragY}px)`, transition: 'none' }
            : undefined
        }
      >
        {/* Mobile Swipe-Down Drag Handle */}
        <div
          data-testid="drawer-drag-handle"
          className="md:hidden flex justify-center pt-2.5 pb-1 touch-none select-none cursor-grab active:cursor-grabbing bg-paper-surface dark:bg-graphite-surface"
          onTouchStart={(e) => {
            if (e.touches.length === 1) startDrag(e.touches[0].clientY, e.target, false);
          }}
          onTouchMove={(e) => {
            if (e.touches.length === 1) moveDrag(e.touches[0].clientY);
          }}
          onTouchEnd={endDrag}
          onTouchCancel={cancelDrag}
          onPointerDown={(e) => {
            if (e.pointerType !== 'touch') startDrag(e.clientY, e.target, false);
          }}
          onPointerMove={(e) => {
            if (e.pointerType !== 'touch') moveDrag(e.clientY);
          }}
          onPointerUp={endDrag}
          onPointerCancel={cancelDrag}
        >
          <span className="h-1 w-10 rounded-full bg-paper-border dark:bg-graphite-border" aria-hidden="true" />
        </div>

        {/* Drawer Header */}
        <div
          className="flex items-center justify-between gap-2 border-b border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-5 py-3.5"
          onTouchStart={(e) => {
            if (e.touches.length === 1) startDrag(e.touches[0].clientY, e.target, false);
          }}
          onTouchMove={(e) => {
            if (e.touches.length === 1) moveDrag(e.touches[0].clientY);
          }}
          onTouchEnd={endDrag}
          onTouchCancel={cancelDrag}
        >
          <div className="min-w-0 flex-1">
            {typeof title === 'string' ? (
              <h1 id={titleId} className="font-display text-base font-bold text-paper-ink dark:text-graphite-ink truncate">
                {title}
              </h1>
            ) : (
              title
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {headerExtra}
            <button
              type="button"
              onClick={() => onClose?.()}
              aria-label={`Close ${typeof title === 'string' ? title : 'drawer'}`}
              data-testid={closeButtonTestId || 'drawer-close-btn'}
              className="rounded-lg p-1.5 text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Drawer Body */}
        <div
          ref={bodyRef}
          className="flex-1 min-h-0 overflow-y-auto"
          onTouchStart={(e) => {
            if (e.touches.length === 1) startDrag(e.touches[0].clientY, e.target, true);
          }}
          onTouchMove={(e) => {
            if (e.touches.length === 1) moveDrag(e.touches[0].clientY);
          }}
          onTouchEnd={endDrag}
          onTouchCancel={cancelDrag}
        >
          {children}
        </div>

        {footer && (
          <div className="shrink-0 border-t border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-5 py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
