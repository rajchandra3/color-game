import React from 'react';

const MOOD_MOTION_CLASS = {
  wave: 'ct-lumi-bob',
  explain: 'ct-lumi-bob',
  peek: 'ct-lumi-bob',
  cheer: 'ct-lumi-cheer',
  oops: 'ct-lumi-oops',
  celebrate: 'ct-lumi-cheer',
};

const MOOD_LABEL = {
  wave: 'Lumi waving hello',
  explain: 'Lumi explaining RGB mixing',
  peek: 'Lumi peeking at studio modes',
  cheer: 'Lumi cheering your match',
  oops: 'Lumi encouraging another try',
  celebrate: 'Lumi celebrating your streak',
};

export function LumiMascot({ mood = 'wave', size = 80, className = '' }) {
  const safeMood = MOOD_MOTION_CLASS[mood] ? mood : 'wave';
  const motionClass = MOOD_MOTION_CLASS[safeMood];
  const isHappy = safeMood === 'cheer' || safeMood === 'celebrate';
  const isOops = safeMood === 'oops';

  return (
    <div
      data-testid="lumi-mascot"
      data-mood={safeMood}
      className={`inline-flex shrink-0 items-center justify-center select-none ${motionClass} ${className}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={MOOD_LABEL[safeMood]}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 96 96"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="overflow-visible"
      >
        {/* Subtle studio pedestal shadow */}
        <ellipse
          cx="48"
          cy="86"
          rx="26"
          ry="5"
          className="fill-black/10 dark:fill-black/35"
        />

        {/* Sparkle accent */}
        <path
          d={isHappy ? 'M79 13L81.5 18.5L87 21L81.5 23.5L79 29L76.5 23.5L71 21L76.5 18.5L79 13Z' : 'M78 16L79.6 20L83.6 21.6L79.6 23.2L78 27.2L76.4 23.2L72.4 21.6L76.4 20L78 16Z'}
          fill={isOops ? '#94A3B8' : '#F59E0B'}
        />

        {/* Rounded crystalline RGB prism body */}
        <rect
          x="16"
          y="16"
          width="64"
          height="64"
          rx="20"
          className="fill-paper-card dark:fill-graphite-surface stroke-paper-border dark:stroke-graphite-border"
          strokeWidth="2.5"
        />

        {/* Top-left Red facet */}
        <path d="M22 36C22 26 28 21 38 21H48V42H22V36Z" fill="#E5484D" fillOpacity="0.92" />
        {/* Top-right Green facet */}
        <path d="M48 21H58C68 21 74 26 74 36V42H48V21Z" fill="#2F9E66" fillOpacity="0.92" />
        {/* Bottom Blue facet */}
        <path d="M22 42H74V60C74 70 68 75 58 75H38C28 75 22 70 22 60V42Z" fill="#2563EB" fillOpacity="0.92" />

        {/* Center face plate for crisp contrast in light & dark mode */}
        <rect
          x="27"
          y="36"
          width="42"
          height="28"
          rx="12"
          className="fill-paper-bg/95 dark:fill-graphite-bg/95"
        />

        {/* Expressive eyes */}
        {isHappy ? (
          <g stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" className="text-paper-ink dark:text-graphite-ink">
            <path d="M36 49C37.5 46.2 40.5 46.2 42 49" />
            <path d="M54 49C55.5 46.2 58.5 46.2 60 49" />
          </g>
        ) : isOops ? (
          <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-paper-ink dark:text-graphite-ink">
            <path d="M36 46L41 51M41 46L36 51" />
            <path d="M55 46L60 51M60 46L55 51" />
          </g>
        ) : (
          <g className="ct-lumi-blink text-paper-ink dark:text-graphite-ink" fill="currentColor">
            <circle cx={safeMood === 'peek' ? '40' : '39'} cy="48" r="3.2" />
            <circle cx={safeMood === 'peek' ? '58' : '57'} cy="48" r="3.2" />
          </g>
        )}

        {/* Mouth */}
        {isOops ? (
          <path
            d="M43 58C45.5 55.5 50.5 55.5 53 58"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            className="text-paper-ink dark:text-graphite-ink"
          />
        ) : (
          <path
            d={isHappy ? 'M41 54.5C43.5 59.5 52.5 59.5 55 54.5' : 'M43 55.5C45.5 58.2 50.5 58.2 53 55.5'}
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            className="text-paper-ink dark:text-graphite-ink"
          />
        )}

        {/* Wave hand */}
        {safeMood === 'wave' && (
          <circle
            cx="83"
            cy="46"
            r="5.5"
            fill="#F59E0B"
            className="stroke-paper-card dark:stroke-graphite-surface"
            strokeWidth="2"
          />
        )}
      </svg>
    </div>
  );
}
