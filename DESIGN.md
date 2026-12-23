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
- **Responsive Breakpoints:** Validate `360, 390, 430, 768, 1024, 1440px` in both Light & Dark themes (`0px` overflow). `AppShell` renders a clean 2-column desktop frame (`xl:grid-cols-[minmax(0,1fr)_256px]`, zero ad rails) so `[data-testid="game-page-layout"]` maintains its natural 2-column `[Game + How to Play | Leaderboard]` layout across `>= 1024px`.
- **Hard Rules:**
  1. Never tint Color Tile's achromatic studio (`--ct-stage-bg`).
  2. **Zero Page-Level or Forced Inter-Run Ads (`v5.46.0+`)**: Never render passive display banners, side-rail ads, sticky mobile anchor ads, or forced post-game interstitials anywhere on the site; ads only appear inside opt-in value-exchange `RewardedVideoModal` breaks triggered by explicit player revive/hint/boost actions inside gameplay.
  3. Update matching skeletons in `src/components/Skeletons.jsx` on any UI change.
  4. Use Tailwind v3 multiple-of-5 opacities only (`/90`, `/95`).
  5. Use `src/config/gamesCatalog.js` as the single source of truth for game metadata.

## Reference Visual Polish (`v5.42.0`)
- **Soft Luminous Yellow CTAs & Active Language**: `.gh-btn-primary` uses a soft vertical sunshine gradient (`#FFD859` → `#FFC32E`) with subtle golden shadow (`rgba(245, 174, 15, 0.28)`); `--gh-pill-active-bg` uses `#FFC943` / `#182B49` in **both** light and dark modes; `progress.gh-xp-progress` renders a golden gradient fill (`#FFD659` → `#FFA91C`).
- **Header & Mobile Bottom Navigation**: Mobile guests see a compact yellow `Sign In` button (`mobile-header-signin-btn`) beside the menu trigger. A fixed 3-tab mobile bottom nav (`mobile-bottom-nav`: `Games`, `3D`, `Leaderboard`) anchors `< lg` screens, lifting `.sb-sticky-anchor` and `.gh-floating-presence` automatically.
- **Discovery, Launch Gates & Control Cards**: Hero headline `"Take a two-minute break."` with layered clouds; side-by-side **Game of the Day** + **Recently Played** rows (`lg+`) with circular yellow play triggers; 3 pastel **Mood Quick-Pick** cards (`hub-mood-picks`). Inline launch gates show solid full-bleed artwork with a dark cinema scrim and decorative corner expand indicator so `Play Now` remains the sole interactive CTA. `HowToPlayCard` uses centered-icon pastel medallions (`grid-cols-2 lg:grid-cols-4`).
- **Profile, Leaderboard & Post-Game Card**: Guest profile adds cloud+gamepad SVG + sunny hills/trophy vignette; authenticated profile adds 5-card KPI strip, `profile-section-tabs`, golden `Your Tier` banner above full-width Achievements, and 2-col Personal Bests / Match History with app icons. Global Leaderboard adds sky-cloud trophy hero, crown `#1`–`#3` medallions, and `Your Standing` + `Popular Games` cards above the full-width table at `1280–1599px` (2-col at `2xl+`). `PostGameResultCard.jsx` renders the celebratory score/XP card on `GameCubeRunner3DPage.jsx`.

## Unified Game Experience & Visual Identity System (`v5.43.0–v5.44.0`)

Using **Prism Rush** (`v5.43.0`) as the quality benchmark, all 12 games share a cohesive game-identity, lifecycle, HUD, and post-game results architecture:

- **Immersive Arcade Stage Tokens & Tactile Controls (`src/styles/main.css`)**:
  - `--gh-arcade-bg: #080F27`, `--gh-arcade-surface: #111B3D`, `--gh-arcade-border: rgba(152, 107, 255, 0.36)`, `--gh-arcade-cyan: #00E5FF`, `--gh-arcade-gold: #FFC928`, `--gh-arcade-ink: #F7F9FF`, `--gh-arcade-muted: #A8B3CE`.
  - `.gh-dpad-btn` — `min-width/height: 48px` (`>= 44×44px` touch floor), rounded tactile mobile control pad button with press-depth feedback (`prefers-reduced-motion` safe).
- **12-Game Vector Identity & `256×256` WebP App Icon Specification (`src/components/GameIdentityMark.jsx`, `public/images/app-icons/*.webp`, `src/config/gamesCatalog.js`)**:
  - `GAME_IDENTITY_SPECS` defines every game's vector motif, 2-line display lockup gradients, and 3-word signature tagline (`Prism Rush`: `"Dodge. Collect. Survive."`, `Snake Zen`: `"Glide. Grow. Flow."`, `2048 Chill`: `"Slide. Merge. Double."`, `Stack Tower 3D`: `"Time. Drop. Ascend."`, `Word Sprint`: `"Deduce. Spell. Solve."`, `Color Tile`: `"Read. Mix. Match."`, `Marble Tilt 3D`: `"Tilt. Balance. Roll."`, `World Cricket League`: `"Read. Time. Six."`, `Block Fit`: `"Place. Align. Clear."`, `Tile Match`: `"Flip. Remember. Pair."`, `Memory Pulse`: `"Listen. Watch. Echo."`, `Reaction Tap`: `"Wait. React. Strike."`).
  - `<GameIdentityMark gameId={...} variant="mark" | "tile" | "lockup" />` renders transparent vector motifs (`mark`), rounded gradient tiles (`tile`), and expressive hero lockups (`lockup`).
  - All 12 `public/images/app-icons/<id>.webp` assets (`256×256`, `79.6 KB` total, zero embedded miniature text) are rasterized directly from unified rounded-squircle SVG geometry with specular rim highlights for crisp legibility on both `#FFF9EC` light and `#131B2E` dark surfaces.
