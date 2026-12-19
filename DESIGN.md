# Two Minutes Break (`2MB`) — Design System Reference (`DESIGN.md`)

**Style:** Playful Editorial Arcade (light) / Midnight Arcade (dark) · **Introduced:** `v5.40.0`  
**Canonical Vault Doc:** `/home/raj/home-lab/ai-docs/docs/architecture/gaming-hub-design-language.md`

---

## 1. Palette Tokens (`src/styles/main.css`, `tailwind.config.js`)

| Token | Light | Dark (`[data-theme="dark"]` / `.dark`) | Role |
|---|---|---|---|
| `--gh-bg` | `#FFF9EC` | `#131B2E` | Page background |
| `--gh-ink` | `#182B49` | `#F8FAFC` | Primary text & structure |
| `--gh-accent-yellow` | `#FFC943` | `#FFC943` | Primary CTAs (`#FFD35E` hover, `#D99B16` shadow) |
| `--gh-accent-blue` | `#72C9EC` | `#72C9EC` | Hero & section accents |
| `--gh-accent-mint` | `#A9DCC4` | `#A9DCC4` | Secondary accents & difficulty pills |
| `--gh-muted` | `#64748B` | `#94A3B8` | Metadata & helper copy |
| `--gh-surface` | `#FFFFFF` | `#1B263E` | Cards & panels |
| `--gh-surface-alt` | `#F0EAD9` | `#23314E` | Inputs, table headers, subtle insets |
| `--gh-border` | `#E6E0D2` | `#2E3E60` | Card borders & dividers |
| `--gh-success` / `--gh-warning` / `--gh-danger` | `#22C55E` / `#D97706` / `#DC2626` | `#22C55E` / `#F59E0B` / `#F87171` | Status & semantic feedback |
| `--gh-pill-active-bg` / `-ink` | `#182B49` / `#FFF9EC` | `#FFC943` / `#182B49` | Active category pill |
| `--ct-stage-bg` | `#f7f7f7` | `#161616` | **Strictly neutral Color Tile 2D/3D stage (`R === G === B`)** |

Pastel card tints: `.gh-tint-blue`, `.gh-tint-mint`, `.gh-tint-yellow`, `.gh-tint-lavender`, `.gh-tint-peach` (light & dark variants defined in `src/styles/main.css`).

## 2. Typography

- **Display / Headings / CTAs:** `Baloo 2` (`font-display`, weights `500/600/700`) — selective use only.
- **Interface & Body:** `Nunito Sans` (`font-sans`, weights `400/500/600/700`).
- **Numbers / Scores / Ranks:** `IBM Plex Mono` (`font-mono`, `tabular-nums`).

## 3. Reusable CSS Primitives

- `.gh-btn-primary` — Arcade Yellow pill CTA, `#182B49` text, `2px` border, `0 3px 0` tactile shadow, `translateY(2px)` press (`prefers-reduced-motion` safe).
- `.gh-btn-secondary` — Surface pill button with subtle border & `0 2px 0` shadow.
- `.gh-card` — `18px` radius, `--gh-surface`, `1.5px solid var(--gh-border)`, soft shadow.
- `.gh-pill-active` / `.gh-pill-idle` — Category filter & tab pills.
- `.gh-app-squircle` — Studio-lit `224×224` WebP app-icon frame.

## 4. Layout & Key Rules

- **Homepage (`HubPage.jsx`):** Compact sky-blue Hero → Search (`>= 16px` mobile) → 5 Category Pills with live counts (fit on `390px`) → Game of the Day (`getFeaturedGameOfDay`) → Recently Played (`gh_recently_played_v1`) → `grid-cols-3 sm:grid-cols-4 xl:grid-cols-5` icon grid → FAQ.
- **Game Pages:** Canonical `gameId` passed to `GamePageHeader` & `GamePlayArena` / `FocusInlineGate` → `< All Games` back link, artwork, `category · ~duration`, difficulty pill, tactile `Play Now` gate → `Your Best` / `Your Rank` spotlight cards → crowned Leaderboard (Top-3 mobile expand + `**` guest masking) → `GOAL` / `CONTROLS` (auto-fit Control Cards) / `QUICK TIPS` → `More games to explore`.
- **Responsive Breakpoints:** Validate `360, 390, 430, 768, 1024, 1440px` in both Light & Dark themes (`0px` overflow). `[data-testid="game-page-layout"]` uses 2 columns at `1024–1279px` & `>= 1600px`, and 1 full-width column at `1280–1599px` while `AppShell` side ad rails are active.
- **Hard Rules:**
  1. Never tint Color Tile's achromatic studio (`--ct-stage-bg`).
  2. Keep active full-screen gameplay (`GamePlayArena`, `FocusArenaOverlay`) **100% ad-free**.
  3. Update matching skeletons in `src/components/Skeletons.jsx` on any UI change.
  4. Use Tailwind v3 multiple-of-5 opacities only (`/90`, `/95`).
  5. Use `src/config/gamesCatalog.js` as the single source of truth for game metadata.

## Reference Visual Polish (`v5.42.0`)
- **Soft Luminous Yellow CTAs & Active Language**: `.gh-btn-primary` uses a soft vertical sunshine gradient (`#FFD859` → `#FFC32E`) with subtle golden shadow (`rgba(245, 174, 15, 0.28)`); `--gh-pill-active-bg` uses `#FFC943` / `#182B49` in **both** light and dark modes; `progress.gh-xp-progress` renders a golden gradient fill (`#FFD659` → `#FFA91C`).
- **Header & Mobile Bottom Navigation**: Mobile guests see a compact yellow `Sign In` button (`mobile-header-signin-btn`) beside the menu trigger. A fixed 3-tab mobile bottom nav (`mobile-bottom-nav`: `Games`, `3D`, `Leaderboard`) anchors `< lg` screens, lifting `.sb-sticky-anchor` and `.gh-floating-presence` automatically.
- **Discovery, Launch Gates & Control Cards**: Hero headline `"Take a two-minute break."` with layered clouds; side-by-side **Game of the Day** + **Recently Played** rows (`lg+`) with circular yellow play triggers; 3 pastel **Mood Quick-Pick** cards (`hub-mood-picks`). Inline launch gates show solid full-bleed artwork with a dark cinema scrim and decorative corner expand indicator so `Play Now` remains the sole interactive CTA. `HowToPlayCard` uses centered-icon pastel medallions (`grid-cols-2 lg:grid-cols-4`).
- **Profile, Leaderboard & Post-Game Card**: Guest profile adds cloud+gamepad SVG + sunny hills/trophy vignette; authenticated profile adds 5-card KPI strip, `profile-section-tabs`, golden `Your Tier` banner above full-width Achievements, and 2-col Personal Bests / Match History with app icons. Global Leaderboard adds sky-cloud trophy hero, crown `#1`–`#3` medallions, and `Your Standing` + `Popular Games` cards above the full-width table at `1280–1599px` (2-col at `2xl+`). `PostGameResultCard.jsx` renders the celebratory score/XP card on `GameCubeRunner3DPage.jsx`.
