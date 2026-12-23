import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

const drawerStack = [];
let savedBodyOverflow = '';

const NON_CONTAINER_FULLSCREEN_TAGS = /^(CANVAS|VIDEO|IMG|IFRAME)$/i;

export function getDrawerPortalTarget(doc = typeof document !== 'undefined' ? document : null) {
  if (!doc) return null;
  const fsEl = doc.fullscreenElement || doc.webkitFullscreenElement || null;
  if (fsEl && fsEl.nodeType === 1 && !NON_CONTAINER_FULLSCREEN_TAGS.test(fsEl.tagName || '')) {
    return fsEl;
  }
  return doc.body || null;
}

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
  maxWidthClass = 'md:w-[min(90vw,400px)]',
  children,
}) {
  const drawerId = useId();
  const bodyRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const chromeDragRef = useRef({ active: false, startY: 0, startTime: 0, currentY: 0 });
  const bodyGestureRef = useRef({
    mode: 'idle', // 'idle' | 'pending' | 'scroll' | 'drag'
    startX: 0,
    startY: 0,
    startTime: 0,
    currentY: 0,
    dragOffset: 0,
  });

  const [dragY, setDragY] = useState(0);
  const [stackIndex, setStackIndex] = useState(0);
  const [, setFsTick] = useState(0);

  useEffect(() => {
    if (!open) {
      setDragY(0);
      return undefined;
    }

    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }

    if (!drawerStack.includes(drawerId)) {
      if (drawerStack.length === 0) {
        savedBodyOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
      }
      drawerStack.push(drawerId);
    }
    setStackIndex(Math.max(0, drawerStack.indexOf(drawerId)));

    const onKeyDown = (e) => {
      if (e.key === 'Escape' && drawerStack[drawerStack.length - 1] === drawerId) {
        e.preventDefault();
        onCloseRef.current?.();
      }
    };
    const onFullscreenChange = () => setFsTick((n) => n + 1);
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
      const idx = drawerStack.indexOf(drawerId);
      if (idx !== -1) {
        drawerStack.splice(idx, 1);
      }
      if (drawerStack.length === 0) {
        const hasActiveFullscreenArena = Boolean(
          document.querySelector(
            '[data-testid="game-play-arena"][data-fullscreen="true"], [data-testid="focus-arena-overlay"]'
          )
        );
        document.body.style.overflow = hasActiveFullscreenArena
          ? 'hidden'
          : savedBodyOverflow === 'hidden'
            ? ''
            : savedBodyOverflow;
      }
    };
  }, [open, drawerId]);

  if (!open) return null;

  const startChromeDrag = (clientY, target) => {
    if (!Number.isFinite(clientY)) return;
    if (target?.closest?.('button, a, input, select, textarea')) return;
    chromeDragRef.current = {
      active: true,
      startY: clientY,
      startTime: Date.now(),
      currentY: 0,
    };
  };

  const moveChromeDrag = (clientY) => {
    if (!chromeDragRef.current.active || !Number.isFinite(clientY)) return;
    const deltaY = clientY - chromeDragRef.current.startY;
    if (deltaY > 0) {
      chromeDragRef.current.currentY = deltaY;
      setDragY(deltaY);
    } else {
      chromeDragRef.current.currentY = 0;
      setDragY(0);
    }
  };

  const endChromeDrag = () => {
    if (!chromeDragRef.current.active) return;
    const { currentY, startTime } = chromeDragRef.current;
    const elapsed = Math.max(1, Date.now() - startTime);
    const velocity = currentY / elapsed;
    chromeDragRef.current.active = false;
    setDragY(0);
    if (currentY >= 80 || (currentY > 24 && velocity > 0.5)) {
      onCloseRef.current?.();
    }
  };

  const cancelChromeDrag = () => {
    chromeDragRef.current.active = false;
    setDragY(0);
  };

  const handleBodyTouchStart = (e) => {
    if (!e?.touches || e.touches.length !== 1) {
      bodyGestureRef.current.mode = 'idle';
      return;
    }
    if ((bodyRef.current?.scrollTop || 0) > 0) {
      bodyGestureRef.current.mode = 'idle';
      return;
    }
    if (e.target?.closest?.('button, a, input, select, textarea')) {
      bodyGestureRef.current.mode = 'idle';
      return;
    }
    const touch = e.touches[0];
    bodyGestureRef.current = {
      mode: 'pending',
      startX: touch.clientX,
      startY: touch.clientY,
      startTime: Date.now(),
      currentY: 0,
      dragOffset: 0,
    };
  };

  const handleBodyTouchMove = (e) => {
    const g = bodyGestureRef.current;
    if (g.mode === 'idle' || g.mode === 'scroll') return;
    const touch = e?.touches?.[0];
    if (!touch) return;

    const deltaX = touch.clientX - g.startX;
    const deltaY = touch.clientY - g.startY;
    const absX = Math.abs(deltaX);
    const absY = Math.abs(deltaY);

    if (g.mode === 'pending') {
      if (deltaY < -4 || (bodyRef.current?.scrollTop || 0) > 0 || absX > absY) {
        g.mode = 'scroll';
        return;
      }
      if (deltaY >= 10 && (bodyRef.current?.scrollTop || 0) <= 0 && deltaY > absX * 1.2) {
        g.mode = 'drag';
        g.dragOffset = 10;
      } else {
        return;
      }
    }

    if (g.mode === 'drag') {
      const nextY = Math.max(0, deltaY - g.dragOffset);
      g.currentY = nextY;
      setDragY(nextY);
    }
  };

  const handleBodyTouchEnd = () => {
    const g = bodyGestureRef.current;
    const wasDrag = g.mode === 'drag';
    const currentY = g.currentY;
    const elapsed = Math.max(1, Date.now() - g.startTime);
    g.mode = 'idle';
    g.currentY = 0;

    if (!wasDrag) return;
    const velocity = currentY / elapsed;
    setDragY(0);
    if (currentY >= 80 || (currentY > 24 && velocity > 0.5)) {
      onCloseRef.current?.();
    }
  };

  const handleBodyTouchCancel = () => {
    bodyGestureRef.current.mode = 'idle';
    bodyGestureRef.current.currentY = 0;
    setDragY(0);
  };

  const drawerMarkup = (
    <div
      className="fixed inset-0 flex items-end justify-center md:items-stretch md:justify-end bg-black/50 backdrop-blur-[2px] overscroll-none"
      style={{ zIndex: 70 + Math.max(0, stackIndex) * 10 }}
      data-testid={testId ? `${testId}-backdrop` : undefined}
      onClick={(e) => {
        if (backdropDismiss && e.target === e.currentTarget) {
          onCloseRef.current?.();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid={testId}
        data-drawer="true"
        className={`ct-drawer-panel w-full rounded-t-3xl border-t border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card flex flex-col min-h-0 shadow-2xl overflow-hidden md:rounded-none md:rounded-l-2xl md:border-t-0 md:border-l ${maxWidthClass} ${
          dragY === 0 ? 'transition-transform duration-200 ease-out' : ''
        }`}
        style={
          dragY > 0
            ? { transform: `translateY(${dragY}px)`, transition: 'none' }
            : undefined
        }
      >
        {/* Mobile Swipe-Down Drag Handle */}
        <div
          data-testid="drawer-drag-handle"
          className="md:hidden shrink-0 flex justify-center pt-3 pb-1.5 px-4 touch-none select-none cursor-grab active:cursor-grabbing bg-paper-surface dark:bg-graphite-surface"
          onTouchStart={(e) => {
            if (e.touches.length === 1) startChromeDrag(e.touches[0].clientY, e.target);
          }}
          onTouchMove={(e) => {
            if (e.touches.length === 1) moveChromeDrag(e.touches[0].clientY);
          }}
          onTouchEnd={endChromeDrag}
          onTouchCancel={cancelChromeDrag}
          onPointerDown={(e) => {
            if (e.pointerType !== 'touch') startChromeDrag(e.clientY, e.target);
          }}
          onPointerMove={(e) => {
            if (e.pointerType !== 'touch') moveChromeDrag(e.clientY);
          }}
          onPointerUp={endChromeDrag}
          onPointerCancel={cancelChromeDrag}
        >
          <span className="h-1.5 w-11 rounded-full bg-paper-ink/20 dark:bg-graphite-ink/25" aria-hidden="true" />
        </div>

        {/* Fixed Drawer Header */}
        <div
          className="shrink-0 flex items-center justify-between gap-3 border-b border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-5 py-3.5 sm:px-6 sm:py-4"
          onTouchStart={(e) => {
            if (e.touches.length === 1) startChromeDrag(e.touches[0].clientY, e.target);
          }}
          onTouchMove={(e) => {
            if (e.touches.length === 1) moveChromeDrag(e.touches[0].clientY);
          }}
          onTouchEnd={endChromeDrag}
          onTouchCancel={cancelChromeDrag}
        >
          <div className="min-w-0 flex-1">
            <h2
              id={titleId}
              className="font-display text-base font-bold leading-snug text-paper-ink dark:text-graphite-ink truncate"
            >
              {title}
            </h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {headerExtra}
            <button
              type="button"
              onClick={() => onCloseRef.current?.()}
              aria-label={`Close ${typeof title === 'string' ? title : 'drawer'}`}
              data-testid={closeButtonTestId || 'drawer-close-btn'}
              className="inline-flex h-11 w-11 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl text-paper-muted hover:text-paper-ink hover:bg-paper-card/70 dark:text-graphite-muted dark:hover:text-graphite-ink dark:hover:bg-graphite-card/70 transition-colors"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Drawer Body */}
        <div
          ref={bodyRef}
          data-testid={testId ? `${testId}-body` : 'drawer-body'}
          className={`ct-drawer-body flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-5 py-4 sm:px-6 sm:py-5 ${
            !footer ? 'pb-[max(1.5rem,env(safe-area-inset-bottom))]' : ''
          }`}
          onTouchStart={handleBodyTouchStart}
          onTouchMove={handleBodyTouchMove}
          onTouchEnd={handleBodyTouchEnd}
          onTouchCancel={handleBodyTouchCancel}
        >
          {children}
        </div>

        {footer && (
          <div className="shrink-0 border-t border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-5 py-3.5 sm:px-6 sm:py-4 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  const portalTarget = getDrawerPortalTarget();
  if (portalTarget) {
    return createPortal(drawerMarkup, portalTarget);
  }
  return drawerMarkup;
}
