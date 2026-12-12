import React from 'react';

export function StudioStageSkeleton({ tileCount = 4 }) {
  const safeCount = tileCount === 2 ? 2 : tileCount === 6 ? 6 : 4;
  const gridCols = safeCount === 6 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2';

  return (
    <div
      data-testid="studio-stage-skeleton"
      aria-busy="true"
      aria-label="Loading color studio stage"
      className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 sm:p-6"
    >
      {/* Clue header bar matching live studio */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-paper-border dark:border-graphite-border">
        <div className="space-y-1.5">
          <div className="ct-skeleton-block h-3 w-24 rounded" />
          <div className="ct-skeleton-block h-6 w-44 rounded-md" />
        </div>
        <div className="flex items-center gap-2">
          <div className="ct-skeleton-block h-8 w-20 rounded-full" />
          <div className="ct-skeleton-block h-8 w-20 rounded-full" />
          <div className="ct-skeleton-block h-8 w-20 rounded-full" />
        </div>
      </div>

      {/* 3D Chromatic Orbs + Mystery Crystal stage placeholder */}
      <div className="mt-4 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-4 sm:p-5">
        <div className="flex flex-col items-center gap-3 py-2">
          <div className="grid grid-cols-3 gap-6 max-w-xs mx-auto">
            {['R', 'G', 'B'].map((ch) => (
              <div key={ch} className="flex flex-col items-center gap-2">
                <div className="ct-skeleton-block h-11 w-11 rounded-full" />
                <div className="ct-skeleton-block h-3.5 w-14 rounded-full" />
              </div>
            ))}
          </div>
          <div className="ct-skeleton-block h-8 w-8 rotate-45 rounded-md" />
        </div>

        {/* Tile grid matching 2 / 4 / 6 layout */}
        <div className={`mt-5 grid ${gridCols} gap-3 sm:gap-4`}>
          {Array.from({ length: safeCount }).map((_, idx) => (
            <div
              key={idx}
              className="ct-skeleton-block h-28 sm:h-32 rounded-xl"
            />
          ))}
        </div>
      </div>

      {/* Bottom controls placeholder */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="ct-skeleton-block h-9 w-28 rounded-lg" />
        <div className="flex items-center gap-2">
          <div className="ct-skeleton-block h-9 w-24 rounded-lg" />
          <div className="ct-skeleton-block h-9 w-28 rounded-lg" />
        </div>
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