- **Standardized Arcade Lifecycle Overlays (`src/components/GameArcadeLifecycle.jsx`, `src/components/GamePlayArena.jsx`, `src/components/FocusArenaOverlay.jsx`)**:
  - `<GameIntroOverlay>` (Screen 1): vector game lockup + 3-word tagline pill, concise objective/controls hint, optional mode selector, and `.gh-btn-primary` Start CTA.
  - `<GamePauseOverlay>` (Screen 3): game mark + pause emblem, `Resume` primary CTA, optional `Restart`, and `Exit Full Screen` / `Exit to Games`.
  - `useGameResumeCountdown` + `<GameCountdownOverlay>` (Screen 4): `3 → 2 → 1 → GO!` circular progress ring with duplicate-timer token guard and automatic `document.hidden` tab-blur cancellation. Applied to real-time / reflex / physics games (`Prism Rush`, `Stack Tower 3D`, `Marble Tilt 3D`, `Snake Zen`, `Reaction Tap — Pulse Ring`), while untimed turn-based board/word games (`2048 Chill`, `Block Fit`, `Word Sprint`, `Tile Match`) resume immediately without artificial delay.
- **Shared Game-Specific Results Framework (`src/components/PostGameResultCard.jsx`, `src/components/GamePlayArena.jsx` `v5.44.1+`)**:
  - Supports `variant="adaptive"` (`.gh-card` light / Midnight Arcade `#16204A`→`#0D1433` dark) and `variant="dark"` (immersive neon arcade card for dark-canvas 3D/synth games), `gameId` identity emblem beside the golden Trophy, `text-wrap: balance` headline, side-by-side `grid-cols-[1.2fr_1fr]` `[Your Score | Personal Best]` row on mobile and desktop (zero internal scrollbar), `highlights` (2/3/4-column game-specific metrics grid), custom `children` slot, real `getLevelProgress()` XP progression bar, primary CTA (`primaryAction` or `onPlayAgain`), secondary `onPlayAgain` (when `primaryAction` is present), optional `onRevive`, `extraActions` (`Share Score`), and `Back to Games`.
  - **End-Screen Arena Hygiene (`GamePlayArena.jsx`)**: When `ended === true`, suppress Row-2 `headerActions` (`arena-header-actions`) and bottom gameplay `controls` (`arena-controls` — also suppressed when `paused === true`) so mode tabs, D-pads, tilt pads, stage selectors, and piece trays never overlap `PostGameResultCard`. When `!active && requireFullscreen` (`lockedInline`), clip `arena-center` (`overflow-hidden rounded-[20px]`) behind `z-30` `arena-inline-gate` and gate fullscreen post-game overlays on `isFullscreen` so solved daily results never bleed onto landing pages.
- **Social Preview Cards, Brand Icons & SEO/AEO Alignment (`v5.45.0+`)**:
  - **18-Route `1200×630` OG Preview Cards (`public/images/og/*.png`)**: Every route serves a dedicated `1200×630` card rendered in Playful Editorial Arcade (`#FFF9EC` / `#182B49` / `#FFC943` / `#72C9EC` + `Baloo 2` / `Nunito Sans` / `IBM Plex Mono`) or Midnight Arcade (`#080F27`→`#131F49` for `Prism Rush` and `Memory Pulse`), featuring the `Two Minutes Break` (`2MB`) gamepad brand mark and studio `256×256` game artwork (`gaming-hub.png` root 4×3 launcher showcase, 14 game/mode cards, plus dedicated `leaderboard.png`, `profile.png`, and `how-to-play.png`).
  - **Unified Favicons, PWA Icons & Score Share Cards (`public/images/logo.svg`, `public/favicon.png`, `public/images/icons/*`, `src/services/shareCard.js`)**: Vector `logo.svg`, `48×48` Google-compliant `favicon.png`, `72×72`–`1024×1024` PWA squircle icons, and `1080×1350` post-game score share cards all use the Arcade Navy + Arcade Yellow gamepad mark and brand palette.
  - **Schema.org & AEO (`src/config/seoMetadata.js`, `public/llms.txt`, `public/.well-known/llms.txt`, `public/llms-full.txt`)**: `Organization` (`#organization`) + `WebSite` `SearchAction` (`/?q={search_term_string}` wired to `<search>` in `HubPage.jsx`) + `SpeakableSpecification` + 3-item per-game `FAQPage` + dual `/llms.txt` and `/.well-known/llms.txt` discovery.
