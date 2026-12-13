import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Flame,
  Play,
  Shuffle,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import {
  GAME_CATEGORIES,
  STUDY_BREAK_GAMES,
  filterGamesByCategory,
  formatGameBestBadge,
  getGameById,
  pickRandomGame,
} from '../config/gamesCatalog.js';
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

function HeroColorTileArtwork() {
  return (
    <div
      aria-hidden="true"
      className="relative flex h-44 sm:h-52 w-full items-center justify-center overflow-hidden rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-bg p-4"
    >
      <svg
        viewBox="0 0 280 168"
        className="h-full w-full max-w-[280px]"
        role="img"
        aria-label="Color Tile 3D RGB light studio preview"
      >
        <defs>
          <radialGradient id="sb-orb-r" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#E5484D" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#E5484D" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="sb-orb-g" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#2F9E66" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#2F9E66" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="sb-orb-b" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#2563EB" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Soft ambient RGB orbs */}
        <circle cx="88" cy="64" r="46" fill="url(#sb-orb-r)" className="sb-orb-float-1" />
        <circle cx="140" cy="48" r="46" fill="url(#sb-orb-g)" className="sb-orb-float-2" />
        <circle cx="192" cy="64" r="46" fill="url(#sb-orb-b)" className="sb-orb-float-3" />

        {/* Crisp RGB pigment source spheres */}
        <circle cx="88" cy="52" r="14" fill="#E5484D" className="sb-orb-float-1" />
        <circle cx="140" cy="42" r="14" fill="#2F9E66" className="sb-orb-float-2" />
        <circle cx="192" cy="52" r="14" fill="#2563EB" className="sb-orb-float-3" />

        {/* Isometric 3D mixed target tile */}
        <polygon points="140,68 174,84 140,100 106,84" fill="#6D72F6" />
        <polygon points="106,84 140,100 140,122 106,106" fill="#4B50D6" />
        <polygon points="174,84 140,100 140,122 174,106" fill="#3B3FB8" />

        {/* Bottom candidate swatch strip */}
        <rect x="44" y="134" width="42" height="22" rx="6" fill="#E5484D" opacity="0.85" />
        <rect x="94" y="134" width="42" height="22" rx="6" fill="#6D72F6" stroke="#F59E0B" strokeWidth="2.5" />
        <rect x="144" y="134" width="42" height="22" rx="6" fill="#2F9E66" opacity="0.85" />
        <rect x="194" y="134" width="42" height="22" rx="6" fill="#2563EB" opacity="0.85" />
      </svg>
    </div>
  );
}

