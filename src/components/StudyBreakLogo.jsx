import React from 'react';

export function StudyBreakLogo({
  size = 28,
  showWordmark = true,
  compact = false,
  variant = '',
  className = '',
}) {
  const px = Number(size) || 28;
  const resolvedVariant = variant || (showWordmark ? 'full' : 'icon');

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
        {/* Subtle bottom offset shadow for tactile arcade depth */}
        <path
          d="M12.2 11.5h15.6c4.2 0 7.6 3.1 8.1 7.3l.9 7.2c.4 3.4-2.3 6.3-5.6 6.3-1.8 0-3.5-.9-4.5-2.4l-1.5-2.1c-.6-.8-1.5-1.3-2.5-1.3h-5.4c-1 0-1.9.5-2.5 1.3l-1.5 2.1c-1 1.5-2.7 2.4-4.5 2.4-3.3 0-6-2.9-5.6-6.3l.9-7.2c.5-4.2 3.9-7.3 8.1-7.3Z"
          fill="#182B49"
          transform="translate(0 1.8)"
        />
        {/* Arcade Yellow rounded gamepad body */}
        <path
          d="M12.2 10h15.6c4.2 0 7.6 3.1 8.1 7.3l.9 7.2c.4 3.4-2.3 6.3-5.6 6.3-1.8 0-3.5-.9-4.5-2.4l-1.5-2.1c-.6-.8-1.5-1.3-2.5-1.3h-5.4c-1 0-1.9.5-2.5 1.3l-1.5 2.1c-1 1.5-2.7 2.4-4.5 2.4-3.3 0-6-2.9-5.6-6.3l.9-7.2c.5-4.2 3.9-7.3 8.1-7.3Z"
          fill="#FFC943"
          stroke="#182B49"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Soft top highlight */}
        <path
          d="M13.5 13.2h13"
          stroke="#FFE699"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Crisp D-pad */}
        <rect x="11.5" y="15.2" width="3.2" height="8.6" rx="1.2" fill="#182B49" />
        <rect x="8.8" y="17.9" width="8.6" height="3.2" rx="1.2" fill="#182B49" />
        {/* Action buttons */}
        <circle cx="25.2" cy="17.2" r="2.2" fill="#FFFFFF" stroke="#182B49" strokeWidth="1.5" />
        <circle cx="29.4" cy="21" r="2.2" fill="#72C9EC" stroke="#182B49" strokeWidth="1.5" />
      </svg>

      {resolvedVariant === 'compact' && (
        <span
          data-testid="brand-monogram-2mb"
          className="inline-flex items-center rounded-md border border-[#182B49] bg-[#FFC943] px-1.5 py-0.5 font-display text-xs font-bold leading-none text-[#182B49]"
        >
          2MB
        </span>
      )}

      {resolvedVariant === 'full' && (
        <span
          className={`font-display font-bold tracking-tight text-paper-ink dark:text-graphite-ink leading-none ${
            compact ? 'text-[15px] sm:text-lg' : 'text-lg sm:text-xl'
          }`}
        >
          Two Minute Break
        </span>
      )}
    </span>
  );
}

export const TwoMinuteBreakLogo = StudyBreakLogo;
export const TwoMinutesBreakLogo = StudyBreakLogo;
