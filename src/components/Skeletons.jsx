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
      {/* Clean GamePageHeader placeholder [icon + title/subtitle] */}
      <div className="flex items-center gap-2.5 pb-3 border-b border-paper-border dark:border-graphite-border">
        <div className="ct-skeleton-block h-9 w-9 shrink-0 rounded-xl" />
        <div className="space-y-1.5 flex-1">
          <div className="ct-skeleton-block h-5 w-36 rounded-lg" />
          <div className="ct-skeleton-block h-3.5 w-64 max-w-full rounded" />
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
    </div>
  );
}

export function GameLeaderboardSkeleton({ rows = 5 }) {
  return (
    <div
      data-testid="game-leaderboard-skeleton"
      aria-busy="true"
      aria-label="Loading game leaderboard"
      className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 sm:p-5 space-y-4 shadow-sm"
    >
      <div className="flex items-start sm:items-center justify-between gap-2">
        <div className="space-y-1.5 min-w-0">
          <div className="ct-skeleton-block h-5 w-44 max-w-full rounded" />
          <div className="ct-skeleton-block h-3.5 w-48 max-w-full rounded" />
        </div>
        <div className="ct-skeleton-block h-9 w-20 shrink-0 rounded-xl" />
      </div>

      <div
        data-testid="game-leaderboard-skeleton-spotlight"
        className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-2.5 sm:p-3 grid grid-cols-2 gap-2.5 w-full"
      >
        <div className="rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card dark:bg-graphite-card px-3 py-2.5 space-y-2">
          <div className="ct-skeleton-block h-3 w-16 rounded" />
          <div className="ct-skeleton-block h-5 sm:h-6 w-20 rounded" />
        </div>
        <div className="rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card dark:bg-graphite-card px-3 py-2.5 space-y-2">
          <div className="ct-skeleton-block h-3 w-16 rounded" />
          <div className="ct-skeleton-block h-5 sm:h-6 w-20 rounded" />
        </div>
      </div>

      <div className="rounded-xl border border-paper-border dark:border-graphite-border overflow-hidden">
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 sm:gap-3 px-2.5 sm:px-3.5 py-2.5 border-b border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface">
          <div className="ct-skeleton-block h-3 w-10 rounded" />
          <div className="ct-skeleton-block h-3 w-20 rounded" />
          <div className="hidden sm:block ct-skeleton-block h-3 w-12 rounded ml-auto" />
          <div className="ct-skeleton-block h-3 w-14 rounded ml-auto" />
        </div>
        <div className="divide-y divide-paper-border dark:divide-graphite-border">
          {Array.from({ length: rows }).map((_, idx) => (
            <div key={idx} className="grid grid-cols-3 sm:grid-cols-4 gap-2 sm:gap-3 px-2.5 sm:px-3.5 py-2.5 items-center">
              <div className="ct-skeleton-block h-4 w-7 rounded" />
              <div className="ct-skeleton-block h-4 w-24 sm:w-28 rounded" />
              <div className="hidden sm:block ct-skeleton-block h-4 w-8 rounded ml-auto" />
              <div className="ct-skeleton-block h-4 w-16 rounded ml-auto" />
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

export function HubPageSkeleton() {
  return (
    <div
      data-testid="hub-page-skeleton"
      aria-busy="true"
      aria-label="Loading Gaming Hub games"
      className="space-y-6"
    >
      {/* Header row + Mobile App-Launcher Tray (search + category pills + 12-icon grid) */}
      <div className="space-y-3.5 sm:space-y-4">
        <div className="flex items-baseline justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="ct-skeleton-block h-8 w-44 rounded-lg" />
            <div className="ct-skeleton-block h-4 w-64 max-w-full rounded" />
          </div>
          <div className="ct-skeleton-block h-6 w-16 shrink-0 rounded-full" />
        </div>

        <div className="rounded-3xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-3.5 sm:p-5 space-y-3.5 sm:space-y-4">
          <div className="space-y-2.5">
            <div className="ct-skeleton-block h-11 w-full rounded-2xl" />
            <div className="flex items-center gap-1.5 overflow-hidden">
              {['all', '3d', 'puzzle', 'zen', 'reflex'].map((tab) => (
                <div key={tab} className="ct-skeleton-block h-[34px] w-16 shrink-0 rounded-xl" />
              ))}
            </div>
          </div>

          <div
            data-testid="hub-skeleton-app-grid"
            className="grid grid-cols-3 min-[360px]:grid-cols-4 md:grid-cols-6 gap-x-2 gap-y-3.5 sm:gap-x-4 sm:gap-y-5 pt-1"
          >
            {Array.from({ length: 12 }).map((_, idx) => (
              <div key={idx} className="flex flex-col items-center space-y-1.5 py-1">
                <div className="ct-skeleton-block h-[60px] w-[60px] sm:h-[68px] sm:w-[68px] md:h-[72px] md:w-[72px] rounded-[18px] sm:rounded-[20px]" />
                <div className="ct-skeleton-block h-3 w-14 rounded" />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-paper-border dark:border-graphite-border pt-3">
            <div className="ct-skeleton-block h-3.5 w-24 rounded" />
            <div className="flex items-center gap-1.5">
              <div className="ct-skeleton-block h-8 w-16 rounded-xl" />
              <div className="ct-skeleton-block h-8 w-16 rounded-xl" />
            </div>
          </div>
        </div>
      </div>

      {/* Common questions accordion placeholder */}
      <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-5 space-y-3">
        <div className="ct-skeleton-block h-6 w-40 rounded-lg" />
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="ct-skeleton-block h-5 w-full rounded" />
        ))}
      </div>
    </div>
  );
}

export function MiniGameStageSkeleton({ cells = 16 }) {
  const safeCells = cells === 9 ? 9 : 16;
  const colsClass = safeCells === 9 ? 'grid-cols-3 max-w-[300px]' : 'grid-cols-4 max-w-[360px]';

  return (
    <div
      data-testid="mini-game-stage-skeleton"
      aria-busy="true"
      aria-label="Loading mini-game stage"
      className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 sm:p-6 space-y-5"
    >
      {/* Clean GamePageHeader placeholder [icon + title/subtitle] */}
      <div className="flex items-center gap-2.5 pb-3 border-b border-paper-border dark:border-graphite-border">
        <div className="ct-skeleton-block h-9 w-9 shrink-0 rounded-xl" />
        <div className="space-y-1.5 flex-1">
          <div className="ct-skeleton-block h-5 w-36 rounded-lg" />
          <div className="ct-skeleton-block h-3.5 w-60 max-w-full rounded" />
        </div>
      </div>

      {/* Centered board placeholder */}
      <div className="min-h-[300px] sm:min-h-[340px] flex items-center justify-center rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-4">
        <div className={`grid ${colsClass} gap-2.5 w-full`}>
          {Array.from({ length: safeCells }).map((_, idx) => (
            <div key={idx} className="ct-skeleton-block aspect-square rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ProfilePageSkeleton() {
  return (
    <div
      data-testid="profile-page-skeleton"
      aria-busy="true"
      aria-label="Loading player profile"
      className="space-y-5"
    >
      {/* 1. Standard Player Card Header + Level Progression */}
      <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative shrink-0 pb-1.5">
              <div className="ct-skeleton-block h-16 w-16 sm:h-20 sm:w-20 rounded-full" />
              <div className="ct-skeleton-block h-5 w-14 rounded-full mx-auto -mt-2" />
            </div>
            <div className="space-y-2 min-w-0">
              <div className="ct-skeleton-block h-7 w-48 max-w-full rounded-lg" />
              <div className="flex items-center gap-2">
                <div className="ct-skeleton-block h-5 w-24 rounded-full" />
                <div className="ct-skeleton-block h-5 w-20 rounded-full" />
              </div>
              <div className="ct-skeleton-block h-3.5 w-40 max-w-full rounded" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="ct-skeleton-block h-9 w-36 rounded-xl" />
            <div className="ct-skeleton-block h-9 w-28 rounded-xl" />
          </div>
        </div>
        <div className="rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/70 dark:bg-graphite-surface/70 p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <div className="ct-skeleton-block h-3.5 w-32 rounded" />
            <div className="ct-skeleton-block h-3.5 w-36 rounded" />
          </div>
          <div className="ct-skeleton-block h-2.5 w-full rounded-full" />
        </div>
      </div>

      {/* 2. 4-stat Career Overview grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 space-y-2"
          >
            <div className="ct-skeleton-block h-3.5 w-24 rounded" />
            <div className="ct-skeleton-block h-7 w-16 rounded" />
            <div className="ct-skeleton-block h-3 w-28 rounded" />
          </div>
        ))}
      </div>

      {/* 3. Achievements 6-badge shelf */}
      <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="ct-skeleton-block h-5 w-36 rounded" />
          <div className="ct-skeleton-block h-5 w-28 rounded-full" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface/60 dark:bg-graphite-surface/60 p-3.5 flex items-start gap-3"
            >
              <div className="ct-skeleton-block h-9 w-9 shrink-0 rounded-xl" />
              <div className="flex-1 space-y-1.5">
                <div className="ct-skeleton-block h-4 w-28 rounded" />
                <div className="ct-skeleton-block h-3 w-40 max-w-full rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Personal Bests section */}
      <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="ct-skeleton-block h-5 w-40 rounded" />
          <div className="ct-skeleton-block h-4 w-24 rounded" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="ct-skeleton-block h-4 w-28 rounded" />
                <div className="ct-skeleton-block h-5 w-14 rounded-full" />
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="ct-skeleton-block h-5 w-20 rounded" />
                <div className="ct-skeleton-block h-3 w-16 rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 5. Match History section */}
      <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-5 space-y-3">
        <div className="ct-skeleton-block h-5 w-36 rounded" />
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-4 py-3 flex items-center justify-between gap-3"
          >
            <div className="ct-skeleton-block h-4 w-36 rounded" />
            <div className="ct-skeleton-block h-4 w-24 rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function GlobalLeaderboardSkeleton({ rows = 8 }) {
  return (
    <div
      data-testid="global-leaderboard-skeleton"
      aria-busy="true"
      aria-label="Loading global leaderboard"
      className="space-y-6"
    >
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="ct-skeleton-block h-7 w-52 rounded-lg" />
          <div className="ct-skeleton-block h-4 w-64 max-w-full rounded" />
        </div>
        <div className="flex items-center gap-2">
          <div className="ct-skeleton-block h-9 w-24 rounded-xl" />
          <div className="ct-skeleton-block h-9 w-24 rounded-xl" />
        </div>
      </div>

      {/* Standing spotlight */}
      <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-3 space-y-2"
          >
            <div className="ct-skeleton-block h-3 w-16 rounded" />
            <div className="ct-skeleton-block h-5 w-20 rounded" />
          </div>
        ))}
      </div>

      {/* Top 50 rankings table */}
      <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card overflow-hidden">
        <div className="grid grid-cols-4 sm:grid-cols-5 gap-3 px-4 py-3 border-b border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface">
          <div className="ct-skeleton-block h-3 w-10 rounded" />
          <div className="ct-skeleton-block h-3 w-24 rounded" />
          <div className="hidden sm:block ct-skeleton-block h-3 w-16 rounded ml-auto" />
          <div className="ct-skeleton-block h-3 w-12 rounded ml-auto" />
          <div className="ct-skeleton-block h-3 w-14 rounded ml-auto" />
        </div>
        <div className="divide-y divide-paper-border dark:divide-graphite-border">
          {Array.from({ length: rows }).map((_, idx) => (
            <div key={idx} className="grid grid-cols-4 sm:grid-cols-5 gap-3 px-4 py-3 items-center">
              <div className="ct-skeleton-block h-4 w-8 rounded" />
              <div className="flex items-center gap-2">
                <div className="ct-skeleton-block h-7 w-7 rounded-full shrink-0" />
                <div className="ct-skeleton-block h-4 w-24 rounded" />
              </div>
              <div className="hidden sm:block ct-skeleton-block h-4 w-14 rounded ml-auto" />
              <div className="ct-skeleton-block h-4 w-10 rounded ml-auto" />
              <div className="ct-skeleton-block h-4 w-16 rounded ml-auto" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
