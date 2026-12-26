# Two Minute Break — World Cricket League Transformation Progress

Single execution tracker for the 10-workstream World Cricket League transformation (per Master Spec Section 21).

**Status Legend**: `Not started` | `In progress` | `Implemented` | `Tested` | `Blocked`

## Workstream Overview

| # | Workstream | Swarm Owner | Status | Key Files |
|---|---|---|---|---|
| 1 | Player Models & Animations | `@rig-anim` + `@scene-broadcast` | Tested | `src/scene/worldCricketSkinnedRig.js`, `src/scene/WorldCricketLeague3DScene.js` |
| 2 | Batting Mechanics | `@engine` | Tested | `src/services/games/worldCricketLeagueEngine.js` |
| 3 | Bowling System | `@engine` | Tested | `src/services/games/worldCricketLeagueEngine.js`, `src/services/games/worldCricketBowlingEngine.js` |
| 4 | Ball Physics | `@engine` | Tested | `src/services/games/worldCricketLeagueEngine.js` |
| 5 | Wickets & Dismissals | `@engine` | Tested | `src/services/games/worldCricketLeagueEngine.js` |
| 6 | Fielding & Wicketkeeping | `@engine` | Tested | `src/services/games/worldCricketLeagueEngine.js` |
| 7 | Difficulty & Competitive AI | `@engine` | Tested | `src/services/games/worldCricketLeagueEngine.js` |
| 8 | Stadium & Player Visuals | `@rig-anim` + `@scene-broadcast` | Tested | `src/scene/worldCricketHumanTextures.js`, `src/scene/worldCricketTextures.js`, `src/scene/WorldCricketLeague3DScene.js` |
| 9 | Camera, Audio & Broadcast Experience | `@scene-broadcast` | Tested | `src/scene/WorldCricketLeague3DScene.js`, `src/services/games/worldCricketAudio.js`, `src/services/games/worldCricketBroadcast.js` |
| 10 | UI, Match Experience & Product Polish | `@ui-ux` | Tested | `src/pages/GameWorldCricketLeaguePage.jsx`, `src/test/gameWorldCricketLeaguePage.test.jsx` |

---

## Workstream 1 — Player Models & Animations
- **Status**: Tested (`@rig-anim` + `@scene-broadcast`)
- **What was implemented**:
  - Smooth pose blending (`blendPoseFrames`, `computeSmoothPhaseWeight`) across idle/batting/bowling/fielding states.
  - 7-phase batsman kinematics (`computeBatsman7PhasePose`, `BATSMAN_SHOT_PROFILES`) covering 13 distinct shots including Kohli-style cover drive (`headStability: 0.96`), idle breathing & double bat-tap, plus smooth swing entry blending (`swingAnim.blendElapsed`).
  - 8-phase bowler kinematics (`computeBowler8PhasePose`, `BOWLER_STYLE_PROFILES` for `fast`, `medium`, `spin`) and 5-phase wicketkeeper & slip fielder kinematics (`computeWicketkeeper5PhasePose`, `computeSlipFielder5PhasePose`) wired into `WorldCricketLeague3DScene.js`.
- **Important files changed**: `src/scene/worldCricketSkinnedRig.js`, `src/scene/WorldCricketLeague3DScene.js`, `src/test/worldCricketSkinnedRig.test.js`, `src/test/worldCricketLeague3DScene.test.js`
- **Tests performed**: `npx vitest run src/test/worldCricketSkinnedRig.test.js src/test/worldCricketLeague3DScene.test.js`
- **Test results**: All tests passed (`<= 5` GPU SkinnedMesh cap and LHB IK preserved).
- **Remaining limitations**: Pending final live browser visual QA by `@qa-verifier`.

## Workstream 2 — Batting Mechanics
- **Status**: Tested (`@engine`)
- **What was implemented**: Added 6-tier `getDetailedTimingCategory(deltaMs, timingScale)` (`perfect`, `good`, `slightly_early`, `slightly_late`, `very_early`, `very_late`, `miss`) and concrete `contactType` (`middle`, `outside_edge`, `inside_edge`, `top_edge`, `leading_edge`, `miss`) with delivery-dependent loft resistance on disciplined good-length/yorker balls (`goodLengthLoftPenalty`, `loftSixPowerScale`).
- **Important files changed**: `src/services/games/worldCricketLeagueEngine.js`, `src/test/worldCricketLeagueEngine.test.js`
- **Tests performed**: `npx vitest run src/test/worldCricketLeagueEngine.test.js src/test/worldCricketBowlingEngine.test.js`
- **Test results**: 2/2 files, 64/64 passed (4.36s).
- **Remaining limitations**: Pending final live browser QA by `@qa-verifier`.

## Workstream 3 — Bowling System
- **Status**: Tested (`@engine`)
- **What was implemented**: Scaled delivery variation selection, tactical adaptation weights, and line/length execution accuracy by difficulty & bowler control; exposed `delivery.bowlerAttributes` (`accuracy`, `pace`, `swing`, `spin`, `control`, `consistency`, `variation`).
- **Important files changed**: `src/services/games/worldCricketLeagueEngine.js`, `src/services/games/worldCricketBowlingEngine.js`, `src/test/worldCricketBowlingEngine.test.js`
- **Tests performed**: `npx vitest run src/test/worldCricketLeagueEngine.test.js src/test/worldCricketBowlingEngine.test.js`
- **Test results**: 2/2 files, 64/64 passed (4.36s).
- **Remaining limitations**: Pending final live browser QA by `@qa-verifier`.