- **Opt-In Value-Exchange Ad Strategy & Unlimited Revives (`v5.46.0+`)**:
  - **100% Ad-Free Pages**: Zero display `AdSlot`s on Hub, Game pages, Leaderboard, Profile, or How to Play (`shell-left-rail-ad`, `shell-right-rail-ad`, `shell-mobile-post-run-ad`, `shell-below-stage-ad`, `sticky-bottom-anchor`, and `hub-mid-ad` removed), and unprompted post-game `requestInterRunBreak()` interstitials disabled by default (`VITE_INTER_RUN_ADS_ENABLED` defaults to `false`).
  - **Unlimited In-Game Revives & Helpful Boosts (`RewardedVideoModal.jsx` `v5.46.2+`)**: Players only watch a 10s break when they explicitly ask for help — unlimited revives on every death in `Prism Rush` (`Revive & Continue` → clears runway `z > -32` → `3-2-1-GO!`), `Snake Zen` (`Revive Run` → trims/uncoils → `3-2-1-GO!`), `Stack Tower 3D` (`Revive Tower` → slab width floor → `3-2-1-GO!`), `Memory Pulse` (`Second Chance` + `Peek`), `Reaction Tap — Pulse Ring` (`Revive Streak` → `3-2-1-GO!`), `Block Fit` (`Refresh Tray` with `generateRescueTray`), `2048 Chill` (`Extra Undo`), `Word Sprint` (`Extra Try (+1 Guess)` + repeatable `Reveal 1 Letter`), `Tile Match` (repeatable `2s Peek`), `Marble Tilt 3D` (`Star Magnet`), and `Color Tile` (`Revive Streak >= 1`, `0%-Penalty Hint`, `2x Points`, and Blitz `+15s Extra Time` → `3-2-1-GO!`). `RewardedVideoModal` renders zero warning banners or marketing footer copy and uses a single-row full-width `rewarded-video-claim-btn` (`0px` vertical shift when `Wait Ns…` unlocks).
- **True Full-Screen Chromeless Gameplay, Direct Gesture Input & 5-Stage Lifecycle (`v5.47.0+`)**:
  - **Chromeless Full-Screen Shells**: All 11 arcade/puzzle/studio games (`13` routes; `World Cricket League` preserves its bespoke Star Sports broadcast HUD) run inside chromeless `100dvw × 100dvh` full-screen (`GamePlayArena` with `edgeToEdge={true}` + `hideFullscreenHeader={true}`, or `FocusArenaOverlay` with `chromeless={true}` preserving `--ct-stage-bg` `#f7f7f7` / `#161616`), routing `Escape` during active gameplay to in-place `onPause()` instead of dropping out of full-screen.
  - **Zero Redundant On-Screen Keys**: All directional D-pads (`Snake Zen`, `2048 Chill`), tilt arrow pads & bottom stage/restart bars (`Marble Tilt 3D`, `Tile Match`), `<kbd>` keycap badges (`Memory Pulse`, `Block Fit`, `Board2DLite`), and Color Tile 3D's duplicate bottom `studio-tile-strip` (`StudioCanvas3D.jsx` + synced `StudioStageSkeleton`) are removed in favor of direct swipe/glide, pointer-drag virtual joystick + `deviceorientation` tilt, and direct 3D raycast / 2D swatch taps. Only `Word Sprint`'s 3-row letter board and `Block Fit`'s 3-piece polyomino tray remain as essential game-piece inputs.
  - **Unified 5-Stage Flow (`GameArcadeLifecycle.jsx`, `PostGameResultCard.jsx`)**: (1) `GameIntroOverlay` (`←` Back + `Two Minutes Break` brand pill, `<GameIdentityMark variant="lockup" />`, mode/difficulty/stage selector, `.gh-btn-primary` Start CTA); (2) `ArcadeGameplayHud` (top-left secondary pill, genuinely centered `left-1/2 -translate-x-1/2` primary score/progress pill, contextual top-right boost pill) + tactile circular yellow `ArcadePauseButton` (`56×56px` bottom-right thumb zone, or `44×44px` top-right `placement="inline"` when a bottom dock/tray/letter-board is active); (3) `GamePauseOverlay` (`Music On/Off` + `SFX On/Off` toggles, `Resume`, optional `Restart`, optional `Change Mode`/`Change Stage`, `End Game`, and `Exit Full Screen` / `Exit to Games`); (4) `Pause → End Game` transitions cleanly to `PostGameResultCard` (`Session Complete`, recording session score/XP once without crash-revive CTA) when progress `> 0`, or exits full-screen back to the game page at `0` progress; and (5) `RewardedVideoModal` freezes active timers (`Tile Match`, `Blitz`, `Marble Tilt`, `Classic` round-speed refund) and resumes real-time games (`Marble Tilt Star Magnet`, `Blitz +15s`, `Prism Rush`, `Snake`, `Stack Tower`, `Pulse Ring`) via `3 → 2 → 1 → GO!`.
