import { useCallback, useRef } from 'react';
import { trackEvent } from '../services/analytics.js';

const MAX_SWIPE_DURATION_MS = 1200;
const MIN_LEFT_SWIPE_PX = 56;
const MIN_UP_SWIPE_PX = 64;

export function useSwipeNextRound({ enabled = false, onNextRound, mode = 'classic' } = {}) {
  const startRef = useRef(null);

  const onTouchStart = useCallback(
    (e) => {
      if (!enabled) return;
      if (typeof document !== 'undefined' && document.querySelector('[role="dialog"], dialog[open]')) {
        return;
      }
      if (!e?.touches || e.touches.length !== 1) {
        startRef.current = null;
        return;
      }
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        startRef.current = null;
        return;
      }
      const t = e.touches[0];
      startRef.current = {
        x: t.clientX,
        y: t.clientY,
        time: Date.now(),
      };
    },
    [enabled]
  );

  const onTouchEnd = useCallback(
    (e) => {
      if (!enabled || !startRef.current) return;
      const start = startRef.current;
      startRef.current = null;

      if (typeof document !== 'undefined' && document.querySelector('[role="dialog"], dialog[open]')) {
        return;
      }

      const touch = e?.changedTouches?.[0];
      if (!touch) return;
      const elapsed = Date.now() - start.time;
      if (elapsed > MAX_SWIPE_DURATION_MS) return;

      const deltaX = touch.clientX - start.x;
      const deltaY = touch.clientY - start.y;

      if (deltaX <= -MIN_LEFT_SWIPE_PX && Math.abs(deltaX) >= Math.abs(deltaY) * 1.15) {
        trackEvent('next_round_gesture', { mode, direction: 'swipe_left' });
        onNextRound?.('swipe_left');
      } else if (deltaY <= -MIN_UP_SWIPE_PX && Math.abs(deltaY) >= Math.abs(deltaX) * 1.15) {
        trackEvent('next_round_gesture', { mode, direction: 'swipe_up' });
        onNextRound?.('swipe_up');
      }
    },
    [enabled, mode, onNextRound]
  );

  const onTouchCancel = useCallback(() => {
    startRef.current = null;
  }, []);

  return { onTouchStart, onTouchEnd, onTouchCancel };
}