## Workstream 4 — Ball Physics
- **Status**: Tested (`@engine`)
- **What was implemented**: Physically distinct exit trajectories per `contactType` (outside edges deflect behind square toward keeper & slips; top/leading edges pop catchable chances; disciplined deliveries resist blind slogging without cheating physics).
- **Important files changed**: `src/services/games/worldCricketLeagueEngine.js`, `src/test/worldCricketLeagueEngine.test.js`
- **Tests performed**: `npx vitest run src/test/worldCricketLeagueEngine.test.js`
- **Test results**: 64/64 passed across engine & bowling suites.
- **Remaining limitations**: Pending final live browser QA by `@qa-verifier`.

## Workstream 5 — Wickets & Dismissals
- **Status**: Tested (`@engine`)
- **What was implemented**: Full Wicketkeeper Caught Behind (`isCaughtBehind`, `catchZone: 'keeper'`, `CAUGHT BEHIND`), Slip Catches (`isSlipCatch`, `catchZone: 'slip'`, `SLIP CATCH`), Bowled, LBW, and Outfield/Ring catches with single-registration guard in `finalizeBallOutcome`. Strictly NO running between wickets or run-outs.
- **Important files changed**: `src/services/games/worldCricketLeagueEngine.js`, `src/pages/GameWorldCricketLeaguePage.jsx` (callout & banner display)
- **Tests performed**: Engine & page unit tests + 5-scenario balance simulation confirming organic dismissals across Bowled, Caught Behind, Slip Catches, and Outfield/Ring Catches.
- **Test results**: 64/64 engine/bowling + 37/37 page tests passed.
- **Remaining limitations**: Pending final live browser QA by `@qa-verifier`.

## Workstream 6 — Fielding & Wicketkeeping
- **Status**: Tested (`@engine`)
- **What was implemented**: Dynamic slip cordon (`First Slip`, `Second Slip`, adjusted for pace vs spin depth, wide channel line, and LHB mirroring in both batting & bowling modes), wicketkeeper caught-behind detection, per-difficulty `fielderReactionSec`, and `catchProbabilityScale` with `catch_dropped` deflection on spilled sharp chances.
- **Important files changed**: `src/services/games/worldCricketLeagueEngine.js`, `src/services/games/worldCricketBowlingEngine.js`
- **Tests performed**: `npx vitest run src/test/worldCricketLeagueEngine.test.js src/test/worldCricketBowlingEngine.test.js`
- **Test results**: 64/64 passed (4.36s).
- **Remaining limitations**: Pending final live browser QA by `@qa-verifier`.

## Workstream 7 — Difficulty & Competitive AI
- **Status**: Tested (`@engine`)
- **What was implemented**: Centralized tunable difficulty matrix (`WCL_DIFFICULTIES`) adding `bowlingAccuracy`, `variationFrequency`, `aiAdaptationStrength`, `fielderReactionSec`, `catchProbabilityScale`, `shotVarianceDeg`, `edgeRiskScale`, `loftSixPowerScale`, and `goodLengthLoftPenalty` across Easy / Medium / Hard.
- **Important files changed**: `src/services/games/worldCricketLeagueEngine.js`, `src/test/worldCricketLeagueEngine.test.js`
- **Tests performed**: 5-scenario balance simulation (20 trials/cell, ±66ms human jitter, `slog` vs `smart`):
  - `10/6`: Easy 100%/100% | Medium 100%/100% | Hard slog 85% / smart 100%
  - `15/12`: Easy 100%/100% | Medium 95%/100% | Hard slog 75% / smart 90%
  - `20/12`: Easy 100%/100% | Medium 100% (2.15 6s) / 100% | Hard slog 65% (1.00 6s, 1.70W) / smart 85% (0.90W)
  - `30/18`: Easy 100%/100% | Medium 95%/100% | Hard slog 5% (2.60W) / smart 80% (1.50W)
  - `40/24`: Easy 100%/85% | Medium 55%/80% | Hard slog 0% (2.35W) / smart 10% (avg 32.3R, 1.55W)
- **Test results**: 64/64 passed; clear Easy < Medium < Hard separation verified.
- **Remaining limitations**: Pending final live browser QA by `@qa-verifier`.

## Workstream 8 — Stadium & Player Visuals
- **Status**: Tested (`@rig-anim` + `@scene-broadcast`)
- **What was implemented**:
  - Added TMB right-chest kit emblem and breathable under-arm mesh shading in `worldCricketHumanTextures.js`.
  - Polished willow bat (`TMB GRADE ONE WILLOW` + `WCL` crest), batter jersey (`TMB` + `WCL`), batting pads (`TMB` arch tab), and added `createBattingGloveTexture` & `createHelmetTexture` in `worldCricketTextures.js` while preserving natural loam pitch & mowing patterns.
  - Preserved `<= 5` GPU SkinnedMesh cap and `<= 120` tri seated fan geometry.
- **Important files changed**: `src/scene/worldCricketHumanTextures.js`, `src/scene/worldCricketTextures.js`, `src/scene/WorldCricketLeague3DScene.js`
- **Tests performed**: `npx vitest run src/test/worldCricketHumanTextures.test.js src/test/worldCricketTextures.test.js`
- **Test results**: 28/28 passed across rig & texture suites.
- **Remaining limitations**: Pending live browser visual inspection by `@qa-verifier`.

