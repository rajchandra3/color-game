import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Flame,
  Play,
  Shuffle,
  Trophy,
  Zap,
} from 'lucide-react';
import { AdSlot } from '../components/AdSlot.jsx';
import { AppShell } from '../components/AppShell.jsx';
import {
  GAME_CATEGORIES,
  STUDY_BREAK_GAMES,
  filterGamesByCategory,
  formatGameBestBadge,
  pickRandomGame,
} from '../config/gamesCatalog.js';
import { HUB_FAQS } from '../config/seoMetadata.js';
import { useAuth } from '../hooks/useAuth.js';
import { AD_SLOTS } from '../services/adsManager.js';
import { trackEvent, trackUsageAction } from '../services/analytics.js';
import { playClickSound } from '../services/sound.js';
import { getLevelProgress, readStudyBreakProfile } from '../services/studyBreakProfile.js';

const CATEGORY_LABELS = {
  puzzle: 'Puzzle',
  zen: 'Zen',
  reflex: 'Reflex',
};

function GameArtwork({ gameId }) {
  if (gameId === 'stack-tower-3d') {
    const layers = [
      { y: 66, x: 46, w: 88, top: '#D97706', left: '#B45309', right: '#92400E' },
      { y: 52, x: 52, w: 76, top: '#E5954A', left: '#C2742F', right: '#9A5A20' },
      { y: 38, x: 58, w: 64, top: '#52B788', left: '#2D6A4F', right: '#1B4332' },
      { y: 20, x: 74, w: 58, top: '#F59E0B', left: '#D97706', right: '#B45309' },
    ];
    return (
      <svg viewBox="0 0 180 92" className="h-20 w-full" aria-hidden="true">
        <rect x="28" y="8" width="124" height="76" rx="10" fill="currentColor" opacity="0.05" />
        {layers.map((b, idx) => {
          const cx = b.x + b.w / 2;
          const half = b.w / 2;
          const y = b.y;
          return (
            <g key={idx}>
              <polygon
                points={`${cx},${y - 8} ${cx + half},${y} ${cx},${y + 8} ${cx - half},${y}`}
                fill={b.top}
              />
              <polygon
                points={`${cx - half},${y} ${cx},${y + 8} ${cx},${y + 18} ${cx - half},${y + 10}`}
                fill={b.left}
              />
              <polygon
                points={`${cx + half},${y} ${cx},${y + 8} ${cx},${y + 18} ${cx + half},${y + 10}`}
                fill={b.right}
              />
            </g>
          );
        })}
      </svg>
    );
  }

  if (gameId === 'marble-tilt-3d') {
    return (
      <svg viewBox="0 0 180 92" className="h-20 w-full" aria-hidden="true">
        <rect x="34" y="10" width="112" height="72" rx="10" fill="#E4DDD0" stroke="#B8894D" strokeWidth="2.5" />
        <rect x="52" y="20" width="8" height="36" rx="3" fill="#8A6538" />
        <rect x="78" y="34" width="44" height="8" rx="3" fill="#8A6538" />
        <rect x="92" y="54" width="8" height="22" rx="3" fill="#8A6538" />
        <circle cx="70" cy="64" r="6" fill="#1F2421" opacity="0.75" />
        <circle cx="126" cy="24" r="6.5" fill="#2D6A4F" />
        <polygon points="104,22 108,28 104,34 100,28" fill="#F59E0B" />
        <circle cx="44" cy="24" r="6.5" fill="#D97706" />
        <circle cx="42" cy="22" r="2" fill="#FDE68A" />
      </svg>
    );
  }

  if (gameId === 'cube-runner-3d') {
    return (
      <svg viewBox="0 0 180 92" className="h-20 w-full" aria-hidden="true">
        <polygon points="72,14 108,14 152,82 28,82" fill="#0D9488" opacity="0.14" />
        <line x1="84" y1="14" x2="68" y2="82" stroke="#0D9488" strokeWidth="1.2" opacity="0.35" />
        <line x1="96" y1="14" x2="112" y2="82" stroke="#0D9488" strokeWidth="1.2" opacity="0.35" />
        <rect x="104" y="34" width="14" height="16" rx="3" fill="#D97706" opacity="0.85" />
        <polygon points="68,36 73,43 68,50 63,43" fill="#F59E0B" />
        <polygon points="90,52 104,58 90,64 76,58" fill="#52B788" />
        <polygon points="76,58 90,64 90,77 76,71" fill="#2D6A4F" />
        <polygon points="104,58 90,64 90,77 104,71" fill="#1B4332" />
      </svg>
    );
  }

  if (gameId === 'color-tile') {
    return (
      <svg viewBox="0 0 180 92" className="h-20 w-full" aria-hidden="true">
        <circle cx="52" cy="34" r="18" fill="#E5484D" opacity="0.88" className="sb-orb-float-1" />
        <circle cx="90" cy="28" r="18" fill="#2F9E66" opacity="0.88" className="sb-orb-float-2" />
        <circle cx="128" cy="34" r="18" fill="#2563EB" opacity="0.88" className="sb-orb-float-3" />
        <rect x="34" y="58" width="24" height="20" rx="5" fill="#E5484D" />
        <rect x="64" y="58" width="24" height="20" rx="5" fill="#6D72F6" stroke="#F59E0B" strokeWidth="2" />
        <rect x="94" y="58" width="24" height="20" rx="5" fill="#2F9E66" />
        <rect x="124" y="58" width="24" height="20" rx="5" fill="#2563EB" />
      </svg>
    );
  }

  if (gameId === 'block-fit') {
    const blocks = [
      [1, 1, 0, 2],
      [1, 0, 0, 2],
      [3, 3, 3, 3],
      [0, 4, 4, 0],
    ];
    const palette = {
      0: 'rgba(128,128,128,0.14)',
      1: '#0D9488',
      2: '#2563EB',
      3: '#F59E0B',
      4: '#2F9E66',
    };
    return (
      <svg viewBox="0 0 180 92" className="h-20 w-full" aria-hidden="true">
        <rect x="44" y="4" width="92" height="84" rx="10" fill="currentColor" opacity="0.06" />
        <rect x="49" y="46" width="82" height="18" rx="4" fill="#F59E0B" opacity="0.18" />
        {blocks.map((row, r) =>
          row.map((cell, c) => (
            <rect
              key={`${r}-${c}`}
              x={51 + c * 20}
              y={8 + r * 19}
              width="17"
              height="16"
              rx="4"
              fill={palette[cell]}
            />
          ))
        )}
      </svg>
    );
  }

  if (gameId === 'word-sprint') {
    const rows = [
      [
        { ch: 'F', fill: '#E4DDD0', ink: '#1F2421' },
        { ch: 'O', fill: '#F59E0B', ink: '#FFFFFF' },
        { ch: 'C', fill: '#E4DDD0', ink: '#1F2421' },
        { ch: 'U', fill: '#2D6A4F', ink: '#FFFFFF' },
        { ch: 'S', fill: '#E4DDD0', ink: '#1F2421' },
      ],
      [
        { ch: 'B', fill: '#2D6A4F', ink: '#FFFFFF' },
        { ch: 'R', fill: '#2D6A4F', ink: '#FFFFFF' },
        { ch: 'E', fill: '#2D6A4F', ink: '#FFFFFF' },
        { ch: 'A', fill: '#2D6A4F', ink: '#FFFFFF' },
        { ch: 'K', fill: '#2D6A4F', ink: '#FFFFFF' },
      ],
    ];
    return (
      <svg viewBox="0 0 180 92" className="h-20 w-full" aria-hidden="true">
        {rows.map((row, r) =>
          row.map((cell, c) => (
            <g key={`${r}-${c}`}>
              <rect
                x={30 + c * 25}
                y={16 + r * 30}
                width="21"
                height="24"
                rx="5"
                fill={cell.fill}
              />
              <text
                x={40.5 + c * 25}
                y={32 + r * 30}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="600"
                fontFamily="monospace"
                fill={cell.ink}
              >
                {cell.ch}
              </text>
            </g>
          ))
        )}
      </svg>
    );
  }

  if (gameId === 'snake-zen') {
    const segs = [
      { x: 42, y: 58, fill: '#16A34A', op: 0.72 },
      { x: 58, y: 58, fill: '#16A34A', op: 0.8 },
      { x: 74, y: 58, fill: '#16A34A', op: 0.86 },
      { x: 74, y: 42, fill: '#16A34A', op: 0.92 },
      { x: 90, y: 42, fill: '#16A34A', op: 0.96 },
      { x: 106, y: 42, fill: '#22C55E', op: 1 },
    ];
    return (
      <svg viewBox="0 0 180 92" className="h-20 w-full" aria-hidden="true">
        <rect x="26" y="10" width="128" height="72" rx="10" fill="currentColor" opacity="0.06" />
        {segs.map((s, idx) => (
          <rect
            key={idx}
            x={s.x}
            y={s.y}
            width="14"
            height="14"
            rx="4.5"
            fill={s.fill}
            opacity={s.op}
          />
        ))}
        <circle cx="116" cy="46" r="1.6" fill="#FFFFFF" />
        <circle cx="116" cy="52" r="1.6" fill="#FFFFFF" />
        <circle cx="136" cy="49" r="6" fill="#E5484D" />
        <circle cx="136" cy="24" r="4.5" fill="#F59E0B" />
      </svg>
    );
  }

  if (gameId === '2048') {
    const tiles = [
      { x: 46, y: 10, fill: '#E4DDD0', text: '2', textColor: '#1F2421' },
      { x: 70, y: 10, fill: '#FDE68A', text: '4', textColor: '#78350F' },
      { x: 94, y: 10, fill: '#F59E0B', text: '8', textColor: '#FFFFFF' },
      { x: 118, y: 10, fill: '#EA580C', text: '16', textColor: '#FFFFFF' },
      { x: 46, y: 34, fill: '#FDE68A', text: '4', textColor: '#78350F' },
      { x: 70, y: 34, fill: '#F59E0B', text: '8', textColor: '#FFFFFF' },
      { x: 94, y: 34, fill: '#E5484D', text: '32', textColor: '#FFFFFF' },
      { x: 118, y: 34, fill: '#D97706', text: '64', textColor: '#FFFFFF' },
      { x: 46, y: 58, fill: '#E4DDD0', text: '2', textColor: '#1F2421' },
      { x: 70, y: 58, fill: '#FDE68A', text: '4', textColor: '#78350F' },
      { x: 94, y: 58, fill: '#F59E0B', text: '16', textColor: '#FFFFFF' },
      { x: 118, y: 58, fill: '#B45309', text: '128', textColor: '#FFFFFF' },
    ];
    return (
      <svg viewBox="0 0 180 92" className="h-20 w-full" aria-hidden="true">
        <rect x="40" y="4" width="104" height="84" rx="10" fill="currentColor" opacity="0.08" />
        {tiles.map((t, i) => (
          <g key={i}>
            <rect x={t.x} y={t.y} width="20" height="20" rx="4" fill={t.fill} />
            <text
              x={t.x + 10}
              y={t.y + 13}
              textAnchor="middle"
              fontSize="7.5"
              fontWeight="600"
              fontFamily="monospace"
              fill={t.textColor}
            >
              {t.text}
            </text>
          </g>
        ))}
      </svg>
    );
  }

  if (gameId === 'memory-pulse') {
    const pads = [
      { cx: 64, cy: 22, active: false, color: '#2F9E66' },
      { cx: 90, cy: 22, active: true, color: '#2F9E66' },
      { cx: 116, cy: 22, active: false, color: '#2563EB' },
      { cx: 64, cy: 46, active: true, color: '#F59E0B' },
      { cx: 90, cy: 46, active: false, color: '#2F9E66' },
      { cx: 116, cy: 46, active: true, color: '#2F9E66' },
      { cx: 64, cy: 70, active: false, color: '#2563EB' },
      { cx: 90, cy: 70, active: false, color: '#E5484D' },
      { cx: 116, cy: 70, active: false, color: '#2F9E66' },
    ];
    return (
      <svg viewBox="0 0 180 92" className="h-20 w-full" aria-hidden="true">
        <circle cx="90" cy="46" r="38" fill="none" stroke="#2F9E66" strokeWidth="1.5" opacity="0.25" />
        {pads.map((p, idx) => (
          <rect
            key={idx}
            x={p.cx - 9}
            y={p.cy - 9}
            width="18"
            height="18"
            rx="5"
            fill={p.color}
            opacity={p.active ? 0.95 : 0.28}
          />
        ))}
      </svg>
    );
  }

  if (gameId === 'tile-match') {
    return (
      <svg viewBox="0 0 180 92" className="h-20 w-full" aria-hidden="true">
        <rect x="34" y="14" width="32" height="64" rx="7" fill="#2563EB" opacity="0.16" stroke="#2563EB" strokeWidth="2" />
        <polygon points="50,34 60,46 50,58 40,46" fill="#2563EB" />
        <rect x="74" y="14" width="32" height="64" rx="7" fill="#2563EB" opacity="0.92" />
        <circle cx="90" cy="46" r="7" fill="#FFFFFF" opacity="0.85" />
        <rect x="114" y="14" width="32" height="64" rx="7" fill="#2563EB" opacity="0.16" stroke="#2563EB" strokeWidth="2" />
        <polygon points="130,34 140,46 130,58 120,46" fill="#2563EB" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 180 92" className="h-20 w-full" aria-hidden="true">
      <circle cx="90" cy="46" r="36" fill="none" stroke="#2D6A4F" strokeWidth="2" opacity="0.25" />
      <circle cx="90" cy="46" r="24" fill="none" stroke="#2D6A4F" strokeWidth="2.5" opacity="0.55" />
      <circle cx="90" cy="46" r="12" fill="#2D6A4F" />
      <circle cx="90" cy="46" r="4" fill="#FFFFFF" />
    </svg>
  );
}

export function HubPage({ onLaunchGame } = {}) {
  const auth = useAuth();
  const [profile, setProfile] = useState(() => readStudyBreakProfile());
  const [activeCategory, setActiveCategory] = useState('all');

  useEffect(() => {
    const syncProfile = () => {
      setProfile(readStudyBreakProfile());
    };
    window.addEventListener('sb-profile-change', syncProfile);
    window.addEventListener('storage', syncProfile);
    return () => {
      window.removeEventListener('sb-profile-change', syncProfile);
      window.removeEventListener('storage', syncProfile);
    };
  }, []);

  const levelProgress = useMemo(() => getLevelProgress(profile.xp), [profile.xp]);
  const filteredGames = useMemo(
    () => filterGamesByCategory(activeCategory),
    [activeCategory]
  );

  const handleLaunchGame = (game, source) => {
    playClickSound();
    trackEvent('hub_game_selected', {
      game_id: game.id,
      source,
      category: game.category,
    });
  };

  const handleSurpriseMe = () => {
    const picked = pickRandomGame();
    playClickSound();
    trackEvent('hub_game_selected', {
      game_id: picked.id,
      source: 'surprise_me',
      category: picked.category,
    });
    if (typeof onLaunchGame === 'function') {
      onLaunchGame(picked);
      return;
    }
    try {
      window.location.assign(picked.href);
    } catch {
      window.location.href = picked.href;
    }
  };

  return (
    <AppShell
      routeKey="hub"
      contentGroup="study_break_hub"
      showVaultRail={false}
      auth={auth}
      localSessionStats={{ score: profile.xp, streak: profile.dailyStreak }}
    >
      <div className="space-y-6">
        {/* Top Welcome Strip */}
        <section
          data-testid="hub-welcome-strip"
          className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 sm:p-6 shadow-sm"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-[var(--ink-primary)]">
                Study Break
              </h1>
              <p className="max-w-xl text-xs sm:text-sm text-[var(--ink-muted)]">
                Take five between chapters. Eleven quiet browser games — four in 3D — with zero accounts.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Daily Break Streak */}
              <div
                data-testid="hub-streak-badge"
                className="flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2"
              >
                <Flame className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                <div className="leading-tight">
                  <div className="font-mono text-xs font-medium tabular-nums text-[var(--ink-primary)]">
                    {profile.dailyStreak}d Streak
                  </div>
                  <div className="text-[10px] text-[var(--ink-muted)]">
                    {profile.gamesPlayedToday} today
                  </div>
                </div>
              </div>

              {/* Level / XP bar */}
              <div
                data-testid="hub-level-progress"
                className="min-w-[156px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-medium">
                  <span className="inline-flex items-center gap-1 text-[var(--ink-primary)]">
                    <Zap className="h-3 w-3 text-[var(--accent-primary)]" aria-hidden="true" />
                    Lv {levelProgress.level}
                  </span>
                  <span className="font-mono text-[10px] tabular-nums text-[var(--ink-muted)]">
                    {levelProgress.currentLevelXp}/{levelProgress.nextLevelXp} XP
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-hairline)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent-primary)] transition-[width] duration-300"
                    style={{ width: `${levelProgress.pct}%` }}
                  />
                </div>
              </div>

              {/* Surprise Me Launcher */}
              <button
                type="button"
                onClick={handleSurpriseMe}
                data-testid="surprise-me-btn"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:opacity-90 transition-opacity"
              >
                <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Surprise me</span>
              </button>
            </div>
          </div>
        </section>

        {/* Equal-Weight 8-Game Arcade Grid */}
        <section data-testid="hub-arcade-grid" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-medium tracking-tight text-[var(--ink-primary)]">
                Eleven quiet games
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Pick a puzzle, zen, or reflex break that fits your study window.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Filter games by category"
              className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-1"
            >
              {GAME_CATEGORIES.map((cat) => {
                const active = activeCategory === cat.key;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`category-tab-${cat.key}`}
                    onClick={() => {
                      playClickSound();
                      setActiveCategory(cat.key);
                      trackUsageAction('hub_category_filtered', { category: cat.key });
                    }}
                    className={`inline-flex min-h-[36px] items-center rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredGames.map((game, idx) => {
              const bestText = formatGameBestBadge(game, profile.bestScores?.[game.id]);
              return (
                <article
                  key={game.id}
                  data-testid={`game-card-${game.id}`}
                  style={{ animationDelay: `${idx * 45}ms` }}
                  className="sb-card-enter sb-card-hover flex flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 shadow-sm transition-colors hover:border-[var(--ink-muted)]/40"
                >
                  <div className="space-y-3">
                    <div
                      className={`rounded-xl border border-[var(--border-hairline)] p-3 ${
                        game.id === 'color-tile'
                          ? 'bg-[#f7f7f7] dark:bg-[#161616]'
                          : 'bg-[var(--bg-surface)]'
                      }`}
                    >
                      <GameArtwork gameId={game.id} />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {game.is3D && (
                          <span
                            data-testid={`game-3d-badge-${game.id}`}
                            className="rounded-full border border-[#2D6A4F]/35 bg-[#2D6A4F]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[#2D6A4F] dark:border-[#52B788]/35 dark:bg-[#52B788]/15 dark:text-[#52B788]"
                          >
                            3D
                          </span>
                        )}
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                          style={{
                            backgroundColor: `${game.accent}1A`,
                            color: game.accent,
                          }}
                        >
                          {CATEGORY_LABELS[game.category] || game.category}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-muted)]">
                          <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                          {game.duration}
                        </span>
                      </div>

                      <span
                        data-testid={`game-best-${game.id}`}
                        className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[var(--ink-primary)]"
                      >
                        <Trophy className="h-2.5 w-2.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                        {bestText}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h3 className="font-display text-base font-medium text-[var(--ink-primary)]">
                        {game.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                        {game.description}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
                    {Array.isArray(game.quickLinks) && game.quickLinks.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {game.quickLinks.map((ql) => (
                          <a
                            key={ql.href}
                            href={ql.href}
                            onClick={() =>
                              handleLaunchGame(game, `card_quick_${ql.label.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`)
                            }
                            className="inline-flex min-h-[36px] items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-primary)] hover:border-[var(--ink-muted)]/50 transition-colors"
                          >
                            {ql.label}
                          </a>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[11px] font-medium text-[var(--ink-muted)]">
                        {game.subtitle}
                      </span>
                    )}

                    <a
                      href={game.href}
                      data-testid={`play-game-${game.id}`}
                      onClick={() => handleLaunchGame(game, 'arcade_grid')}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-ink)] hover:opacity-90 transition-opacity"
                    >
                      <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                      <span>Play</span>
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Policy-Safe Mid-Hub Horizontal Google AdSense Slot */}
        <div className="my-6 py-4 border-y border-[var(--border-hairline)]">
          <AdSlot
            testId="hub-mid-ad"
            location="hub-mid-horizontal"
            load="eager"
            slot={AD_SLOTS.horizontal}
            format="horizontal"
            variant="horizontal"
            title="Hub Mid-Page Banner"
            sizeLabel="728×90 / 320×100"
          />
        </div>

        {/* Common Questions (AEO / Visible FAQ matching FAQPage JSON-LD) */}
        <section
          data-testid="hub-faq-section"
          aria-labelledby="hub-faq-heading"
          className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 sm:p-6 space-y-4"
        >
          <div className="space-y-1">
            <h2
              id="hub-faq-heading"
              className="font-display text-lg sm:text-xl font-medium tracking-tight text-[var(--ink-primary)]"
            >
              Common questions
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Quick answers on how Study Break works, saving scores, and offline play.
            </p>
          </div>

          <div className="divide-y divide-[var(--border-hairline)]">
            {HUB_FAQS.map((faq, idx) => (
              <details
                key={faq.question}
                open={idx === 0}
                className="group py-3 first:pt-1 last:pb-1"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-[var(--ink-primary)]">
                  <span>{faq.question}</span>
                  <span
                    aria-hidden="true"
                    className="font-mono text-xs text-[var(--ink-muted)] transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[var(--ink-muted)]">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
