import React from 'react';

export function StudioStageSkeleton({ tileCount = 4 }) {
  const safeCount = tileCount === 2 ? 2 : tileCount === 6 ? 6 : 4;

  return (
    <div
      data-testid="studio-stage-skeleton"
      aria-busy="true"
      aria-label="Loading color studio stage"
      className="gh-card p-4 sm:p-6 space-y-4"
    >
      {/* Game Identity Header placeholder [< All Games + rounded square icon + title/meta/badge] */}
      <div className="space-y-3 pb-3 border-b border-[var(--gh-border)]">
        <div className="ct-skeleton-block h-4 w-20 rounded-full" />
        <div className="flex items-start gap-3">
          <div className="ct-skeleton-block h-14 w-14 sm:h-16 sm:w-16 shrink-0 rounded-[16px]" />
          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div className="ct-skeleton-block h-6 w-40 rounded-lg" />
              <div className="ct-skeleton-block h-6 w-16 rounded-full shrink-0" />
            </div>
            <div className="ct-skeleton-block h-3.5 w-32 rounded" />
            <div className="ct-skeleton-block h-3.5 w-64 max-w-full rounded" />
          </div>
        </div>
      </div>

      {/* Overflow-proof 3-col 5-segment clue strip */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {['R', 'G', 'B'].map((ch) => (
          <div
            key={ch}
            className="rounded-2xl border-[1.5px] border-[var(--gh-border)] bg-[var(--gh-surface-alt)] px-2.5 py-2 sm:px-3 space-y-2"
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

      {/* Strictly neutral achromatic #f7f7f7 / #161616 WebGL / 2D studio placeholder */}
      <div className="h-[240px] sm:h-[360px] w-full rounded-[20px] border-[1.5px] border-[var(--gh-border)] bg-[#f7f7f7] dark:bg-[#161616] flex flex-col items-center justify-center gap-5 p-4">
        <div className="grid grid-cols-3 gap-8">
          {['R', 'G', 'B'].map((ch) => (
            <div key={ch} className="ct-skeleton-block h-11 w-11 rounded-full" />
          ))}
        </div>
        <div className="ct-skeleton-block h-10 w-36 rounded-full" />
      </div>

      {/* Keycap tile selection strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
        {Array.from({ length: safeCount }).map((_, idx) => (
          <div key={idx} className="ct-skeleton-block min-h-[48px] rounded-2xl" />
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
      className="space-y-4"
    >
      {/* Two prominent tactile Personal Performance summary cards (Your Best + Your Rank) */}
      <div
        data-testid="game-leaderboard-skeleton-spotlight"
        className="grid grid-cols-2 gap-3 w-full"
      >
        <div className="gh-card px-3.5 py-3 flex items-center gap-2.5">
          <div className="ct-skeleton-block h-9 w-9 shrink-0 rounded-xl" />
          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="ct-skeleton-block h-3 w-16 rounded" />
            <div className="ct-skeleton-block h-5 sm:h-6 w-24 max-w-full rounded" />
          </div>
        </div>
        <div className="gh-card px-3.5 py-3 flex items-center gap-2.5">
          <div className="ct-skeleton-block h-9 w-9 shrink-0 rounded-xl" />
          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="ct-skeleton-block h-3 w-16 rounded" />
            <div className="ct-skeleton-block h-5 sm:h-6 w-20 max-w-full rounded" />
          </div>
        </div>
      </div>

      {/* Leaderboard Card */}
      <div className="gh-card p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="ct-skeleton-block h-5 w-5 rounded-md shrink-0" />
            <div className="ct-skeleton-block h-5 w-32 rounded-lg" />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="ct-skeleton-block h-8 w-16 rounded-full" />
            <div className="ct-skeleton-block h-8 w-20 rounded-full" />
          </div>
        </div>

        <div className="rounded-2xl border-[1.5px] border-[var(--gh-border)] overflow-hidden">
          <div className="divide-y divide-[var(--gh-border)]">
            {Array.from({ length: rows }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-3 px-3.5 py-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="ct-skeleton-block h-5 w-8 rounded-full shrink-0" />
                  <div className="ct-skeleton-block h-4 w-28 sm:w-32 rounded" />
                  <div className="ct-skeleton-block h-4 w-9 rounded-full shrink-0" />
                </div>
                <div className="ct-skeleton-block h-4 w-16 rounded shrink-0" />
              </div>
            ))}
          </div>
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
      <div className="flex items-center gap-3 pb-4 border-b border-[var(--gh-border)]">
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
            className="rounded-2xl border-[1.5px] border-[var(--gh-border)] bg-[var(--gh-surface-alt)] p-3 space-y-2"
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
            className="rounded-2xl border-[1.5px] border-[var(--gh-border)] p-3 flex items-center justify-between"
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
      aria-label="Loading Two Minutes Break games"
      className="space-y-6 sm:space-y-8 pt-1 sm:pt-2"
    >
      {/* Compact Playful Hero Banner Skeleton */}
      <div className="rounded-[22px] border-[1.5px] border-[var(--gh-border)] bg-[var(--gh-surface-alt)] p-4 sm:p-6 flex items-center justify-between gap-4">
        <div className="space-y-2.5 flex-1 min-w-0">
          <div className="ct-skeleton-block h-5 w-32 rounded-full" />
          <div className="space-y-1.5">
            <div className="ct-skeleton-block h-7 sm:h-9 w-48 max-w-full rounded-lg" />
            <div className="ct-skeleton-block h-7 sm:h-9 w-40 max-w-full rounded-lg" />
          </div>
          <div className="ct-skeleton-block h-3.5 w-56 max-w-full rounded" />
        </div>
        <div className="ct-skeleton-block h-24 w-28 sm:h-28 sm:w-36 shrink-0 rounded-2xl" />
      </div>

      {/* Search + Category Pills with Counts */}
      <div className="space-y-3.5">
        <div className="ct-skeleton-block h-11 sm:h-12 w-full rounded-2xl" />
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-hidden">
          {['all', '3d', 'puzzle', 'zen', 'reflex'].map((tab) => (
            <div key={tab} className="ct-skeleton-block h-8 sm:h-9 w-16 sm:w-[72px] shrink-0 rounded-full" />
          ))}
        </div>
      </div>

      {/* Game of the Day + Recently Played Side-by-Side Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-5 items-start">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="ct-skeleton-block h-5 w-5 rounded-full" />
            <div className="ct-skeleton-block h-5 w-36 rounded-lg" />
          </div>
          <div className="gh-card p-3.5 sm:p-4 flex items-center gap-3.5 sm:gap-4">
            <div className="ct-skeleton-block h-24 w-24 sm:h-28 sm:w-32 shrink-0 rounded-[18px]" />
            <div className="space-y-2 flex-1 min-w-0">
              <div className="ct-skeleton-block h-2.5 w-28 rounded" />
              <div className="ct-skeleton-block h-6 w-40 max-w-full rounded-lg" />
              <div className="ct-skeleton-block h-3.5 w-full max-w-xs rounded" />
              <div className="ct-skeleton-block h-9 w-28 rounded-full" />
            </div>
          </div>
        </div>
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="ct-skeleton-block h-5 w-36 rounded-lg" />
            <div className="ct-skeleton-block h-3.5 w-14 rounded" />
          </div>
          <div className="space-y-2.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="gh-card p-2 sm:p-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="ct-skeleton-block h-11 w-11 rounded-xl" />
                  <div className="space-y-1">
                    <div className="ct-skeleton-block h-4 w-28 rounded" />
                    <div className="ct-skeleton-block h-2.5 w-24 rounded" />
                  </div>
                </div>
                <div className="ct-skeleton-block h-8 w-8 rounded-full" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Mood Quick-Pick Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="rounded-2xl border border-[var(--gh-border)] bg-[var(--gh-surface-alt)] p-3.5 flex items-center gap-3">
            <div className="ct-skeleton-block h-10 w-10 rounded-xl shrink-0" />
            <div className="space-y-1.5 flex-1">
              <div className="ct-skeleton-block h-4 w-28 rounded" />
              <div className="ct-skeleton-block h-3 w-20 rounded" />
            </div>
          </div>
        ))}
      </div>

      {/* Explore All Games 3-col mobile / 4-col tablet / 5-col desktop Grid Skeleton */}
      <div className="space-y-3.5">
        <div className="flex items-center gap-2">
          <div className="ct-skeleton-block h-5 w-5 rounded-md" />
          <div className="ct-skeleton-block h-5 w-40 rounded-lg" />
        </div>
        <div
          data-testid="hub-skeleton-app-grid"
          className="grid grid-cols-3 sm:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4 lg:gap-5"
        >
          {Array.from({ length: 12 }).map((_, idx) => (
            <div key={idx} className="flex flex-col items-center p-1">
              <div className="ct-skeleton-block aspect-square w-full rounded-[18px] sm:rounded-[20px]" />
              <div className="ct-skeleton-block mt-2 h-3.5 w-20 max-w-full rounded" />
              <div className="ct-skeleton-block mt-1 h-2.5 w-14 rounded" />
            </div>
          ))}
        </div>
      </div>

      {/* Common questions card skeleton */}
      <div className="gh-card p-5 sm:p-6 space-y-3">
        <div className="ct-skeleton-block h-5 w-36 rounded-lg" />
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
      className="gh-card p-4 sm:p-6 space-y-5"
    >
      {/* Game Identity Header placeholder [< All Games + rounded square icon + title/meta/badge] */}
      <div className="space-y-3 pb-3 border-b border-[var(--gh-border)]">
        <div className="ct-skeleton-block h-4 w-20 rounded-full" />
        <div className="flex items-start gap-3">
          <div className="ct-skeleton-block h-14 w-14 sm:h-16 sm:w-16 shrink-0 rounded-[16px]" />
          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div className="ct-skeleton-block h-6 w-40 rounded-lg" />
              <div className="ct-skeleton-block h-6 w-16 rounded-full shrink-0" />
            </div>
            <div className="ct-skeleton-block h-3.5 w-32 rounded" />
            <div className="ct-skeleton-block h-3.5 w-60 max-w-full rounded" />
          </div>
        </div>
      </div>

      {/* Centered launch arena preview placeholder */}
      <div className="min-h-[260px] sm:min-h-[340px] flex flex-col items-center justify-center gap-5 rounded-[20px] border-[1.5px] border-[var(--gh-border)] bg-[var(--gh-surface-alt)] p-4">
        <div className={`grid ${colsClass} gap-2.5 w-full opacity-75`}>
          {Array.from({ length: safeCells }).map((_, idx) => (
            <div key={idx} className="ct-skeleton-block aspect-square rounded-xl" />
          ))}
        </div>
        <div className="ct-skeleton-block h-11 w-40 rounded-full" />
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
      <div className="gh-card p-5 sm:p-6 space-y-5">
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
            <div className="ct-skeleton-block h-9 w-36 rounded-full" />
            <div className="ct-skeleton-block h-9 w-28 rounded-full" />
          </div>
        </div>
        <div className="rounded-2xl border-[1.5px] border-[var(--gh-border)] bg-[var(--gh-surface-alt)] p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <div className="ct-skeleton-block h-3.5 w-32 rounded" />
            <div className="ct-skeleton-block h-3.5 w-36 rounded" />
          </div>
          <div className="ct-skeleton-block h-2.5 w-full rounded-full" />
        </div>
      </div>

      {/* 2. 5-stat Career Overview grid */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div key={idx} className={`gh-card p-3.5 sm:p-4 space-y-2 ${idx === 4 ? 'col-span-2 sm:col-span-1' : ''}`}>
            <div className="ct-skeleton-block h-3.5 w-20 rounded" />
            <div className="ct-skeleton-block h-7 w-14 rounded" />
            <div className="ct-skeleton-block h-3 w-24 max-w-full rounded" />
          </div>
        ))}
      </div>

      {/* Section filter tabs skeleton */}
      <div className="flex items-center gap-2 overflow-hidden">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="ct-skeleton-block h-8 w-24 shrink-0 rounded-full" />
        ))}
      </div>

      {/* 3. Achievements + Your Tier spotlight */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.65fr_1fr] gap-4">
        <div className="gh-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="ct-skeleton-block h-5 w-36 rounded" />
            <div className="ct-skeleton-block h-5 w-28 rounded-full" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-[var(--gh-border)] bg-[var(--gh-surface-alt)] p-3.5 flex items-start gap-3"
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
        <div className="gh-card p-5 flex flex-col items-center justify-center gap-3">
          <div className="ct-skeleton-block h-14 w-14 rounded-2xl" />
          <div className="ct-skeleton-block h-3.5 w-20 rounded" />
          <div className="ct-skeleton-block h-6 w-32 rounded" />
        </div>
      </div>

      {/* 4 & 5. Personal Bests + Match History 2-col split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="gh-card p-5 space-y-3">
          <div className="ct-skeleton-block h-5 w-40 rounded" />
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="rounded-2xl border border-[var(--gh-border)] bg-[var(--gh-surface-alt)] p-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="ct-skeleton-block h-9 w-9 rounded-xl" />
                <div className="ct-skeleton-block h-4 w-28 rounded" />
              </div>
              <div className="ct-skeleton-block h-4 w-16 rounded" />
            </div>
          ))}
        </div>
        <div className="gh-card p-5 space-y-3">
          <div className="ct-skeleton-block h-5 w-36 rounded" />
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="rounded-2xl border border-[var(--gh-border)] bg-[var(--gh-surface-alt)] p-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="ct-skeleton-block h-9 w-9 rounded-xl" />
                <div className="ct-skeleton-block h-4 w-28 rounded" />
              </div>
              <div className="ct-skeleton-block h-4 w-16 rounded" />
            </div>
          ))}
        </div>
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
      {/* Sky-Cloud Trophy Hero Banner Skeleton */}
      <div className="rounded-[22px] border border-[var(--gh-border)] bg-[var(--gh-surface-alt)] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="ct-skeleton-block h-14 w-14 rounded-2xl shrink-0" />
          <div className="space-y-2">
            <div className="ct-skeleton-block h-7 w-52 rounded-lg" />
            <div className="ct-skeleton-block h-4 w-64 max-w-full rounded" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="ct-skeleton-block h-9 w-24 rounded-full" />
          <div className="ct-skeleton-block h-9 w-24 rounded-full" />
        </div>
      </div>

      {/* 2-col desktop split: Standing card + Table */}
      <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-5 items-start">
        <div className="gh-card p-4 sm:p-5 space-y-3">
          <div className="ct-skeleton-block h-4 w-24 rounded" />
          <div className="flex items-center gap-3">
            <div className="ct-skeleton-block h-12 w-12 rounded-full shrink-0" />
            <div className="space-y-1.5 flex-1">
              <div className="ct-skeleton-block h-4 w-28 rounded" />
              <div className="ct-skeleton-block h-4 w-20 rounded-full" />
            </div>
          </div>
          <div className="ct-skeleton-block h-16 w-full rounded-2xl" />
          <div className="ct-skeleton-block h-9 w-full rounded-full" />
        </div>

        <div className="gh-card overflow-hidden">
          <div className="grid grid-cols-4 sm:grid-cols-5 gap-3 px-4 py-3 border-b border-[var(--gh-border)] bg-[var(--gh-surface-alt)]">
            <div className="ct-skeleton-block h-3 w-10 rounded" />
            <div className="ct-skeleton-block h-3 w-24 rounded" />
            <div className="hidden sm:block ct-skeleton-block h-3 w-16 rounded ml-auto" />
            <div className="ct-skeleton-block h-3 w-12 rounded ml-auto" />
            <div className="ct-skeleton-block h-3 w-14 rounded ml-auto" />
          </div>
          <div className="divide-y divide-[var(--gh-border)]">
            {Array.from({ length: rows }).map((_, idx) => (
              <div key={idx} className="grid grid-cols-4 sm:grid-cols-5 gap-3 px-4 py-3 items-center">
                <div className="ct-skeleton-block h-6 w-10 rounded-full" />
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
    </div>
  );
}