## Workstream 9 — Camera, Audio & Broadcast Experience
- **Status**: Tested (`@scene-broadcast`, wired to `@ui-ux` skip-replay HUD)
- **What was implemented**:
  - Event-driven Camera Director (`CAMERA_DIRECTOR_MODES`, `resolveCameraDirectorMode`) covering all 8 broadcast modes (`main`, `bowler_delivery`, `batting_action`, `ball_tracking`, `boundary`, `wicket`, `catching`, `replay`), caught-dismissal framing, and a zero-allocation 48-slot highlight replay ring buffer (`triggerHighlightReplay`, `skipReplay`, `getCameraDirectorState`).
  - Wired `getCameraDirectorState()` and `skipReplay()` directly into `GameWorldCricketLeaguePage.jsx` so highlight replays render the skippable REPLAY corner pill.
  - Distinguished clean middle contact, crisp edge nick, hollow mishit/top-edge clunk, defensive dead-bat tap, and `playReplayWhooshSound` in `worldCricketAudio.js`.
  - Added zero-exclamation, non-repetitive event-driven commentary for `caught_behind`, `slip_catch`, `inside_edge`, `top_edge`/`leading_edge`/`mishit`, and expanded bowled/lbw/caught variants in `worldCricketBroadcast.js`.
- **Important files changed**: `src/scene/WorldCricketLeague3DScene.js`, `src/services/games/worldCricketAudio.js`, `src/services/games/worldCricketBroadcast.js`, `src/pages/GameWorldCricketLeaguePage.jsx`
- **Tests performed**: `npx vitest run src/test/worldCricketLeague3DScene.test.js src/test/worldCricketBroadcast.test.js src/test/worldCricketAudio.test.js`
- **Test results**: 3/3 files, 52/52 tests passed (5.89s).
- **Remaining limitations**: Pending live browser QA by `@qa-verifier`.

## Workstream 10 — UI, Match Experience & Product Polish
- **Status**: Tested (`@ui-ux` + `@qa-verifier` live browser QA passed)
- **What was implemented**:
  - **Match Intro & Setup**: Added quick Easy/Medium/Hard difficulty selector with live descriptions and team color accents inside `CricketPrematchNudgeModal`, plus clear difficulty descriptions and format sub-tags inside `CricketMatchSetupModal` (preserving Target Blitz, 2021 World Cup, and Test Series).
  - **Broadcast HUD & Scoreboard**: Added live CRR / RRR readout (`cricket-run-rates`, via `computeLiveRunRates`), color-coded active Difficulty badge (`cricket-difficulty-badge`), and expanded `getWicketReplayBadge` + `buildHudSyncKey` to also render skippable REPLAY pills for highlight replays (`six`, `four`, `catch`, `wicket`) without blocking the 3D pitch.
  - **Shot Controls (Desktop & Mobile)**: Added desktop `Cut` and `Pull` quick-shot buttons (`hidden xl:inline-flex`) alongside `Leg`, `Straight`, `Off`, `Ground/Loft`, `Defend`, `Leave`, and `360°`, plus a compact touch-friendly mobile `Defend` button (`cricket-mobile-defend-btn`) in `cricket-retro-dock` preserving zero-overlap 360px layout.
  - **Match Result Card**: Added `cricket-result-meta-strip` displaying Wickets, Overs, Run Rate (RR), and Difficulty directly on the `PostGameResultCard` while preserving XP, progression, Share, Challenge Friend, Play Again, Back to Games, and 5-tab Match Center.
- **Important files changed**:
  - `src/pages/GameWorldCricketLeaguePage.jsx`
  - `src/test/gameWorldCricketLeaguePage.test.jsx`
  - `docs/cricket-transformation-progress.md`
- **Tests performed**: `npx vitest run src/test/gameWorldCricketLeaguePage.test.jsx`, full cricket suite (`194/194`), full repo `npm test` (`542/542`), `npm run build` (`0` errors), and `agent-browser` live QA on Desktop (1280x800) & Mobile Portrait (390x844).
- **Test results**: `37/37` page tests, `194/194` cricket tests, `542/542` full repo tests, `0` build errors, `0` console/runtime errors, `dockScrollW: 305/305`, `scorecardOverflow: false`, `runRatesVisible: true`.
- **Remaining limitations**: None — all 10 workstreams verified end-to-end.

---

## Final Live Gameplay QA (v5.55.1)

- **QA Lead**: `@live-qa` (Option 1 — Autonomous In-Page 60Hz Player Driver + Multimodal Video / Contact-Strip / PCM Audio Capture via `agent-browser`)
- **Final Production Bundle Verified**: `dist/assets/game-world-cricket-league-DOPw6P5P.js` (`54/54` Vitest files, `543/543` unit/component tests PASS)
- **Test Environment**:
  - Live built preview (`npx vite preview --port 4183 --host 127.0.0.1` -> `http://127.0.0.1:4183/games/world-cricket-league/play/`) + production authenticated SSO check (`https://api.rajchandra.me/identity/auth/agent-bypass` -> `https://games.rajchandra.me/games/world-cricket-league/`).
  - Viewports tested: Desktop `1280x800`, Mobile Portrait `390x844`, and Mobile Landscape `844x390`.
  - Input integrity: Zero internal game-state mutation (`simRef.current` & `sceneRef.current` inspected strictly read-only via React 18 Fiber traversal); 100% of gameplay driven by real DOM events (`KeyboardEvent` `keydown`/`keyup`, HUD button `.click()`, and `PointerEvent` `pointerdown` -> `pointermove` -> `pointerup` touch swipes).
  - Evidence archive: `/home/raj/.gemini/antigravity/brain/6fb02b94-70bf-4fb5-9bd3-6a46438bab88/qa/` (all PNG screenshots, multi-frame WebGL contact strips, `.webm` match videos, and `44.1 kHz` 16-bit PCM `.wav` gameplay audio multimodally inspected).

