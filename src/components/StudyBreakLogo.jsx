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
        {/* Warm desk notebook / study card frame */}
        <rect
          x="2"
          y="2"
          width="36"
          height="36"
          rx="10"
          fill="#F3EFE6"
          stroke="#E4DDD0"
          strokeWidth="1.5"
        />
        {/* Forest spine accent */}
        <rect x="6.5" y="7" width="4.5" height="26" rx="2.25" fill="#2D6A4F" />
        {/* Warm paper ruled break lines + pigment square */}
        <rect x="14.5" y="9" width="18" height="8.5" rx="3" fill="#FFFFFF" stroke="#E4DDD0" strokeWidth="1" />
        <rect x="17.5" y="12.25" width="7" height="2" rx="1" fill="#2D6A4F" />
        <rect x="26.5" y="12.25" width="3" height="2" rx="1" fill="#D97706" />

        {/* Calm four-tile desk coaster accent */}
        <rect x="14.5" y="21" width="8" height="5.2" rx="2" fill="#E5484D" />
        <rect x="24.5" y="21" width="8" height="5.2" rx="2" fill="#2D6A4F" />
        <rect x="14.5" y="27.8" width="8" height="5.2" rx="2" fill="#2563EB" />
        <rect x="24.5" y="27.8" width="8" height="5.2" rx="2" fill="#D97706" />
      </svg>

      {showWordmark && (
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`font-display font-medium tracking-tight text-paper-ink dark:text-graphite-ink ${
              compact ? 'text-sm sm:text-base' : 'text-base sm:text-lg'
            }`}
          >
            Study Break
          </span>
        </span>
      )}
    </span>
  );
}
