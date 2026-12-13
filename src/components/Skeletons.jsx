import React from 'react';

export function StudioStageSkeleton({ tileCount = 4 }) {
  const safeCount = tileCount === 2 ? 2 : tileCount === 6 ? 6 : 4;

  return (
    <div
      data-testid="studio-stage-skeleton"
      aria-busy="true"
      aria-label="Loading color studio stage"
      className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-3 sm:p-6 space-y-4"
    >
      {/* Stage header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-paper-border dark:border-graphite-border">
        <div className="flex items-center gap-2">
          <div className="ct-skeleton-block h-6 w-24 rounded-lg" />
          <div className="ct-skeleton-block h-4 w-32 rounded" />
        </div>
      </div>

      {/* Overflow-proof 3-col 5-segment clue strip */}
      <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
        {['R', 'G', 'B'].map((ch) => (
          <div
            key={ch}
            className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2.5 py-2 sm:px-3 space-y-2"
          >
            <div className="flex items-center justify-between gap-1">
              <div className="ct-skeleton-block h-3.5 w-12 rounded" />
              <div className="hidden sm:block ct-skeleton-block h-3 w-10 rounded" />
            </div>
            <div className="flex items-center gap-1">
              {[0, 1, 2, 3, 4].map((seg) => (
                <div key={seg} className="ct-skeleton-block flex-1 h-2 rounded-full" />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Neutral #f7f7f7 / #161616 WebGL / 2D studio placeholder */}
      <div className="h-[240px] sm:h-[360px] w-full rounded-2xl border border-paper-border dark:border-graphite-border bg-[#f7f7f7] dark:bg-[#161616] flex flex-col items-center justify-center gap-5 p-4">
        <div className="grid grid-cols-3 gap-8">
          {['R', 'G', 'B'].map((ch) => (
            <div key={ch} className="ct-skeleton-block h-11 w-11 rounded-full" />
          ))}
        </div>
        <div className="ct-skeleton-block h-9 w-9 rotate-45 rounded-md" />
      </div>

      {/* Keycap tile selection strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
        {Array.from({ length: safeCount }).map((_, idx) => (
          <div key={idx} className="ct-skeleton-block min-h-[48px] rounded-xl" />
        ))}
      </div>

      {/* Bottom controls placeholder */}
      <div className="pt-2 border-t border-paper-border dark:border-graphite-border flex flex-wrap items-center justify-between gap-3">
        <div className="ct-skeleton-block h-10 w-28 rounded-xl" />
        <div className="hidden sm:block ct-skeleton-block h-4 w-48 rounded" />
      </div>
    </div>
  );
}

export function LeaderboardSkeleton({ rows = 8 }) {
  return (
    <div
      data-testid="leaderboard-skeleton"
      aria-busy="true"
      aria-label="Loading leaderboard rankings"
      className="space-y-4"
    >
      {/* Caller highlight banner placeholder */}
      <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 flex items-center justify-between">
        <div className="space-y-1.5">
          <div className="ct-skeleton-block h-3 w-24 rounded" />
          <div className="ct-skeleton-block h-5 w-48 rounded" />
        </div>
        <div className="ct-skeleton-block h-8 w-24 rounded-lg" />
      </div>

      {/* Table rows placeholder */}
      <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card overflow-hidden">
        <div className="grid grid-cols-5 gap-3 px-4 py-3 border-b border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface">
          <div className="ct-skeleton-block h-3 w-10 rounded" />
          <div className="ct-skeleton-block h-3 w-24 rounded" />
          <div className="ct-skeleton-block h-3 w-14 rounded" />
          <div className="ct-skeleton-block h-3 w-14 rounded" />
          <div className="ct-skeleton-block h-3 w-16 rounded ml-auto" />
        </div>
        <div className="divide-y divide-paper-border dark:divide-graphite-border">
          {Array.from({ length: rows }).map((_, idx) => (
            <div key={idx} className="grid grid-cols-5 gap-3 px-4 py-3.5 items-center">
              <div className="ct-skeleton-block h-4 w-7 rounded" />
              <div className="ct-skeleton-block h-4 w-28 rounded" />
              <div className="ct-skeleton-block h-4 w-10 rounded" />
              <div className="ct-skeleton-block h-4 w-12 rounded" />
              <div className="ct-skeleton-block h-4 w-14 rounded ml-auto" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ProfileDrawerSkeleton() {
  return (
    <div
      data-testid="profile-drawer-skeleton"
      aria-busy="true"
      aria-label="Loading player profile and match history"
      className="space-y-5"
    >
      {/* Identity card placeholder */}
      <div className="flex items-center gap-3 pb-4 border-b border-paper-border dark:border-graphite-border">
        <div className="ct-skeleton-block h-11 w-11 rounded-full shrink-0" />
        <div className="space-y-1.5 flex-1">
          <div className="ct-skeleton-block h-4 w-36 rounded" />
          <div className="ct-skeleton-block h-3 w-24 rounded" />
        </div>
      </div>

      {/* 4-stat summary grid */}
      <div className="grid grid-cols-2 gap-3">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-3 space-y-2"
          >
            <div className="ct-skeleton-block h-3 w-16 rounded" />
            <div className="ct-skeleton-block h-6 w-14 rounded" />
          </div>
        ))}
      </div>

      {/* Recent gameplays list */}
      <div className="space-y-2">
        <div className="ct-skeleton-block h-3 w-28 rounded" />
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-paper-border dark:border-graphite-border p-3 flex items-center justify-between"
          >
            <div className="space-y-1.5">
              <div className="ct-skeleton-block h-4 w-24 rounded" />
              <div className="ct-skeleton-block h-3 w-32 rounded" />
            </div>
            <div className="ct-skeleton-block h-5 w-12 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