### 10-Scenario Live Browser Verification Matrix

| # | Scenario | Status | Concrete Observed Metrics & Behavior | Key Multimodal Evidence (`qa/`) |
|---|---|---|---|---|
| 1 | Batsman Idle Stance, Trigger & 4 Core Shots (vs Ref 1 & Ref 6) | **PASS** | Smooth 7-phase kinematics (`Ready Stance -> Trigger Movement -> Stride -> Backswing -> Contact -> Follow-through -> Recovery`) verified across Cover Drive, Forward Defense, Pull Shot, and Lofted Drive; Kohli-style head stability over front knee, subtle breathing + bat-tap idle, LHB mirroring (`Warner`), zero HUD overlap (`dockClientW: 212`, `dockVsStripOverlapPx2: 0`, `pauseVsRadarOverlapPx2: 0`, `scorecardOverflow: false`). | `00_desktop_prematch_intro.png`, `01a_desktop_match_setup_mode.png`, `01b_desktop_match_setup_pitch.png`, `01c_desktop_behind_idle_stance.png`, `02a_strip_batsman_7phase_cover_drive.png`, `02b_strip_batsman_7phase_defense.png`, `02c_strip_batsman_7phase_pull.png`, `02d_strip_batsman_7phase_lofted.png`, `01_scenario1_batting_4shots.webm` |
| 2 | Fast & Spin Bowling 8-Phase Delivery, Release Sync & Variations (vs Ref 2) | **PASS** | 8-phase runup -> gather -> back-foot contact -> front-foot brace -> overhead release -> follow-through verified for fast (`Cummins 125–159 km/h`, `Starc 134–157 km/h`) and spin (`Ashwin 83.9 km/h` Stock Spin, `Zampa 85–97 km/h` Googly/Flipper/Leg-break); ball release synchronized cleanly at hand peak (`ballZ = -8.95m`); realistic `<= 160 km/h` express pace cap (`maxSpeedSeen: 159 km/h` post-fix); playable user spin bowling meter & tactical grip HUD verified. | `03a_desktop_front_tv_broadcast_cam.png`, `03b_strip_bowler_8phase_fast.png`, `03c_strip_bowler_8phase_spin.png`, `03d_desktop_playable_spin_bowling_hud.png` |
| 3 | Repeated Blind Slogs vs Good-Length Deliveries | **PASS** | Blind cross-line `Loft` slogs against Hard good-length `Cummins` deliveries yielded **`0` sixes, `0` fours, `1` outside edge, and `2` wickets in `2` balls** (`0/1` Mid-Wicket ring catch at `19m`, `0/2` First Slip catch at `6m` triggering hat-trick field crowd), proving shot selection & length discipline defeat mindless lofting. | `04a_scenario3_blind_slog_outcome.png`, `04_scenarios3_6_slogs_edges_dismissals.webm`, `04_sc3_sc6_summary.json` |
| 4 | Outside Edges, Inside Edges, Top/Leading Edges & Missed Shots | **PASS** | Real early (`-55ms..115ms`), late (`+55ms..95ms`), and cross-line swings produced physically distinct trajectories & commentary across `middle`, `outside_edge` (`Cummins 154 & 159 km/h` nicks behind square to WK, 1st Slip & 2nd Slip), `inside_edge` (`Cummins 131 km/h` good-length off-cutter squirting fine for `1`: *"Rohit steers an inside edge off Cummins..."*), `leading_edge` (`Zampa 85 km/h` early loft popping to Short Cover), and `miss` (`Play and Miss` beating bat on seam & `95 km/h` Googly). | `05_postfix_retest_summary.json`, `08_final_postfix_verify.json`, `04_scenarios3_6_slogs_edges_dismissals.webm` |
| 5 | All 5 Live Dismissals (`Caught Behind`, `Slip Catch`, `Bowled`, `LBW`, `Outfield Catch`) | **PASS** | All 5 wicket modes observed organically during real browser play: (1) **Caught Behind (WK)** (`Cummins 159 km/h` fine nick pouched by Wicketkeeper `#5`), (2) **Slip Catches** (`First Slip` at `154 km/h` & `97 km/h`, `Second Slip` at `125 km/h`), (3) **Bowled** (`152 km/h` yorker shattering stumps & Zing bails), (4) **LBW + DRS** (`155 km/h` full middle-stump ball striking front pad in line + umpire raised finger + DRS modal), and (5) **Outfield / Ring Catches** (`Mid-Wicket`, `Cover`, `Short Cover`, `Extra Cover`). Strictly zero run-outs. | `05_dismissal_caught_behind.png`, `05_dismissal_slip_catch.png`, `05_dismissal_bowled.png`, `05_dismissal_lbw_drs.png`, `05_dismissal_lbw.png`, `05_dismissal_outfield_catch.png` |
| 6 | Wicketkeeper & Fielder Movement, Lateral Reaction, Diving & Recovery (vs Ref 3) | **PASS** | 5-phase keeper & slip cordon crouch -> lateral step (`WK x=0.12m`) -> rise/gather -> secure -> appeal/recover verified on 5-frame WebGL strip; **`0` backward-running locomotion violations** (`fielderBackwardViolations: 0`) across `>3,500` sampled 3D frames across desktop & mobile matches. | `06a_strip_keeper_slips_5phase.png`, `04_sc3_sc6_summary.json` |
| 7 | Full Matches Completed on **Easy**, **Medium**, and **Hard** | **PASS** | Ball 1 -> `PostGameResultCard` completed across all 3 difficulties with identical human timing jitter (`44ms`): **Easy** won `20/0 (0.5 ov)` (`SR 400.0`, `RR 24.00`, `4s/6s: 2/1`, `120m` six, `0` dots/mishits, `118–138 km/h`); **Medium** won `23/0 (0.5 ov)` (`145–150 km/h`, `Attacking/Spread/Off Pack/Balanced` presets) + earlier Front-cam run tied `11/3 (1.1 ov)` (`3` wickets to `Zampa 90 km/h`) triggering sudden-death **Super Over**; **Hard** won `19/0 (1.4 ov)` requiring **2x more balls (`10` vs `5`)**, `SR 190.0` (< half Easy), `RR 11.40`, `87m` max six, `3` dots, `2` edges/misses (`inside_edge` + `Play and Miss`), hidden marker, `92–153 km/h` pace/spin mix, and `Attacking -> Balanced -> Spin Ring -> Death Field` AI adaptation. | `07_result_card_easy.png`, `07_result_card_medium.png`, `07_result_card_hard.png`, `07_sc7_sc9_summary.json`, `08_final_postfix_verify.json`, `07_scenarios7_9_full_matches_broadcast_mc.webm` |
| 8 | Broadcast Cameras, Skippable REPLAY Pill, Live Web Audio & Commentary (vs Ref 4) | **PASS** | Verified Camera Director cuts (`main: 917`, `ball_tracking: 706`, `bowler_delivery: 323`, `batting_action: 233`, `catching: 169`, `boundary: 48`, `replay: 11`) + `Behind` <-> `Front` broadcast camera toggle; clicking `REPLAY · Skip ×` (`cricket-wicket-replay-pill`) immediately exits replay (`pillStillPresent: false`, `phaseAfter: "ready"`, `directorAfter.mode: "main"`, `replayActive: false`); live Web Audio synthesis recorded (`20.06s`, `44.1 kHz` PCM WAV, `peak: 0.1332`, `rms: 0.018`, `AnalyserNode maxRms: 0.0614`); **`0` exclamation marks** across all commentary (`exclamationViolations: []`). | `08a_replay_pill_active.png`, `08b_replay_pill_skipped.png`, `08c_live_gameplay_audio.wav`, `07_scenarios7_9_full_matches_broadcast_mc.webm` |
| 9 | 5-Tab Match Center, `PostGameResultCard`, XP, Career, Guest & Auth Agent Session (vs Ref 5) | **PASS** | All 5 Match Center tabs (`Live`, `Scorecard` 11 batters, `Commentary` with `Flipper`/`Googly`/`Inswinger` badges, `Squads` 11v11 ratings, `Wagon Wheel` 7 rays `Leg 21% / Straight 58% / Off 21%`) rendered with `tabBarScrollOverflow: false`; `sb_wcl_career_v1` persisted `blitz.wins: 3` and `study_break_profile_v1` leveled up (`150 XP`, `Level 2`, `dailyStreak: 1`); Guest landing (`Local win %: 100%`, `Your Rank: Guest`) and live Authenticated Test-Agent SSO (`Lv 1 | AT Agent`, `/color-tile/profiles/me` HTTP `200`, global `Win % Standings`) verified. | `09_match_center_tab_summary.png`, `09_match_center_tab_scorecard.png`, `09_match_center_tab_commentary.png`, `09_match_center_tab_teams.png`, `09_match_center_tab_wagon.png`, `09f_guest_landing_leaderboard_career.png`, `09g_authenticated_agent_session.png` |
| 10 | Mobile Portrait (`390x844`) & Landscape (`844x390`) Real Touch Swipes & Dock Polish | **PASS** | Full matches played to completion via real `PointerEvent` touch swipes (`swipeTrailObserved: true`): **Portrait `390x844`** won `20/1 (1.0 ov)` (`135m` six, `dockClientW: 305/305`, `0px²` overlap, `scorecardOverflow: false`); **Landscape `844x390`** won `15/0 (0.3 ov)` (`113m` six, `desktopControlsVisibleAt844: false`, `dockClientW: 474/474`, `cardBtnRightPx: 825 <= 844`, `fitsInside844: true`, `0px²` overlap, and full scrollable 6-card Match Center modal on `390px`-tall screen). | `10a_portrait_390x844_02_gameplay_behind.png`, `10a_portrait_390x844_05_live_touch_swipe_trail.png`, `10a_portrait_390x844_06_result_card.png`, `10a_mobile_portrait_390x844.webm`, `10b_landscape_844x390_02_gameplay_behind.png`, `10b_landscape_844x390_05_live_touch_swipe_trail.png`, `10b_landscape_844x390_06_result_card.png`, `10b_landscape_844x390_07_mobile_match_center.png`, `10b_mobile_landscape_844x390.webm` |

