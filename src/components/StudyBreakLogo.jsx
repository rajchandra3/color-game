import React from 'react';

export function StudyBreakLogo({
  size = 28,
  showWordmark = true,
  compact = false,
  className = '',
}) {
  const px = Number(size) || 28;
  return (
    <span className={`inline-flex items-center gap-2 select-none ${className}`}>
      <svg
        width={px}
        height={px}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        data-testid="study-break-logo-svg"
        className="shrink-0"
      >
        <rect
          x="2"
          y="2"
          width="36"
          height="36"
          rx="10"
          fill="#F3EFE6"
          stroke="#E4DDD0"
          strokeWidth="2"
        />
        <rect
          x="7"
          y="12"
          width="26"
          height="16"
          rx="8"
          fill="#FFFFFF"
          stroke="#2D6A4F"
          strokeWidth="2"
        />
        <rect x="13" y="16" width="3" height="8" rx="1" fill="#2D6A4F" />
        <rect x="10.5" y="18.5" width="8" height="3" rx="1" fill="#2D6A4F" />
        <circle cx="25.5" cy="18" r="2" fill="#D97706" />
        <circle cx="28.5" cy="21.5" r="2" fill="#2D6A4F" />
      </svg>

      {showWordmark && (
        <span
          className={`font-display tracking-tight text-paper-text dark:text-graphite-text ${
            compact ? 'text-sm font-medium' : 'text-base sm:text-lg font-medium'
          }`}
        >
          Gaming Hub
        </span>
      )}
    </span>
  );
}