function GameArtwork({ gameId }) {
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
        { ch: 'F', fill: '#E4E1D8', ink: '#18191D' },
        { ch: 'O', fill: '#F59E0B', ink: '#FFFFFF' },
        { ch: 'C', fill: '#E4E1D8', ink: '#18191D' },
        { ch: 'U', fill: '#10B981', ink: '#FFFFFF' },
        { ch: 'S', fill: '#E4E1D8', ink: '#18191D' },
      ],
      [
        { ch: 'B', fill: '#10B981', ink: '#FFFFFF' },
        { ch: 'R', fill: '#10B981', ink: '#FFFFFF' },
        { ch: 'E', fill: '#10B981', ink: '#FFFFFF' },
        { ch: 'A', fill: '#10B981', ink: '#FFFFFF' },
        { ch: 'K', fill: '#10B981', ink: '#FFFFFF' },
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
                fontWeight="700"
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
      { x: 46, y: 10, fill: '#E4E1D8', text: '2', textColor: '#18191D' },
      { x: 70, y: 10, fill: '#FDE68A', text: '4', textColor: '#78350F' },
      { x: 94, y: 10, fill: '#F59E0B', text: '8', textColor: '#FFFFFF' },
      { x: 118, y: 10, fill: '#EA580C', text: '16', textColor: '#FFFFFF' },
      { x: 46, y: 34, fill: '#FDE68A', text: '4', textColor: '#78350F' },
      { x: 70, y: 34, fill: '#F59E0B', text: '8', textColor: '#FFFFFF' },
      { x: 94, y: 34, fill: '#E5484D', text: '32', textColor: '#FFFFFF' },
      { x: 118, y: 34, fill: '#D97706', text: '64', textColor: '#FFFFFF' },
      { x: 46, y: 58, fill: '#E4E1D8', text: '2', textColor: '#18191D' },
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
              fontWeight="700"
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
      <circle cx="90" cy="46" r="36" fill="none" stroke="#8B5CF6" strokeWidth="2" opacity="0.28" />
      <circle cx="90" cy="46" r="24" fill="none" stroke="#8B5CF6" strokeWidth="2.5" opacity="0.6" />
      <circle cx="90" cy="46" r="12" fill="#2F9E66" />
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
  const colorTileGame = useMemo(() => getGameById('color-tile') || STUDY_BREAK_GAMES[0], []);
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

  const heroBestText = formatGameBestBadge(
    colorTileGame,
    profile.bestScores?.[colorTileGame.id]
  );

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
          className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 sm:p-6 shadow-sm"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2.5 py-0.5 text-[11px] font-semibold text-paper-muted dark:text-graphite-muted">
                <Sparkles className="h-3 w-3 text-amber-500" aria-hidden="true" />
                <span>Calm 1–3 minute brain resets</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-paper-ink dark:text-graphite-ink">
                Study Break
              </h1>
              <p className="max-w-xl text-xs sm:text-sm text-paper-muted dark:text-graphite-muted">
                Step away from your notes for a quick chill reset — match RGB light in 3D, merge warm tiles, or test your reflex speed.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Daily Break Streak */}
              <div
                data-testid="hub-streak-badge"
                className="flex items-center gap-2 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2"
              >
                <Flame className="h-4 w-4 text-amber-500 shrink-0" aria-hidden="true" />
                <div className="leading-tight">
                  <div className="font-mono text-xs font-bold tabular-nums text-paper-ink dark:text-graphite-ink">
                    {profile.dailyStreak}d Streak
                  </div>
                  <div className="text-[10px] text-paper-muted dark:text-graphite-muted">
                    {profile.gamesPlayedToday} today
                  </div>
                </div>
              </div>

              {/* Level / XP bar */}
              <div
                data-testid="hub-level-progress"
                className="min-w-[156px] rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2 space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                  <span className="inline-flex items-center gap-1 text-paper-ink dark:text-graphite-ink">
                    <Zap className="h-3 w-3 text-pigment-green" aria-hidden="true" />
                    Lv {levelProgress.level}
                  </span>
                  <span className="font-mono text-[10px] tabular-nums text-paper-muted dark:text-graphite-muted">
                    {levelProgress.currentLevelXp}/{levelProgress.nextLevelXp} XP
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-paper-border dark:bg-graphite-border">
                  <div
                    className="h-full rounded-full bg-pigment-green transition-[width] duration-300"
                    style={{ width: `${levelProgress.pct}%` }}
                  />
                </div>
              </div>

              {/* Surprise Me Launcher */}
              <button
                type="button"
                onClick={handleSurpriseMe}
                data-testid="surprise-me-btn"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-paper-ink dark:bg-graphite-ink px-4 py-2 text-xs font-semibold text-paper-card dark:text-graphite-bg hover:opacity-90 transition-opacity"
              >
                <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Surprise Me</span>
              </button>
            </div>
          </div>
        </section>

        {/* Featured #1 Hero Card — Color Tile */}
        <section
          data-testid="hub-hero-color-tile"
          aria-labelledby="hub-hero-title"
          className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 sm:p-6 shadow-sm"
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:items-center">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-pigment-red/12 px-2.5 py-0.5 text-[11px] font-bold text-pigment-red">
                  Featured #1
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-paper-border dark:border-graphite-border px-2.5 py-0.5 text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {colorTileGame.duration}
                </span>
                <span
                  data-testid="hero-best-badge"
                  className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-300"
                >
                  <Trophy className="h-3 w-3" aria-hidden="true" />
                  Best: {heroBestText}
                </span>
              </div>

              <div className="space-y-1.5">
                <h2
                  id="hub-hero-title"
                  className="font-display text-xl sm:text-2xl font-bold tracking-tight text-paper-ink dark:text-graphite-ink"
                >
                  Color Tile 3D Studio
                </h2>
                <p className="text-xs sm:text-sm text-paper-muted dark:text-graphite-muted">
                  {colorTileGame.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href="/color-tile/"
                  data-testid="hero-play-color-tile"
                  onClick={() => handleLaunchGame(colorTileGame, 'hero_cta')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-pigment-red px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 transition-opacity"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>Play Color Tile 3D</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>

                <div className="flex flex-wrap items-center gap-1.5">
                  <a
                    href="/daily/"
                    onClick={() => handleLaunchGame(colorTileGame, 'hero_quick_daily')}
                    className="inline-flex min-h-[36px] items-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 transition-colors"
                  >
                    Daily 5
                  </a>
                  <a
                    href="/blitz/"
                    onClick={() => handleLaunchGame(colorTileGame, 'hero_quick_blitz')}
                    className="inline-flex min-h-[36px] items-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 transition-colors"
                  >
                    Blitz 60s
                  </a>
                  <a
                    href="/leaderboard/"
                    className="inline-flex min-h-[36px] items-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-xs font-semibold text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink transition-colors"
                  >
                    Leaderboard
                  </a>
                </div>
              </div>
            </div>

            <HeroColorTileArtwork />
          </div>
        </section>

        {/* Policy-Safe Mid-Hub Horizontal Google AdSense Slot */}
        <div className="my-6 py-4 border-y border-paper-border dark:border-graphite-border">
          <div
            className="ad-slot"
            data-ad-managed="true"
            data-ad-load="eager"
            data-ad-location="hub-mid-horizontal"
            data-ad-slot={AD_SLOTS.horizontal}
            data-ad-format="horizontal"
          >
            <div className="ad-frame" />
          </div>
        </div>

        {/* Chill Arcade Grid */}
        <section data-testid="hub-arcade-grid" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-paper-ink dark:text-graphite-ink">
                Chill Arcade
              </h2>
              <p className="text-xs text-paper-muted dark:text-graphite-muted">
                Eight fast, distraction-free games built for quick breaks.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Filter games by category"
              className="inline-flex rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-1"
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
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg'
                        : 'text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink'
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
                  className="sb-card-enter sb-card-hover flex flex-col justify-between rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 shadow-sm transition-colors hover:border-paper-ink/30 dark:hover:border-graphite-ink/30"
                >
                  <div className="space-y-3">
                    <div className="rounded-xl border border-paper-border/70 dark:border-graphite-border/70 bg-paper-surface dark:bg-graphite-bg p-3">
                      <GameArtwork gameId={game.id} />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                          style={{
                            backgroundColor: `${game.accent}1A`,
                            color: game.accent,
                          }}
                        >
                          {CATEGORY_LABELS[game.category] || game.category}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-paper-border dark:border-graphite-border px-2 py-0.5 text-[10px] font-medium text-paper-muted dark:text-graphite-muted">
                          <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                          {game.duration}
                        </span>
                      </div>

                      <span
                        data-testid={`game-best-${game.id}`}
                        className="inline-flex items-center gap-1 rounded-full bg-paper-surface dark:bg-graphite-surface px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-paper-ink dark:text-graphite-ink"
                      >
                        <Trophy className="h-2.5 w-2.5 text-amber-500" aria-hidden="true" />
                        {bestText}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h3 className="font-display text-base font-bold text-paper-ink dark:text-graphite-ink">
                        {game.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-paper-muted dark:text-graphite-muted">
                        {game.description}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-paper-border/70 dark:border-graphite-border/70 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                      {game.subtitle}
                    </span>
                    <a
                      href={game.href}
                      data-testid={`play-game-${game.id}`}
                      onClick={() => handleLaunchGame(game, 'arcade_grid')}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-paper-ink dark:bg-graphite-ink px-3.5 py-1.5 text-xs font-semibold text-paper-card dark:text-graphite-bg hover:opacity-90 transition-opacity"
                    >
                      <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                      <span>Play Now</span>
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