### Defects Discovered in Live QA & Surgical Fixes Verified

Across two live-browser defect/regression loops between `@live-qa` and `@qa-fixer`, **7 genuine gameplay/UI defects** were uncovered in real browser play, fixed surgically in `src/`, covered by new regression unit tests (`543/543` total), rebuilt, and verified live on `game-world-cricket-league-DOPw6P5P.js`:

1. **Wicketkeeper `caught_behind` starvation on pace outside edges (Round 1 — Fixed & Verified)**:
   - *Defect*: `First Slip` (`z = 16.0..16.2m`, `catchRadius = 2.55m`) intercepted 100% of pace outside-edge trajectories before the Wicketkeeper (`B0`, `z >= 16.15m`) was evaluated.
   - *Fix*: Separated `outside_edge` exit-angle corridors in `worldCricketLeagueEngine.js` (`167°–178°` fine thick/thin nicks carry directly to Wicketkeeper; `148°–166.5°` wider deflections carry to 1st/2nd Slip). Verified live in `05_dismissal_caught_behind.png` & `05_dismissal_slip_catch.png`.
2. **LBW `inPadCorridor` geometry & discrete `dt` plane miss on full stump-line balls (Round 1 — Fixed & Verified)**:
   - *Defect*: Hardcoded `[-0.11, -0.02]` pad corridor ignored batter `creaseOffsetX`, excluded dead-center middle stump (`0.00m`), capped `y <= 0.48m`, and missed `lbwPadZ = 9.09m` under `45 km/h+` step sizes.
   - *Fix*: Computed `creaseOffsetX`-relative pad impact via linear plane interpolation across `[cur.ball.z, z]` at `lbwPadZ` (`padY <= 0.65m`, `inStumpLine: abs(stumpX) <= 0.115`). Verified live in `05_dismissal_lbw_drs.png` & `05_dismissal_lbw.png`.
