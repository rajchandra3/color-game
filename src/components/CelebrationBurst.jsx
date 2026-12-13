import React, { useEffect, useState } from 'react';

const PALETTE = ['#E5484D', '#2F9E66', '#2563EB', '#F59E0B', '#8B5CF6'];

const PARTICLES = Array.from({ length: 16 }, (_, idx) => {
  const angle = -155 + (idx / 15) * 130;
  const rad = (angle * Math.PI) / 180;
  const dist = 58 + (idx % 4) * 26;
  const dx = Math.round(Math.cos(rad) * dist);
  const dy = Math.round(Math.sin(rad) * dist - 14);
  return {
    id: idx,
    leftPct: 16 + ((idx * 17) % 68),
    topPct: 26 + ((idx * 13) % 34),
    dx,
    dy,
    rot: (idx % 2 === 0 ? 1 : -1) * (90 + (idx % 5) * 45),
    delayMs: (idx % 4) * 45,
    sizePx: idx % 3 === 0 ? 9 : 7,
    isCircle: idx % 3 === 1,
    color: PALETTE[idx % PALETTE.length],
  };
});

function prefersReducedMotion() {
  try {
    return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  } catch {
    return false;
  }
}

export function CelebrationBurst({ trigger = 0, variant = 'win' }) {
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!trigger || trigger <= 0) {
      setActive(false);
      return undefined;
    }
    setActive(true);
    const timerId = window.setTimeout(() => {
      setActive(false);
    }, 1100);
    return () => window.clearTimeout(timerId);
  }, [trigger]);

  if (!active || prefersReducedMotion()) {
    return null;
  }

  return (
    <div
      data-testid="celebration-burst"
      data-variant={variant}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden z-20"
    >
      {PARTICLES.map((p, idx) => {
        const color =
          variant === 'milestone'
            ? PALETTE[(idx + 3) % PALETTE.length]
            : variant === 'combo'
              ? PALETTE[(idx + 1) % PALETTE.length]
              : p.color;
        return (
          <span
            key={p.id}
            className="sb-confetti-fall absolute block"
            style={{
              left: `${p.leftPct}%`,
              top: `${p.topPct}%`,
              width: `${p.sizePx}px`,
              height: `${p.isCircle ? p.sizePx : Math.max(4, Math.round(p.sizePx * 0.65))}px`,
              borderRadius: p.isCircle ? '9999px' : '2px',
              backgroundColor: color,
              '--sb-burst-dx': `${p.dx}px`,
              '--sb-burst-dy': `${p.dy}px`,
              '--sb-burst-rot': `${p.rot}deg`,
              animationDelay: `${p.delayMs}ms`,
            }}
          />
        );
      })}
    </div>
  );
}
