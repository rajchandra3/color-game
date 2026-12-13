import React from 'react';

export function StudyBreakLogo({
  size = 28,
  showWordmark = true,
  compact = false,
  className = '',
}) {
  const safeSize = Number(size) > 0 ? Number(size) : 28;

  return (
    <span className={`inline-flex items-center ${compact ? 'gap-1.5' : 'gap-2'} whitespace-nowrap ${className}`}>
      <svg
        width={safeSize}
        height={safeSize}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        data-testid="study-break-logo-svg"
        className="shrink-0"
      >
        {/* Rounded Graphite / Warm Paper tile frame */}
        <rect
          x="2"
          y="2"
          width="36"
          height="36"
          rx="10"
          fill="#18191D"
          stroke="#2D313B"
          strokeWidth="1.5"
        />
        {/* Inner Warm Paper hairline highlight */}
        <rect
          x="3.25"
          y="3.25"
          width="33.5"
          height="33.5"
          rx="8.75"
          stroke="#F6F5F1"
          strokeOpacity="0.1"
          strokeWidth="0.75"
        />
        {/* 4-tile mark: RGB quadrants + dual break-bars in Amber & Warm Paper */}
        <rect x="7.5" y="7.5" width="11" height="11" rx="3" fill="#E5484D" />
        <rect x="21.5" y="7.5" width="11" height="11" rx="3" fill="#2F9E66" />
        <rect x="7.5" y="21.5" width="11" height="11" rx="3" fill="#2563EB" />
        {/* Break-bars mark (4th quadrant) */}
        <rect x="21.5" y="21.5" width="11" height="4.6" rx="2.1" fill="#F59E0B" />
        <rect x="21.5" y="27.9" width="11" height="4.6" rx="2.1" fill="#FCFBF8" />
      </svg>

      {showWordmark && (
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`font-display font-bold tracking-tight text-paper-ink dark:text-graphite-ink ${
              compact ? 'text-sm sm:text-base' : 'text-base sm:text-lg'
            }`}
          >
            Study Break
          </span>
          {!compact && (
            <span className="hidden sm:inline-flex rounded-md border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-paper-muted dark:text-graphite-muted">
              Arcade
            </span>
          )}
        </span>
      )}
    </span>
  );
}