3. **Uncapped `169–172 km/h` express-pace delivery speeds on Hard + Green/Bouncy pitches (Round 1 — Fixed & Verified)**:
   - *Defect*: Multiplicative `difficultyConfig.speedScale * pitch.paceMult * paceAttrMult` pushed `Cummins` to `172 km/h` (`04_sc3_sc6_summary.json`).
   - *Fix*: Added `MAX_PACE_DELIVERY_SPEED_KMH = 160` ceiling in `worldCricketLeagueEngine.js` & `worldCricketBowlingEngine.js`. Post-fix `maxSpeedSeen: 159 km/h`.
4. **Skippable `REPLAY` pill (`cricket-wicket-replay-pill`) ignored on click during active replays (Round 2 — Fixed & Verified)**:
   - *Defect*: `handleSkipWicketReplay()` delegated to `skipBallResult()`, which returned a no-op during `ball_in_play` catch/highlight replays or when `phaseTimerSec < 0.35s`.
   - *Fix*: Added `{ forceReplaySkip: true }` across `skipBallResult` / `skipBowlingBallResult` + `GameWorldCricketLeaguePage.jsx`, finalizing any pending catch, clearing `wicketReplay`/`shotReplay`, resetting `_cameraDirectorMode` to `'main'`, and advancing immediately (`08a_replay_pill_active.png` -> `08b_replay_pill_skipped.png`).
5. **Commentary dropping `contactType` / `isCaughtBehind` & mislabeling `inside_edge` as `"outside edge"` (Round 2 — Fixed & Verified)**:
   - *Defect*: `finalizeBallOutcome` omitted `isCaughtBehind`, `isSlipCatch`, `catchZone`, `contactType`, and `timingCategory` from `buildBroadcastCommentary`, while `worldCricketBroadcast.js` checked `event.contactQuality || event.contactType` (`'edged'` shadowing `'inside_edge'`).
   - *Fix*: Forwarded all edge/catch metadata in `worldCricketLeagueEngine.js` and prioritized `event.contactType` in `worldCricketBroadcast.js`. Verified live (`"Rohit steers an inside edge off Cummins into open space past the cordon to collect a single."`).
6. **Six commentary attributing bat `exitSpeedKmh` after bowler name (Round 2 — Fixed & Verified)**:
   - *Defect*: `"120m Lofted Drive off Cummins at 158 km/h"` read like delivery speed rather than bat exit speed.
   - *Fix*: Rephrased to `(${exitSpeedKmh} km/h off the bat)` immediately after shot name (`"87m Lofted Drive (135 km/h off the bat) off Cummins"` in `09_match_center_tab_commentary.png`).
7. **Mobile Landscape `844x390` dock right-edge clipping, bottom scorecard collision & 28px Match Center slit (Round 2 — Fixed & Verified)**:
   - *Defect*: `md:` (`768px`) activated the full 10-button desktop control bar and dissolved the bottom scorecard strip on `844x390` phones (`cardBtnRightPx: 896 > 844`), while Match Center's uncollapsed header left `28px` for tab content.
   - *Fix*: Shifted desktop controls & single-row scorecard dissolve from `md:` to `lg:` (`1024px`) and added `[@media(max-height:520px)]` unified vertical scroll + compact header rhythm on `cricket-summary-overlay` / `cricket-scorecard-modal`. Verified live (`fitsInside844: true`, `cardBtnRightPx: 825`, `10b_landscape_844x390_07_mobile_match_center.png`).

### Remaining Environment Limitations

- **Headless CPU SwiftShader WebGL Frame Rate**: In headless Chromium on this 4-core / `7.6 GiB` Linux host without hardware GPU acceleration, software SwiftShader renders the 3D stadium at `~0.7–1.5 FPS` (`1280x800`) to `~2–4 FPS` (`844x390` / `390x844`). The engine's `Math.min(0.05, rawDt)` clamp preserves deterministic ball/rig physics without tunneling, while hardware-accelerated desktop/mobile GPUs run at native `60 FPS` (`<= 5` GPU `SkinnedMesh` actors, `<= 120` tris per crowd fan).
- **Localhost Preview Cross-Origin Standings Fetch**: When running on `http://127.0.0.1:4183`, the landing-page global `Win % Standings` card displays `Failed to fetch` due to production CORS origin restrictions on `https://api.rajchandra.me`; on production `https://games.rajchandra.me/games/world-cricket-league/` (`09g_authenticated_agent_session.png`), global standings and authenticated profiles load with HTTP `200`.


---

## Wave 20 — Wicket Replay, Running Celebration, Walk-In & Over-Gap (`v5.56.0`)

- **Verification Lead**: `@wicket-qa-release` (integrating `@wicket-engine`, `@wicket-scene`, and `@wicket-ui`)
- **Test & Build Gate**: `54/54` Vitest test files (`549/549` tests passing, including `144/144` across all 5 World Cricket League suites) and `npm run build` (`0` errors across all 32 HTML routes).
- **Live `/agent-browser` Multimodal Gameplay Verification (`1280x800`, `390x844`, `844x390`)**:
  1. **Dynamic Running Bowler Celebration (`live_celebration`, `2.0s`)**: Verified in live gameplay (`strip_01_bowler_running_celebration.png`, `wcl_wave20_live_gameplay.webm` `02:03–03:28`) that on wicket impact (`bowled` / `lbw` / `caught`), the bowler physically sprints off the pitch across the mowed turf along a curved `>7m` celebration arc (`~5.0–6.3 m/s`, alternating leg-stride cycle, velocity-aligned yaw, grass footstep dust puffs, and nearby fielder/keeper pivot celebrations) rather than standing static, while locking the dismissed outgoing batsman (`*Rohit 0 (1) OUT`) on the field and HUD.
  2. **Moving Broadcast UI Wipe into `Replay` & Separate Full-Delivery Wicket Replay (`replay_wipe_in` `0.45s` -> `delivery_replay` `2.8s`)**: Verified (`strip_02_wipe_and_full_delivery_replay.png`, `.webm` `03:32–05:37`) that `CricketBroadcastTransition` (`computeBroadcastWipeMotion` synced 1:1 to `wicketSequence.wipeProgress`) sweeps across the viewport into **`• Replay`** mode (`cricket-replay-status-pill` + skippable `cricket-wicket-replay-pill`, `0px²` overlap) and plays the full recorded delivery (`180`-frame rolling buffer from bowler run-up at `z = -16.2` with ball in hand -> release at `z = -8.95` -> flight trail & pitch bounce -> dismissal impact) before the batsman swaps. Fixed 1 QA timing defect (`#64` -> `#65`) where `CricketBroadcastTransition` previously used a fixed `460ms` wall-clock CSS animation instead of `wipe.progress` under `<60 FPS` rendering.
  3. **Moving Broadcast UI Wipe Back to `Live` & New Batsman Walk-In Pause (`live_wipe_out` `0.45s` -> `batter_walk_in` `1.9s`)**: Verified (`strip_03_live_wipe_and_batter_walkin.png`, `.webm` `05:38–06:36`) that the emerald `Live · Back to Live` stinger sweeps back to **`• Live`** (`cricket-live-status-pill`), swapping in the incoming batsman (`Virat Kohli`) walking across the turf carrying his bat (`"New batter · Virat Kohli · Walking to crease"` -> `"Taking guard"`, `*Kohli 0 (0)`) and double-tapping guard at the popping crease before the next bowler `runup`.
  4. **Between-Overs Gap (`OVER_BREAK_DURATION_SEC = 2.5s`)**: Verified (`strip_04_between_overs_gap_and_mobile.png`, `.webm` `18:23–19:54`) a comfortable `2.5s` pause between ball `0.6` and Over 2 ball `1.1` surfacing `cricket-over-break-banner` (`"End of over 1 · 2 runs, 1 wkt · IND 2-1 · Next: Zampa"`) and updating field/keeper positioning cleanly before the next over begins.
  5. **Zero Errors & Zero Multi-Viewport HUD Clipping**: Verified `0` uncaught page errors, `0` `console.error` messages, and `0px²` HUD overlap / `0px` horizontal overflow across Desktop (`1280x800`), Mobile Portrait (`390x844`), and Mobile Landscape (`844x390`).

---

## Wave 21 — Broadcast Pacing, Bowler Game Consciousness, Slip Facing, Ball-Follow Zoom, Stadium LED Boards, Spoken Commentary & 14 Team Celebrations (`v5.57.0`)

- **Verification Lead**: `@wave21-qa-release` (integrating `@pace-field-engine`, `@rig-batsman-visuals`, `@broadcast-cam-audio`, and `@broadcast-ui`)
- **Test & Build Gate**: `54/54` Vitest test files (`560/560` tests passing, including `199/199` across all 9 World Cricket League engine, bowling, rig, textures, human textures, 3D scene, audio, broadcast, and page suites) and `npm run build` (`0` errors across all 32 HTML routes).
- **Live `/agent-browser` Multimodal Gameplay Verification (`1280x800`, `390x844`, `844x390`)**:
  1. **Slowed-Down Broadcast Pacing & Unmissable Mid-Screen Wipes**: Verified live across an unskipped wicket and full 6-ball over (`strip_03_slow_wicket_broadcast_wipes_replay_walkin_overbreak.png`, `desktop_1280x800_telemetry.json`) that `live_celebration` (`3.8s` configured / `3.75s` observed), `replay_wipe_in` (`1.05s`, centered dwell `-6% -> +6%` displaying **`Replay · Wicket Delivery · Bowled`** in `08a_slow_wipe_to_replay_midscreen.png`), `delivery_replay` (`5.6s`, natural `1.0x` run-up/flight decelerating smoothly to `0.45x` slow-motion impact in `08b_wicket_full_delivery_replay_runup.png` & `08c_wicket_full_delivery_replay_slowmo_impact.png`), `live_wipe_out` (`1.05s`, centered **`Live · Back to Match · Kohli`** in `08d_slow_wipe_to_live_midscreen.png`), `batter_walk_in` (`3.6s`, `"New batter · Virat Kohli · Walking to crease"` in `09_incoming_batter_walk_in.png`), and `overBreak` (`4.2s`, `"End of over 1 · 10 runs, 1 wkt · IND 10-1 · Next: Zampa"` in `10_between_overs_break_4_2s.png`) are unhurried and clearly legible.
  2. **Bowler Game Consciousness — Ball Return to Keeper & Pre-Bowl Field Readiness Gate**: Verified live (`strip_01_slips_pursuit_return_throw_bowler_wait.png`, `03_ball_return_throw_to_keeper.png`, `04b_ready_bowler_waiting_field_readiness.png`) that non-boundary fielded balls animate a smooth parabolic throw back into the Wicketkeeper's gloves (`return_to_keeper -> keeper_received`, `from: [0, 1.45, -10.06] -> to: [0.11, 1.05, 14.09]`, surfacing `"Return throw to keeper"`), and `ready -> runup` holds while displaced fielders jog back (`5.2 m/s`) within `<= 0.30m` of `(homeX, homeZ)` and align facing the batsman (`waitingForFielders: true`, surfacing `"Fielders returning to marks"`).
  3. **1st & 2nd Slip + All-Fielder Batter-Facing Fix**: Verified visually from both `Behind` (`01_desktop_behind_live_stance_and_slips.png`) and `Front` (`01b_desktop_front_pro_batsman_and_slips.png`) cameras and quantitatively across `75` live `ready` samples (`minSlip1Dot: 0.9981`, `minSlip2Dot: 0.9983`, `minAllFieldersDot: 0.9981`, `violations: []`, `rotation.x = 0, rotation.z = 0`) that BOTH 1st Slip (`#8`) and 2nd Slip (`#23`) and every stationary fielder look straight at the batsman (`z = 8.40`), never toward the `+Z` boundary.
  4. **Honest Continuous Pursuit in Gaps & Deep-Boundary Catch Caps**: Verified across `93` live `ball_in_play` pursuit samples (`maxFielderStepSpeedMps: 7.3 <= 7.5`, `phantomTeleports: 0`) that Mid-Off and Mid-On physically sprinted `27.05m` chasing a `77m` straight drive cleanly through the gap to the `68m` boundary rope (`05_boundary_four_led_boards.png`), and on a `79m` lofted six peaking at `y = 15.50m` (`50` samples `> 2.35m` passing directly over the `30m` inner-circle fielder in `06_boundary_six_led_boards.png`), `innerCircleCatchesOnDeepShots === 0`.
  5. **`Behind` Camera Live Ball-Follow + Dynamic Broadcast Zoom**: Verified live (`02_pursuit_behind_cam_follow.png`, `05_boundary_four_led_boards.png`, `06_boundary_six_led_boards.png`, `04_bowler_waiting_field_readiness.png`) that `Behind` camera stays locked at `[0.22, 5.85, 29.8]` (`fov: 35°`) through delivery/flight, crane-elevates & pans (`maxPanX: 8.14m`, `maxY: 12.43m`) while widening `fov -> 42.49°` on high lofted arcs and telephoto zooming (`fov -> 27.51°`) at the boundary rope, and pulls out wide (`y -> 12.80m`, `fov -> 42.49°`) during `live_celebration` to frame the entire fielding team huddling together while zooming in (`fov -> 23.81°`) on slow-mo stump impact during `delivery_replay`.
  6. **Perimeter (`r = 75.5m`) & Mid-Tier Fascia (`r = 95.2m`) `FOUR`, `SIX`, and `OUT` Stadium LED Boards**: Verified visually (`strip_02_stadium_led_boards_four_six_out.png`, `ledEventsSeen: { four: 97, six: 64, out: 159 }`) that both stadium LED rings dynamically display emerald **`FOUR · 4 · FOUR`** (`05_boundary_four_led_boards.png`), gold **`SIX · 6 · SIX`** (`06_boundary_six_led_boards.png`), and crimson **`OUT · WICKET · OUT`** (`08a_slow_wipe_to_replay_midscreen.png`, `12_portrait_390x844_post_shot_hud.png`), restoring `games.rajchandra.me` when live play resumes.
  7. **Spoken Broadcast Voice Commentary & Multi-Layered Crowd Cheer Audio**: Verified `8` live `speechSynthesis.speak` commentary utterances across `en-AU` (`hype`), `en-GB` (`storyteller`), and `en-IN` (`tactician`) voices covering wickets, batter walk-ins, boundary fours, sixes, dot/defensive balls, and end-of-over summaries (`cancelledOnMute: true` via `stopCricketCommentarySpeech`), paired with `143` live Web Audio foley/crowd nodes and verified pink-noise crowd cheer RMS swell (`rms: 0.00745`, `peak: 0.07189`).
  8. **Upgraded Pro 3D Batsman Model & 14 Full-Team Celebrations**: Verified the athletic V-tapered batsman torso (`315` verts, `<= 5` GPU `SkinnedMesh`es preserved), sculpted 3-knee-roll cane-fluted batting pads, split-finger gloves, vented helmet, pressed English willow bat, dejected outgoing batter walk-off (`dismissedWalkOff.phase: 'walking_off'`), and all `9` fielders + Wicketkeeper converging with the bowler (`convergingFielders: 9`, `keeperAction: 'celebrate_run'`, `14` `WCL_BOWLER_CELEBRATIONS` variations), with `.webm` gameplay videos recorded across `1280x800`, `390x844`, and `844x390` (`0` console/page errors, `0px²` HUD overlap).
