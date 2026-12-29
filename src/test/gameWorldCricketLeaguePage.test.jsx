import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BOWLING_LENGTH_PRESETS,
  BROADCAST_WIPE_DURATION_MS,
  CAREER_RECORD_STORAGE_KEY,
  CRICKET_MATCH_ROLES,
  CRICKET_MODE_LEADERBOARDS,
  GameWorldCricketLeaguePage,
  HUD_CONTINUOUS_SYNC_INTERVAL_MS,
  RADAR_BATTER_Y,
  RADAR_CENTER,
  WCL_TUTORIAL_STORAGE_KEY,
  buildBallByBallCommentaryLog,
  buildCricketShareMoment,
  buildHudSyncKey,
  buildInitialSpokenCommentaryKeys,
  buildStripOutcomePillClass,
  buildSwipeTrailGeometry,
  canSkipCricketPhase,
  classifySwipeGesture,
  cleanCricketCopy,
  computeBroadcastWipeMotion,
  computeLiveRunRates,
  computeOverallCareerStats,
  computeRadarAimDeg,
  computeSwipeDirectionDeg,
  computeWinLossStats,
  draw2DCricketBroadcast,
  extractCommentaryMeta,
  formatBallOutcomeCard,
  formatBatterWalkInBanner,
  formatCelebrationLabel,
  formatCompactBowlerStyle,
  formatCreaseGuardLabel,
  formatDramaBanner,
  formatEconomyRate,
  formatFieldReadinessBanner,
  formatOverBallFromBalls,
  formatOverBreakBanner,
  formatPitchLengthBadge,
  formatShotCallout,
  formatTeamCelebrationBanner,
  formatTimingFeedback,
  getCommentaryBadgeClass,
  getCricketDifficultyMeta,
  getCricketModeLeaderboard,
  getDrsChipClass,
  getFieldPresetDisplay,
  getScreenCreaseStepDelta,
  getScreenDirectionDeg,
  getWicketReplayBadge,
  groupOverHistory,
  hasCompletedCricketTutorial,
  isCoarsePointerDevice,
  mapStagePointToBowlingAim,
  normalizeCricketCameraMode,
  normalizeMatchRole,
  projectCricket2D,
  projectFieldRadarPoint,
  readCricketCareerRecord,
  resolveBroadcastStatus,
  resolveCoachingCueSpec,
  resolveHudActiveBatters,
  resolveSpokenCommentaryCue,
} from '../pages/GameWorldCricketLeaguePage.jsx';
import * as engineModule from '../services/games/worldCricketLeagueEngine.js';
import * as bowlingModule from '../services/games/worldCricketBowlingEngine.js';
import * as broadcastModule from '../services/games/worldCricketBroadcast.js';
import * as audioModule from '../services/games/worldCricketAudio.js';
import { setSoundMuted } from '../services/sound.js';
import { markOnboardingSeen } from '../services/onboarding.js';
import {
  GAMING_HUB_RUN_COMPLETED_EVENT,
  readStudyBreakProfile,
  resetStudyBreakProfileForTest,
} from '../services/studyBreakProfile.js';

vi.mock('../services/adsManager.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    initAds: vi.fn(),
    unlockActionAds: vi.fn(),
  };
});

vi.mock('../services/h5Ads.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    initH5AdsPlacement: vi.fn(),
    requestInterRunBreak: vi.fn().mockResolvedValue({ supported: false, shown: false }),
  };
});

vi.mock('../services/analytics.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    initAnalytics: vi.fn(),
    startSessionMilestones: vi.fn(() => () => {}),
    startGameUsageTracker: vi.fn(() => () => {}),
    trackEvent: vi.fn(),
    trackGameStarted: vi.fn(),
    trackGameCompleted: vi.fn(),
    trackLevelUp: vi.fn(),
    trackUsageAction: vi.fn(),
  };
});

import { unlockActionAds } from '../services/adsManager.js';
import {
  trackGameCompleted,
  trackGameStarted,
  trackLevelUp,
} from '../services/analytics.js';
import { requestInterRunBreak } from '../services/h5Ads.js';

function createFake2DContext() {
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    setLineDash: vi.fn(),
    createRadialGradient: vi.fn(() => ({
      addColorStop: vi.fn(),
    })),
  };
}

function mock2DCanvasContext() {
  const fakeCtx = createFake2DContext();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((type) =>
    type === '2d' ? fakeCtx : null
  );
  return fakeCtx;
}

beforeEach(() => {
  window.localStorage?.clear?.();
  window.localStorage?.setItem?.(WCL_TUTORIAL_STORAGE_KEY, '1');
  resetStudyBreakProfileForTest();
  markOnboardingSeen();
  vi.clearAllMocks();
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  window.scrollTo = vi.fn();
  if (typeof window.PointerEvent === 'undefined') {
    window.PointerEvent = MouseEvent;
  }
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('World Cricket League UI helpers & 2D broadcast fallback', () => {
  it('maps directional swipes, crease steps, and screen directions cleanly across behind and front cameras', () => {
    expect(normalizeCricketCameraMode('behind')).toBe('behind');
    expect(normalizeCricketCameraMode('front')).toBe('front');
    expect(normalizeCricketCameraMode('tv_front')).toBe('front');
    expect(normalizeCricketCameraMode()).toBe('behind');

    expect(getScreenDirectionDeg('left', 'front')).toBe(48);
    expect(getScreenDirectionDeg('right', 'front')).toBe(-48);
    expect(getScreenDirectionDeg('straight', 'front')).toBe(0);
    expect(getScreenDirectionDeg('left', 'behind')).toBe(-48);
    expect(getScreenDirectionDeg('right', 'behind')).toBe(48);
    expect(getScreenDirectionDeg('straight', 'behind')).toBe(0);

    // Screen-aligned crease stepping: left/right always match screen perspective
    expect(getScreenCreaseStepDelta('left', 'behind')).toBeCloseTo(-0.18, 4);
    expect(getScreenCreaseStepDelta('right', 'behind')).toBeCloseTo(0.18, 4);
    expect(getScreenCreaseStepDelta('left', 'front')).toBeCloseTo(0.18, 4);
    expect(getScreenCreaseStepDelta('right', 'front')).toBeCloseTo(-0.18, 4);
    expect(getScreenCreaseStepDelta('center', 'behind')).toBe(0);

    expect(formatCreaseGuardLabel(0)).toBe('Mid');
    expect(formatCreaseGuardLabel(0.05)).toBe('Mid');
    expect(formatCreaseGuardLabel(0.36)).toBe('Off');
    expect(formatCreaseGuardLabel(-0.36)).toBe('Leg');

    expect(getCricketModeLeaderboard('blitz').gameId).toBe('world-cricket-league');
    expect(getCricketModeLeaderboard('world_cup').gameId).toBe('world-cricket-league-world-cup');
    expect(getCricketModeLeaderboard('league').gameId).toBe('world-cricket-league-world-cup');
    expect(getCricketModeLeaderboard('test_series').gameId).toBe('world-cricket-league-test-series');
    expect(getCricketModeLeaderboard('endless').gameId).toBe('world-cricket-league');
    expect(getCricketModeLeaderboard('unknown').gameId).toBe('world-cricket-league');

    // Career W/L & Economy helpers
    expect(computeWinLossStats({ wins: 3, losses: 1 })).toEqual({
      wins: 3,
      losses: 1,
      played: 4,
      winPct: 75,
      lossPct: 25,
      label: '75% (3W-1L)',
    });
    expect(computeWinLossStats({})).toEqual({
      wins: 0,
      losses: 0,
      played: 0,
      winPct: 0,
      lossPct: 0,
      label: '0W-0L',
    });
    expect(
      computeOverallCareerStats({
        blitz: { wins: 2, losses: 1 },
        world_cup: { wins: 1, losses: 1 },
        test_series: { wins: 0, losses: 0 },
      })
    ).toMatchObject({ wins: 3, losses: 2, played: 5, winPct: 60, lossPct: 40 });
    expect(computeOverallCareerStats(null).played).toBe(0);
    expect(formatEconomyRate(14, 12)).toBe('7.0');
    expect(formatEconomyRate(0, 0)).toBe('0.0');

    window.localStorage.setItem(CAREER_RECORD_STORAGE_KEY, 'not-json');
    expect(readCricketCareerRecord().blitz).toEqual({ wins: 0, losses: 0 });
    window.localStorage.setItem(CAREER_RECORD_STORAGE_KEY, JSON.stringify('bad-shape'));
    expect(readCricketCareerRecord().world_cup).toEqual({ wins: 0, losses: 0 });
    window.localStorage.setItem(
      CAREER_RECORD_STORAGE_KEY,
      JSON.stringify({ blitz: { wins: 4, losses: 1 } })
    );
    expect(readCricketCareerRecord().blitz).toEqual({ wins: 4, losses: 1 });
    window.localStorage.removeItem(CAREER_RECORD_STORAGE_KEY);

    // Behind-stumps orientation: Left = Leg (-), Right = Off (+), upward +-18 deg cone = 0 (Straight)
    expect(computeSwipeDirectionDeg(0, -80, 'behind')).toBe(0);
    expect(computeSwipeDirectionDeg(14, -60, 'behind')).toBe(0);
    expect(computeSwipeDirectionDeg(-18, -60, 'behind')).toBe(0);
    expect(computeSwipeDirectionDeg(25, -60, 'behind')).toBe(23);
    expect(computeSwipeDirectionDeg(-60, -60, 'behind')).toBe(-45);
    expect(computeSwipeDirectionDeg(60, -60, 'behind')).toBe(45);
    expect(computeSwipeDirectionDeg(-120, 0, 'behind')).toBe(-75);
    expect(computeSwipeDirectionDeg(120, 0, 'behind')).toBe(75);
    expect(computeSwipeDirectionDeg(-40, 20, 'behind')).toBe(-75);
    expect(computeSwipeDirectionDeg(0, 0, 'behind')).toBe(0);

    // Front (behind-bowler) orientation: Left = Off (+), Right = Leg (-), upward +-18 deg cone = 0 (Straight)
    expect(computeSwipeDirectionDeg(0, -80, 'front')).toBe(0);
    expect(computeSwipeDirectionDeg(-15, -60, 'front')).toBe(0);
    expect(computeSwipeDirectionDeg(15, -60, 'front')).toBe(0);
    expect(computeSwipeDirectionDeg(-60, -60, 'front')).toBe(45);
    expect(computeSwipeDirectionDeg(60, -60, 'front')).toBe(-45);
    expect(computeSwipeDirectionDeg(-120, 0, 'front')).toBe(75);
    expect(computeSwipeDirectionDeg(120, 0, 'front')).toBe(-75);
    expect(computeSwipeDirectionDeg(0, 0, 'front')).toBe(0);
  });

  it('formats center-screen ball outcome cards across all 5 tiers without exclamation marks', () => {
    expect(formatBallOutcomeCard(null)).toBeNull();

    const six = formatBallOutcomeCard({
      kind: 'six',
      token: '6',
      runs: 6,
      shotName: 'Helicopter Shot',
      distanceM: 108,
      timingGrade: 'perfect',
    });
    expect(six.badge).toBe('6');
    expect(six.title).toBe('SIX');
    expect(six.subline).toBe('Helicopter Shot · 108m · Perfect');

    const sixGood = formatBallOutcomeCard({
      kind: 'six',
      token: '6',
      runs: 6,
      shotName: 'Slog Sweep',
      distanceM: 88,
      timingGrade: 'good',
    });
    expect(sixGood.subline).toBe('Slog Sweep · 88m · Good');

    const sixFallback = formatBallOutcomeCard({ kind: 'six', token: '6', runs: 6 });
    expect(sixFallback.subline).toBe('Maximum');

    const four = formatBallOutcomeCard({
      kind: 'four',
      token: '4',
      runs: 4,
      shotName: 'Cover Drive',
      distanceM: 74,
    });
    expect(four.badge).toBe('4');
    expect(four.title).toBe('FOUR');
    expect(four.subline).toBe('Cover Drive · 74m');
    expect(formatBallOutcomeCard({ kind: 'four', token: '4', runs: 4 }).subline).toBe('Boundary');

    const single = formatBallOutcomeCard({
      kind: 'runs',
      token: '1',
      runs: 1,
      shotName: 'Flick',
      distanceM: 24,
    });
    expect(single.badge).toBe('+1');
    expect(single.title).toBe('1 Run');
    expect(single.subline).toBe('Flick · 24m');

    const two = formatBallOutcomeCard({ kind: 'runs', token: '2', runs: 2 });
    expect(two.badge).toBe('+2');
    expect(two.title).toBe('2 Runs');
    expect(two.subline).toBe('Quick running');

    const dotReach = formatBallOutcomeCard({
      kind: 'dot',
      token: '•',
      runs: 0,
      missReason: 'out_of_reach',
    });
    expect(dotReach.badge).toBe('•');
    expect(dotReach.subline).toBe('Out of reach');
    expect(formatBallOutcomeCard({ kind: 'dot', token: '•', runs: 0, headline: 'Beaten' }).subline).toBe('Beaten');
    expect(formatBallOutcomeCard({ kind: 'dot', token: '•', runs: 0 }).subline).toBe('Dot ball');

    const bowled = formatBallOutcomeCard({
      kind: 'wicket',
      token: 'W',
      runs: 0,
      dismissalType: 'bowled',
    });
    expect(bowled.badge).toBe('OUT');
    expect(bowled.subline).toBe('Bowled · Timber');
    expect(formatBallOutcomeCard({ kind: 'wicket', token: 'W', dismissalType: 'lbw' }).subline).toBe(
      'LBW · Trapped in front'
    );
    expect(formatBallOutcomeCard({ kind: 'wicket', token: 'W', dismissalType: 'caught' }).subline).toBe('Caught');
  });

  it('formats broadcast shot callouts across sixes, fours, runs, dots, wickets, and milestones without exclamation marks', () => {
    expect(formatShotCallout(null, null)).toBeNull();
    expect(formatShotCallout(null, 25)).toEqual({ tone: 'milestone', headline: 'Milestone · 25 Runs' });
    expect(formatShotCallout(null, 50)).toEqual({ tone: 'milestone', headline: 'Half-Century · 50 Runs' });
    expect(formatShotCallout(null, 100)).toEqual({ tone: 'milestone', headline: 'Century · 100 Runs' });

    const six = formatShotCallout({
      shotName: 'Cover Drive',
      distanceM: 104,
      runs: 6,
      isSix: true,
      isBoundary4: false,
      isWicket: false,
      timingGrade: 'perfect',
    });
    expect(six).toEqual({ tone: 'six', headline: 'SIX · 104m · Cover Drive · Perfect' });

    const four = formatShotCallout({
      shotName: 'Straight Drive',
      distanceM: 72,
      runs: 4,
      isSix: false,
      isBoundary4: true,
      isWicket: false,
      timingGrade: 'good',
    });
    expect(four).toEqual({ tone: 'four', headline: 'FOUR · 72m · Straight Drive · Good' });

    const single = formatShotCallout({
      shotName: 'Flick',
      distanceM: 22,
      runs: 1,
      isSix: false,
      isBoundary4: false,
      isWicket: false,
      timingGrade: 'early',
    });
    expect(single).toEqual({ tone: 'runs', headline: 'Flick · 22m · 1 run · Early' });

    const doubleRun = formatShotCallout({
      shotName: 'On Drive',
      distanceM: 38,
      runs: 2,
      isSix: false,
      isBoundary4: false,
      isWicket: false,
      timingGrade: 'late',
    });
    expect(doubleRun).toEqual({ tone: 'runs', headline: 'On Drive · 38m · 2 runs · Late' });

    const dot = formatShotCallout({
      shotName: 'Defensive Push',
      distanceM: 4,
      runs: 0,
      isWicket: false,
      timingGrade: 'miss',
    });
    expect(dot).toEqual({ tone: 'dot', headline: 'Defensive Push · Dot ball' });

    expect(
      formatShotCallout({ isWicket: true, dismissalType: 'bowled' })
    ).toEqual({ tone: 'wicket', headline: 'OUT · Bowled · Timber' });
    expect(
      formatShotCallout({ isWicket: true, dismissalType: 'lbw' })
    ).toEqual({ tone: 'wicket', headline: 'OUT · LBW · Trapped in front' });
    expect(
      formatShotCallout({ isWicket: true, dismissalType: 'caught', caughtBy: 'Deep Midwicket' })
    ).toEqual({ tone: 'wicket', headline: 'OUT · Caught in the deep' });
    expect(
      formatShotCallout({ isWicket: true, dismissalType: 'caught', caughtBy: 'Cover' })
    ).toEqual({ tone: 'wicket', headline: 'OUT · Caught · Cover' });
    expect(
      formatShotCallout({ isWicket: true, dismissalType: 'caught', caughtBy: null })
    ).toEqual({ tone: 'wicket', headline: 'OUT · Caught in the deep' });

    expect(six.headline).not.toContain('!');
    expect(four.headline).not.toContain('!');
  });

  it('formats pitch length badges, swipe trail SVG geometry, and over history groups cleanly', () => {
    expect(formatPitchLengthBadge('yorker')?.label).toBe('Yorker');
    expect(formatPitchLengthBadge('yorker')?.className).toContain('text-amber-200');
    expect(formatPitchLengthBadge('full')?.label).toBe('Full');
    expect(formatPitchLengthBadge('full')?.className).toContain('text-emerald-200');
    expect(formatPitchLengthBadge('short')?.label).toBe('Short');
    expect(formatPitchLengthBadge('short')?.className).toContain('text-orange-200');
    expect(formatPitchLengthBadge('good')?.label).toBe('Good');
    expect(formatPitchLengthBadge('good')?.className).toContain('text-sky-200');
    expect(formatPitchLengthBadge('unknown')).toBeNull();
    expect(formatPitchLengthBadge(null)).toBeNull();

    expect(buildSwipeTrailGeometry(null)).toBeNull();
    const loftGeo = buildSwipeTrailGeometry({
      startX: 200,
      startY: 260,
      stageW: 600,
      stageH: 400,
      directionDeg: 35,
      dist: 60,
      loft: true,
    });
    expect(loftGeo.viewBox).toBe('0 0 600 400');
    expect(loftGeo.stroke).toBe('#F59E0B');
    expect(loftGeo.curvePath).toMatch(/^M /);
    expect(loftGeo.headPath).toMatch(/^M /);

    const fallbackGeo = buildSwipeTrailGeometry({
      startX: 0,
      startY: 0,
      stageW: 0,
      stageH: 0,
      directionDeg: -45,
      dist: 0,
      loft: false,
    });
    expect(fallbackGeo.viewBox).toBe('0 0 560 380');
    expect(fallbackGeo.stroke).toBe('#10B981');

    // Front camera swipe LEFT yields +45 Off world angle and renders trail pointing LEFT (tipX < originX)
    const frontLeftGeo = buildSwipeTrailGeometry({
      startX: 250,
      startY: 260,
      stageW: 600,
      stageH: 400,
      directionDeg: 45,
      cameraMode: 'front',
      dist: 60,
      loft: false,
    });
    expect(frontLeftGeo.tipX).toBeLessThan(frontLeftGeo.originX);

    expect(groupOverHistory(null)).toEqual([]);
    expect(groupOverHistory([])).toEqual([]);
    expect(groupOverHistory(['4', '6', '1', '•', 'W', '2', '6'])).toEqual([
      { overNumber: 1, balls: ['4', '6', '1', '•', 'W', '2'] },
      { overNumber: 2, balls: ['6'] },
    ]);

    // Field radar projection, click-to-aim angle (behind + front), field preset display, and skip guard
    const centerRadar = projectFieldRadarPoint(0, 0);
    expect(centerRadar).toEqual({ x: RADAR_CENTER, y: RADAR_CENTER });
    const clampedHigh = projectFieldRadarPoint(200, -200, 'behind');
    expect(clampedHigh.x).toBe(114);
    expect(clampedHigh.y).toBe(6);
    // In front, full 180° rotation flips BOTH X and Y around RADAR_CENTER:
    // Off (+x) -> LEFT (x < center), Leg (-x) -> RIGHT (x > center), bowler-end (-z) -> BOTTOM (y > center)
    const behindOffPt = projectFieldRadarPoint(30, -10, 'behind');
    const frontOffPt = projectFieldRadarPoint(30, -10, 'front');
    const frontLegPt = projectFieldRadarPoint(-30, -10, 'front');
    expect(frontOffPt.x).toBeLessThan(RADAR_CENTER);
    expect(frontOffPt.y).toBeGreaterThan(RADAR_CENTER);
    expect(frontOffPt.x).toBeCloseTo(2 * RADAR_CENTER - behindOffPt.x, 4);
    expect(frontOffPt.y).toBeCloseTo(2 * RADAR_CENTER - behindOffPt.y, 4);
    expect(frontLegPt.x).toBeGreaterThan(RADAR_CENTER);
    expect(frontLegPt.y).toBeGreaterThan(RADAR_CENTER);

    const radarRect = { left: 0, top: 0, width: 120, height: 120 };
    expect(computeRadarAimDeg(60, 20, radarRect, 'behind')).toBe(0);
    expect(computeRadarAimDeg(95, RADAR_BATTER_Y - 35, radarRect, 'behind')).toBe(45);
    expect(computeRadarAimDeg(25, RADAR_BATTER_Y - 35, radarRect, 'behind')).toBe(-45);
    expect(computeRadarAimDeg(10, 100, radarRect, 'behind')).toBe(-75);
    expect(computeRadarAimDeg(110, 100, radarRect, 'behind')).toBe(75);
    // In front (180° rotated), batter sits at top (frontBatterY = 2 * RADAR_CENTER - RADAR_BATTER_Y),
    // straight down is 0°, bottom-left aims Off (+45), bottom-right aims Leg (-45), behind-top clamps ±75
    const frontBatterY = 2 * RADAR_CENTER - RADAR_BATTER_Y;
    expect(computeRadarAimDeg(60, 100, radarRect, 'front')).toBe(0);
    expect(computeRadarAimDeg(25, frontBatterY + 35, radarRect, 'front')).toBe(45);
    expect(computeRadarAimDeg(95, frontBatterY + 35, radarRect, 'front')).toBe(-45);
    expect(computeRadarAimDeg(10, 20, radarRect, 'front')).toBe(75);
    expect(computeRadarAimDeg(110, 20, radarRect, 'front')).toBe(-75);
    expect(computeRadarAimDeg(60, 20, null)).toBe(0);
    expect(computeRadarAimDeg(NaN, 20, radarRect)).toBe(0);

    expect(getFieldPresetDisplay({ id: 'spread', label: 'Boundary Spread', shortLabel: 'Spread' })).toEqual({
      id: 'spread',
      label: 'Boundary Spread',
      shortLabel: 'Spread',
    });
    expect(getFieldPresetDisplay({ id: 'attacking', label: 'Attacking Ring' })).toEqual({
      id: 'attacking',
      label: 'Attacking Ring',
      shortLabel: 'Attacking Ring',
    });
    expect(getFieldPresetDisplay({})).toEqual({
      id: 'balanced',
      label: 'Balanced',
      shortLabel: 'Balanced',
    });
    expect(getFieldPresetDisplay(null)).toEqual({
      id: 'balanced',
      label: 'Balanced',
      shortLabel: 'Balanced',
    });

    expect(canSkipCricketPhase(null)).toBe(false);
    expect(canSkipCricketPhase({ status: 'innings_over', phase: 'ball_result', phaseTimerSec: 1 })).toBe(false);
    expect(canSkipCricketPhase({ status: 'playing', phase: 'ball_result', phaseTimerSec: 0.2 })).toBe(false);
    expect(canSkipCricketPhase({ status: 'playing', phase: 'ball_result', phaseTimerSec: 0.5 })).toBe(true);
    expect(
      canSkipCricketPhase({
        status: 'playing',
        phase: 'ball_in_play',
        fielding: { phase: 'throw_flight', phaseElapsedSec: 0.2 },
      })
    ).toBe(false);
    expect(
      canSkipCricketPhase({
        status: 'playing',
        phase: 'ball_in_play',
        fielding: { phase: 'throw_flight', phaseElapsedSec: 0.4 },
      })
    ).toBe(true);
    expect(canSkipCricketPhase({ status: 'playing', phase: 'flight' })).toBe(false);
  });

  it('projects coordinates and draws complete 2D broadcast pitch with wicketkeeper across cameras and themes', () => {
    const center = projectCricket2D(0, 0, 560, 380, 'behind');
    expect(center.x).toBe(280);
    expect(center.y).toBe(190);
    const offBehind = projectCricket2D(20, 0, 560, 380, 'behind');
    const offFront = projectCricket2D(20, 0, 560, 380, 'front');
    expect(offBehind.x).toBeGreaterThan(280);
    expect(offFront.x).toBeLessThan(280);

    const ctx = createFake2DContext();
    const fakeCanvas = { width: 560, height: 380, getContext: () => ctx };

    // Safe no-op on null inputs
    draw2DCricketBroadcast(null, null, false);
    draw2DCricketBroadcast({ getContext: () => null }, {}, false);

    const base = engineModule.createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 101 });
    for (const length of ['yorker', 'full', 'short', 'good']) {
      draw2DCricketBroadcast(
        fakeCanvas,
        {
          ...base,
          phase: 'flight',
          shotLoft: length === 'yorker',
          keeper: { x: 0.2, y: 0, z: 13.1, homeZ: 13.1, action: length === 'yorker' ? 'gather' : 'crouch' },
          delivery: {
            ...base.delivery,
            pitchSpot: { x: 0.1, z: 4.5, length, line: 'off' },
            flightProgress: length === 'yorker' ? 0.92 : 0.45,
            inSweetSpotWindow: length === 'yorker',
          },
          ball: { ...base.ball, visible: true, x: 0.1, y: 1.8, z: 3.5 },
          bat: { ...base.bat, isSwinging: true, swingProgress: 0.5, swingDirectionDeg: 30 },
          hawkEyeDelivery: [
            { x: 0.3, y: 2.0, z: -9.1, t: 0 },
            { x: 0.1, y: 0.2, z: 4.5, t: 0.4 },
          ],
          hawkEyeShot: [
            { x: 0, y: 0.7, z: 8.75, t: 0 },
            { x: 25, y: 9.2, z: -30, t: 1.1 },
          ],
          fielders: base.fielders.map((f, idx) => ({ ...f, isChasing: idx === 0 })),
          lastShot: length === 'full' ? { isSix: true } : length === 'short' ? { isBoundary4: true } : null,
        },
        length === 'short' || length === 'good',
        { active: true, directionDeg: -35 },
        length === 'short' ? 'behind' : 'front'
      );
    }

    // Bowled shattered stumps rendering in dark mode (without explicit keeper object uses fallback position)
    draw2DCricketBroadcast(
      fakeCanvas,
      {
        ...base,
        phase: 'bowled',
        keeper: null,
        ball: { ...base.ball, visible: true, x: 0, y: 0.3, z: 10.2, hasBouncedInPlay: true },
        stumpDebris: base.stumpDebris.map((d) => ({ ...d, hit: true })),
        hawkEyeShot: [
          { x: 0, y: 0.5, z: 8.75, t: 0 },
          { x: 10, y: 0.2, z: 0, t: 0.6 },
        ],
      },
      true,
      null,
      'behind'
    );

    expect(ctx.fillRect).toHaveBeenCalled();
    expect(ctx.ellipse).toHaveBeenCalled();
    expect(ctx.createRadialGradient).toHaveBeenCalled();
    expect(ctx.stroke).toHaveBeenCalled();
  });
});

describe('GameWorldCricketLeaguePage interactive flows', () => {
  it('enforces 100% edgeToEdge fullscreen gate, Career W/L record, Win % Standings, Star-Sports broadcast strip, HowToPlayCard, pause/resume/end, and clean copy', () => {
    const ctx = mock2DCanvasContext();
    window.localStorage.setItem(
      CAREER_RECORD_STORAGE_KEY,
      JSON.stringify({
        blitz: { wins: 3, losses: 1 },
        world_cup: { wins: 2, losses: 0 },
        test_series: { wins: 1, losses: 2 },
      })
    );

    const { container } = render(<GameWorldCricketLeaguePage />);

    // 2D fallback rendered; landing keeps header clean without career/win-rate chrome
    expect(screen.getByTestId('world-cricket-2d-canvas')).toBeInTheDocument();
    expect(ctx.fillRect).toHaveBeenCalled();
    expect(screen.queryByTestId('cricket-best-hud')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cricket-career-record')).not.toBeInTheDocument();

    // Per-mode Win % Standings tabs render cleanly above GameLeaderboard
    const lbTabs = screen.getByTestId('cricket-leaderboard-tabs');
    expect(within(lbTabs).getAllByRole('tab')).toHaveLength(3);
    fireEvent.click(screen.getByTestId('cricket-lb-tab-blitz'));
    expect(screen.getByTestId('cricket-lb-tab-blitz')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Win % Standings')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('cricket-lb-tab-world_cup'));
    expect(screen.getByTestId('cricket-lb-tab-world_cup')).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByTestId('cricket-lb-tab-test_series'));
    expect(screen.getByTestId('cricket-lb-tab-test_series')).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByTestId('cricket-lb-tab-blitz'));

    // Fullscreen-only gate active inline with edgeToEdge={true}; no live broadcast strip inline
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-edge-to-edge', 'true');
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();
    expect(screen.queryByTestId('cricket-mode-blitz')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cricket-broadcast-strip')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cricket-bottom-scorecard')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cricket-field-radar')).not.toBeInTheDocument();

    // Inputs & arena controls are absent/ignored outside fullscreen
    const stage = screen.getByTestId('world-cricket-stage');
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.queryByTestId('cricket-btn-leg')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cricket-btn-loft')).not.toBeInTheDocument();
    fireEvent.pointerDown(stage, { clientX: 200, clientY: 200 });
    fireEvent.pointerMove(stage, { clientX: 120, clientY: 140 });
    fireEvent.pointerUp(stage, { clientX: 120, clientY: 140 });
    expect(stage).toHaveAttribute('data-aim', '0');
    expect(stage).toHaveAttribute('data-loft', 'false');
    expect(trackGameStarted).not.toHaveBeenCalled();

    // Enter fullscreen via unified Play CTA -> Unified GameIntroOverlay Start screen opens inside Top Layer
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('cricket-prematch-nudge')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-intro-overlay')).toHaveTextContent('Two Minute Break');
    expect(screen.getByTestId('cricket-intro-overlay')).toHaveTextContent('Read. Time. Six.');
    expect(screen.getByTestId('cricket-prematch-summary')).toHaveTextContent(
      'Target Blitz · 2 ov (3W) · Sporting Track · India vs Australia · Bat Chase · Medium'
    );
    fireEvent.click(screen.getByTestId('cricket-prematch-start-btn'));
    expect(screen.queryByTestId('cricket-prematch-nudge')).not.toBeInTheDocument();
    expect(stage).toHaveClass('w-full', 'h-full', 'rounded-none', 'border-0');
    expect(stage).not.toHaveClass('md:max-w-[1440px]');
    expect(trackGameStarted).toHaveBeenCalledWith({
      gameId: 'world-cricket-league',
      mode: 'blitz',
      restart: false,
    });
    // Chromeless top stage: no legacy arena-fullscreen-header; top-right circular yellow Pause button mounted cleanly
    expect(screen.queryByTestId('arena-fullscreen-header')).not.toBeInTheDocument();
    expect(screen.queryByTestId('arena-metrics')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-pause-btn')).toBeInTheDocument();

    // Translucent Dynamic Bottom Broadcast Strip (100% pure TV data) + Retro Sticky Action Dock
    const broadcastStrip = screen.getByTestId('cricket-broadcast-strip');
    expect(broadcastStrip).toBeInTheDocument();
    expect(broadcastStrip).toHaveClass(
      'w-full',
      'bg-[#0F172A]/65',
      'backdrop-blur-sm',
      'border-t',
      'border-white/15',
      'text-white'
    );
    const dynamicSlot = screen.getByTestId('cricket-strip-dynamic-slot');
    expect(broadcastStrip.contains(dynamicSlot)).toBe(true);
    const bottomScorecard = screen.getByTestId('cricket-bottom-scorecard');
    expect(bottomScorecard).toBeInTheDocument();
    expect(within(bottomScorecard).queryByTestId('cricket-scorecard-btn')).not.toBeInTheDocument();
    expect(within(bottomScorecard).queryByTestId('cricket-camera-toggle')).not.toBeInTheDocument();
    expect(within(bottomScorecard).queryByTestId('cricket-radar-toggle')).not.toBeInTheDocument();
    const retroDock = screen.getByTestId('cricket-retro-dock');
    expect(retroDock).toBeInTheDocument();
    expect(within(retroDock).getByTestId('cricket-scorecard-btn')).toHaveTextContent('Card');
    expect(within(retroDock).getByTestId('cricket-camera-toggle')).toBeInTheDocument();
    expect(within(retroDock).getByTestId('cricket-radar-toggle')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-live-score')).toHaveTextContent('0-0');
    expect(screen.getByTestId('cricket-live-overs')).toHaveTextContent('0.0 / 2 ov');
    expect(screen.getByTestId('cricket-striker-hud')).toHaveTextContent(/\*Rohit 0 \(0\)/);
    expect(screen.getByTestId('cricket-nonstriker-hud')).toHaveTextContent(/KL Rahul 0 \(0\)/);
    expect(screen.getByTestId('cricket-striker-mobile')).toHaveTextContent(/\*Rohit 0\(0\)/);
    expect(screen.getByTestId('cricket-partnership-mobile')).toHaveTextContent("P'ship 0(0)");
    expect(screen.getByTestId('cricket-target-badge')).toHaveTextContent(/Target \d+.*Need \d+ off 12/);
    expect(screen.getByTestId('cricket-bowler-figures')).toHaveTextContent(/\d+-\d+ \(0\.0\)/);
    expect(screen.getByTestId('cricket-over-strip')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-scorecard-btn')).toHaveTextContent('Card');
    expect(screen.getByTestId('cricket-field-preset')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-field-radar')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-radar-preset-label')).toBeInTheDocument();

    // 1st-Innings Target Brief banner displays & dismisses cleanly
    const firstInningsBrief = screen.getByTestId('cricket-first-innings-brief');
    expect(firstInningsBrief).toHaveTextContent(/1st Inns:/);
    fireEvent.pointerDown(firstInningsBrief, { clientX: 100, clientY: 80 });
    fireEvent.click(screen.getByTestId('cricket-first-innings-brief-dismiss'));
    expect(screen.queryByTestId('cricket-first-innings-brief')).not.toBeInTheDocument();

    // Default camera is behind-stumps ('behind') with L left / O right radar and Leg | Straight | Off pads
    expect(stage).toHaveAttribute('data-camera', 'behind');
    const cameraToggle = screen.getByTestId('cricket-camera-toggle');
    expect(cameraToggle).toHaveTextContent('Behind');
    expect(cameraToggle).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('cricket-btn-leg')).toHaveAttribute('data-screen-side', 'left');
    expect(screen.getByTestId('cricket-btn-off')).toHaveAttribute('data-screen-side', 'right');
    expect(screen.getByTestId('cricket-radar-left-label')).toHaveTextContent('L');
    expect(screen.getByTestId('cricket-radar-right-label')).toHaveTextContent('O');

    // Typography & copy invariants: zero exclamation marks, zero TV Cam branding, zero bold/uppercase tracked classes, valid Tailwind v3 opacities
    expect(container.textContent).not.toContain('!');
    expect(container.textContent).not.toContain('TV Cam');
    const allClassNames = Array.from(container.querySelectorAll('[class]'))
      .map((el) => el.getAttribute('class') || '')
      .join(' ');
    const opacityMatches = [...allClassNames.matchAll(/(?:bg|border|text|ring)-[^\s"']+\/(\d+)/g)].map(
      (m) => Number(m[1])
    );
    for (const op of opacityMatches) {
      expect(op % 5).toBe(0);
    }
    expect(screen.getByTestId('cricket-pause-btn')).toHaveClass('rounded-full');
    expect(screen.getByTestId('cricket-opponent-dot')).toHaveClass('ring-1', 'ring-white/50');
    expect(screen.queryByTestId('cricket-pitch-length-badge')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-over-ball-0')).toHaveClass('border-white/30');

    // Toggle field radar OFF then back ON
    const radarToggle = screen.getByTestId('cricket-radar-toggle');
    expect(radarToggle).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(radarToggle);
    expect(radarToggle).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByTestId('cricket-field-radar')).not.toBeInTheDocument();
    fireEvent.click(radarToggle);
    expect(radarToggle).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('cricket-field-radar')).toBeInTheDocument();

    // Escape during chromeless active play opens in-fullscreen GamePauseOverlay (staying in fullscreen)
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('cricket-paused-overlay')).toBeInTheDocument();

    // Inputs ignored while paused
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(stage).toHaveAttribute('data-aim', '0');

    // Second Escape while paused (or Exit Full Screen) drops to inline paused card
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-paused-overlay')).toBeInTheDocument();

    // Resume re-enters fullscreen (with 3-2-1-GO! countdown)
    fireEvent.click(screen.getByTestId('arena-resume-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(screen.getByTestId('cricket-countdown-overlay')).toBeInTheDocument();

    // Pause via keyboard P / button -> Exit Full Screen -> inline End Game resets to inline gate
    fireEvent.keyDown(window, { key: 'p' });
    expect(screen.getByTestId('cricket-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('cricket-pause-exit-btn'));
    expect(screen.getByTestId('arena-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('arena-end-game-btn'));
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();

    // Enter again -> Start -> Pause -> End Game at 0 progress exits cleanly to inline gate
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    fireEvent.click(screen.getByTestId('cricket-prematch-start-btn'));
    fireEvent.click(screen.getByTestId('cricket-pause-btn'));
    fireEvent.click(screen.getByTestId('cricket-pause-end-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();

    // HowToPlayCard below arena
    const htpToggle = screen.getByTestId('how-to-play-toggle-world-cricket-league');
    expect(htpToggle).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(htpToggle);
    expect(htpToggle).toHaveAttribute('aria-expanded', 'false');
    expect(window.localStorage.getItem('sb_htp_world-cricket-league')).toBe('0');
  }, 15000);

  it('supports configurable Match Setup (3 chase formats, custom overs/wickets, 5 global pitches, 8 teams, 2021 WC XI customizer), quick-tap pads, keyboard controls, and directional canvas swipe', () => {
    mock2DCanvasContext();
    const baseFlightState = {
      ...engineModule.createCricketMatchState({ mode: 'blitz', playerTeamId: 'ind', seed: 2026 }),
      phase: 'flight',
      ball: {
        x: 0.05,
        y: 0.72,
        z: 6.2,
        vx: 0,
        vy: 0,
        vz: 18,
        visible: true,
        rotation: { x: 0, y: 0, z: 0 },
        spinRate: { x: 20, y: 0, z: 0 },
        hasBouncedInPlay: false,
        bounceCountInPlay: 0,
        carryDistanceM: 0,
        radialDistM: 6.2,
        shotDistanceM: 0,
      },
    };

    const { container } = render(<GameWorldCricketLeaguePage initialState={baseFlightState} />);

    // Landing stays clean without setup button; Match Setup opens inside fullscreen via Pause menu
    expect(screen.queryByTestId('cricket-landing-setup-btn')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('cricket-pause-btn'));
    fireEvent.click(screen.getByTestId('cricket-setup-btn'));
    expect(screen.getByTestId('cricket-setup-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('cricket-setup-close-btn'));
    expect(screen.queryByTestId('cricket-setup-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-paused-overlay')).toBeInTheDocument();
    const stage = screen.getByTestId('world-cricket-stage');

    // Open in-stage Match Setup -> verify 4-Tab Stepper, 3 chase formats (Endless removed!), custom overs/wickets, 5 global pitches & 2021 WC XI customizer
    fireEvent.click(screen.getByTestId('cricket-setup-btn'));
    const setupOverlay = screen.getByTestId('cricket-setup-overlay');
    expect(setupOverlay).toBeInTheDocument();
    fireEvent.pointerDown(setupOverlay, { clientX: 100, clientY: 100 });
    expect(screen.getByTestId('cricket-setup-tab-mode')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('cricket-setup-tab-pitch')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-setup-tab-squad')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-setup-tab-challenge')).toBeInTheDocument();
    expect(screen.queryByTestId('cricket-mode-endless')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-setup-first-innings')).toHaveTextContent(/1st Inns:/);

    // Step to Tab 2 (Pitch & Overs): Blitz overs selector 2 / 3 / 5 / 10 with dynamic wickets 3W / 5W / 5W / 8W
    fireEvent.click(screen.getByTestId('cricket-setup-next-btn'));
    expect(screen.getByTestId('cricket-setup-tab-pitch')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('cricket-overs-2')).toHaveTextContent('2 ov · 3W');
    expect(screen.getByTestId('cricket-overs-3')).toHaveTextContent('3 ov · 5W');
    expect(screen.getByTestId('cricket-overs-5')).toHaveTextContent('5 ov · 5W');
    expect(screen.getByTestId('cricket-overs-10')).toHaveTextContent('10 ov · 8W');

    // Back to Tab 1 -> switch to 2021 World Cup -> Tab 2 overs update to 2 / 5 / 10 / 20 (10W)
    fireEvent.click(screen.getByTestId('cricket-setup-prev-btn'));
    fireEvent.click(screen.getByTestId('cricket-mode-world_cup'));
    fireEvent.click(screen.getByTestId('cricket-setup-tab-pitch'));
    expect(screen.getByTestId('cricket-overs-20')).toHaveTextContent('20 ov · 10W');
    fireEvent.click(screen.getByTestId('cricket-overs-10'));
    expect(screen.getByTestId('cricket-overs-10')).toHaveAttribute('aria-checked', 'true');

    // Select Green Seamer pitch from 5 global pitches
    expect(within(screen.getByTestId('cricket-pitch-selector')).getAllByRole('radio')).toHaveLength(5);
    fireEvent.click(screen.getByTestId('cricket-pitch-green'));
    expect(screen.getByTestId('cricket-pitch-green')).toHaveAttribute('aria-checked', 'true');

    // Step to Tab 3 (Team & 2021 XI) -> Select Australia & verify Playing XI Customizer
    fireEvent.click(screen.getByTestId('cricket-setup-tab-squad'));
    fireEvent.click(screen.getByTestId('cricket-team-aus'));
    const ausSquad = engineModule.getTeamSquad('aus');
    const squadCustomizer = screen.getByTestId('cricket-squad-customizer');
    expect(squadCustomizer).toHaveTextContent('AUS Playing XI (11/11)');
    expect(screen.getByTestId('cricket-team-bat-rating')).toHaveTextContent(/BAT \d+/);
    expect(screen.getByTestId('cricket-team-bwl-rating')).toHaveTextContent(/BWL \d+/);

    // Toggle off first player -> 10/11 validation shown & Start Match disabled
    fireEvent.click(screen.getByTestId(`cricket-squad-player-${ausSquad[0].id}`));
    expect(squadCustomizer).toHaveTextContent('AUS Playing XI (10/11)');
    expect(screen.getByTestId('cricket-xi-validation')).toHaveTextContent('Select 1 more player');
    expect(screen.getByTestId('cricket-setup-apply-btn')).toBeDisabled();

    // Toggle on 2 bench players -> 12/11 validation shown & Start Match still disabled
    fireEvent.click(screen.getByTestId(`cricket-squad-player-${ausSquad[11].id}`));
    fireEvent.click(screen.getByTestId(`cricket-squad-player-${ausSquad[12].id}`));
    expect(squadCustomizer).toHaveTextContent('AUS Playing XI (12/11)');
    expect(screen.getByTestId('cricket-xi-validation')).toHaveTextContent('Remove 1 player');
    expect(screen.getByTestId('cricket-setup-apply-btn')).toBeDisabled();

    // Click Reset XI -> restores default 11/11 and enables Start Match
    fireEvent.click(screen.getByTestId('cricket-reset-xi-btn'));
    expect(squadCustomizer).toHaveTextContent('AUS Playing XI (11/11)');
    expect(screen.queryByTestId('cricket-xi-validation')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-setup-apply-btn')).toBeEnabled();

    // Swap one starter with one bench player (11/11) and apply match setup
    fireEvent.click(screen.getByTestId(`cricket-squad-player-${ausSquad[10].id}`));
    fireEvent.click(screen.getByTestId(`cricket-squad-player-${ausSquad[11].id}`));
    expect(container.textContent).not.toContain('!');

    fireEvent.click(screen.getByTestId('cricket-setup-apply-btn'));
    expect(screen.queryByTestId('cricket-setup-overlay')).not.toBeInTheDocument();
    expect(stage).toHaveAttribute('data-mode', 'world_cup');
    expect(stage).toHaveAttribute('data-overs', '10');
    expect(stage).toHaveAttribute('data-pitch', 'green');
    expect(stage).toHaveAttribute('data-team', 'aus');
    expect(screen.getByTestId('cricket-lb-tab-world_cup')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('cricket-stage-chip')).toHaveTextContent('Qualifier');

    // Switch to Test Series (5 / 10 / 15 / 20 overs) and apply (verifying summary line first)
    fireEvent.click(screen.getByTestId('cricket-pause-btn'));
    fireEvent.click(screen.getByTestId('cricket-setup-btn'));
    expect(screen.getByTestId('cricket-setup-summary')).toHaveTextContent('2021 World Cup · 10 ov (8W) · Green Seamer · Australia');
    fireEvent.click(screen.getByTestId('cricket-mode-test_series'));
    fireEvent.click(screen.getByTestId('cricket-setup-tab-pitch'));
    expect(screen.getByTestId('cricket-overs-15')).toHaveTextContent('15 ov · 10W');
    fireEvent.click(screen.getByTestId('cricket-overs-15'));
    fireEvent.click(screen.getByTestId('cricket-pitch-dusty'));
    fireEvent.click(screen.getByTestId('cricket-setup-apply-btn'));
    expect(stage).toHaveAttribute('data-mode', 'test_series');
    expect(stage).toHaveAttribute('data-overs', '15');
    expect(stage).toHaveAttribute('data-pitch', 'dusty');
    expect(screen.getByTestId('cricket-stage-chip')).toHaveTextContent('1st Test');

    // Open setup from Pause -> test Escape, Back to Pitch (restoring Pause), and Restart buttons
    fireEvent.click(screen.getByTestId('cricket-pause-btn'));
    fireEvent.click(screen.getByTestId('cricket-setup-btn'));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('cricket-setup-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-paused-overlay')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('cricket-setup-btn'));
    fireEvent.click(screen.getByTestId('cricket-setup-resume-btn'));
    expect(screen.queryByTestId('cricket-setup-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-paused-overlay')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('cricket-setup-btn'));
    fireEvent.click(screen.getByTestId('cricket-setup-restart-btn'));
    expect(screen.queryByTestId('cricket-setup-overlay')).not.toBeInTheDocument();

    // Quick-tap direction pads + Ground/Loft toggle (default Behind: Left = Leg -48, Right = Off +48)
    expect(screen.getByTestId('cricket-btn-leg')).toHaveAttribute('data-screen-side', 'left');
    expect(screen.getByTestId('cricket-btn-off')).toHaveAttribute('data-screen-side', 'right');
    fireEvent.click(screen.getByTestId('cricket-btn-off'));
    expect(stage).toHaveAttribute('data-aim', '48');
    fireEvent.click(screen.getByTestId('cricket-btn-straight'));
    expect(stage).toHaveAttribute('data-aim', '0');
    fireEvent.click(screen.getByTestId('cricket-btn-leg'));
    expect(stage).toHaveAttribute('data-aim', '-48');

    const loftBtn = screen.getByTestId('cricket-btn-loft');
    expect(loftBtn).toHaveAttribute('aria-pressed', 'false');
    expect(loftBtn).toHaveTextContent('Ground');
    fireEvent.click(loftBtn);
    expect(loftBtn).toHaveAttribute('aria-pressed', 'true');
    expect(loftBtn).toHaveTextContent('Loft');
    fireEvent.click(loftBtn);
    expect(loftBtn).toHaveAttribute('aria-pressed', 'false');

    // Keyboard controls in default behind: A/Left -> -48 (Leg, screen-left), W -> 0, D/Right -> +48 (Off, screen-right)
    fireEvent.keyDown(window, { key: 'a' });
    expect(stage).toHaveAttribute('data-aim', '-48');
    fireEvent.keyDown(window, { key: 'w' });
    expect(stage).toHaveAttribute('data-aim', '0');
    fireEvent.keyDown(window, { key: 'd' });
    expect(stage).toHaveAttribute('data-aim', '48');
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(stage).toHaveAttribute('data-aim', '0');

    // Toggle Behind -> Front: buttons, keyboard, crease steps & radar orient cleanly to behind-bowler Front view
    const camToggle = screen.getByTestId('cricket-camera-toggle');
    fireEvent.click(camToggle);
    expect(camToggle).toHaveTextContent('Front');
    expect(stage).toHaveAttribute('data-camera', 'front');
    expect(screen.getByTestId('cricket-btn-off')).toHaveAttribute('data-screen-side', 'left');
    expect(screen.getByTestId('cricket-btn-leg')).toHaveAttribute('data-screen-side', 'right');
    expect(screen.getByTestId('cricket-radar-left-label')).toHaveTextContent('O');
    expect(screen.getByTestId('cricket-radar-right-label')).toHaveTextContent('L');
    fireEvent.keyDown(window, { key: 'a' });
    expect(stage).toHaveAttribute('data-aim', '48');
    fireEvent.keyDown(window, { key: 'd' });
    expect(stage).toHaveAttribute('data-aim', '-48');
    fireEvent.keyDown(window, { key: 'w' });
    expect(stage).toHaveAttribute('data-aim', '0');

    // Switch back to Behind for canvas swipe tests
    fireEvent.click(camToggle);
    expect(camToggle).toHaveTextContent('Behind');
    expect(stage).toHaveAttribute('data-camera', 'behind');

    // Space toggles loft; Shift temporarily holds loft until keyup
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(stage).toHaveAttribute('data-loft', 'true');
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(stage).toHaveAttribute('data-loft', 'false');

    fireEvent.keyDown(window, { key: 'Shift' });
    expect(stage).toHaveAttribute('data-loft', 'true');
    fireEvent.keyUp(window, { key: 'Shift' });
    expect(stage).toHaveAttribute('data-loft', 'false');

    // Keyboard ignored when targeting an input or button (Enter/Space)
    const dummyInput = document.createElement('input');
    document.body.appendChild(dummyInput);
    fireEvent.keyDown(dummyInput, { key: 'ArrowLeft' });
    expect(stage).toHaveAttribute('data-aim', '0');
    dummyInput.remove();

    fireEvent.keyDown(screen.getByTestId('cricket-btn-leg'), { key: 'Enter' });
    fireEvent.keyDown(screen.getByTestId('cricket-btn-leg'), { key: ' ', code: 'Space' });
    expect(stage).toHaveAttribute('data-loft', 'false');

    // Keyboard restart (r)
    fireEvent.keyDown(window, { key: 'r' });
    expect(trackGameStarted).toHaveBeenLastCalledWith({
      gameId: 'world-cricket-league-test-series',
      mode: 'test_series',
      restart: true,
    });

    // Direct canvas directional swipe in default behind: Left -> Leg, Right -> Off, Up -> Straight
    fireEvent.pointerDown(stage, { clientX: 200, clientY: 220 });
    fireEvent.pointerMove(stage, { clientX: 204, clientY: 218 }); // < 10px ignored
    fireEvent.pointerMove(stage, { clientX: 150, clientY: 170 }); // Left swipe -> Leg in behind
    expect(screen.getByTestId('cricket-swipe-indicator')).toHaveTextContent(/Leg/);
    fireEvent.pointerMove(stage, { clientX: 250, clientY: 170 }); // Right swipe -> Off in behind
    expect(screen.getByTestId('cricket-swipe-indicator')).toHaveTextContent(/Off/);
    fireEvent.pointerMove(stage, { clientX: 200, clientY: 150 }); // Straight swipe
    expect(screen.getByTestId('cricket-swipe-indicator')).toHaveTextContent(/Straight/);
    fireEvent.pointerUp(stage, { clientX: 200, clientY: 150 });
    expect(screen.queryByTestId('cricket-swipe-indicator')).not.toBeInTheDocument();

    // Pointer cancel & window blur clean up active swipe
    fireEvent.pointerDown(stage, { clientX: 200, clientY: 220 });
    fireEvent.pointerMove(stage, { clientX: 240, clientY: 180 });
    fireEvent.pointerCancel(stage);
    expect(screen.queryByTestId('cricket-swipe-indicator')).not.toBeInTheDocument();
    fireEvent(window, new Event('blur'));
  }, 15000);

  it('triggers immediate swipe swing during flight, quick flick release, and quick tap swing', () => {
    mock2DCanvasContext();
    const swingSpy = vi.spyOn(engineModule, 'triggerBatSwing');
    const flightState = {
      ...engineModule.createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 9 }),
      phase: 'flight',
      bat: {
        ...engineModule.createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 9 }).bat,
        hasSwungThisBall: false,
      },
    };

    const { unmount } = render(<GameWorldCricketLeaguePage initialState={flightState} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    const stage = screen.getByTestId('world-cricket-stage');

    // Immediate swing trigger during pointerMove (>= 28px in flight)
    fireEvent.pointerDown(stage, { clientX: 200, clientY: 200 });
    fireEvent.pointerMove(stage, { clientX: 250, clientY: 160 });
    fireEvent.pointerUp(stage, { clientX: 250, clientY: 160 });
    expect(swingSpy).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ directionDeg: expect.any(Number) })
    );
    unmount();

    // Quick flick release (16..27px on pointerUp)
    swingSpy.mockClear();
    const { unmount: unmount2 } = render(<GameWorldCricketLeaguePage initialState={flightState} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    const stage2 = screen.getByTestId('world-cricket-stage');
    fireEvent.pointerDown(stage2, { clientX: 200, clientY: 200 });
    fireEvent.pointerUp(stage2, { clientX: 180, clientY: 194 });
    expect(swingSpy).toHaveBeenCalledTimes(1);
    unmount2();

    // Quick tap (< 16px on pointerUp in flight)
    swingSpy.mockClear();
    render(<GameWorldCricketLeaguePage initialState={flightState} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    const stage3 = screen.getByTestId('world-cricket-stage');
    fireEvent.pointerDown(stage3, { clientX: 200, clientY: 200 });
    fireEvent.pointerUp(stage3, { clientX: 202, clientY: 201 });
    expect(swingSpy).toHaveBeenCalledTimes(1);
  });

  it('drives simulation events, audio, shot callouts, World League stage win -> Next Match -> Champions Cup, and leaderboard recording', async () => {
    mock2DCanvasContext();
    vi.useFakeTimers();

    const audioSpy = vi.spyOn(audioModule, 'playCricketEventAudio').mockReturnValue(true);
    const runCompletedListener = vi.fn();
    window.addEventListener(GAMING_HUB_RUN_COMPLETED_EVENT, runCompletedListener);

    let stepNum = 0;
    vi.spyOn(engineModule, 'stepCricketSimulation').mockImplementation((curr) => {
      stepNum += 1;
      if (stepNum === 1) {
        return {
          state: { ...curr, phase: 'ball_in_play' },
          events: [{ type: 'bat_sweet', timingGrade: 'perfect', shotName: 'Cover Drive', exitSpeedKmh: 136 }],
        };
      }
      if (stepNum === 2) {
        return {
          state: {
            ...curr,
            phase: 'ball_result',
            runs: 26,
            score: 26,
            ballsBowled: 3,
            oversText: '0.3',
            runsNeeded: 0,
            ballsRemaining: 9,
            fours: 2,
            sixes: 3,
            highestShotM: 104,
            longestSixM: 104,
            strikeRate: 866.7,
            overHistory: ['4', 'W', '6', '1', '•'],
            currentOver: ['4', 'W', '6', '1', '•'],
            shotHistory: [
              { dirDeg: 35, distanceM: 74, runs: 4, isSix: false, isBoundary4: true, isWicket: false, shotName: 'Cover Drive' },
              { dirDeg: 0, distanceM: 0, runs: 0, isSix: false, isBoundary4: false, isWicket: true, shotName: 'Bowled' },
              { dirDeg: -22, distanceM: 104, runs: 6, isSix: true, isBoundary4: false, isWicket: false, shotName: 'Helicopter Shot' },
              { dirDeg: -45, distanceM: 28, runs: 1, isSix: false, isBoundary4: false, isWicket: false, shotName: 'Flick' },
              { dirDeg: 0, distanceM: 0, runs: 0, isSix: false, isBoundary4: false, isWicket: false, shotName: 'Dot ball' },
            ],
            lastShot: {
              shotName: 'Cover Drive',
              timingGrade: 'perfect',
              distanceM: 104,
              runs: 6,
              isSix: true,
              isBoundary4: false,
              isWicket: false,
            },
          },
          events: [
            { type: 'boundary_6', runs: 6, distanceM: 104 },
            { type: 'milestone', milestone: 25, runs: 26 },
          ],
        };
      }
      if (stepNum === 3) {
        return {
          state: { ...curr, phase: 'runup' },
          events: [{ type: 'bat_miss', timingDeltaMs: -260 }],
        };
      }
      if (stepNum === 4) {
        return {
          state: { ...curr, phase: 'flight' },
          events: [{ type: 'bat_miss', timingDeltaMs: 280 }],
        };
      }
      if (stepNum === 5) {
        return {
          state: { ...curr, phase: 'ball_in_play' },
          events: [{ type: 'bat_edge', timingGrade: 'edge', shotName: 'Edged', exitSpeedKmh: 68 }],
        };
      }
      if (stepNum === 6) {
        return {
          state: {
            ...curr,
            phase: 'victory',
            status: 'victory',
            matchOutcome: 'won',
            resultSummary: 'Won by 5 wickets',
            runs: 26,
            score: 26,
            targetRuns: 18,
            runsNeeded: 0,
          },
          events: [{ type: 'victory', stageIndex: 0 }],
        };
      }
      return { state: curr, events: [] };
    });

    render(<GameWorldCricketLeaguePage initialMode="world_cup" initialOvers={2} initialTeamId="ind" />);

    // Stays paused inline until fullscreen
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(stepNum).toBe(0);

    // Start fullscreen -> confirm Pre-Match Nudge
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('cricket-prematch-start-btn'));

    // Frame 1: bat_sweet live callout
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.getByTestId('cricket-shot-callout')).toHaveTextContent('Cover Drive · 136 km/h · Perfect');
    expect(audioSpy).toHaveBeenCalled();

    // Frame 2: boundary_6 + milestone + ball_result callout inside translucent broadcast strip dynamic slot
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    const dynamicSlot = screen.getByTestId('cricket-strip-dynamic-slot');
    expect(screen.getByTestId('cricket-broadcast-strip').contains(dynamicSlot)).toBe(true);
    expect(screen.queryByTestId('cricket-shot-callout-wrap')).not.toBeInTheDocument();
    const calloutBanner = screen.getByTestId('cricket-shot-callout');
    expect(dynamicSlot.contains(calloutBanner)).toBe(true);
    expect(calloutBanner).toHaveClass('sb-tile-pop');
    expect(calloutBanner).toHaveTextContent('SIX · 104m · Cover Drive · Perfect');
    expect(screen.getByTestId('cricket-live-score')).toHaveTextContent('26-0');
    expect(screen.getByTestId('cricket-live-overs')).toHaveTextContent('0.3 / 2 ov');
    expect(screen.getByTestId('celebration-burst')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-over-ball-0')).toHaveTextContent('4');
    expect(screen.getByTestId('cricket-over-ball-1')).toHaveTextContent('W');
    expect(screen.getByTestId('cricket-over-ball-2')).toHaveTextContent('6');
    expect(screen.getByTestId('cricket-over-ball-3')).toHaveTextContent('1');
    expect(screen.getByTestId('cricket-over-ball-4')).toHaveTextContent('•');

    // Frame 3: runup clears callout cleanly
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.queryByTestId('cricket-shot-callout')).not.toBeInTheDocument();

    // Frame 4: late bat_miss callout
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.getByTestId('cricket-shot-callout')).toHaveTextContent('Late swing · Missed');

    // Frame 5: bat_edge callout
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.getByTestId('cricket-shot-callout')).toHaveTextContent('Edged · 68 km/h · Edge');

    // Frame 6: victory -> PostGameResultCard hero first, plus Full Scorecard button opening 5-tab Match Center
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.getByTestId('cricket-result-card')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-result-banner')).toHaveTextContent('Won by 5 wickets');
    expect(screen.getByTestId('cricket-summary-heading')).toHaveTextContent('Qualifier Won');
    expect(screen.getByTestId('cricket-summary-longest-label')).toHaveTextContent('Longest Six');
    expect(screen.getByTestId('cricket-summary-longest')).toHaveTextContent('104m');
    expect(screen.getByTestId('cricket-result-card')).toHaveTextContent('+25 XP');

    // Open Full Scorecard & Match Center modal -> inspect Wagon Wheel, Over-by-Over, and Scorecard, then return to Result
    fireEvent.click(screen.getByTestId('cricket-open-scorecard-btn'));
    expect(screen.getByTestId('cricket-summary-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-wagon-wheel')).toBeInTheDocument();
    expect(screen.getAllByTestId('cricket-wagon-ray')).toHaveLength(3);
    expect(screen.getByTestId('cricket-summary-over-1')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-scorecard-table')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-bowling-card')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('cricket-summary-back-btn'));
    expect(screen.queryByTestId('cricket-summary-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-result-card')).toBeInTheDocument();
    expect(runCompletedListener).toHaveBeenCalledTimes(1);
    expect(runCompletedListener.mock.calls[0][0].detail).toMatchObject({
      gameId: 'world-cricket-league-world-cup',
      score: 1,
      label: 'Win',
    });
    expect(readCricketCareerRecord().world_cup).toEqual({ wins: 1, losses: 0 });
    expect(trackLevelUp).not.toHaveBeenCalled();
    expect(trackGameCompleted).toHaveBeenCalledWith(
      expect.objectContaining({
        gameId: 'world-cricket-league-world-cup',
        mode: 'world_cup',
        score: expect.any(Number),
        won: true,
      })
    );
    expect(unlockActionAds).toHaveBeenCalledWith({ trigger: 'world_cricket_match_won' });
    expect(requestInterRunBreak).toHaveBeenCalledTimes(1);

    // Click Next Match -> advances to Quarter-Final carrying score
    fireEvent.click(screen.getByTestId('cricket-next-stage-btn'));
    expect(screen.queryByTestId('cricket-result-card')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-stage-chip')).toHaveTextContent('QF');

    window.removeEventListener(GAMING_HUB_RUN_COMPLETED_EVENT, runCompletedListener);
  });

  it('handles innings_over loss recording (score=0), live Card scorecard modal, Test Series progression, Play Again, Match Setup shortcut, and final World Cup Champions banner', async () => {
    mock2DCanvasContext();
    vi.useFakeTimers();

    const runCompletedListener = vi.fn();
    window.addEventListener(GAMING_HUB_RUN_COMPLETED_EVENT, runCompletedListener);

    // Case 1: Live Card scorecard modal (pauses sim, shows batters/FoW/bowling) then innings_over (loss -> score=0) in Blitz
    let called = false;
    const baseBlitz = engineModule.createCricketMatchState({ mode: 'blitz', playerTeamId: 'ind', seed: 12 });
    const richScorecard = baseBlitz.scorecard.map((row, idx) =>
      idx === 0
        ? { ...row, status: 'out', runs: 14, balls: 6, fours: 2, sixes: 0, dismissalText: 'b Starc' }
        : idx === 1
          ? { ...row, status: 'striker', runs: 18, balls: 5, fours: 1, sixes: 2 }
          : idx === 2
            ? { ...row, status: 'non_striker', runs: 2, balls: 1, fours: 0, sixes: 0 }
            : row
    );
    const liveWithWicket = {
      ...baseBlitz,
      runs: 34,
      wickets: 1,
      ballsBowled: 8,
      oversText: '1.2',
      strikerIndex: 1,
      nonStrikerIndex: 2,
      scorecard: richScorecard,
      partnership: { runs: 20, balls: 4 },
      fallOfWickets: [{ wicket: 1, runs: 14, oversText: '0.4', batterName: 'Rohit' }],
    };

    const stepSpy = vi.spyOn(engineModule, 'stepCricketSimulation').mockImplementation((curr) => {
      if (!called) {
        called = true;
        return {
          state: {
            ...curr,
            phase: 'innings_over',
            status: 'innings_over',
            matchOutcome: 'lost',
            resultSummary: 'Lost by 4 runs',
            inningsOverReason: 'all_out',
            runs: 34,
            score: 34,
            wickets: 3,
            ballsBowled: 8,
            oversText: '1.2',
            strikeRate: 425,
            highestShotM: 88,
          },
          events: [{ type: 'innings_over', reason: 'all_out' }],
        };
      }
      return { state: curr, events: [] };
    });

    const { container, unmount } = render(<GameWorldCricketLeaguePage initialState={liveWithWicket} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

    // Open Live Full Batting Scorecard via broadcast strip Card button -> pauses simulation
    fireEvent.click(screen.getByTestId('cricket-scorecard-btn'));
    const scorecardModal = screen.getByTestId('cricket-scorecard-modal');
    expect(scorecardModal).toBeInTheDocument();
    expect(screen.getByTestId('cricket-scorecard-table')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-scorecard-batter-0')).toHaveTextContent('b Starc');
    expect(screen.getByTestId('cricket-scorecard-batter-1')).toHaveTextContent('*KL Rahul');
    expect(screen.getByTestId('cricket-scorecard-fow')).toHaveTextContent('1-14 (Rohit, 0.4)');
    expect(screen.getByTestId('cricket-bowling-card')).toBeInTheDocument();
    expect(container.textContent).not.toContain('!');

    // Simulation & pointer inputs blocked while scorecard modal is open
    fireEvent.pointerDown(scorecardModal, { clientX: 50, clientY: 50 });
    await act(async () => {
      vi.advanceTimersByTime(32);
    });
    expect(stepSpy).not.toHaveBeenCalled();

    // Close via Escape, reopen, close via Resume button
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('cricket-scorecard-modal')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('cricket-scorecard-btn'));
    fireEvent.click(screen.getByTestId('cricket-scorecard-resume-btn'));
    expect(screen.queryByTestId('cricket-scorecard-modal')).not.toBeInTheDocument();

    // Advance frame -> innings_over loss recorded to career W/L AND Win % Standings (score=0, label='Loss')
    await act(async () => {
      vi.advanceTimersByTime(20);
    });

    expect(screen.getByTestId('cricket-result-card')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-result-banner')).toHaveTextContent('Lost by 4 runs');
    expect(screen.getByTestId('cricket-summary-heading')).toHaveTextContent('Chased Short');
    expect(screen.getByTestId('cricket-summary-runs')).toHaveTextContent('34/3');
    expect(screen.getByTestId('cricket-summary-longest-label')).toHaveTextContent('Longest Shot');
    expect(screen.getByTestId('cricket-summary-longest')).toHaveTextContent('88m');
    expect(screen.getByTestId('cricket-result-card')).toHaveTextContent('+10 XP');
    expect(screen.queryByTestId('cricket-next-stage-btn')).not.toBeInTheDocument();
    expect(unlockActionAds).toHaveBeenCalledWith({ trigger: 'world_cricket_innings_over' });
    expect(readCricketCareerRecord().blitz).toEqual({ wins: 0, losses: 1 });
    expect(runCompletedListener).toHaveBeenCalledTimes(1);
    expect(runCompletedListener.mock.calls[0][0].detail).toMatchObject({
      gameId: 'world-cricket-league',
      score: 0,
      label: 'Loss',
    });

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const shareBtn = screen.getByTestId('cricket-share-btn');
    expect(shareBtn).toBeInTheDocument();
    fireEvent.click(shareBtn);
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByTestId('share-score-sheet')).toBeInTheDocument();
    expect(screen.getByTestId('share-score-text-fallback')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('share-score-close-btn'));
    expect(screen.queryByTestId('share-score-sheet')).not.toBeInTheDocument();

    // Open Match Setup from result card & verify summary backdrop pointerDown stops propagation
    fireEvent.pointerDown(screen.getByTestId('cricket-summary-backdrop'), { clientX: 100, clientY: 100 });
    fireEvent.click(screen.getByTestId('cricket-summary-setup-btn'));
    expect(screen.getByTestId('cricket-setup-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('cricket-setup-close-btn'));

    // Click Play Again
    fireEvent.click(screen.getByTestId('cricket-play-again-btn'));
    expect(screen.queryByTestId('cricket-result-card')).not.toBeInTheDocument();
    unmount();

    // Case 2: 2021 World Cup Champions final victory
    const champState = {
      ...engineModule.createCricketMatchState({
        mode: 'world_cup',
        playerTeamId: 'ind',
        leagueStageIndex: 4,
      }),
      phase: 'victory',
      status: 'victory',
      matchOutcome: 'won',
      resultSummary: 'Won by 4 wickets',
      runs: 44,
      score: 160,
    };
    const { unmount: unmountChamp } = render(<GameWorldCricketLeaguePage initialState={champState} />);
    expect(screen.getByTestId('cricket-summary-heading')).toHaveTextContent('World Cup Champions');
    expect(screen.getByTestId('cricket-result-banner')).toHaveTextContent('Won by 4 wickets');
    expect(screen.queryByTestId('cricket-next-stage-btn')).not.toBeInTheDocument();

    // Game Page button from result card resets the match and returns to the inline Play gate (exits fullscreen)
    fireEvent.click(screen.getByTestId('cricket-summary-end-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.queryByTestId('cricket-result-card')).not.toBeInTheDocument();
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();
    unmountChamp();

    // Case 3: Test Series 1st Test loss still offers Next Match to advance to 2nd Test
    const testLossState = {
      ...engineModule.createCricketMatchState({
        mode: 'test_series',
        playerTeamId: 'ind',
        leagueStageIndex: 0,
      }),
      phase: 'innings_over',
      status: 'innings_over',
      matchOutcome: 'lost',
      inningsOverReason: 'overs_complete',
      runs: 10,
      score: 10,
      highestShotM: 0,
    };
    const { unmount: unmountTestLoss } = render(<GameWorldCricketLeaguePage initialState={testLossState} />);
    expect(screen.getByTestId('cricket-summary-heading')).toHaveTextContent('Chased Short · 1st Test');
    expect(screen.getByTestId('cricket-summary-longest')).toHaveTextContent('—');
    expect(screen.getByTestId('cricket-next-stage-btn')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('cricket-next-stage-btn'));
    expect(screen.getByTestId('cricket-stage-chip')).toHaveTextContent('2nd Test');
    unmountTestLoss();

    // Case 4: Test Series 1st Test win, World Cup loss, Blitz win & fallback broadcast strip without scorecard/activeBowler
    const testWinState = {
      ...engineModule.createCricketMatchState({
        mode: 'test_series',
        playerTeamId: 'ind',
        leagueStageIndex: 0,
      }),
      phase: 'victory',
      status: 'victory',
      matchOutcome: 'won',
      resultSummary: '',
      runs: 30,
      wickets: 2,
    };
    const { unmount: unmountTestWin } = render(<GameWorldCricketLeaguePage initialState={testWinState} />);
    expect(screen.getByTestId('cricket-summary-heading')).toHaveTextContent('1st Test Won');
    expect(screen.getByTestId('cricket-result-banner')).toHaveTextContent('Won by 3 wickets');
    unmountTestWin();

    const wcLossState = {
      ...engineModule.createCricketMatchState({
        mode: 'world_cup',
        playerTeamId: 'ind',
        leagueStageIndex: 0,
      }),
      phase: 'innings_over',
      status: 'innings_over',
      matchOutcome: 'lost',
      runs: 5,
    };
    const { unmount: unmountWcLoss } = render(<GameWorldCricketLeaguePage initialState={wcLossState} />);
    expect(screen.getByTestId('cricket-summary-heading')).toHaveTextContent('Chased Short · Qualifier');
    unmountWcLoss();

    const minimalFallbackState = {
      ...engineModule.createCricketMatchState({ mode: 'blitz', playerTeamId: 'ind', seed: 19 }),
      scorecard: null,
      activeBowler: null,
      activeBatter: { shortName: 'Kohli', name: 'Virat Kohli' },
      nonStriker: { shortName: 'Rohit', name: 'Rohit Sharma' },
    };
    render(<GameWorldCricketLeaguePage initialState={minimalFallbackState} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('cricket-striker-hud')).toHaveTextContent('*Kohli 0 (0)');
    expect(screen.getByTestId('cricket-nonstriker-hud')).toHaveTextContent('Rohit 0 (0)');
    expect(screen.getByTestId('cricket-bowler-figures')).toHaveTextContent(/km\/h/);
    fireEvent.click(screen.getByTestId('cricket-scorecard-btn'));
    fireEvent.click(screen.getByTestId('cricket-scorecard-close-btn'));
    expect(screen.queryByTestId('cricket-scorecard-modal')).not.toBeInTheDocument();

    window.removeEventListener(GAMING_HUB_RUN_COMPLETED_EVENT, runCompletedListener);
  });

  it('handles storage errors, dialog keyboard guard, milestone-only/four/wicket callouts, and missing pointer coords gracefully', async () => {
    mock2DCanvasContext();
    vi.useFakeTimers();

    // Simulate broken localStorage
    const getSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });
    const setSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });

    let frame = 0;
    vi.spyOn(engineModule, 'stepCricketSimulation').mockImplementation((curr) => {
      frame += 1;
      if (frame === 1) {
        return {
          state: { ...curr, phase: 'flight' },
          events: [{ type: 'bat_miss', timingDeltaMs: null }],
        };
      }
      if (frame === 2) {
        return {
          state: { ...curr, phase: 'ball_in_play', runs: 50, score: 50 },
          events: [{ type: 'milestone', milestone: 50, runs: 50 }],
        };
      }
      if (frame === 3) {
        return {
          state: {
            ...curr,
            phase: 'ball_result',
            runs: 54,
            score: 54,
            lastShot: {
              shotName: 'Straight Drive',
              timingGrade: 'good',
              distanceM: 70,
              runs: 4,
              isSix: false,
              isBoundary4: true,
              isWicket: false,
            },
          },
          events: [{ type: 'boundary_4', runs: 4, distanceM: 70 }],
        };
      }
      if (frame === 4) {
        return {
          state: {
            ...curr,
            phase: 'flight',
            bat: { ...curr.bat, reflexPose: 'bouncer_duck' },
          },
          events: [{ type: 'bouncer_duck', speedKmh: 145, ballY: 1.9, length: 'short' }],
        };
      }
      if (frame === 5) {
        return {
          state: {
            ...curr,
            phase: 'ball_result',
            bat: { ...curr.bat, reflexPose: 'bouncer_duck' },
            delivery: { ...curr.delivery, bouncerDucked: true },
            lastShot: {
              shotName: 'Left Alone',
              timingGrade: 'miss',
              distanceM: 0,
              runs: 0,
              isSix: false,
              isBoundary4: false,
              isWicket: false,
            },
          },
          events: [{ type: 'keeper_take', action: 'gather', isDive: false, standingUp: false }],
        };
      }
      if (frame === 6) {
        return {
          state: {
            ...curr,
            phase: 'bowled',
            lastShot: {
              shotName: 'Clean Bowled',
              timingGrade: 'miss',
              distanceM: 0,
              runs: 0,
              isSix: false,
              isBoundary4: false,
              isWicket: true,
              dismissalType: 'bowled',
            },
          },
          events: [{ type: 'wicket_bowled' }],
        };
      }
      return { state: curr, events: [] };
    });

    render(<GameWorldCricketLeaguePage initialMode="blitz" />);
    expect(screen.queryByTestId('cricket-best-hud')).not.toBeInTheDocument();
    expect(hasCompletedCricketTutorial()).toBe(false);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('cricket-prematch-start-btn'));
    // Storage failure treats tutorial as unseen -> auto-opens, and Skip handles persist failure safely
    expect(screen.getByTestId('cricket-tutorial-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('cricket-tutorial-skip'));
    expect(screen.queryByTestId('cricket-tutorial-overlay')).not.toBeInTheDocument();

    // Dialog open blocks keyboard controls
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    document.body.appendChild(dialog);
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByTestId('world-cricket-stage')).toHaveAttribute('data-aim', '0');
    dialog.remove();

    // Pointer event without numeric coords is ignored cleanly
    const stage = screen.getByTestId('world-cricket-stage');
    const rawEvt = new Event('pointerdown', { bubbles: true });
    fireEvent(stage, rawEvt);
    const rawMove = new Event('pointermove', { bubbles: true });
    fireEvent(stage, rawMove);

    // Frame 1: bat_miss null delta
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.getByTestId('cricket-shot-callout')).toHaveTextContent('Play and Miss');

    // Frame 2: standalone milestone callout (50)
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.getByTestId('cricket-shot-callout')).toHaveTextContent('Half-Century · 50 Runs');

    // Frame 3: four callout tone
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.getByTestId('cricket-shot-callout')).toHaveTextContent('FOUR · 70m · Straight Drive · Good');

    // Frame 4: bouncer_duck reflex callout
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.getByTestId('cricket-shot-callout')).toHaveTextContent('Ducked Bouncer');

    // Frame 5: keeper_take ball_result preserves Ducked Bouncer callout
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.getByTestId('cricket-shot-callout')).toHaveTextContent('Ducked Bouncer · Dot ball');

    // Frame 6: bowled wicket callout tone
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.getByTestId('cricket-shot-callout')).toHaveTextContent('OUT · Bowled · Timber');

    getSpy.mockRestore();
    setSpy.mockRestore();
  });

  it('mounts 3D scene with behind cameraMode by default, syncs setCameraMode toggles, and falls back to 2D canvas if scene constructor throws', () => {
    mock2DCanvasContext();

    const mockScene = {
      syncState: vi.fn(),
      setTheme: vi.fn(),
      setCameraMode: vi.fn(),
      setTeams: vi.fn(),
      setPaused: vi.fn(),
      resize: vi.fn(),
      dispose: vi.fn(),
    };
    const sceneFactory = vi.fn(() => mockScene);

    const { unmount } = render(
      <GameWorldCricketLeaguePage forceWebGL={true} sceneFactory={sceneFactory} />
    );

    expect(screen.getByTestId('world-cricket-webgl-host')).toBeInTheDocument();
    expect(screen.getByTestId('world-cricket-stage')).toHaveAttribute('data-renderer', 'webgl');
    expect(screen.getByTestId('world-cricket-stage')).toHaveAttribute('data-camera', 'behind');
    expect(sceneFactory).toHaveBeenCalledTimes(1);
    expect(sceneFactory).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ cameraMode: 'behind' })
    );
    expect(mockScene.syncState).toHaveBeenCalled();
    expect(mockScene.setPaused).toHaveBeenCalledWith(true);

    // Entering fullscreen keeps scene paused during Pre-Match Nudge, then unpauses on Start Match
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('cricket-prematch-nudge')).toBeInTheDocument();
    expect(mockScene.resize).toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('cricket-prematch-start-btn'));
    expect(mockScene.setPaused).toHaveBeenCalledWith(false);
    fireEvent.click(screen.getByTestId('cricket-camera-toggle'));
    expect(mockScene.setCameraMode).toHaveBeenCalledWith('front');
    fireEvent.click(screen.getByTestId('cricket-camera-toggle'));
    expect(mockScene.setCameraMode).toHaveBeenCalledWith('behind');

    unmount();
    expect(mockScene.dispose).toHaveBeenCalledTimes(1);

    // Initial front (and backward-compat tv_front) camera mode prop passes 'front' to sceneFactory
    sceneFactory.mockClear();
    const { unmount: unmountFront } = render(
      <GameWorldCricketLeaguePage
        initialCameraMode="front"
        forceWebGL={true}
        sceneFactory={sceneFactory}
      />
    );
    expect(sceneFactory).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ cameraMode: 'front' })
    );
    unmountFront();

    // Throwing sceneFactory falls back gracefully to 2D broadcast canvas
    const brokenFactory = vi.fn(() => {
      throw new Error('WebGL context lost');
    });
    render(<GameWorldCricketLeaguePage forceWebGL={true} sceneFactory={brokenFactory} />);
    expect(screen.getByTestId('world-cricket-2d-canvas')).toBeInTheDocument();
    expect(screen.getByTestId('world-cricket-stage')).toHaveAttribute('data-renderer', 'canvas2d');
  });

  it('displays diegetic pitch-length badge on release, SVG swipe trail with smooth fade, pre-aim polish, and tap/Space/Enter skip on ball_result', async () => {
    mock2DCanvasContext();
    vi.useFakeTimers();

    const base = engineModule.createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 77 });
    const flightYorker = {
      ...base,
      phase: 'flight',
      delivery: {
        ...base.delivery,
        pitchSpot: { x: 0.08, z: 7.4, length: 'yorker', line: 'off' },
        flightProgress: 0.65,
        inSweetSpotWindow: false,
      },
      bat: { ...base.bat, hasSwungThisBall: false },
    };

    const { unmount } = render(<GameWorldCricketLeaguePage initialState={flightYorker} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('cricket-pitch-length-badge')).toHaveTextContent('Yorker');

    const stage = screen.getByTestId('world-cricket-stage');
    // Drag renders SVG swipe trail, brisk >=24px flick swings immediately, release fades trail out cleanly
    fireEvent.pointerDown(stage, { clientX: 200, clientY: 220 });
    fireEvent.pointerMove(stage, { clientX: 224, clientY: 200 });
    expect(screen.getByTestId('cricket-swipe-trail')).toHaveAttribute('data-fading', 'false');
    fireEvent.pointerUp(stage, { clientX: 224, clientY: 200 });
    expect(screen.getByTestId('cricket-swipe-trail')).toHaveAttribute('data-fading', 'true');
    await act(async () => {
      vi.advanceTimersByTime(220);
    });
    expect(screen.queryByTestId('cricket-swipe-trail')).not.toBeInTheDocument();
    unmount();

    // Short drag started in runup smoothly pre-aims without misfiring an early swing
    const swingSpy = vi.spyOn(engineModule, 'triggerBatSwing');
    const runupState = {
      ...base,
      phase: 'runup',
      bat: { ...base.bat, hasSwungThisBall: false },
    };
    const { unmount: unmountRunup } = render(<GameWorldCricketLeaguePage initialState={runupState} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    const runupStage = screen.getByTestId('world-cricket-stage');
    expect(screen.queryByTestId('cricket-pitch-length-badge')).not.toBeInTheDocument();

    // Short drag started in runup smoothly pre-aims without misfiring an early swing (left drag in behind -> Leg < 0)
    fireEvent.pointerDown(runupStage, { clientX: 200, clientY: 200 });
    fireEvent.pointerMove(runupStage, { clientX: 180, clientY: 192 });
    fireEvent.pointerUp(runupStage, { clientX: 180, clientY: 192 });
    expect(swingSpy).not.toHaveBeenCalled();
    expect(Number(runupStage.getAttribute('data-aim'))).toBeLessThan(0);

    // Short pre-aim drag started in runup still does not misfire if ball releases into flight before pointerUp (right drag in behind -> Off > 0)
    const stepSpy = vi.spyOn(engineModule, 'stepCricketSimulation').mockImplementationOnce((curr) => ({
      state: { ...curr, phase: 'flight' },
      events: [],
    }));
    fireEvent.pointerDown(runupStage, { clientX: 200, clientY: 200 });
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(runupStage).toHaveAttribute('data-phase', 'flight');
    fireEvent.pointerUp(runupStage, { clientX: 215, clientY: 195 });
    expect(swingSpy).not.toHaveBeenCalled();
    expect(Number(runupStage.getAttribute('data-aim'))).toBeGreaterThan(0);
    stepSpy.mockRestore();
    unmountRunup();

    // Tap / Space / Enter during ball_result (>= 450ms) advances via skipBallResult
    const skipSpy = vi.spyOn(engineModule, 'skipBallResult').mockImplementation((curr) => ({
      state: { ...curr, phase: 'runup', phaseTimerSec: 0 },
      events: [{ type: 'over_complete' }],
    }));

    const ballResultReady = {
      ...base,
      phase: 'ball_result',
      phaseTimerSec: 0.6,
      delivery: { ...base.delivery, pitchSpot: { x: 0, z: 4.0, length: 'good', line: 'middle' } },
    };

    // Case A: Canvas tap skips ball_result
    const { unmount: unmountTap } = render(<GameWorldCricketLeaguePage initialState={ballResultReady} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('cricket-skip-hint')).toHaveTextContent('Tap to continue');
    const tapStage = screen.getByTestId('world-cricket-stage');
    fireEvent.pointerDown(tapStage, { clientX: 200, clientY: 200 });
    fireEvent.pointerUp(tapStage, { clientX: 202, clientY: 201 });
    expect(skipSpy).toHaveBeenCalledTimes(1);
    expect(tapStage).toHaveAttribute('data-phase', 'runup');
    unmountTap();

    // Case B: Space skips ball_result when >= 450ms, and Enter skips too (even ending stage_won / innings_over)
    skipSpy.mockReset();
    skipSpy.mockImplementationOnce((curr) => ({
      state: { ...curr, phase: 'stage_won', status: 'stage_won', runs: 22, score: 22 },
      events: [{ type: 'stage_won' }],
    }));
    const { unmount: unmountSpace } = render(<GameWorldCricketLeaguePage initialState={ballResultReady} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(skipSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('cricket-result-card')).toBeInTheDocument();
    unmountSpace();

    skipSpy.mockReset();
    skipSpy.mockImplementationOnce((curr) => ({
      state: { ...curr, phase: 'innings_over', status: 'innings_over', runs: 14, score: 14 },
      events: [{ type: 'innings_over' }],
    }));
    const { unmount: unmountEnter } = render(<GameWorldCricketLeaguePage initialState={ballResultReady} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(skipSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('cricket-result-card')).toBeInTheDocument();
    unmountEnter();

    // Case C: Too early (< 450ms) does NOT skip ball_result
    skipSpy.mockReset();
    const ballResultEarly = { ...ballResultReady, phaseTimerSec: 0.2 };
    const { unmount: unmountEarly } = render(<GameWorldCricketLeaguePage initialState={ballResultEarly} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.queryByTestId('cricket-skip-hint')).not.toBeInTheDocument();
    fireEvent.pointerDown(screen.getByTestId('world-cricket-stage'), { clientX: 200, clientY: 200 });
    fireEvent.pointerUp(screen.getByTestId('world-cricket-stage'), { clientX: 201, clientY: 200 });
    expect(skipSpy).not.toHaveBeenCalled();
    unmountEarly();

    // Case D: Late throw_flight (>= 350ms) allows tap-to-skip & renders live return-throw radar arc
    skipSpy.mockReset();
    skipSpy.mockImplementationOnce((curr) => ({
      state: { ...curr, phase: 'runup', phaseTimerSec: 0 },
      events: [],
    }));
    const throwFlightState = {
      ...base,
      phase: 'ball_in_play',
      fieldPreset: { id: 'spread', label: 'Boundary Spread', shortLabel: 'Spread' },
      ball: { ...base.ball, visible: true, x: 18, y: 2.8, z: -12 },
      fielders: base.fielders.map((f, idx) => ({
        ...f,
        isChasing: idx === 0,
        action: idx === 0 ? 'throw' : 'ready',
      })),
      fielding: {
        phase: 'throw_flight',
        activeFielderId: base.fielders[0]?.id || 'f0',
        phaseElapsedSec: 0.42,
        throwFrom: { x: 32, y: 1.7, z: -24 },
        throwTo: { x: 0, y: 0.7, z: 10.06 },
        throwDurationSec: 0.52,
        throwProgress: 0.8,
      },
    };
    render(<GameWorldCricketLeaguePage initialState={throwFlightState} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('cricket-field-preset')).toHaveTextContent('Spread');
    expect(screen.getByTestId('cricket-radar-preset-label')).toHaveTextContent('Spread');
    expect(screen.getByTestId('cricket-radar-ball')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-radar-throw')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-skip-hint')).toHaveTextContent('Tap to continue');
    const throwStage = screen.getByTestId('world-cricket-stage');
    fireEvent.pointerDown(throwStage, { clientX: 200, clientY: 200 });
    fireEvent.pointerUp(throwStage, { clientX: 202, clientY: 201 });
    expect(skipSpy).toHaveBeenCalledTimes(1);
  });

  it('supports camera-aligned interactive Field Positioning Radar aiming and non-locking pre-release shadow swings', () => {
    mock2DCanvasContext();
    const swingSpy = vi.spyOn(engineModule, 'triggerBatSwing');
    const base = engineModule.createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 55 });
    const runupState = {
      ...base,
      phase: 'runup',
      fieldPreset: { id: 'attacking', label: 'Attacking Ring', shortLabel: 'Attacking' },
      keeper: { x: 0.1, y: 0, z: 13.1, homeZ: 13.1, action: 'crouch' },
      bat: { ...base.bat, hasSwungThisBall: false },
    };

    render(<GameWorldCricketLeaguePage initialState={runupState} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

    const stage = screen.getByTestId('world-cricket-stage');
    const radar = screen.getByTestId('cricket-field-radar');
    const radarWrap = screen.getByTestId('cricket-field-radar-wrap');

    // All 9 fielders + wicketkeeper plotted on live default behind radar (L left, O right)
    expect(radar.querySelectorAll('[data-testid^="cricket-radar-fielder-"]')).toHaveLength(9);
    expect(screen.getByTestId('cricket-radar-keeper')).toBeInTheDocument();
    expect(radar).toHaveAttribute('data-preset', 'attacking');
    expect(radar).toHaveAttribute('data-camera', 'behind');
    expect(screen.getByTestId('cricket-radar-left-label')).toHaveTextContent('L');
    expect(screen.getByTestId('cricket-radar-right-label')).toHaveTextContent('O');

    // Pointer events on radar wrapper stop propagation (never trigger stage swipe/swing)
    fireEvent.pointerDown(radarWrap, { clientX: 90, clientY: 30 });
    fireEvent.pointerMove(radarWrap, { clientX: 95, clientY: 28 });
    fireEvent.pointerUp(radarWrap, { clientX: 95, clientY: 28 });
    expect(swingSpy).not.toHaveBeenCalled();

    // In default behind, clicking RIGHT gap aims into Off (+deg) and clicking LEFT gap aims into Leg (-deg)
    vi.spyOn(radar, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 120,
      height: 120,
      right: 120,
      bottom: 120,
      x: 0,
      y: 0,
      toJSON: () => {},
    });
    fireEvent.click(radar, { clientX: 95, clientY: 31 });
    expect(Number(stage.getAttribute('data-aim'))).toBeGreaterThan(30);
    expect(Number(screen.getByTestId('cricket-radar-aim').getAttribute('data-aim'))).toBeGreaterThan(30);
    expect(swingSpy).not.toHaveBeenCalled();

    fireEvent.click(radar, { clientX: 25, clientY: 31 });
    expect(Number(stage.getAttribute('data-aim'))).toBeLessThan(-30);

    // Keyboard controls on behind radar: ArrowRight shifts toward Off (+), ArrowLeft shifts toward Leg (-)
    fireEvent.keyDown(radar, { key: 'ArrowRight' });
    const afterRightBehind = Number(stage.getAttribute('data-aim'));
    fireEvent.keyDown(radar, { key: 'ArrowLeft' });
    expect(Number(stage.getAttribute('data-aim'))).toBeLessThan(afterRightBehind);
    fireEvent.keyDown(radar, { key: 'Enter' });
    expect(stage).toHaveAttribute('data-aim', '0');

    // Flip camera to 'front': radar rotates 180° — batter moves to top end, aim cone points downward,
    // labels flip O left / L right, clicking bottom-left aims Off (+deg), bottom-right aims Leg (-deg)
    fireEvent.click(screen.getByTestId('cricket-camera-toggle'));
    expect(radar).toHaveAttribute('data-camera', 'front');
    expect(screen.getByTestId('cricket-radar-left-label')).toHaveTextContent('O');
    expect(screen.getByTestId('cricket-radar-right-label')).toHaveTextContent('L');
    const frontBatterDot = screen.getByTestId('cricket-radar-batter');
    const frontAimLine = screen.getByTestId('cricket-radar-aim-line');
    expect(Number(frontBatterDot.getAttribute('cy'))).toBeLessThan(RADAR_CENTER);
    expect(Number(frontAimLine.getAttribute('y1'))).toBeLessThan(RADAR_CENTER);
    expect(Number(frontAimLine.getAttribute('y2'))).toBeGreaterThan(
      Number(frontAimLine.getAttribute('y1'))
    );
    fireEvent.click(radar, { clientX: 25, clientY: 89 });
    expect(Number(stage.getAttribute('data-aim'))).toBeGreaterThan(30);
    fireEvent.click(radar, { clientX: 95, clientY: 89 });
    expect(Number(stage.getAttribute('data-aim'))).toBeLessThan(-30);
    fireEvent.keyDown(radar, { key: 'ArrowLeft' });
    const afterLeftTv = Number(stage.getAttribute('data-aim'));
    fireEvent.keyDown(radar, { key: 'ArrowRight' });
    expect(Number(stage.getAttribute('data-aim'))).toBeLessThan(afterLeftTv);
    fireEvent.keyDown(radar, { key: 'Enter' });
    expect(stage).toHaveAttribute('data-aim', '0');

    // Flip back to behind for shadow swing checks
    fireEvent.click(screen.getByTestId('cricket-camera-toggle'));

    // Pre-release quick tap (< 10px) during runup triggers shadow swing without blocking stage
    fireEvent.pointerDown(stage, { clientX: 200, clientY: 200 });
    fireEvent.pointerUp(stage, { clientX: 202, clientY: 201 });
    expect(swingSpy).toHaveBeenCalledTimes(1);

    // Pre-release decisive LEFT flick (>= 40px) during runup in behind triggers directional Leg (< 0) shadow swing
    swingSpy.mockClear();
    fireEvent.pointerDown(stage, { clientX: 200, clientY: 220 });
    fireEvent.pointerMove(stage, { clientX: 150, clientY: 160 });
    fireEvent.pointerUp(stage, { clientX: 150, clientY: 160 });
    expect(swingSpy).toHaveBeenCalledTimes(1);
    expect(Number(stage.getAttribute('data-aim'))).toBeLessThan(0);
  });

  it('supports screen-aligned crease position controls (buttons + Q/E + reset) and renders animated center-screen ball outcomes', async () => {
    mock2DCanvasContext();
    vi.useFakeTimers();

    const base = engineModule.createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 303 });
    const readyState = { ...base, phase: 'ready' };

    let stepIdx = 0;
    vi.spyOn(engineModule, 'stepCricketSimulation').mockImplementation((curr) => {
      stepIdx += 1;
      if (stepIdx === 1) {
        return {
          state: { ...curr, phase: 'flight' },
          events: [{ type: 'bat_miss', missReason: 'out_of_reach', timingDeltaMs: 12 }],
        };
      }
      if (stepIdx === 2) {
        return {
          state: {
            ...curr,
            phase: 'ball_result',
            phaseTimerSec: 0.45,
            runs: 6,
            score: 6,
            ballsBowled: 1,
            ballBanner: {
              kind: 'six',
              token: '6',
              runs: 6,
              shotName: 'Helicopter Shot',
              exactShotId: 'helicopter_shot',
              distanceM: 108,
              timingGrade: 'perfect',
            },
          },
          events: [{ type: 'boundary_6', runs: 6, distanceM: 108 }],
        };
      }
      if (stepIdx === 3) {
        return {
          state: {
            ...curr,
            phase: 'bowled',
            phaseTimerSec: 0.2,
            wickets: 1,
            ballsBowled: 2,
            ballBanner: {
              kind: 'wicket',
              token: 'W',
              runs: 0,
              dismissalType: 'bowled',
              subline: 'Bowled · Timber',
            },
          },
          events: [{ type: 'wicket_bowled' }],
        };
      }
      return { state: curr, events: [] };
    });

    render(<GameWorldCricketLeaguePage initialState={readyState} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

    const stage = screen.getByTestId('world-cricket-stage');
    expect(screen.getByTestId('cricket-crease-controls')).toBeInTheDocument();
    expect(stage).toHaveAttribute('data-crease-x', '0.00');
    expect(screen.getByTestId('cricket-crease-guard')).toHaveTextContent('Mid');

    // In default 'behind': step right -> +0.18 (Off, thumb on right > 50%), step left -> 0.00 (Mid), Q -> -0.18 (Leg), E -> 0.00
    fireEvent.click(screen.getByTestId('cricket-step-right'));
    expect(stage).toHaveAttribute('data-crease-x', '0.18');
    expect(screen.getByTestId('cricket-crease-guard')).toHaveTextContent('Off');
    expect(Number(screen.getByTestId('cricket-crease-marker').getAttribute('data-pct'))).toBeGreaterThan(60);

    // Flipping to 'front' with creaseOffsetX = +0.18 (Off) immediately mirrors thumb to left (< 40%, toward Off label)
    fireEvent.click(screen.getByTestId('cricket-camera-toggle'));
    expect(stage).toHaveAttribute('data-camera', 'front');
    expect(Number(screen.getByTestId('cricket-crease-marker').getAttribute('data-pct'))).toBeLessThan(40);
    expect(screen.getByTestId('cricket-crease-marker').style.left).toBe('33.6%');

    // Flip back to 'behind' for remaining behind-cam checks
    fireEvent.click(screen.getByTestId('cricket-camera-toggle'));
    expect(stage).toHaveAttribute('data-camera', 'behind');
    expect(screen.getByTestId('cricket-crease-marker').style.left).toBe('66.4%');

    fireEvent.click(screen.getByTestId('cricket-step-left'));
    expect(stage).toHaveAttribute('data-crease-x', '0.00');

    fireEvent.keyDown(window, { key: 'q' });
    expect(stage).toHaveAttribute('data-crease-x', '-0.18');
    expect(screen.getByTestId('cricket-crease-guard')).toHaveTextContent('Leg');

    // Tapping the guard bar resets cleanly to Middle (0.00)
    fireEvent.click(screen.getByTestId('cricket-crease-guard'));
    expect(stage).toHaveAttribute('data-crease-x', '0.00');

    // In 'front' camera: E (screen-right) steps toward Leg (-0.18) and Q (screen-left) steps toward Off (+0.18)
    fireEvent.click(screen.getByTestId('cricket-camera-toggle'));
    expect(stage).toHaveAttribute('data-camera', 'front');
    fireEvent.keyDown(window, { key: 'e' });
    expect(stage).toHaveAttribute('data-crease-x', '-0.18');
    fireEvent.keyDown(window, { key: 'q' });
    expect(stage).toHaveAttribute('data-crease-x', '0.00');

    // Frame 1: out_of_reach miss callout in upper sky while in flight
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.getByTestId('cricket-shot-callout')).toHaveTextContent('Out of reach · Missed');

    // Frame 2: dynamic SIX pill inside bottom broadcast strip (unobstructed center pitch!) + skip hint + CelebrationBurst
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.queryByTestId('cricket-center-outcome-wrap')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cricket-center-outcome')).not.toBeInTheDocument();
    const dynamicSlot = screen.getByTestId('cricket-strip-dynamic-slot');
    const sixPill = within(dynamicSlot).getByTestId('cricket-strip-outcome');
    expect(sixPill).toHaveAttribute('data-kind', 'six');
    expect(sixPill).toHaveAttribute('data-token', '6');
    expect(sixPill).toHaveTextContent('6');
    expect(sixPill).toHaveTextContent('SIX');
    expect(sixPill).toHaveTextContent('Helicopter Shot · 108m · Perfect');
    expect(within(dynamicSlot).getByTestId('cricket-skip-hint')).toHaveTextContent('Tap to continue');
    expect(screen.queryByTestId('cricket-shot-callout')).not.toBeInTheDocument();

    // Frame 3: dramatic OUT pill inside bottom strip + compact Wicket Replay corner pill
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.queryByTestId('cricket-center-outcome')).not.toBeInTheDocument();
    const wicketPill = within(dynamicSlot).getByTestId('cricket-strip-outcome');
    expect(wicketPill).toHaveAttribute('data-kind', 'wicket');
    expect(wicketPill).toHaveTextContent('OUT');
    expect(wicketPill).toHaveTextContent('Bowled · Timber');
    expect(screen.getByTestId('cricket-wicket-replay-pill')).toHaveTextContent('Replay · Bowled');
  });

  it('never drops swipes started in runup/ready finishing in flight or crossing stage edge on pointerLeave', async () => {
    mock2DCanvasContext();
    vi.useFakeTimers();

    const swingSpy = vi.spyOn(engineModule, 'triggerBatSwing');
    const base = engineModule.createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 404 });
    const runupState = {
      ...base,
      phase: 'runup',
      bat: { ...base.bat, hasSwungThisBall: false },
    };

    // Case 1: Finger down in runup -> ball enters flight -> 26px upward flick during pointerMove triggers Straight Drive immediately
    const stepSpy = vi.spyOn(engineModule, 'stepCricketSimulation').mockImplementationOnce((curr) => ({
      state: { ...curr, phase: 'flight' },
      events: [],
    }));
    const { unmount: unmountMove } = render(<GameWorldCricketLeaguePage initialState={runupState} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    const stage1 = screen.getByTestId('world-cricket-stage');
    const captureSpy = vi.fn();
    const releaseSpy = vi.fn();
    stage1.setPointerCapture = captureSpy;
    stage1.hasPointerCapture = vi.fn(() => true);
    stage1.releasePointerCapture = releaseSpy;

    const dispatchPointer = (target, type, init) => {
      const evt = new window.PointerEvent(type, { bubbles: true, ...init });
      if (init.pointerId !== undefined) {
        Object.defineProperty(evt, 'pointerId', { value: init.pointerId });
      }
      fireEvent(target, evt);
    };

    dispatchPointer(stage1, 'pointerdown', { clientX: 200, clientY: 220, pointerId: 7 });
    expect(captureSpy).toHaveBeenCalledWith(7);
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(stage1).toHaveAttribute('data-phase', 'flight');
    // Slight upward angle (dx=4, dy=-26 -> dist=26.3 >= 24, angle=8.7 deg <= 18 deg cone) -> 0 deg Straight Drive!
    dispatchPointer(stage1, 'pointermove', { clientX: 204, clientY: 194, pointerId: 7 });
    expect(swingSpy).toHaveBeenCalledTimes(1);
    expect(swingSpy).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ directionDeg: 0 }));
    dispatchPointer(stage1, 'pointerup', { clientX: 204, clientY: 194, pointerId: 7 });
    expect(releaseSpy).toHaveBeenCalledWith(7);
    stepSpy.mockRestore();
    unmountMove();

    // Case 2: Finger down in ready -> ball enters flight -> 20px flick on pointerUp (>= 16px) triggers swing immediately
    swingSpy.mockClear();
    const stepSpy2 = vi.spyOn(engineModule, 'stepCricketSimulation').mockImplementationOnce((curr) => ({
      state: { ...curr, phase: 'flight' },
      events: [],
    }));
    const readyState = { ...base, phase: 'ready', bat: { ...base.bat, hasSwungThisBall: false } };
    const { unmount: unmountUp } = render(<GameWorldCricketLeaguePage initialState={readyState} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    const stage2 = screen.getByTestId('world-cricket-stage');
    stage2.setPointerCapture = vi.fn(() => {
      throw new Error('unsupported pointerId');
    });
    stage2.hasPointerCapture = vi.fn(() => {
      throw new Error('unsupported pointerId');
    });

    dispatchPointer(stage2, 'pointerdown', { clientX: 200, clientY: 220, pointerId: 9 });
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(stage2).toHaveAttribute('data-phase', 'flight');
    dispatchPointer(stage2, 'pointerup', { clientX: 202, clientY: 200, pointerId: 9 });
    expect(swingSpy).toHaveBeenCalledTimes(1);
    expect(swingSpy).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ directionDeg: 0 }));
    stepSpy2.mockRestore();
    unmountUp();

    // Case 3: pointerLeave mid-swipe does NOT cancel an active upward Straight Drive swipe
    swingSpy.mockClear();
    const flightState = { ...base, phase: 'flight', bat: { ...base.bat, hasSwungThisBall: false } };
    render(<GameWorldCricketLeaguePage initialState={flightState} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    const stage3 = screen.getByTestId('world-cricket-stage');

    fireEvent.pointerDown(stage3, { clientX: 220, clientY: 80, pointerId: 3 });
    fireEvent.pointerMove(stage3, { clientX: 222, clientY: 66, pointerId: 3 }); // 14px drag
    fireEvent.pointerLeave(stage3, { clientX: 222, clientY: -10, pointerId: 3 }); // leaves top edge
    expect(screen.getByTestId('cricket-swipe-indicator')).toHaveTextContent(/Straight/);
    fireEvent.pointerUp(stage3, { clientX: 224, clientY: 20, pointerId: 3 }); // 60px upward flick finishes
    expect(swingSpy).toHaveBeenCalledTimes(1);
    expect(swingSpy).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ directionDeg: 0 }));
  });

  it('hides mobile shot & crease buttons, exposes mobile Loft & Guard pills in scorecard, supports lower-stage crease drag, and expands desktop stage', async () => {
    mock2DCanvasContext();
    vi.useFakeTimers();

    const swingSpy = vi.spyOn(engineModule, 'triggerBatSwing');
    const base = engineModule.createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 505 });
    const runupState = { ...base, phase: 'runup', bat: { ...base.bat, hasSwungThisBall: false } };

    const stepSpy = vi.spyOn(engineModule, 'stepCricketSimulation').mockImplementation((curr) => ({
      state: { ...curr, phase: 'flight' },
      events: [],
    }));

    render(<GameWorldCricketLeaguePage initialState={runupState} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

    const stage = screen.getByTestId('world-cricket-stage');
    expect(stage).toHaveClass('w-full', 'h-full', 'rounded-none', 'border-0');
    expect(stage).not.toHaveClass('md:max-w-[1440px]');

    // Desktop quick-shot & crease bar is hidden below lg (< 1024px, incl. 844x390 landscape) and sleek floating inline-flex on desktop (lg+)
    expect(screen.getByTestId('cricket-desktop-controls-bar')).toHaveClass('hidden', 'lg:inline-flex');
    expect(screen.getByTestId('cricket-shot-controls')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-crease-controls')).toBeInTheDocument();

    // Mobile Loft & Guard pills live inside the Retro Sticky Action Dock (OFF the bottom scorecard)
    const scorecard = screen.getByTestId('cricket-bottom-scorecard');
    expect(within(scorecard).queryByTestId('cricket-mobile-loft-toggle')).not.toBeInTheDocument();
    expect(within(scorecard).queryByTestId('cricket-mobile-guard-pill')).not.toBeInTheDocument();
    const retroDock = screen.getByTestId('cricket-retro-dock');
    const mobileLoft = within(retroDock).getByTestId('cricket-mobile-loft-toggle');
    const mobileGuard = within(retroDock).getByTestId('cricket-mobile-guard-pill');
    expect(mobileLoft).toHaveClass('lg:hidden');
    expect(mobileGuard).toHaveClass('lg:hidden');
    expect(mobileLoft).toHaveAttribute('aria-pressed', 'false');
    expect(mobileLoft).toHaveTextContent('Ground');
    expect(mobileGuard).toHaveTextContent('Mid');

    // Toggle mobile Loft pill -> updates stage & desktop loft state in lockstep
    fireEvent.click(mobileLoft);
    expect(mobileLoft).toHaveAttribute('aria-pressed', 'true');
    expect(mobileLoft).toHaveTextContent('Loft');
    expect(stage).toHaveAttribute('data-loft', 'true');
    expect(screen.getByTestId('cricket-btn-loft')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(mobileLoft);
    expect(stage).toHaveAttribute('data-loft', 'false');

    // Lower-stage horizontal drag during runup smoothly shifts crease guard without triggering shadow swing
    fireEvent.pointerDown(stage, { clientX: 200, clientY: 310 }); // y=310 >= 0.65 * 380
    fireEvent.pointerMove(stage, { clientX: 260, clientY: 312 }); // right drag -> Off in behind
    expect(Number(stage.getAttribute('data-crease-x'))).toBeGreaterThan(0.2);
    expect(mobileGuard).toHaveTextContent('Off');
    expect(screen.queryByTestId('cricket-swipe-trail')).not.toBeInTheDocument();
    fireEvent.pointerUp(stage, { clientX: 260, clientY: 312 });
    expect(swingSpy).not.toHaveBeenCalled();

    // Tapping mobile guard pill resets batsman guard cleanly back to Mid
    fireEvent.click(mobileGuard);
    expect(stage).toHaveAttribute('data-crease-x', '0.00');
    expect(mobileGuard).toHaveTextContent('Mid');

    // If ball enters flight mid lower-stage crease drag, pointer re-anchors cleanly and immediate flick swings
    fireEvent.pointerDown(stage, { clientX: 200, clientY: 310 });
    fireEvent.pointerMove(stage, { clientX: 160, clientY: 312 }); // left drag -> Leg in behind
    expect(mobileGuard).toHaveTextContent('Leg');
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(stage).toHaveAttribute('data-phase', 'flight');
    fireEvent.pointerMove(stage, { clientX: 160, clientY: 312 }); // re-anchors at flight transition
    fireEvent.pointerMove(stage, { clientX: 160, clientY: 270 }); // 42px upward flick -> Straight Drive
    expect(swingSpy).toHaveBeenCalledTimes(1);
    expect(swingSpy).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ directionDeg: 0 }));
    fireEvent.pointerUp(stage, { clientX: 160, clientY: 270 });
    stepSpy.mockRestore();
  });

  it('auto-shows 3-step adaptive first-time tutorial pausing simulation, persists completion, and supports ? replay and Skip', async () => {
    mock2DCanvasContext();
    vi.useFakeTimers();
    window.localStorage.removeItem(WCL_TUTORIAL_STORAGE_KEY);

    const stepSpy = vi.spyOn(engineModule, 'stepCricketSimulation');
    const swingSpy = vi.spyOn(engineModule, 'triggerBatSwing');

    const { container, unmount } = render(<GameWorldCricketLeaguePage />);

    // First-time player enters fullscreen -> Pre-Match Nudge -> Start Match -> tutorial auto-opens at Step 1 and pauses simulation
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('cricket-prematch-nudge')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('cricket-prematch-start-btn'));
    const overlay = screen.getByTestId('cricket-tutorial-overlay');
    expect(overlay).toHaveAttribute('data-step', '1');
    expect(overlay).toHaveTextContent('Read the Pitch & Timing Ring');
    expect(screen.queryByTestId('cricket-tutorial-back')).not.toBeInTheDocument();

    // Design invariants hold while tutorial overlay is open
    expect(container.textContent).not.toContain('!');

    // Simulation, keyboard, and stage pointer inputs are paused while tutorial is open
    await act(async () => {
      vi.advanceTimersByTime(48);
    });
    expect(stepSpy).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: 'a' });
    fireEvent.pointerDown(overlay, { clientX: 100, clientY: 100 });
    fireEvent.pointerMove(overlay, { clientX: 140, clientY: 60 });
    fireEvent.pointerUp(overlay, { clientX: 140, clientY: 60 });
    expect(swingSpy).not.toHaveBeenCalled();

    // Advance to Step 2 -> adaptive mobile swipe + desktop button/keyboard copy
    fireEvent.click(screen.getByTestId('cricket-tutorial-next'));
    expect(screen.getByTestId('cricket-tutorial-overlay')).toHaveAttribute('data-step', '2');
    expect(screen.getByTestId('cricket-tutorial-mobile-copy')).toHaveTextContent(/Swipe Left.*Loft for Sixes/);
    expect(screen.getByTestId('cricket-tutorial-desktop-copy')).toHaveTextContent(/Click Leg.*A \/ W \/ D.*Space for Loft/);

    // Go Back to Step 1 then forward to Step 3
    fireEvent.click(screen.getByTestId('cricket-tutorial-back'));
    expect(screen.getByTestId('cricket-tutorial-overlay')).toHaveAttribute('data-step', '1');
    expect(screen.getByTestId('cricket-tutorial-practice-quick')).toHaveTextContent('Practice 3 Balls');
    fireEvent.click(screen.getByTestId('cricket-tutorial-next'));
    fireEvent.click(screen.getByTestId('cricket-tutorial-next'));
    expect(screen.getByTestId('cricket-tutorial-overlay')).toHaveAttribute('data-step', '3');
    expect(screen.getByTestId('cricket-tutorial-mobile-copy')).toHaveTextContent(/Drag left or right.*Field Radar/);
    expect(screen.getByTestId('cricket-tutorial-desktop-copy')).toHaveTextContent(/Q \/ E.*Field Radar/);
    expect(screen.getByTestId('cricket-tutorial-next')).toHaveTextContent('Practice 3 Balls');
    expect(screen.getByTestId('cricket-tutorial-skip-to-match')).toHaveTextContent('Skip to Match');

    // Clicking "Practice 3 Balls" on Step 3 persists tutorial completion and launches live 3-ball coaching net
    fireEvent.click(screen.getByTestId('cricket-tutorial-next'));
    expect(screen.queryByTestId('cricket-tutorial-overlay')).not.toBeInTheDocument();
    expect(window.localStorage.getItem(WCL_TUTORIAL_STORAGE_KEY)).toBe('1');
    expect(hasCompletedCricketTutorial()).toBe(true);
    expect(screen.getByTestId('world-cricket-stage')).toHaveAttribute('data-practice', 'active');
    expect(screen.getByTestId('cricket-coaching-cue')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-practice-progress')).toHaveTextContent('Practice 1/3 · Straight Drive');

    await act(async () => {
      vi.advanceTimersByTime(32);
    });
    expect(stepSpy).toHaveBeenCalled();

    // Pause menu Practice & Shots button reopens tutorial at Step 1 anytime, and Skip returns cleanly to Pause
    fireEvent.click(screen.getByTestId('cricket-pause-btn'));
    fireEvent.click(screen.getByTestId('cricket-tutorial-replay-btn'));
    expect(screen.getByTestId('cricket-tutorial-overlay')).toHaveAttribute('data-step', '1');
    fireEvent.click(screen.getByTestId('cricket-tutorial-skip'));
    expect(screen.queryByTestId('cricket-tutorial-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-paused-overlay')).toBeInTheDocument();
    unmount();

    // Returning player (localStorage flag set) does NOT auto-see tutorial on fullscreen entry
    const { unmount: unmountReturn } = render(<GameWorldCricketLeaguePage />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('cricket-prematch-start-btn'));
    expect(screen.queryByTestId('cricket-tutorial-overlay')).not.toBeInTheDocument();
    unmountReturn();

    // Fresh player clicking Skip to Match on Step 3 persists completion and stays in real match (not practice)
    window.localStorage.removeItem(WCL_TUTORIAL_STORAGE_KEY);
    render(<GameWorldCricketLeaguePage />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('cricket-prematch-start-btn'));
    expect(screen.getByTestId('cricket-tutorial-overlay')).toHaveAttribute('data-step', '1');
    fireEvent.click(screen.getByTestId('cricket-tutorial-next'));
    fireEvent.click(screen.getByTestId('cricket-tutorial-next'));
    fireEvent.click(screen.getByTestId('cricket-tutorial-skip-to-match'));
    expect(screen.queryByTestId('cricket-tutorial-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('world-cricket-stage')).toHaveAttribute('data-practice', 'off');
    expect(window.localStorage.getItem(WCL_TUTORIAL_STORAGE_KEY)).toBe('1');
  });

  it('verifies mobile overlap-safe HUD markup, compact bowler styles, difficulty selector, and broadcast drama banner', async () => {
    mock2DCanvasContext();
    vi.useFakeTimers();

    // Helper coverage: formatCompactBowlerStyle, formatDramaBanner, resolveCoachingCueSpec, isCoarsePointerDevice
    expect(formatCompactBowlerStyle('Express Pace')).toBe('Pace');
    expect(formatCompactBowlerStyle('Fast Seam')).toBe('Pace');
    expect(formatCompactBowlerStyle('Swing')).toBe('Swing');
    expect(formatCompactBowlerStyle('Off Spin')).toBe('Off');
    expect(formatCompactBowlerStyle('Leg Spin')).toBe('Leg');
    expect(formatCompactBowlerStyle('Mystery Spin')).toBe('Spin');
    expect(formatCompactBowlerStyle('Medium')).toBe('Medium');
    expect(formatCompactBowlerStyle('')).toBe('Swing');

    expect(formatDramaBanner(null)).toBeNull();
    expect(formatDramaBanner({ bannerLabel: '' })).toBeNull();
    expect(formatDramaBanner({ bannerLabel: 'Fifty — 50 Runs!', milestoneActive: 50 })).toMatchObject({
      tone: 'milestone',
      label: 'Fifty — 50 Runs',
    });
    expect(formatDramaBanner({ bannerLabel: 'Hat-Trick Ball!', hatTrickBall: true })).toMatchObject({
      tone: 'hat_trick',
      label: 'Hat-Trick Ball',
    });
    expect(formatDramaBanner({ bannerLabel: 'On Fire · 3 Boundaries', onFire: true })).toMatchObject({
      tone: 'on_fire',
      label: 'On Fire · 3 Boundaries',
    });
    expect(formatDramaBanner({ bannerLabel: 'Need 10 off 4', closeChase: true })).toMatchObject({
      tone: 'close_chase',
      label: 'Need 10 off 4',
    });
    expect(formatDramaBanner({ bannerLabel: 'Final Over' })).toMatchObject({
      tone: 'drama',
      label: 'Final Over',
    });

    // resolveCoachingCueSpec across behind/front cameras and loft on/off
    expect(resolveCoachingCueSpec(null, 'behind', false)).toMatchObject({
      screenDirection: 'up',
      mobilePrompt: 'Swipe UP now',
      desktopPrompt: 'Press W or ↑ now',
    });
    expect(
      resolveCoachingCueSpec(engineModule.WCL_GUIDED_PRACTICE_BALLS[1], 'behind', false)
    ).toMatchObject({
      screenDirection: 'right',
      mobilePrompt: 'Swipe RIGHT now',
      desktopKeys: ['D', '→'],
    });
    expect(
      resolveCoachingCueSpec(engineModule.WCL_GUIDED_PRACTICE_BALLS[1], 'front', false)
    ).toMatchObject({
      screenDirection: 'left',
      mobilePrompt: 'Swipe LEFT now',
      desktopKeys: ['A', '←'],
    });
    expect(
      resolveCoachingCueSpec(engineModule.WCL_GUIDED_PRACTICE_BALLS[2], 'behind', false)
    ).toMatchObject({
      screenDirection: 'left',
      needsLoft: true,
      mobilePrompt: 'Tap Loft, then Swipe LEFT',
      desktopKeys: ['Space', 'A', '←'],
      desktopPrompt: 'Press Space then A or ←',
    });
    expect(
      resolveCoachingCueSpec(engineModule.WCL_GUIDED_PRACTICE_BALLS[2], 'front', false)
    ).toMatchObject({
      screenDirection: 'right',
      needsLoft: true,
      mobilePrompt: 'Tap Loft, then Swipe RIGHT',
      desktopKeys: ['Space', 'D', '→'],
    });
    expect(
      resolveCoachingCueSpec(engineModule.WCL_GUIDED_PRACTICE_BALLS[2], 'behind', true)
    ).toMatchObject({
      screenDirection: 'left',
      needsLoft: false,
      mobilePrompt: 'Swipe LEFT now',
      desktopKeys: ['A', '←'],
    });

    // isCoarsePointerDevice handles fine, coarse, and throwing matchMedia
    const origMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn(() => ({ matches: true }));
    expect(isCoarsePointerDevice()).toBe(true);
    window.matchMedia = vi.fn(() => {
      throw new Error('unsupported');
    });
    expect(isCoarsePointerDevice()).toBe(false);
    window.matchMedia = origMatchMedia;

    // Render with active drama banner + idle runup (compact mobile style shown)
    const createSpy = vi.spyOn(engineModule, 'createCricketMatchState');
    const base = engineModule.createCricketMatchState({
      mode: 'league',
      teamId: 'ind',
      difficulty: 'medium',
      seed: 808,
    });
    const dramaRunupState = {
      ...base,
      phase: 'runup',
      delivery: {
        ...base.delivery,
        speedKmh: 144,
        bowlerLabel: 'Express Pace',
        pitchSpot: { x: 0.12, z: 5.2, length: 'full', line: 'off' },
      },
      drama: {
        ...base.drama,
        closeChase: true,
        runsNeeded: 10,
        ballsRemaining: 4,
        bannerLabel: 'Need 10 off 4',
      },
    };

    let frame = 0;
    vi.spyOn(engineModule, 'stepCricketSimulation').mockImplementation((curr) => {
      frame += 1;
      if (frame === 1) {
        return {
          state: {
            ...curr,
            phase: 'flight',
            drama: {
              ...curr.drama,
              hatTrickBall: true,
              closeChase: false,
              bannerLabel: 'Hat-Trick Ball',
            },
          },
          events: [{ type: 'milestone_50', runs: 50 }],
        };
      }
      if (frame === 2) {
        return {
          state: {
            ...curr,
            phase: 'flight',
            drama: {
              ...curr.drama,
              hatTrickBall: false,
              milestoneActive: 100,
              bannerLabel: 'Century — 100 Runs',
            },
          },
          events: [{ type: 'milestone_100', runs: 100 }],
        };
      }
      return { state: curr, events: [] };
    });

    const { container } = render(<GameWorldCricketLeaguePage initialState={dramaRunupState} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

    // Dynamic broadcast strip slot hosts drama banners & shot callouts (upper sky stays 100% open!)
    const dynamicSlot = screen.getByTestId('cricket-strip-dynamic-slot');
    expect(screen.getByTestId('cricket-broadcast-strip').contains(dynamicSlot)).toBe(true);
    expect(screen.queryByTestId('cricket-shot-callout-wrap')).not.toBeInTheDocument();

    // Broadcast drama banner renders cleanly inside translucent dynamic strip slot
    const dramaEl = screen.getByTestId('cricket-drama-banner');
    expect(dynamicSlot.contains(dramaEl)).toBe(true);
    expect(dramaEl).toHaveTextContent('Need 10 off 4');
    expect(dramaEl).toHaveAttribute('data-tone', 'close_chase');

    // Bottom overlap fix (idle): flex-1 min-w-0 overflow-hidden + active bowler figures + compact style
    const bowlerPill = screen.getByTestId('cricket-bowler-pill');
    expect(bowlerPill).toHaveClass('flex', 'min-w-0', 'flex-1', 'overflow-hidden', 'pr-1');
    expect(screen.getByTestId('cricket-bowler-figures')).toHaveTextContent(/\d+-\d+ \(0\.0\)/);
    expect(screen.getByTestId('cricket-bowler-style-mobile')).toHaveTextContent('Pace');
    expect(screen.queryByTestId('cricket-pitch-length-badge')).not.toBeInTheDocument();

    // Frame 1: flight -> pitchLengthBadge shown & mobile bowler style hidden to prevent mobile collision; milestone_50 handled
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.getByTestId('cricket-pitch-length-badge')).toHaveTextContent('Full');
    expect(screen.queryByTestId('cricket-bowler-style-mobile')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-drama-banner')).toHaveTextContent('Hat-Trick Ball');
    expect(screen.getByTestId('cricket-drama-banner')).toHaveAttribute('data-tone', 'hat_trick');
    expect(screen.getByTestId('cricket-shot-callout')).toHaveTextContent('Half-Century · 50 Runs');

    // Frame 2: milestone_100 updates banner & callout
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.getByTestId('cricket-drama-banner')).toHaveTextContent('Century — 100 Runs');
    expect(screen.getByTestId('cricket-drama-banner')).toHaveAttribute('data-tone', 'milestone');
    expect(screen.getByTestId('cricket-shot-callout')).toHaveTextContent('Century · 100 Runs');

    // Difficulty selector inside Match Setup (Easy / Medium / Hard) accessed via Pause
    const stage = screen.getByTestId('world-cricket-stage');
    expect(stage).toHaveAttribute('data-difficulty', 'medium');
    fireEvent.click(screen.getByTestId('cricket-pause-btn'));
    fireEvent.click(screen.getByTestId('cricket-setup-btn'));
    expect(screen.getByTestId('cricket-setup-summary')).toHaveTextContent('Medium (International)');
    expect(screen.getByTestId('cricket-difficulty-easy')).toHaveTextContent('Easy · Club');
    expect(screen.getByTestId('cricket-difficulty-medium')).toHaveTextContent('Medium · Intl');
    expect(screen.getByTestId('cricket-difficulty-hard')).toHaveTextContent('Hard · Legend');
    expect(screen.getByTestId('cricket-difficulty-medium')).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(screen.getByTestId('cricket-difficulty-hard'));
    fireEvent.click(screen.getByTestId('cricket-setup-apply-btn'));
    expect(stage).toHaveAttribute('data-difficulty', 'hard');
    expect(createSpy).toHaveBeenLastCalledWith(expect.objectContaining({ difficulty: 'hard' }));

    fireEvent.click(screen.getByTestId('cricket-pause-btn'));
    fireEvent.click(screen.getByTestId('cricket-setup-btn'));
    expect(screen.getByTestId('cricket-setup-summary')).toHaveTextContent('Hard (Legend)');
    fireEvent.click(screen.getByTestId('cricket-difficulty-easy'));
    fireEvent.click(screen.getByTestId('cricket-setup-apply-btn'));
    expect(stage).toHaveAttribute('data-difficulty', 'easy');
    expect(createSpy).toHaveBeenLastCalledWith(expect.objectContaining({ difficulty: 'easy' }));

    // Style & copy invariants
    expect(container.textContent).not.toContain('!');
  });

  it('runs the 3-ball live interactive coaching net with camera mirroring, coarse-pointer finger mode, skip, and completion', async () => {
    mock2DCanvasContext();
    vi.useFakeTimers();

    const practiceSpy = vi.spyOn(engineModule, 'createGuidedPracticeState');
    const origMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn(() => ({ matches: false }));

    const practiceBase = engineModule.createGuidedPracticeState({
      playerTeamId: 'ind',
      difficulty: 'easy',
      seed: 909,
    });
    const ball2State = {
      ...practiceBase,
      phase: 'flight',
      guidedPractice: {
        ...practiceBase.guidedPractice,
        ballIndex: 1,
        completedBalls: 1,
        currentSpec: engineModule.WCL_GUIDED_PRACTICE_BALLS[1],
        inCueWindow: true,
        feedbackText: 'Swing right as the ring turns gold',
        lastAttemptResult: 'retry',
      },
    };
    const ball3State = {
      ...practiceBase,
      phase: 'flight',
      shotLoft: false,
      guidedPractice: {
        ...practiceBase.guidedPractice,
        ballIndex: 2,
        completedBalls: 2,
        currentSpec: engineModule.WCL_GUIDED_PRACTICE_BALLS[2],
        inCueWindow: true,
        feedbackText: 'Great Cover Drive',
        lastAttemptResult: 'success',
      },
    };
    const completedPracticeState = {
      ...practiceBase,
      phase: 'ball_result',
      guidedPractice: {
        ...practiceBase.guidedPractice,
        active: false,
        completed: true,
        ballIndex: 2,
        completedBalls: 3,
        inCueWindow: false,
      },
    };

    let stepCall = 0;
    vi.spyOn(engineModule, 'stepCricketSimulation').mockImplementation((curr) => {
      stepCall += 1;
      if (stepCall === 1) {
        return { state: ball2State, events: [{ type: 'practice_cue', ballIndex: 1 }] };
      }
      if (stepCall === 2) {
        return { state: ball3State, events: [{ type: 'practice_success', ballIndex: 1 }] };
      }
      if (stepCall === 3) {
        return { state: completedPracticeState, events: [{ type: 'practice_success', ballIndex: 2 }] };
      }
      return { state: curr, events: [] };
    });

    const { container, unmount } = render(
      <GameWorldCricketLeaguePage initialMode="blitz" initialDifficulty="easy" />
    );
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('cricket-prematch-start-btn'));

    // Open Pause -> Practice & Shots -> click "Practice 3 Balls" quick button
    fireEvent.click(screen.getByTestId('cricket-pause-btn'));
    fireEvent.click(screen.getByTestId('cricket-tutorial-replay-btn'));
    fireEvent.click(screen.getByTestId('cricket-tutorial-practice-quick'));
    expect(practiceSpy).toHaveBeenCalledWith(expect.objectContaining({ difficulty: 'easy' }));
    expect(screen.getByTestId('world-cricket-stage')).toHaveAttribute('data-practice', 'active');
    expect(screen.getByTestId('cricket-practice-progress')).toHaveTextContent('Practice 1/3 · Straight Drive');

    // Frame 1: Ball 2 Cover Drive in slow-mo cue window (Behind = RIGHT; Front mirrors to LEFT)
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    const cueEl = screen.getByTestId('cricket-coaching-cue');
    expect(cueEl).toHaveAttribute('data-ball-index', '1');
    expect(cueEl).toHaveAttribute('data-direction', 'right');
    expect(cueEl).toHaveAttribute('data-in-cue', 'true');
    expect(cueEl).toHaveClass('pointer-events-none');
    expect(screen.getByTestId('cricket-practice-feedback')).toHaveTextContent(
      'Swing right as the ring turns gold'
    );
    expect(screen.getByTestId('cricket-coaching-mobile-prompt')).toHaveTextContent('Swipe RIGHT now');
    expect(screen.getByTestId('cricket-coaching-desktop-prompt')).toHaveTextContent('Press D or → now');
    expect(screen.getByTestId('cricket-coaching-finger')).toHaveClass('flex', 'lg:hidden');
    expect(screen.getByTestId('cricket-coaching-keycaps')).toHaveClass('hidden', 'lg:flex');
    const practicePill = screen.getByTestId('cricket-practice-pill');
    fireEvent.pointerDown(practicePill, { clientX: 120, clientY: 60 });
    fireEvent.pointerMove(practicePill, { clientX: 140, clientY: 60 });
    fireEvent.pointerUp(practicePill, { clientX: 140, clientY: 60 });

    // Toggle camera to Front -> Ball 2 Cover Drive auto-mirrors to LEFT
    fireEvent.click(screen.getByTestId('cricket-camera-toggle'));
    expect(screen.getByTestId('cricket-coaching-cue')).toHaveAttribute('data-direction', 'left');
    expect(screen.getByTestId('cricket-coaching-mobile-prompt')).toHaveTextContent('Swipe LEFT now');
    expect(screen.getByTestId('cricket-coaching-desktop-prompt')).toHaveTextContent('Press A or ← now');
    fireEvent.click(screen.getByTestId('cricket-camera-toggle'));

    // Frame 2: Ball 3 Lofted Six -> needs Loft badge + Loft pulse ring + Space + A/←
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.getByTestId('cricket-practice-progress')).toHaveTextContent('Practice 3/3 · Lofted Six');
    expect(screen.getByTestId('cricket-coaching-loft-hint')).toHaveTextContent('Tap Loft first');
    expect(screen.getByTestId('cricket-coaching-mobile-prompt')).toHaveTextContent(
      'Tap Loft, then Swipe LEFT'
    );
    expect(screen.getByTestId('cricket-coaching-desktop-prompt')).toHaveTextContent(
      'Press Space then A or ←'
    );
    expect(screen.getByTestId('cricket-mobile-loft-toggle').className).toContain('animate-pulse');

    // Toggle Loft ON -> Loft hint disappears and prompt switches to immediate swipe
    fireEvent.click(screen.getByTestId('cricket-mobile-loft-toggle'));
    expect(screen.queryByTestId('cricket-coaching-loft-hint')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-coaching-mobile-prompt')).toHaveTextContent('Swipe LEFT now');

    // Frame 3: Practice completed celebration card
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    const completeCard = screen.getByTestId('cricket-practice-complete');
    expect(completeCard).toHaveTextContent('Practice Complete — Match Ready');
    expect(screen.getByTestId('world-cricket-stage')).toHaveAttribute('data-practice', 'completed');
    fireEvent.pointerDown(completeCard, { clientX: 100, clientY: 100 });
    fireEvent.pointerMove(completeCard, { clientX: 110, clientY: 100 });
    fireEvent.pointerUp(completeCard, { clientX: 110, clientY: 100 });

    // Design invariants hold during coaching net & completion
    expect(container.textContent).not.toContain('!');

    // Practice Again restarts 3-ball net, and Start Match launches real match
    fireEvent.click(screen.getByTestId('cricket-practice-again-btn'));
    expect(screen.getByTestId('world-cricket-stage')).toHaveAttribute('data-practice', 'active');
    fireEvent.click(screen.getByTestId('cricket-practice-skip-btn'));
    expect(screen.getByTestId('world-cricket-stage')).toHaveAttribute('data-practice', 'off');
    expect(screen.queryByTestId('cricket-coaching-cue')).not.toBeInTheDocument();
    unmount();

    // Coarse-pointer tablet/mobile detection shows finger guide unconditionally and hides keycaps
    window.matchMedia = vi.fn(() => ({ matches: true }));
    render(<GameWorldCricketLeaguePage initialState={ball2State} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('cricket-coaching-cue')).toHaveAttribute('data-input-mode', 'finger');
    expect(screen.getByTestId('cricket-coaching-finger')).toHaveClass('flex');
    expect(screen.getByTestId('cricket-coaching-finger')).not.toHaveClass('lg:hidden');
    expect(screen.getByTestId('cricket-coaching-keycaps')).toHaveClass('hidden');
    expect(screen.getByTestId('cricket-coaching-keycaps')).not.toHaveClass('lg:flex');

    window.matchMedia = origMatchMedia;
  });
});

describe('buildCricketShareMoment', () => {
  it('covers final stage wins, batting milestones, and highlight tiers', () => {
    const finalChased = buildCricketShareMoment(
      {
        status: 'stage_won',
        targetRuns: 142,
        runs: 144,
        wickets: 2,
        sixes: 5,
        fours: 4,
        strikeRate: 210.5,
        longestSixM: 108,
        playerTeam: { name: 'India' },
        opponentTeam: { name: 'Australia' },
        leagueStage: { name: 'Final' },
        oversText: '11.2',
      },
      { isFinalLeagueStage: true, isNewBest: true }
    );
    expect(finalChased.headline).toBe('Chased 142 in the final');
    expect(finalChased.highlight).toBe('5 sixes, 4 fours — 108m monster six at SR 210.5');
    expect(finalChased.stats).toEqual([
      { label: 'Runs', value: '144/2' },
      { label: 'Strike Rate', value: '210.5' },
      { label: 'Longest Six', value: '108m' },
    ]);

    const finalNoTarget = buildCricketShareMoment(
      {
        status: 'stage_won',
        targetRuns: 0,
        runs: 30,
        wickets: 1,
        sixes: 0,
        fours: 0,
        strikeRate: 150,
        oversText: '3.2',
      },
      { isFinalLeagueStage: true }
    );
    expect(finalNoTarget.headline).toBe('World Cup Champions');
    expect(finalNoTarget.highlight).toBe('30/1 in 3.2 overs at strike rate 150.0');

    expect(
      buildCricketShareMoment({ runs: 205, wickets: 1, sixes: 1, fours: 1, longestSixM: 88, strikeRate: 195, playerTeam: { name: 'India' } }).headline
    ).toBe('Double century for India');
    expect(buildCricketShareMoment({ runs: 200, wickets: 0, strikeRate: 200 }).headline).toBe('Double century knock');

    const century = buildCricketShareMoment({
      runs: 104,
      wickets: 3,
      sixes: 1,
      fours: 1,
      longestSixM: 84,
      strikeRate: 175.4,
      playerTeam: { name: 'India' },
    });
    expect(century.headline).toBe('Century for India');
    expect(century.highlight).toBe('1 six, 1 four · 84m longest six (SR 175.4)');
    expect(buildCricketShareMoment({ runs: 100, wickets: 0, strikeRate: 160 }).headline).toBe('Century knock');

    expect(
      buildCricketShareMoment({ runs: 54, wickets: 2, fours: 6, strikeRate: 140, playerTeam: { name: 'India' } })
    ).toMatchObject({
      headline: 'Fifty for India',
      highlight: '6 fours in 54/2 at strike rate 140.0',
    });
    expect(buildCricketShareMoment({ runs: 50, wickets: 0, fours: 1, strikeRate: 120 }).highlight).toBe(
      '1 four in 50/0 at strike rate 120.0'
    );
    expect(buildCricketShareMoment({ runs: 50, wickets: 0, strikeRate: 120 }).headline).toBe('Half-century knock');

    const stageWin = buildCricketShareMoment({
      status: 'stage_won',
      targetRuns: 42,
      runs: 44,
      wickets: 1,
      strikeRate: 165,
      opponentTeam: { name: 'England' },
      leagueStage: { name: 'Semifinal' },
    });
    expect(stageWin.headline).toBe('Won Semifinal');
    expect(stageWin.highlight).toBe('Chased 42 vs England at SR 165.0 (44/1)');

    expect(buildCricketShareMoment({ status: 'stage_won', targetRuns: 20, runs: 22, wickets: 0 }).highlight).toBe(
      'Chased 20 vs rivals at SR 0.0 (22/0)'
    );
    expect(buildCricketShareMoment({ status: 'victory', runs: 10 }).headline).toBe('Target chased down');
    expect(buildCricketShareMoment({ runs: 18 }, { isNewBest: true }).headline).toBe('Match victory');
    expect(buildCricketShareMoment({ runs: 18, playerTeam: { name: 'India' } }).headline).toBe('India innings');
    expect(buildCricketShareMoment({}).stats[2]).toEqual({ label: '4s / 6s', value: '0 / 0' });
  });

  it('keeps fullscreen Card & Setup modals inside GamePlayArena Top Layer, prevents Escape exit on modals/tutorial, unlocks post-game touch scroll, releases pointer capture, and keeps first-innings brief non-blocking', () => {
    mock2DCanvasContext();
    window.localStorage.removeItem('wcl_tutorial_done_v1');

    const { unmount } = render(<GameWorldCricketLeaguePage force2DFallback={true} />);
    const arena = screen.getByTestId('game-play-arena');
    const stage = screen.getByTestId('world-cricket-stage');

    // Landing page: stage allows vertical page scroll (pan-y), never touch-none
    expect(stage.style.touchAction).toBe('pan-y');
    expect(stage).toHaveClass('touch-pan-y');
    expect(stage).not.toHaveClass('touch-none');

    // Landing page stays clean without Match Setup trigger
    expect(screen.queryByTestId('cricket-landing-setup-btn')).not.toBeInTheDocument();

    // Enter fullscreen -> Pre-Match Nudge opens in Top Layer -> Start Match -> first-time tutorial opens with dialog role + pan-y scroll
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'true');
    const prematchModal = screen.getByTestId('cricket-prematch-nudge');
    expect(arena.contains(prematchModal)).toBe(true);
    expect(prematchModal).toHaveClass('absolute', 'inset-0', 'z-[70]');
    expect(prematchModal).toHaveAttribute('role', 'dialog');
    expect(prematchModal).toHaveAttribute('aria-modal', 'true');
    expect(prematchModal.style.touchAction).toBe('pan-y');
    fireEvent.click(screen.getByTestId('cricket-prematch-start-btn'));
    const tutorialOverlay = screen.getByTestId('cricket-tutorial-overlay');
    expect(tutorialOverlay).toHaveAttribute('role', 'dialog');
    expect(tutorialOverlay).toHaveAttribute('aria-modal', 'true');
    expect(tutorialOverlay).toHaveAttribute('data-scrollable', 'true');
    expect(tutorialOverlay.style.touchAction).toBe('pan-y');
    expect(stage.style.touchAction).toBe('pan-y');

    // Dismiss tutorial with Escape cleanly while keeping fullscreen active
    fireEvent.touchMove(tutorialOverlay);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('cricket-tutorial-overlay')).not.toBeInTheDocument();
    expect(arena).toHaveAttribute('data-fullscreen', 'true');

    // In-fullscreen Match Setup modal (from Pause) renders inside GamePlayArena Top Layer with pan-y scroll
    fireEvent.click(screen.getByTestId('cricket-pause-btn'));
    fireEvent.click(screen.getByTestId('cricket-setup-btn'));
    const setupOverlayModal = screen.getByTestId('cricket-setup-overlay');
    expect(arena.contains(setupOverlayModal)).toBe(true);
    expect(setupOverlayModal).toHaveClass('absolute', 'inset-0', 'z-[70]');
    expect(setupOverlayModal).toHaveAttribute('data-scrollable', 'true');
    expect(setupOverlayModal.style.touchAction).toBe('pan-y');
    expect(screen.getByTestId('cricket-setup-body')).toHaveAttribute('data-scrollable', 'true');
    expect(screen.getByTestId('cricket-setup-body').style.touchAction).toBe('pan-y');
    fireEvent.touchMove(setupOverlayModal);
    fireEvent.click(screen.getByTestId('cricket-setup-apply-btn'));
    expect(screen.queryByTestId('cricket-setup-overlay')).not.toBeInTheDocument();

    // Live fullscreen gameplay locks stage touchAction to 'none' for responsive swipes
    expect(stage.style.touchAction).toBe('none');
    expect(stage).toHaveClass('touch-none');

    // First-innings brief lives cleanly inside translucent dynamic strip slot and dismisses via X
    const brief = screen.getByTestId('cricket-first-innings-brief');
    const briefDismiss = screen.getByTestId('cricket-first-innings-brief-dismiss');
    expect(screen.getByTestId('cricket-strip-dynamic-slot').contains(brief)).toBe(true);
    fireEvent.pointerDown(briefDismiss, { clientX: 200, clientY: 70 });
    fireEvent.click(briefDismiss);
    expect(screen.queryByTestId('cricket-first-innings-brief')).not.toBeInTheDocument();

    // Mobile Row 2 / Row 3 compact overflow-safe classes + Card button hit safety
    expect(screen.getByTestId('cricket-striker-mobile')).toHaveClass('max-w-[98px]', 'truncate');
    expect(screen.getByTestId('cricket-over-ball-0')).toHaveClass('h-3.5', 'w-3.5');
    const broadcastStrip = screen.getByTestId('cricket-broadcast-strip');
    fireEvent.pointerDown(broadcastStrip, { clientX: 100, clientY: 800 });
    const cardBtn = screen.getByTestId('cricket-scorecard-btn');
    expect(cardBtn).toHaveClass('touch-manipulation', 'relative', 'z-30');
    fireEvent.pointerDown(cardBtn, { clientX: 350, clientY: 820 });
    fireEvent.click(cardBtn);

    // Fullscreen Card modal renders INSIDE GamePlayArena Top Layer with absolute positioning + pan-y scroll
    const scorecardModal = screen.getByTestId('cricket-scorecard-modal');
    expect(arena.contains(scorecardModal)).toBe(true);
    expect(scorecardModal).toHaveClass('absolute', 'inset-0', 'z-[70]');
    expect(scorecardModal).not.toHaveClass('fixed');
    expect(scorecardModal).toHaveAttribute('role', 'dialog');
    expect(scorecardModal).toHaveAttribute('aria-modal', 'true');
    expect(scorecardModal).toHaveAttribute('data-scrollable', 'true');
    expect(scorecardModal.style.touchAction).toBe('pan-y');
    expect(screen.getByTestId('cricket-scorecard-body')).toHaveAttribute('data-scrollable', 'true');
    expect(screen.getByTestId('cricket-scorecard-body').style.touchAction).toBe('pan-y');
    expect(stage.style.touchAction).toBe('pan-y');
    fireEvent.touchMove(scorecardModal);

    // Pressing Escape on Card closes ONLY Card and stays in fullscreen
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('cricket-scorecard-modal')).not.toBeInTheDocument();
    expect(arena).toHaveAttribute('data-fullscreen', 'true');
    expect(stage.style.touchAction).toBe('none');

    // Fullscreen Match Setup modal also renders INSIDE GamePlayArena Top Layer + Escape returns to Pause in fullscreen
    fireEvent.click(screen.getByTestId('cricket-pause-btn'));
    fireEvent.click(screen.getByTestId('cricket-setup-btn'));
    const fsSetupModal = screen.getByTestId('cricket-setup-overlay');
    expect(arena.contains(fsSetupModal)).toBe(true);
    expect(fsSetupModal).toHaveClass('absolute', 'inset-0', 'z-[70]');
    expect(fsSetupModal).not.toHaveClass('fixed');
    expect(stage.style.touchAction).toBe('pan-y');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('cricket-setup-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-paused-overlay')).toBeInTheDocument();
    expect(arena).toHaveAttribute('data-fullscreen', 'true');
    fireEvent.click(screen.getByTestId('cricket-setup-btn'));
    fireEvent.click(screen.getByTestId('cricket-setup-apply-btn'));

    // Active pointer capture is released cleanly when Pause / End Game is clicked
    const dispatchPointer = (target, type, init) => {
      const evt = new window.PointerEvent(type, { bubbles: true, ...init });
      if (init.pointerId !== undefined) {
        Object.defineProperty(evt, 'pointerId', { value: init.pointerId });
      }
      fireEvent(target, evt);
    };
    const setCapture = vi.fn();
    const hasCapture = vi.fn(() => true);
    const releaseCapture = vi.fn();
    stage.setPointerCapture = setCapture;
    stage.hasPointerCapture = hasCapture;
    stage.releasePointerCapture = releaseCapture;
    dispatchPointer(stage, 'pointerdown', { clientX: 180, clientY: 400, pointerId: 7 });
    expect(setCapture).toHaveBeenCalledWith(7);
    fireEvent.click(screen.getByTestId('cricket-pause-btn'));
    expect(releaseCapture).toHaveBeenCalledWith(7);
    fireEvent.click(screen.getByTestId('cricket-pause-end-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(stage.style.touchAction).toBe('pan-y');

    // Re-enter and verify throwing releasePointerCapture on pause/exit is swallowed safely
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('cricket-prematch-start-btn'));
    stage.releasePointerCapture = vi.fn(() => {
      throw new Error('capture already released');
    });
    dispatchPointer(stage, 'pointerdown', { clientX: 180, clientY: 400, pointerId: 9 });
    fireEvent.click(screen.getByTestId('cricket-pause-btn'));
    fireEvent.click(screen.getByTestId('cricket-pause-exit-btn'));
    expect(arena).toHaveAttribute('data-fullscreen', 'false');
    expect(stage.style.touchAction).toBe('pan-y');
    unmount();

    // Post-game Result Card + Full Scorecard modal: pan-y scroll enabled, dialog role, controls hidden, Game Page & Escape exit cleanly
    const endedState = {
      ...engineModule.createCricketMatchState({ mode: 'blitz', playerTeamId: 'ind', seed: 42 }),
      phase: 'innings_over',
      status: 'innings_over',
      matchOutcome: 'lost',
      inningsOverReason: 'overs_complete',
      runs: 18,
      wickets: 2,
      score: 18,
    };
    const { unmount: unmountEnded } = render(
      <GameWorldCricketLeaguePage initialState={endedState} force2DFallback={true} />
    );
    const endedArena = screen.getByTestId('game-play-arena');
    const endedStage = screen.getByTestId('world-cricket-stage');
    expect(endedArena).toHaveAttribute('data-fullscreen', 'true');
    expect(endedStage.style.touchAction).toBe('pan-y');
    expect(endedStage).toHaveClass('touch-pan-y');
    expect(endedStage).not.toHaveClass('touch-none');
    expect(screen.queryByTestId('cricket-broadcast-strip')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cricket-desktop-controls-bar')).not.toBeInTheDocument();

    const summaryBackdrop = screen.getByTestId('cricket-summary-backdrop');
    expect(summaryBackdrop).toHaveAttribute('data-scrollable', 'true');
    expect(summaryBackdrop.style.touchAction).toBe('pan-y');
    expect(summaryBackdrop).toHaveClass('z-20');
    expect(screen.getByTestId('cricket-result-card')).toBeInTheDocument();

    // Open Full Scorecard 5-tab Match Center modal -> verify pan-y scroll & dialog semantics -> X returns to result card
    fireEvent.click(screen.getByTestId('cricket-open-scorecard-btn'));
    const summaryOverlay = screen.getByTestId('cricket-summary-overlay');
    expect(summaryOverlay).toHaveAttribute('data-scrollable', 'true');
    expect(summaryOverlay).toHaveAttribute('role', 'dialog');
    expect(summaryOverlay).toHaveAttribute('aria-modal', 'true');
    expect(summaryOverlay.style.touchAction).toBe('pan-y');
    fireEvent.pointerDown(summaryOverlay, { clientX: 120, clientY: 200 });
    fireEvent.touchMove(summaryBackdrop);
    fireEvent.touchMove(summaryOverlay);

    // Escape closes Full Scorecard back to PostGameResultCard while staying in fullscreen
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('cricket-summary-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-result-card')).toBeInTheDocument();
    expect(endedArena).toHaveAttribute('data-fullscreen', 'true');

    // Reopen Full Scorecard and close via X button -> returns to PostGameResultCard -> Game Page exits cleanly
    fireEvent.click(screen.getByTestId('cricket-open-scorecard-btn'));
    fireEvent.click(screen.getByTestId('cricket-summary-close-btn'));
    expect(screen.queryByTestId('cricket-summary-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-result-card')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('cricket-summary-end-btn'));
    expect(endedArena).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.queryByTestId('cricket-result-card')).not.toBeInTheDocument();
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();
    expect(endedStage.style.touchAction).toBe('pan-y');
    unmountEnded();
  });
});

describe('Wave 11 Grand Slam features (Commentary, Timing Bar, LHB, DRS, Super Over, Playable Bowling, Challenges)', () => {
  afterEach(() => {
    window.history.replaceState({}, '', '/');
  });

  it('validates Wave 11 UI helpers and 2D bowling reticle rendering', () => {
    expect(CRICKET_MATCH_ROLES.map((r) => r.id)).toEqual(['bat', 'bowl', 'full']);
    expect(BOWLING_LENGTH_PRESETS.map((p) => p.id)).toEqual(['yorker', 'good', 'bouncer']);
    expect(normalizeMatchRole('bat')).toBe('bat');
    expect(normalizeMatchRole('bowl')).toBe('bowl');
    expect(normalizeMatchRole('full')).toBe('full');
    expect(normalizeMatchRole('invalid')).toBe('bat');
    expect(cleanCricketCopy('Massive six!!  Over   the roof!')).toBe('Massive six Over the roof');

    expect(formatTimingFeedback(null)).toBeNull();
    expect(formatTimingFeedback({ normalizedPos: 0, grade: 'perfect' })).toMatchObject({
      dotPct: 50,
      grade: 'perfect',
      label: 'Perfect',
    });
    expect(formatTimingFeedback({ normalizedPos: 0.25, grade: 'good' })).toMatchObject({
      dotPct: 61.3,
      grade: 'good',
      label: 'Good',
    });
    expect(formatTimingFeedback({ normalizedPos: -0.6, grade: 'early' })).toMatchObject({
      dotPct: 23,
      grade: 'early',
      label: 'Early',
    });
    expect(formatTimingFeedback({ normalizedPos: 0.8, grade: 'late', label: 'Late!' })).toMatchObject({
      dotPct: 86,
      grade: 'late',
      label: 'Late',
    });
    expect(formatTimingFeedback({ normalizedPos: 2, grade: 'miss' })).toMatchObject({
      dotPct: 95,
      grade: 'miss',
      label: 'Miss',
    });
    expect(formatTimingFeedback({ normalizedPos: NaN })).toMatchObject({
      dotPct: 50,
      grade: 'good',
    });

    expect(getDrsChipClass('OUTSIDE LEG', 'pitching')).toContain('emerald');
    expect(getDrsChipClass('IN LINE', 'pitching')).toContain('rose');
    expect(getDrsChipClass('OUTSIDE OFF', 'impact')).toContain('emerald');
    expect(getDrsChipClass('UMPIRES CALL', 'impact')).toContain('amber');
    expect(getDrsChipClass('IN LINE', 'impact')).toContain('rose');
    expect(getDrsChipClass('MISSING', 'wickets')).toContain('emerald');
    expect(getDrsChipClass('UMPIRES CALL', 'wickets')).toContain('amber');
    expect(getDrsChipClass('HITTING', 'wickets')).toContain('rose');

    expect(mapStagePointToBowlingAim(100, 100, null)).toEqual({ aimX: 0, aimZ: 4.8 });
    const rect = { left: 0, top: 0, width: 400, height: 400 };
    const topLeft = mapStagePointToBowlingAim(0, 72, rect);
    expect(topLeft.aimX).toBe(0.65);
    expect(topLeft.aimZ).toBe(8.2);
    const botRight = mapStagePointToBowlingAim(400, 312, rect);
    expect(botRight.aimX).toBe(-0.65);
    expect(botRight.aimZ).toBe(1.2);
    const mid = mapStagePointToBowlingAim(200, 192, rect);
    expect(mid.aimX).toBe(0);

    // 2D broadcast fallback draws color-coded bowling aim reticle across lengths
    const ctx = createFake2DContext();
    const fakeCanvas = { width: 560, height: 380, getContext: () => ctx };
    const bowlBase = bowlingModule.createBowlingInningsState({ overs: 2, seed: 303 });
    for (const aimZ of [7.9, 4.8, 1.6]) {
      draw2DCricketBroadcast(
        fakeCanvas,
        {
          ...bowlBase,
          phase: 'bowling_aim',
          bowlingControl: { ...bowlBase.bowlingControl, aimX: 0.1, aimZ },
        },
        false,
        null,
        'front'
      );
    }
    expect(ctx.arc).toHaveBeenCalled();
  });

  it('renders live commentary ticker, 2.2s timing feedback bar, and LHB badges in broadcast strip and scorecard', async () => {
    mock2DCanvasContext();
    vi.useFakeTimers();

    const base = engineModule.createCricketMatchState({ mode: 'blitz', playerTeamId: 'aus', seed: 111 });
    const lhbState = {
      ...base,
      activeBatterHandedness: 'LHB',
      activeBatter: { ...base.activeBatter, shortName: 'Warner', name: 'David Warner', handedness: 'LHB' },
      scorecard: base.scorecard.map((row, idx) =>
        idx === 0 ? { ...row, shortName: 'Warner', name: 'David Warner', handedness: 'LHB' } : row
      ),
      commentary: 'Warner threads a textbook Cover Drive off Bumrah for four.',
      lastTimingFeedback: {
        deltaMs: -8,
        normalizedPos: -0.1,
        grade: 'perfect',
        label: 'Perfect',
        shotName: 'Cover Drive',
        ballKey: 'b-1',
      },
    };

    const { container } = render(<GameWorldCricketLeaguePage initialState={lhbState} force2DFallback={true} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

    // Commentary ticker inside upper sky band
    const ticker = screen.getByTestId('cricket-commentary-ticker');
    expect(ticker).toHaveTextContent('Warner threads a textbook Cover Drive off Bumrah for four.');

    // Timing feedback bar positioned at 50% + (-0.1 * 45%) = 45.5%
    const timingBar = screen.getByTestId('cricket-timing-bar');
    expect(timingBar).toHaveAttribute('data-grade', 'perfect');
    expect(timingBar).toHaveAttribute('data-pos', '45.5');
    expect(screen.getByTestId('cricket-timing-dot')).toHaveStyle({ left: '45.5%' });

    // LHB badges in broadcast strip (desktop & mobile) and stage data-handedness
    expect(screen.getByTestId('world-cricket-stage')).toHaveAttribute('data-handedness', 'LHB');
    expect(screen.getByTestId('cricket-batter-hand-badge')).toHaveTextContent('LHB');
    expect(screen.getByTestId('cricket-batter-hand-badge-mobile')).toHaveTextContent('LHB');

    // LHB badge inside live Scorecard modal
    fireEvent.click(screen.getByTestId('cricket-scorecard-btn'));
    expect(screen.getByTestId('cricket-scorecard-hand-0')).toHaveTextContent('LHB');
    fireEvent.click(screen.getByTestId('cricket-scorecard-close-btn'));

    // Timing bar auto-hides after 2.2s
    await act(async () => {
      vi.advanceTimersByTime(2300);
    });
    expect(screen.queryByTestId('cricket-timing-bar')).not.toBeInTheDocument();

    // Design invariants
    expect(container.textContent).not.toContain('!');
  });

  it('renders Top-Layer DRS LBW Review overlay for review, overturned/out verdicts, continue, and accept out', () => {
    mock2DCanvasContext();
    const base = engineModule.createCricketMatchState({ mode: 'blitz', playerTeamId: 'ind', seed: 404 });

    // 1. Overturned DRS review path (pitched outside leg -> NOT OUT — OVERTURNED)
    const drsPromptOverturn = {
      ...base,
      phase: 'drs_prompt',
      delivery: {
        ...base.delivery,
        pitchSpot: { x: -0.25, z: 3.2, length: 'full', line: 'leg' },
        projectedAtStumps: { x: 0.02, y: 0.48 },
      },
      pendingLbwContext: { impactX: 0.02, impactY: 0.4, impactZ: 8.4 },
      drs: { reviewsLeft: 1, pending: true, countdownSec: 4.2, activeReview: null },
    };

    const { container, unmount } = render(
      <GameWorldCricketLeaguePage initialState={drsPromptOverturn} force2DFallback={true} />
    );
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

    const arena = screen.getByTestId('game-play-arena');
    const drsOverlay = screen.getByTestId('cricket-drs-overlay');
    expect(arena.contains(drsOverlay)).toBe(true);
    expect(drsOverlay).toHaveAttribute('data-phase', 'drs_prompt');
    expect(drsOverlay).toHaveAttribute('data-scrollable', 'true');
    expect(drsOverlay.style.touchAction).toBe('pan-y');
    expect(drsOverlay).toHaveTextContent('LBW — Review Decision?');
    expect(screen.getByTestId('cricket-drs-countdown')).toHaveTextContent('4.2s');
    expect(screen.getByTestId('cricket-drs-review-btn')).toHaveTextContent('Review (1 Left)');

    // Touch/pointer stopPropagation & Escape guard during DRS
    fireEvent.pointerDown(drsOverlay);
    fireEvent.pointerDown(screen.getByTestId('cricket-drs-review-btn'));
    fireEvent.touchMove(drsOverlay);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(arena).toHaveAttribute('data-fullscreen', 'true');

    // Request DRS review -> 3-row Hawk-Eye Verdict Card
    fireEvent.click(screen.getByTestId('cricket-drs-review-btn'));
    expect(screen.getByTestId('cricket-drs-overlay')).toHaveAttribute('data-phase', 'drs_review');
    expect(screen.getByTestId('cricket-drs-pitching')).toHaveTextContent('OUTSIDE LEG');
    expect(screen.getByTestId('cricket-drs-impact')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-drs-wickets')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-drs-verdict')).toHaveTextContent('NOT OUT — OVERTURNED');
    expect(container.textContent).not.toContain('!');

    // Continue restores batter and closes DRS overlay
    fireEvent.click(screen.getByTestId('cricket-drs-continue-btn'));
    expect(screen.queryByTestId('cricket-drs-overlay')).not.toBeInTheDocument();
    unmount();

    // 2. OUT verdict + Accept Out (decline) path
    const drsPromptPlumb = {
      ...base,
      phase: 'drs_prompt',
      wickets: base.maxWickets - 1,
      delivery: {
        ...base.delivery,
        pitchSpot: { x: 0.01, z: 3.2, length: 'full', line: 'middle' },
        projectedAtStumps: { x: 0.01, y: 0.42 },
      },
      pendingLbwContext: { impactX: 0.01, impactY: 0.4, impactZ: 8.4 },
      drs: { reviewsLeft: 1, pending: true, countdownSec: 3.5, activeReview: null },
    };

    const { unmount: unmountPlumb } = render(
      <GameWorldCricketLeaguePage initialState={drsPromptPlumb} force2DFallback={true} />
    );
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('cricket-drs-review-btn'));
    expect(screen.getByTestId('cricket-drs-verdict')).toHaveTextContent('OUT');
    fireEvent.click(screen.getByTestId('cricket-drs-continue-btn'));
    expect(screen.queryByTestId('cricket-drs-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('world-cricket-stage')).toHaveAttribute('data-phase', 'ball_result');
    expect(screen.getByTestId('cricket-live-score')).toHaveTextContent(`0-${base.maxWickets}`);
    unmountPlumb();

    // 3. Accept Out directly finalizes LBW
    const { unmount: unmountDecline } = render(
      <GameWorldCricketLeaguePage initialState={drsPromptPlumb} force2DFallback={true} />
    );
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('cricket-drs-decline-btn'));
    expect(screen.queryByTestId('cricket-drs-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('world-cricket-stage')).toHaveAttribute('data-phase', 'ball_result');
    expect(screen.getByTestId('cricket-live-score')).toHaveTextContent(`0-${base.maxWickets}`);
    unmountDecline();
  });

  it('handles Super Over tie-breaker launch, Super Over HUD badge, and Super Over win/loss summary', () => {
    mock2DCanvasContext();
    const base = engineModule.createCricketMatchState({ mode: 'blitz', playerTeamId: 'ind', seed: 505 });
    const tiedState = {
      ...base,
      status: 'super_over_ready',
      phase: 'super_over_ready',
      isTied: true,
      matchOutcome: 'tied',
      runs: base.targetRuns - 1,
      resultSummary: 'Match Tied — Super Over',
    };

    const { container, unmount } = render(
      <GameWorldCricketLeaguePage initialState={tiedState} force2DFallback={true} />
    );
    const arena = screen.getByTestId('game-play-arena');
    const soOverlay = screen.getByTestId('cricket-super-over-overlay');
    expect(arena.contains(soOverlay)).toBe(true);
    expect(soOverlay).toHaveTextContent('Match Tied — Play Super Over (1 ov · 2W)');
    expect(screen.queryByTestId('cricket-summary-overlay')).not.toBeInTheDocument();
    fireEvent.pointerDown(soOverlay);
    fireEvent.touchMove(soOverlay);

    // Launch Super Over
    fireEvent.click(screen.getByTestId('cricket-super-over-btn'));
    expect(screen.queryByTestId('cricket-super-over-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-super-over-badge')).toHaveTextContent('Super Over');
    expect(screen.getByTestId('cricket-live-overs')).toHaveTextContent('0.0 / 1 ov');
    expect(container.textContent).not.toContain('!');
    unmount();

    // Super Over Won & Lost summary headings
    const soWon = {
      ...engineModule.createSuperOverState(tiedState),
      status: 'victory',
      matchOutcome: 'won',
      runs: 15,
    };
    const { unmount: unmountSoWon } = render(
      <GameWorldCricketLeaguePage initialState={soWon} force2DFallback={true} />
    );
    expect(screen.getByTestId('cricket-summary-heading')).toHaveTextContent('Super Over Won');
    unmountSoWon();

    const soLost = {
      ...engineModule.createSuperOverState(tiedState),
      status: 'innings_over',
      matchOutcome: 'lost',
      runs: 4,
    };
    const { unmount: unmountSoLost } = render(
      <GameWorldCricketLeaguePage initialState={soLost} force2DFallback={true} />
    );
    expect(screen.getByTestId('cricket-summary-heading')).toHaveTextContent('Super Over Lost');
    unmountSoLost();
  });

  it('supports Playable Bowling Mode (Bowl & Defend + Full Match innings break -> Start Chase, pitch aiming, bowler/delivery switch, and meter release)', async () => {
    mock2DCanvasContext();
    vi.useFakeTimers();

    const { container, unmount } = render(<GameWorldCricketLeaguePage force2DFallback={true} />);

    // Enter fullscreen -> Customize Setup from Start screen -> select Bowl & Defend
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('cricket-prematch-customize-btn'));
    expect(screen.getByTestId('cricket-role-bat')).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByTestId('cricket-role-bowl'));
    expect(screen.getByTestId('cricket-role-bowl')).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByTestId('cricket-setup-apply-btn'));

    // Auto-switched to Front camera & interactive Bowling HUD visible
    const stage = screen.getByTestId('world-cricket-stage');
    expect(stage).toHaveAttribute('data-bowling', 'true');
    expect(stage).toHaveAttribute('data-camera', 'front');
    expect(screen.getByTestId('cricket-bowling-hud')).toBeInTheDocument();
    fireEvent.pointerDown(screen.getByTestId('cricket-bowling-hud'));
    expect(screen.getByTestId('cricket-bowling-meter')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-target-badge')).toHaveTextContent(/Defend \d+/);
    expect(screen.queryByTestId('cricket-desktop-controls-bar')).not.toBeInTheDocument();

    // Pitch tap & drag aims bowling target
    stage.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 400 });
    fireEvent.pointerDown(stage, { clientX: 120, clientY: 120 });
    fireEvent.pointerMove(stage, { clientX: 280, clientY: 240 });
    fireEvent.pointerUp(stage, { clientX: 280, clientY: 240 });

    // Quick length presets & delivery variations
    fireEvent.click(screen.getByTestId('cricket-bowl-preset-yorker'));
    fireEvent.click(screen.getByTestId('cricket-bowl-preset-bouncer'));
    fireEvent.click(screen.getByTestId('cricket-delivery-yorker'));

    // Switch bowler to another squad member (e.g., spinner)
    const bowlerSelect = screen.getByTestId('cricket-bowler-select');
    const options = Array.from(bowlerSelect.options);
    const spinOption = options.find((opt) => /jadeja|ashwin|chahar|varun|zampa/i.test(opt.text)) || options[1];
    fireEvent.change(bowlerSelect, { target: { value: spinOption.value } });
    expect(bowlerSelect.value).toBe(spinOption.value);

    // Start meter & release via Bowl / Release button
    const actionBtn = screen.getByTestId('cricket-bowl-action-btn');
    expect(actionBtn).toHaveTextContent('Bowl');
    fireEvent.click(actionBtn);
    expect(screen.getByTestId('cricket-bowling-meter')).toHaveAttribute('data-active', 'true');
    expect(actionBtn).toHaveTextContent('Release');

    // Advance simulation a few frames to oscillate meter, then release via Space key
    await act(async () => {
      vi.advanceTimersByTime(120);
    });
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(stage).toHaveAttribute('data-phase', 'runup');

    // Step until ball_result or innings completion and test skip
    let guard = 0;
    while (guard < 220 && stage.getAttribute('data-phase') !== 'ball_result' && stage.getAttribute('data-phase') !== 'bowling_aim') {
      await act(async () => {
        vi.advanceTimersByTime(50);
      });
      guard += 1;
    }
    if (stage.getAttribute('data-phase') === 'ball_result') {
      fireEvent.pointerDown(stage, { clientX: 200, clientY: 200 });
      expect(stage).toHaveAttribute('data-phase', 'bowling_aim');
    }

    // Keyboard R restarts bowling match cleanly
    fireEvent.keyDown(window, { key: 'r' });
    expect(stage).toHaveAttribute('data-bowling', 'true');
    expect(container.textContent).not.toContain('!');
    unmount();

    // Full Match 1st-innings live state shows "1st Inns · Bowling" target pill & swaps 3D batter/bowler kit colors
    const fullBowlLive = bowlingModule.createBowlingInningsState({
      overs: 2,
      targetToDefend: null,
      seed: 605,
    });
    const kitSceneSpy = { setTeams: vi.fn(), setCameraMode: vi.fn(), setTheme: vi.fn(), setPaused: vi.fn(), syncState: vi.fn(), resize: vi.fn(), dispose: vi.fn() };
    const { unmount: unmountFullLive } = render(
      <GameWorldCricketLeaguePage
        initialState={fullBowlLive}
        forceWebGL={true}
        sceneFactory={() => kitSceneSpy}
      />
    );
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('cricket-target-badge')).toHaveTextContent('1st Inns · Bowling');
    expect(kitSceneSpy.setTeams).toHaveBeenCalledWith({
      playerTeam: fullBowlLive.opponentTeam,
      opponentTeam: fullBowlLive.playerTeam,
    });
    unmountFullLive();

    // Full Match 1st-innings completion -> Innings Break -> Start Chase with exact target
    const fullBowlBreak = {
      ...bowlingModule.createBowlingInningsState({ overs: 2, targetToDefend: null, seed: 606 }),
      status: 'innings_over',
      phase: 'innings_over',
      inningsComplete: true,
      runs: 16,
      wickets: 2,
      targetSet: 17,
      oversText: '2.0',
    };
    const { unmount: unmountBreak } = render(
      <GameWorldCricketLeaguePage initialState={fullBowlBreak} force2DFallback={true} />
    );
    const breakOverlay = screen.getByTestId('cricket-innings-break-overlay');
    expect(screen.getByTestId('game-play-arena').contains(breakOverlay)).toBe(true);
    expect(screen.getByTestId('cricket-innings-break-heading')).toHaveTextContent(
      'Innings Break — Target 17 to Chase'
    );
    fireEvent.pointerDown(breakOverlay);
    fireEvent.touchMove(breakOverlay);

    fireEvent.click(screen.getByTestId('cricket-start-chase-btn'));
    expect(screen.queryByTestId('cricket-innings-break-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('world-cricket-stage')).toHaveAttribute('data-bowling', 'false');
    expect(screen.getByTestId('world-cricket-stage')).toHaveAttribute('data-camera', 'behind');
    expect(screen.getByTestId('cricket-target-badge')).toHaveTextContent('Target 17');
    unmountBreak();

    // Bowl & Defend Victory & Loss summary headings
    const bowlWon = {
      ...bowlingModule.createBowlingInningsState({ overs: 2, targetToDefend: 25, seed: 707 }),
      status: 'victory',
      phase: 'victory',
      matchOutcome: 'won',
      runs: 18,
      wickets: 3,
      resultSummary: 'India defended 25 by 6 runs.',
    };
    const { unmount: unmountBowlWon } = render(
      <GameWorldCricketLeaguePage initialState={bowlWon} force2DFallback={true} />
    );
    expect(screen.getByTestId('cricket-summary-heading')).toHaveTextContent('Target Defended');
    unmountBowlWon();

    const bowlLost = {
      ...bowlingModule.createBowlingInningsState({ overs: 2, targetToDefend: 25, seed: 708 }),
      status: 'innings_over',
      phase: 'innings_over',
      matchOutcome: 'lost',
      runs: 26,
      wickets: 1,
      resultSummary: 'Australia chased 25 with 2 wickets to spare.',
    };
    const { unmount: unmountBowlLost } = render(
      <GameWorldCricketLeaguePage initialState={bowlLost} force2DFallback={true} />
    );
    expect(screen.getByTestId('cricket-summary-heading')).toHaveTextContent('Defended Short');
    unmountBowlLost();
  }, 15000);

  it('loads deterministic ?challenge= links on mount and copies Challenge Friend links on Landing and Match Summary', async () => {
    mock2DCanvasContext();
    vi.useFakeTimers();

    const token = broadcastModule.encodeChallengeParams({
      seed: 7777,
      mode: 'blitz',
      overs: 2,
      pitchId: 'green',
      playerTeamId: 'aus',
      opponentTeamId: 'eng',
      difficulty: 'hard',
      targetRuns: 31,
      challengerName: 'Raj',
      challengerRuns: 32,
      challengerOutcome: 'won',
    });
    window.history.replaceState({}, '', `/games/world-cricket-league/?challenge=${token}`);

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    const { container, unmount } = render(<GameWorldCricketLeaguePage force2DFallback={true} />);

    // Auto-initialized from ?challenge= token with Challenge Mode banner on landing
    const challengeBanner = screen.getByTestId('cricket-challenge-banner');
    expect(challengeBanner).toHaveTextContent('Challenge Mode');
    expect(challengeBanner).toHaveTextContent("Beat Raj's chase · Target 31");
    expect(screen.queryByTestId('cricket-matchup-subtitle')).not.toBeInTheDocument();
    expect(screen.getByTestId('world-cricket-stage')).toHaveAttribute('data-difficulty', 'hard');

    // Enter fullscreen -> Pre-Match Nudge shows exact Friend Challenge card -> Customize Setup -> Tab 4 Challenge
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('cricket-prematch-nudge')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-prematch-challenge')).toHaveTextContent(
      'Challenge from Raj: Chase 31 to beat 32 runs'
    );
    fireEvent.click(screen.getByTestId('cricket-prematch-customize-btn'));
    expect(screen.getByTestId('cricket-setup-summary')).toHaveTextContent('Green Seamer · Australia · Hard');
    fireEvent.click(screen.getByTestId('cricket-setup-tab-challenge'));
    const setupChallengeBtn = screen.getByTestId('cricket-challenge-btn');
    expect(setupChallengeBtn).toHaveTextContent('Challenge Friend (31 runs)');
    fireEvent.click(setupChallengeBtn);
    expect(writeText).toHaveBeenCalledTimes(1);
    const copiedUrl = writeText.mock.calls[0][0];
    expect(copiedUrl).toContain('?challenge=');
    const decoded = broadcastModule.readChallengeFromSearch(copiedUrl.slice(copiedUrl.indexOf('?')));
    expect(decoded).toMatchObject({
      seed: 7777,
      pitchId: 'green',
      playerTeamId: 'aus',
      opponentTeamId: 'eng',
      difficulty: 'hard',
      targetRuns: 31,
    });
    expect(setupChallengeBtn).toHaveTextContent('Challenge link copied');

    await act(async () => {
      vi.advanceTimersByTime(2600);
    });
    expect(setupChallengeBtn).toHaveTextContent('Challenge Friend');
    fireEvent.click(screen.getByTestId('cricket-setup-close-btn'));
    fireEvent.click(screen.getByTestId('cricket-pause-btn'));
    fireEvent.click(screen.getByTestId('cricket-pause-end-btn'));

    // Dismiss challenge banner
    fireEvent.click(screen.getByTestId('cricket-challenge-dismiss-btn'));
    expect(screen.queryByTestId('cricket-challenge-banner')).not.toBeInTheDocument();
    expect(container.textContent).not.toContain('!');
    unmount();

    // Challenge Friend button on Match Summary (also exercises clipboard rejection fallback cleanly)
    const rejectClipboard = vi.fn().mockRejectedValue(new Error('denied'));
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: rejectClipboard },
    });
    const endedWon = {
      ...engineModule.createCricketMatchState({ mode: 'blitz', playerTeamId: 'ind', seed: 909 }),
      status: 'victory',
      phase: 'victory',
      matchOutcome: 'won',
      runs: 28,
      wickets: 1,
    };
    const { unmount: unmountSummary } = render(
      <GameWorldCricketLeaguePage initialState={endedWon} force2DFallback={true} />
    );
    const summaryChallengeBtn = screen.getByTestId('cricket-challenge-btn');
    fireEvent.click(summaryChallengeBtn);
    expect(rejectClipboard).toHaveBeenCalledTimes(1);
    expect(summaryChallengeBtn).toHaveTextContent('Challenge link copied');
    unmountSummary();
  });
});

describe('Wave 12 Low-CPU Performance, Pre-Match Stepper, Challenge Persistence, Dynamic Translucent Strip & Retro Action Dock', () => {
  it('computes deterministic buildHudSyncKey, runs 0 RAF loops on idle landing, skips 60Hz React re-renders, and throttles continuous HUD widgets to >=75ms', async () => {
    mock2DCanvasContext();
    vi.useFakeTimers();

    // Pure helper unit assertions
    expect(buildHudSyncKey(null)).toBe('');
    expect(buildHudSyncKey(undefined)).toBe('');
    const baseState = engineModule.createCricketMatchState({ mode: 'blitz', playerTeamId: 'ind', seed: 42 });
    const k1 = buildHudSyncKey(baseState);
    // Changing non-HUD 3D ball physics coords produces identical HUD key
    const movedBallState = {
      ...baseState,
      ball: { ...baseState.ball, x: 0.42, y: 1.35, z: -2.5 },
    };
    expect(buildHudSyncKey(movedBallState)).toBe(k1);
    // Changing HUD-visible fields updates the key
    expect(buildHudSyncKey({ ...baseState, runs: 6 })).not.toBe(k1);
    expect(buildHudSyncKey({ ...baseState, phase: 'flight' })).not.toBe(k1);
    expect(buildHudSyncKey({ ...baseState, commentary: 'Cracking drive through cover' })).not.toBe(k1);
    expect(
      buildHudSyncKey({ ...baseState, drama: { ...baseState.drama, crowdMood: 'celebrate' } })
    ).not.toBe(k1);
    expect(
      buildHudSyncKey({ ...baseState, bat: { ...baseState.bat, creaseOffsetX: 0.25 } })
    ).not.toBe(k1);
    expect(
      buildHudSyncKey({
        ...baseState,
        bowlingControl: { deliveryTypeId: 'yorker', aimX: 0.1, aimZ: 7.9, meterActive: true },
      })
    ).not.toBe(k1);

    // 0 RAF ticks on idle landing (!isFullscreen)
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame');
    const mockScene = {
      syncState: vi.fn(),
      setTheme: vi.fn(),
      setCameraMode: vi.fn(),
      setTeams: vi.fn(),
      setPaused: vi.fn(),
      resize: vi.fn(),
      dispose: vi.fn(),
    };
    let stepCalls = 0;
    const stepSpy = vi.spyOn(engineModule, 'stepCricketSimulation').mockImplementation((curr) => {
      stepCalls += 1;
      // Only move non-HUD 3D coordinates during first 5 frames -> HUD key stays identical!
      return {
        state: {
          ...curr,
          ball: { ...curr.ball, z: (curr.ball?.z || 0) + 0.5 },
        },
        events: [],
      };
    });

    const { unmount } = render(
      <GameWorldCricketLeaguePage
        initialState={baseState}
        forceWebGL={true}
        sceneFactory={() => mockScene}
      />
    );

    // Idle landing page must NOT start the simulation RAF loop (only GamePlayArena's one-shot resize RAF)
    const initialRafCount = rafSpy.mock.calls.length;
    await act(async () => {
      vi.advanceTimersByTime(160);
    });
    expect(stepCalls).toBe(0);
    expect(rafSpy.mock.calls.length).toBe(initialRafCount);

    // Enter fullscreen -> simulation RAF runs 60 FPS for scene.syncState without churning HUD when key is unchanged
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    const syncBefore = mockScene.syncState.mock.calls.length;
    await act(async () => {
      vi.advanceTimersByTime(64);
    });
    expect(stepCalls).toBeGreaterThanOrEqual(3);
    expect(mockScene.syncState.mock.calls.length - syncBefore).toBeGreaterThanOrEqual(3);
    unmount();

    // Continuous HUD animation (bowling meterActive) throttles React state sync to >= 75ms
    let meterPos = 0.1;
    const bowlState = {
      ...bowlingModule.createBowlingInningsState({
        userXI: baseState.userXI,
        opponentXI: baseState.opponentXI,
        playerTeam: baseState.playerTeam,
        opponentTeam: baseState.opponentTeam,
        overs: 2,
        pitchId: 'balanced',
        mode: 'blitz',
        difficulty: 'medium',
        targetToDefend: 20,
        seed: 77,
      }),
      phase: 'bowling_meter',
      bowlingControl: {
        deliveryTypeId: 'seam',
        aimX: 0,
        aimZ: 4.8,
        meterActive: true,
        meterPos: 0.1,
        sweetSpotCenter: 0.5,
        sweetSpotHalfWidth: 0.12,
      },
    };
    const bowlStepSpy = vi.spyOn(bowlingModule, 'stepBowlingSimulation').mockImplementation((curr) => {
      meterPos = Math.min(0.95, meterPos + 0.08);
      return {
        state: {
          ...curr,
          bowlingControl: { ...curr.bowlingControl, meterPos },
        },
        events: [],
      };
    });
    const { unmount: unmountBowl } = render(
      <GameWorldCricketLeaguePage initialState={bowlState} force2DFallback={true} />
    );
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    const initialNeedleLeft = screen.getByTestId('cricket-bowling-meter-needle').style.left;
    await act(async () => {
      vi.advanceTimersByTime(HUD_CONTINUOUS_SYNC_INTERVAL_MS + 40);
    });
    expect(bowlStepSpy).toHaveBeenCalled();
    expect(screen.getByTestId('cricket-bowling-meter-needle').style.left).not.toBe(initialNeedleLeft);
    unmountBowl();
    stepSpy.mockRestore();
    bowlStepSpy.mockRestore();
    rafSpy.mockRestore();
  });

  it('shows Top-Layer Pre-Match Nudge with Escape/Start/Customize, 4-Tab Stepper Configurator, and custom Challenge Target input', () => {
    mock2DCanvasContext();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    const { container, unmount } = render(<GameWorldCricketLeaguePage force2DFallback={true} />);
    const arena = screen.getByTestId('game-play-arena');

    // Landing stays clean without Squad & Pitch or Challenge Friend buttons
    expect(screen.queryByTestId('cricket-landing-setup-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cricket-challenge-btn')).not.toBeInTheDocument();

    // Tap Play -> Top-Layer Pre-Match Confirmation Nudge opens inside GamePlayArena
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    const prematch = screen.getByTestId('cricket-prematch-nudge');
    expect(arena.contains(prematch)).toBe(true);
    expect(screen.getByTestId('cricket-prematch-summary')).toHaveTextContent(
      'Target Blitz · 2 ov (3W) · Sporting Track · India vs Australia · Bat Chase · Medium'
    );
    // Blocking interactions & propagation while Pre-Match Nudge is open
    fireEvent.pointerDown(prematch, { clientX: 120, clientY: 120 });
    fireEvent.touchMove(prematch);
    fireEvent.keyDown(window, { key: 'a' });
    expect(screen.getByTestId('world-cricket-stage')).toHaveAttribute('data-aim', '0');

    // Tap Customize Setup -> opens 4-Tab Stepper Configurator
    fireEvent.click(screen.getByTestId('cricket-prematch-customize-btn'));
    expect(screen.queryByTestId('cricket-prematch-nudge')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-setup-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-setup-body')).toHaveAttribute('data-active-tab', 'mode');

    // Step Next through all 4 tabs: Mode -> Pitch & Overs -> Team & XI -> Challenge
    fireEvent.click(screen.getByTestId('cricket-setup-next-btn'));
    expect(screen.getByTestId('cricket-setup-body')).toHaveAttribute('data-active-tab', 'pitch');
    fireEvent.click(screen.getByTestId('cricket-overs-5'));
    fireEvent.click(screen.getByTestId('cricket-pitch-flat'));

    fireEvent.click(screen.getByTestId('cricket-setup-next-btn'));
    expect(screen.getByTestId('cricket-setup-body')).toHaveAttribute('data-active-tab', 'squad');
    fireEvent.click(screen.getByTestId('cricket-team-eng'));

    fireEvent.click(screen.getByTestId('cricket-setup-next-btn'));
    expect(screen.getByTestId('cricket-setup-body')).toHaveAttribute('data-active-tab', 'challenge');
    expect(screen.queryByTestId('cricket-setup-next-btn')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-setup-review')).toHaveTextContent('Flat Highway');
    expect(screen.getByTestId('cricket-setup-review')).toHaveTextContent('England');

    // Enter custom target runs (8 runs) -> Challenge Friend encodes exact targetRuns: 8 + Tab 1-3 config
    const targetInput = screen.getByTestId('cricket-challenge-target-input');
    fireEvent.change(targetInput, { target: { value: '8' } });
    const challengeBtn = screen.getByTestId('cricket-challenge-btn');
    expect(challengeBtn).toHaveTextContent('Challenge Friend (8 runs)');
    fireEvent.click(challengeBtn);
    expect(writeText).toHaveBeenCalledTimes(1);
    const url = writeText.mock.calls[0][0];
    const decoded = broadcastModule.readChallengeFromSearch(url.slice(url.indexOf('?')));
    expect(decoded).toMatchObject({
      mode: 'blitz',
      overs: 5,
      pitchId: 'flat',
      playerTeamId: 'eng',
      targetRuns: 8,
    });

    // Click Start Match from Tab 4 -> closes setup and applies config
    fireEvent.click(screen.getByTestId('cricket-setup-apply-btn'));
    expect(screen.queryByTestId('cricket-setup-overlay')).not.toBeInTheDocument();
    const stage = screen.getByTestId('world-cricket-stage');
    expect(stage).toHaveAttribute('data-overs', '5');
    expect(stage).toHaveAttribute('data-pitch', 'flat');
    expect(stage).toHaveAttribute('data-team', 'eng');

    // End Game (via Pause at 0 balls) -> Play again -> Escape dismisses Start screen cleanly while staying in fullscreen
    fireEvent.click(screen.getByTestId('cricket-pause-btn'));
    fireEvent.click(screen.getByTestId('cricket-pause-end-btn'));
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('cricket-prematch-nudge')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('cricket-prematch-nudge')).not.toBeInTheDocument();
    expect(arena).toHaveAttribute('data-fullscreen', 'true');

    // Copy & typography invariants
    expect(container.textContent).not.toContain('!');
    unmount();

    // First-time player customizing via Pre-Match Nudge -> Start Match opens tutorial automatically
    window.localStorage.removeItem(WCL_TUTORIAL_STORAGE_KEY);
    const { unmount: unmountFirst } = render(<GameWorldCricketLeaguePage force2DFallback={true} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('cricket-prematch-customize-btn'));
    fireEvent.click(screen.getByTestId('cricket-setup-apply-btn'));
    expect(screen.getByTestId('cricket-tutorial-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('cricket-tutorial-skip'));
    unmountFirst();
  });

  it('persists exact small Friend Challenge targets (8/9 runs) across Start, Restart, and End/Replay and shares exact user score + 1 after match', () => {
    mock2DCanvasContext();

    // Load ?challenge= with challengerRuns: 8, targetRuns: 9 (never overwritten with simulated target!)
    const token = broadcastModule.encodeChallengeParams({
      seed: 4242,
      mode: 'blitz',
      overs: 2,
      pitchId: 'balanced',
      playerTeamId: 'ind',
      opponentTeamId: 'aus',
      difficulty: 'medium',
      challengerName: 'Priya',
      challengerRuns: 8,
      targetRuns: 9,
      challengerOutcome: 'won',
    });
    window.history.replaceState({}, '', `/games/world-cricket-league/?challenge=${token}`);

    const { unmount } = render(<GameWorldCricketLeaguePage force2DFallback={true} />);

    // Enter fullscreen -> Pre-Match Nudge displays exact friend challenge copy
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('cricket-prematch-challenge')).toHaveTextContent(
      'Challenge from Priya: Chase 9 to beat 8 runs'
    );
    fireEvent.click(screen.getByTestId('cricket-prematch-start-btn'));

    // Broadcast strip target badge & first-innings brief lock to exact Target 9
    expect(screen.getByTestId('cricket-target-badge')).toHaveTextContent('Target 9');
    expect(screen.getByTestId('cricket-target-badge')).toHaveTextContent('Need 9 off 12');
    expect(screen.getByTestId('cricket-first-innings-brief')).toHaveTextContent(
      'Challenge from Priya: Beat 8 runs — Target 9'
    );

    // Restart Innings via Pause -> Setup & keyboard 'r' MUST keep exact Target 9
    fireEvent.click(screen.getByTestId('cricket-pause-btn'));
    fireEvent.click(screen.getByTestId('cricket-setup-btn'));
    fireEvent.click(screen.getByTestId('cricket-setup-restart-btn'));
    expect(screen.getByTestId('cricket-target-badge')).toHaveTextContent('Target 9');

    fireEvent.keyDown(window, { key: 'r' });
    expect(screen.getByTestId('cricket-target-badge')).toHaveTextContent('Target 9');

    // End Game -> Play again MUST still chase Target 9 while challenge is active
    fireEvent.click(screen.getByTestId('cricket-pause-btn'));
    fireEvent.click(screen.getByTestId('cricket-pause-end-btn'));
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('cricket-prematch-start-btn'));
    expect(screen.getByTestId('cricket-target-badge')).toHaveTextContent('Target 9');
    unmount();

    // Challenge with challengerRuns: 0 (custom target 8) displays "Chase 8 runs" and handleStartFullscreen reconciles mismatched target
    const customToken = broadcastModule.encodeChallengeParams({
      seed: 5151,
      mode: 'blitz',
      overs: 2,
      pitchId: 'balanced',
      playerTeamId: 'ind',
      opponentTeamId: 'aus',
      difficulty: 'medium',
      challengerName: 'Sam',
      challengerRuns: 0,
      targetRuns: 8,
    });
    window.history.replaceState({}, '', `/games/world-cricket-league/?challenge=${customToken}`);
    const { unmount: unmountCustom } = render(<GameWorldCricketLeaguePage force2DFallback={true} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('cricket-prematch-challenge')).toHaveTextContent(
      'Challenge from Sam: Chase 8 runs'
    );
    fireEvent.click(screen.getByTestId('cricket-prematch-start-btn'));
    expect(screen.getByTestId('cricket-target-badge')).toHaveTextContent('Target 8');
    unmountCustom();

    // If initialState carries a stale simulated target alongside challengeMeta, handleStartFullscreen locks exact challenge target
    const staleChallengeState = {
      ...engineModule.createCricketMatchState({ mode: 'blitz', playerTeamId: 'ind', seed: 111 }),
      targetRuns: 24,
      challengeMeta: {
        seed: 5151,
        mode: 'blitz',
        overs: 2,
        pitchId: 'balanced',
        playerTeamId: 'ind',
        opponentTeamId: 'aus',
        difficulty: 'medium',
        challengerName: 'Sam',
        challengerRuns: 0,
        targetRuns: 8,
      },
    };
    window.localStorage.removeItem(WCL_TUTORIAL_STORAGE_KEY);
    const { unmount: unmountReconcile } = render(
      <GameWorldCricketLeaguePage initialState={staleChallengeState} force2DFallback={true} />
    );
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('cricket-tutorial-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('cricket-tutorial-skip'));
    expect(screen.getByTestId('cricket-target-badge')).toHaveTextContent('Target 8');
    unmountReconcile();
    window.localStorage.setItem(WCL_TUTORIAL_STORAGE_KEY, '1');

    // Post-match Challenge Friend after scoring 8 runs (even when chasing target 26) encodes targetRuns: 9, challengerRuns: 8
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    const finishedEightRuns = {
      ...engineModule.createCricketMatchState({ mode: 'blitz', playerTeamId: 'ind', seed: 303 }),
      status: 'innings_over',
      phase: 'innings_over',
      matchOutcome: 'lost',
      runs: 8,
      wickets: 3,
      targetRuns: 26,
    };
    const { unmount: unmountPost } = render(
      <GameWorldCricketLeaguePage initialState={finishedEightRuns} force2DFallback={true} />
    );
    fireEvent.click(screen.getByTestId('cricket-challenge-btn'));
    expect(writeText).toHaveBeenCalledTimes(1);
    const sharedUrl = writeText.mock.calls[0][0];
    const sharedDecoded = broadcastModule.readChallengeFromSearch(
      sharedUrl.slice(sharedUrl.indexOf('?'))
    );
    expect(sharedDecoded).toMatchObject({
      challengerRuns: 8,
      targetRuns: 9,
    });
    unmountPost();
  });

  it('renders Translucent Dynamic Broadcast Strip (with commentary, timing bar, calm fallback) and Retro Sticky Action Dock with upper-right Field Radar', () => {
    mock2DCanvasContext();
    const base = engineModule.createCricketMatchState({ mode: 'blitz', playerTeamId: 'ind', seed: 55 });
    const liveState = {
      ...base,
      ballsBowled: 1,
      commentary: 'Crisp cover drive racing across the turf',
      lastTimingFeedback: {
        ballKey: 'b-1',
        deltaMs: 4,
        normalizedPos: 0.05,
        grade: 'perfect',
        label: 'Perfect',
      },
    };

    const { container, unmount } = render(
      <GameWorldCricketLeaguePage initialState={liveState} force2DFallback={true} />
    );
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

    // Translucent bottom broadcast strip hosts dynamic ticker slot with commentary + timing bar
    const strip = screen.getByTestId('cricket-broadcast-strip');
    expect(strip).toHaveClass('bg-[#0F172A]/65', 'backdrop-blur-sm');
    const dynamicSlot = screen.getByTestId('cricket-strip-dynamic-slot');
    expect(strip.contains(dynamicSlot)).toBe(true);
    expect(within(dynamicSlot).getByTestId('cricket-commentary-ticker')).toHaveTextContent(
      'Crisp cover drive racing across the turf'
    );
    expect(within(dynamicSlot).getByTestId('cricket-timing-bar')).toHaveAttribute('data-grade', 'perfect');
    expect(screen.queryByTestId('cricket-shot-callout-wrap')).not.toBeInTheDocument();

    // Retro Sticky Action Dock sits outside bottom broadcast strip with all 5 action controls
    const dock = screen.getByTestId('cricket-retro-dock');
    expect(strip.contains(dock)).toBe(false);
    fireEvent.pointerDown(dock, { clientX: 280, clientY: 740 });
    expect(within(dock).getByTestId('cricket-mobile-guard-pill')).toHaveTextContent('Mid');
    expect(within(dock).getByTestId('cricket-mobile-loft-toggle')).toHaveTextContent('Ground');
    expect(within(dock).getByTestId('cricket-camera-toggle')).toHaveTextContent('Behind');
    expect(within(dock).getByTestId('cricket-radar-toggle')).toBeInTheDocument();
    expect(within(dock).getByTestId('cricket-scorecard-btn')).toHaveTextContent('Card');

    // Field radar is positioned cleanly in upper-right sky (zero bottom overlap with dock/strip)
    const radarWrap = screen.getByTestId('cricket-field-radar-wrap');
    expect(radarWrap.className).toContain('top-[calc(max(0.5rem,env(safe-area-inset-top))+52px)]');

    // Toggle Loft, Camera, Field, and Card from Retro Dock
    fireEvent.click(within(dock).getByTestId('cricket-mobile-loft-toggle'));
    expect(within(dock).getByTestId('cricket-mobile-loft-toggle')).toHaveTextContent('Loft');
    fireEvent.click(within(dock).getByTestId('cricket-camera-toggle'));
    expect(within(dock).getByTestId('cricket-camera-toggle')).toHaveTextContent('Front');
    fireEvent.click(within(dock).getByTestId('cricket-radar-toggle'));
    expect(screen.queryByTestId('cricket-field-radar-wrap')).not.toBeInTheDocument();
    fireEvent.click(within(dock).getByTestId('cricket-scorecard-btn'));
    expect(screen.getByTestId('cricket-scorecard-modal')).toBeInTheDocument();

    // Valid multiple-of-5 Tailwind opacities across the entire DOM
    const allClassNames = Array.from(container.querySelectorAll('[class]'))
      .map((el) => el.getAttribute('class') || '')
      .join(' ');
    for (const m of allClassNames.matchAll(/(?:bg|border|text|ring)-[^\s"']+\/(\d+)/g)) {
      expect(Number(m[1]) % 5).toBe(0);
    }
    unmount();

    // Calm fallback inside dynamic strip slot when no commentary/banner/callout is active (zero CLS)
    const calmState = {
      ...base,
      ballsBowled: 2,
      commentary: '',
      drama: { ...base.drama, bannerLabel: '' },
      lastTimingFeedback: null,
    };
    const { unmount: unmountCalm } = render(
      <GameWorldCricketLeaguePage initialState={calmState} force2DFallback={true} />
    );
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('cricket-strip-dynamic-slot')).toHaveTextContent(
      'Sporting Track · IND vs AUS'
    );
    unmountCalm();
  });

  it('supports Wave 16 unobstructed strip outcomes, Wicket Replay pill skip, live speaker metadata, and Cricbuzz-style tabbed Match Center', () => {
    // 1. Unit tests for Wave 16 exported helpers
    expect(buildStripOutcomePillClass('six').wrap).toContain('bg-amber-500/90');
    expect(buildStripOutcomePillClass('four').wrap).toContain('bg-emerald-600/90');
    expect(buildStripOutcomePillClass('wicket').wrap).toContain('bg-rose-600/90');
    expect(buildStripOutcomePillClass('runs').wrap).toContain('bg-sky-500/25');
    expect(buildStripOutcomePillClass('dot').wrap).toContain('bg-white/10');

    expect(formatOverBallFromBalls(0)).toBe('0.0');
    expect(formatOverBallFromBalls(1)).toBe('0.1');
    expect(formatOverBallFromBalls(6)).toBe('0.6');
    expect(formatOverBallFromBalls(7)).toBe('1.1');

    expect(formatCelebrationLabel('fist_pump')).toBe('Fist Pump');
    expect(formatCelebrationLabel('airplane')).toBe('Airplane');
    expect(formatCelebrationLabel({ style: 'roar' })).toBe('Roar');
    expect(formatCelebrationLabel('shush')).toBe('Shush');
    expect(formatCelebrationLabel('salute')).toBe('Salute');
    expect(formatCelebrationLabel('finger_point')).toBe('Send-off');
    expect(formatCelebrationLabel('unknown')).toBe('');

    expect(getWicketReplayBadge(null)).toBeNull();
    expect(getWicketReplayBadge({ phase: 'flight' })).toBeNull();
    expect(
      getWicketReplayBadge({
        phase: 'bowled',
        bowlerCelebration: 'roar',
      })
    ).toMatchObject({
      label: 'Replay · Bowled',
      dismissalType: 'bowled',
      celebrationLabel: 'Roar',
    });
    expect(
      getWicketReplayBadge({
        phase: 'ball_result',
        wicketReplay: { active: true, dismissalType: 'lbw' },
      })
    ).toMatchObject({ label: 'Replay · LBW', dismissalType: 'lbw' });
    expect(
      getWicketReplayBadge({
        phase: 'ball_result',
        lastShot: { isWicket: true, dismissalType: 'caught' },
        wicketReplay: { frames: [{ x: 0, y: 1, z: 0 }] },
      })
    ).toMatchObject({ label: 'Replay · Caught', dismissalType: 'caught' });
    expect(
      getWicketReplayBadge({
        phase: 'caught',
      })
    ).toMatchObject({ label: 'Replay · Caught', dismissalType: 'caught' });
    expect(
      getWicketReplayBadge({
        phase: 'ball_result',
        wicketReplay: { active: false, frames: [{ x: 0, y: 1, z: 0 }], dismissalType: 'bowled' },
      })
    ).toBeNull();
    expect(
      getWicketReplayBadge({
        phase: 'ball_result',
        wicketReplay: { isPlaying: true, dismissalType: 'run_out' },
      })
    ).toMatchObject({ label: 'Replay · Run Out' });
    expect(
      getWicketReplayBadge({
        phase: 'ball_result',
        wicketReplay: { playing: true, dismissalType: 'stumped' },
      })
    ).toMatchObject({ label: 'Replay · Stumped' });
    expect(
      getWicketReplayBadge({
        phase: 'ball_result',
        wicketReplay: { active: true, dismissalType: 'hit_wicket' },
      })
    ).toMatchObject({ label: 'Replay · Wicket' });

    expect(extractCommentaryMeta({})).toEqual({
      speakerId: '',
      speakerName: '',
      speakerRole: '',
      text: '',
    });
    const explicitMeta = extractCommentaryMeta({
      commentary: 'Launched over midwicket!',
      commentaryMeta: {
        speakerId: 'hype',
        speakerName: 'Tariq Hassan',
        speakerRole: 'Lead Call',
      },
    });
    expect(explicitMeta).toEqual({
      speakerId: 'hype',
      speakerName: 'Tariq Hassan',
      speakerRole: 'Lead Call',
      text: 'Launched over midwicket',
    });
    const fallbackMeta = extractCommentaryMeta({
      commentary: 'Driven neatly through extra cover.',
      ballsBowled: 3,
      lastShot: { runs: 4, isBoundary4: true },
    });
    expect(fallbackMeta.speakerName.length).toBeGreaterThan(0);
    expect(fallbackMeta.text).toBe('Driven neatly through extra cover.');

    expect(getCommentaryBadgeClass('W')).toContain('bg-rose-600');
    expect(getCommentaryBadgeClass('6')).toContain('bg-amber-500');
    expect(getCommentaryBadgeClass('4')).toContain('bg-emerald-600');
    expect(getCommentaryBadgeClass('50', 'milestone')).toContain('bg-amber-500/20');
    expect(getCommentaryBadgeClass('2')).toContain('bg-sky-500/15');
    expect(getCommentaryBadgeClass('•')).toContain('bg-paper-surface');

    const logFromEngine = buildBallByBallCommentaryLog({
      commentaryLog: [
        { overBall: '0.1', token: '•', runs: 0, text: 'Tight line outside off', speakerName: 'Vikram Rao' },
        {
          overBall: '0.2',
          token: '6',
          runs: 6,
          isSix: true,
          text: 'Sailed into the second tier',
          speakerName: 'Tariq Hassan',
          variationLabel: 'Yorker',
        },
        null,
        { text: '' },
      ],
    });
    expect(logFromEngine).toHaveLength(2);
    expect(logFromEngine[0].overBall).toBe('0.2');
    expect(logFromEngine[0].mood).toBe('six');
    expect(logFromEngine[0].variationLabel).toBe('Yorker');
    expect(buildBallByBallCommentaryLog({}, []).length).toBe(0);

    // 2. Live Wicket Replay pill + unobstructed bottom strip + tap-to-skip
    mock2DCanvasContext();
    const base = engineModule.createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 916 });
    const skipSpy = vi.spyOn(engineModule, 'skipBallResult').mockImplementation((curr) => ({
      state: { ...curr, phase: 'runup', wicketReplay: null, ballBanner: null },
      events: [],
    }));
    const replayState = {
      ...base,
      phase: 'bowled',
      ballsBowled: 3,
      commentary: 'Castled by an express yorker',
      commentaryMeta: {
        speakerId: 'hype',
        speakerName: 'Tariq Hassan',
        speakerRole: 'Lead Call',
      },
      wicketReplay: { active: true, dismissalType: 'bowled' },
      bowlerCelebration: 'airplane',
      ballBanner: {
        kind: 'wicket',
        token: 'W',
        headline: 'Wicket',
        dismissalType: 'bowled',
      },
      commentaryLog: [
        {
          id: 'c1',
          overBall: '0.1',
          token: '4',
          runs: 4,
          isFour: true,
          speakerName: 'Vikram Rao',
          speakerRole: 'Analyst',
          text: 'Crisp cover drive through the gap',
          shotName: 'Cover Drive',
        },
        {
          id: 'c2',
          overBall: '0.2',
          token: '•',
          runs: 0,
          speakerName: 'Alistair Reid',
          speakerRole: 'Storyteller',
          text: 'Beaten outside off stump',
        },
        {
          id: 'c3',
          overBall: '0.3',
          token: 'W',
          runs: 0,
          isWicket: true,
          speakerName: 'Tariq Hassan',
          speakerRole: 'Lead Call',
          text: 'Castled by an express yorker',
          variationLabel: 'Yorker',
          bowlerCelebration: 'airplane',
        },
      ],
      shotHistory: [
        { dirDeg: 40, distanceM: 72, runs: 4, isBoundary4: true, isSix: false, isWicket: false },
        { dirDeg: -30, distanceM: 22, runs: 2, isBoundary4: false, isSix: false, isWicket: false },
        { dirDeg: 5, distanceM: 96, runs: 6, isBoundary4: false, isSix: true, isWicket: false },
      ],
    };

    const { container, unmount } = render(
      <GameWorldCricketLeaguePage initialState={replayState} force2DFallback={true} />
    );
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

    // Zero center-screen popup; outcome + speaker live in bottom broadcast strip
    expect(screen.queryByTestId('cricket-center-outcome-wrap')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cricket-center-outcome')).not.toBeInTheDocument();
    const dynamicSlot = screen.getByTestId('cricket-strip-dynamic-slot');
    expect(within(dynamicSlot).getByTestId('cricket-strip-outcome')).toHaveTextContent('Bowled · Timber');
    expect(within(dynamicSlot).getByTestId('cricket-commentary-speaker')).toHaveTextContent('Tariq Hassan');
    expect(within(dynamicSlot).getByTestId('cricket-commentary-ticker')).toHaveTextContent(
      'Castled by an express yorker'
    );

    // Compact Wicket Replay pill skips immediately on tap
    const replayPill = screen.getByTestId('cricket-wicket-replay-pill');
    expect(replayPill).toHaveTextContent('Replay · Bowled');
    expect(replayPill).toHaveTextContent('Airplane');
    fireEvent.click(replayPill);
    expect(skipSpy).toHaveBeenCalledTimes(1);

    // 3. Cricbuzz-style Multi-Tab Match Center Modal
    fireEvent.click(screen.getByTestId('cricket-scorecard-btn'));
    const tabBar = screen.getByTestId('cricket-match-center-tabs');
    expect(within(tabBar).getAllByRole('tab')).toHaveLength(5);
    expect(screen.getByTestId('cricket-scorecard-table')).toBeInTheDocument();

    // Switch to Live tab
    fireEvent.click(screen.getByTestId('cricket-mc-tab-summary'));
    expect(screen.getByTestId('cricket-live-overview-tab')).toHaveTextContent('CRR / RRR');

    // Switch to Commentary tab & exercise filter pills
    fireEvent.click(screen.getByTestId('cricket-mc-tab-commentary'));
    const commFeed = screen.getByTestId('cricket-commentary-feed');
    expect(commFeed).toHaveTextContent('Tariq Hassan');
    expect(commFeed).toHaveTextContent('Yorker');
    expect(commFeed).toHaveTextContent('Airplane');
    fireEvent.click(screen.getByTestId('cricket-comm-filter-wickets'));
    expect(screen.getByTestId('cricket-commentary-feed')).toHaveTextContent('Castled by an express yorker');
    expect(screen.getByTestId('cricket-commentary-feed')).not.toHaveTextContent('Beaten outside off stump');
    fireEvent.click(screen.getByTestId('cricket-comm-filter-boundaries'));
    expect(screen.getByTestId('cricket-commentary-feed')).toHaveTextContent('Crisp cover drive');
    fireEvent.click(screen.getByTestId('cricket-comm-filter-highlights'));
    expect(screen.getByTestId('cricket-commentary-feed')).toHaveTextContent('Castled by an express yorker');
    fireEvent.click(screen.getByTestId('cricket-comm-filter-all'));

    // Switch to Teams tab
    fireEvent.click(screen.getByTestId('cricket-mc-tab-teams'));
    const teamsPanel = screen.getByTestId('cricket-teams-panel');
    expect(within(teamsPanel).getByTestId('cricket-teams-user')).toHaveTextContent('India');
    expect(within(teamsPanel).getByTestId('cricket-teams-opponent')).toHaveTextContent('Australia');

    // Switch to Wagon Wheel tab
    fireEvent.click(screen.getByTestId('cricket-mc-tab-wagon'));
    expect(screen.getByTestId('cricket-wagon-panel')).toHaveTextContent('96m');
    expect(screen.getByTestId('cricket-wagon-wheel')).toBeInTheDocument();

    // Enforce repo UI rules across all rendered markup
    expect(container.textContent).not.toContain('!');
    const allClasses = Array.from(container.querySelectorAll('[class]'))
      .map((el) => el.getAttribute('class') || '')
      .join(' ');
    for (const m of allClasses.matchAll(/(?:bg|border|text|ring)-[^\s"']+\/(\d+)/g)) {
      expect(Number(m[1]) % 5).toBe(0);
    }
    unmount();

    // 4. Empty XI & empty commentary show structured Match Center skeletons + post-match summary tabs
    vi.useFakeTimers();
    const endedSkeletonState = {
      ...base,
      status: 'victory',
      matchOutcome: 'won',
      userXI: [],
      opponentXI: [],
      commentary: '',
      commentaryLog: [],
    };
    vi.spyOn(engineModule, 'stepCricketSimulation').mockImplementationOnce(() => ({
      state: endedSkeletonState,
      events: [],
    }));
    const { unmount: unmountSummary } = render(
      <GameWorldCricketLeaguePage initialState={{ ...base, phase: 'runup', userXI: [], opponentXI: [], commentary: '' }} force2DFallback={true} />
    );
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    act(() => {
      vi.advanceTimersByTime(20);
    });
    expect(screen.getByTestId('cricket-result-card')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('cricket-open-scorecard-btn'));
    expect(screen.getByTestId('cricket-summary-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('cricket-mc-tab-commentary'));
    expect(screen.getByTestId('cricket-match-center-skeleton')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('cricket-mc-tab-teams'));
    expect(screen.getAllByTestId('cricket-match-center-skeleton').length).toBeGreaterThanOrEqual(2);
    fireEvent.click(screen.getByTestId('cricket-mc-tab-wagon'));
    expect(screen.getByTestId('cricket-wagon-panel')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('cricket-mc-tab-scorecard'));
    expect(screen.getByTestId('cricket-scorecard-table')).toBeInTheDocument();
    unmountSummary();
    vi.useRealTimers();
  });

  it('supports Wave 14 Defense (S/↓/down-swipe), Leave (X/Leave button), 360° unorthodox mode (C/toggle), and 5-category Shot Book (23)', () => {
    // 1. classifySwipeGesture routes downward swipes to defend/leave/Dilscoop and preserves standard angles
    expect(classifySwipeGesture(0, 48, 'behind', 'ground')).toEqual({ action: 'swing', directionDeg: 0, shotIntent: 'defend' });
    expect(classifySwipeGesture(5, 52, 'behind', 'defend')).toEqual({ action: 'leave' });
    expect(classifySwipeGesture(-4, 48, 'behind', 'unorthodox')).toEqual({ action: 'swing', directionDeg: 0, shotIntent: 'unorthodox' });
    expect(classifySwipeGesture(45, -60, 'behind', 'ground')).toEqual({ action: 'swing', directionDeg: 37, shotIntent: 'ground' });

    const leaveSpy = vi.spyOn(engineModule, 'triggerLeaveBall');
    const swingSpy = vi.spyOn(engineModule, 'triggerBatSwing');
    const intentSpy = vi.spyOn(engineModule, 'setShotIntent');

    window.localStorage.setItem(WCL_TUTORIAL_STORAGE_KEY, '1');
    const base = engineModule.createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 808 });
    const flightState = { ...base, phase: 'flight' };
    const { unmount } = render(
      <GameWorldCricketLeaguePage
        initialState={flightState}
        force2DFallback={true}
        initialPrematchConfirmed={true}
      />
    );
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

    // 2. Desktop Defend, Leave & 360° buttons + mobile 360° & Leave buttons
    fireEvent.click(screen.getByTestId('cricket-btn-unorthodox'));
    expect(intentSpy).toHaveBeenCalledWith(expect.any(Object), 'unorthodox');
    fireEvent.click(screen.getByTestId('cricket-mobile-unorthodox-toggle'));

    fireEvent.click(screen.getByTestId('cricket-btn-defend'));
    expect(swingSpy).toHaveBeenCalledWith(expect.any(Object), expect.objectContaining({ shotIntent: 'defend' }));

    fireEvent.click(screen.getByTestId('cricket-btn-leave'));
    expect(leaveSpy).toHaveBeenCalled();

    // 3. Keyboard shortcuts: S / ArrowDown (Defend), X (Leave), C (360°), V (Defend toggle)
    fireEvent.keyDown(window, { key: 's' });
    fireEvent.keyDown(window, { key: 'ArrowDown' });
    fireEvent.keyDown(window, { key: 'x' });
    fireEvent.keyDown(window, { key: 'c' });
    fireEvent.keyDown(window, { key: 'v' });
    expect(intentSpy).toHaveBeenCalledWith(expect.any(Object), 'defend');

    // 4. Open Pause -> Practice & Shots -> Shot Book (23) displays all 5 categories and 23 shots
    fireEvent.click(screen.getByTestId('cricket-pause-btn'));
    fireEvent.click(screen.getByTestId('cricket-tutorial-replay-btn'));
    const shotBookToggle = screen.getByTestId('cricket-tutorial-shotbook-btn');
    expect(shotBookToggle).toHaveTextContent('Shot Book (23)');
    fireEvent.click(shotBookToggle);
    const shotBook = screen.getByTestId('cricket-shot-book');
    expect(shotBook).toHaveTextContent('Defensive Shots');
    expect(shotBook).toHaveTextContent('Straight-Bat Attacking Shots');
    expect(shotBook).toHaveTextContent('Cross-Bat Shots');
    expect(shotBook).toHaveTextContent('Flicks, Glances & Sweeps');
    expect(shotBook).toHaveTextContent('Unorthodox & Modern Shots');
    expect(shotBook).toHaveTextContent('Dilscoop');
    expect(shotBook).toHaveTextContent('Switch Hit');

    unmount();
    leaveSpy.mockRestore();
    swingSpy.mockRestore();
    intentSpy.mockRestore();
  });

  it('delivers Wave 17 Cricbuzz Match Center (header, zero-scrollbar tabs, Extras/Maidens scorecard, over-end commentary, Squads C/WK, Wagon Wheel label clearance, 2-phase replay pill)', () => {
    // 1. 2-Phase Wicket Replay -> Bowler Celebration stage transition & buildHudSyncKey sensitivity
    const base = engineModule.createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 1717 });
    const impactState = {
      ...base,
      phase: 'bowled',
      activeBowler: { ...base.activeBowler, shortName: 'Cummins', name: 'Pat Cummins' },
      bowlerCelebration: 'roar',
      wicketReplay: { active: true, stage: 'impact_replay', dismissalType: 'bowled' },
    };
    const celebrationState = {
      ...impactState,
      wicketReplay: { active: true, stage: 'bowler_celebration', dismissalType: 'bowled' },
    };
    expect(getWicketReplayBadge(impactState)).toMatchObject({
      stage: 'impact_replay',
      label: 'Replay · Bowled',
      bowlerName: 'Cummins',
      celebrationLabel: 'Roar',
    });
    expect(getWicketReplayBadge(celebrationState)).toMatchObject({
      stage: 'bowler_celebration',
      label: 'Cummins · Roar',
      dismissalLabel: 'Replay · Bowled',
    });
    expect(buildHudSyncKey(impactState)).not.toBe(buildHudSyncKey(celebrationState));

    // 2. Render celebration-stage pill + full Cricbuzz Match Center mid-match modal
    mock2DCanvasContext();
    const richMatchState = {
      ...celebrationState,
      runs: 42,
      wickets: 2,
      ballsBowled: 6,
      oversText: '1.0',
      ballsRemaining: 6,
      runsNeeded: 14,
      targetRuns: 56,
      extras: { total: 3, byes: 1, legByes: 0, wides: 2, noBalls: 0 },
      bowlingCard: [
        {
          playerId: base.activeBowler?.playerId || 'aus_pat_cummins',
          shortName: 'Cummins',
          name: 'Pat Cummins',
          oversText: '1.0',
          maidens: 0,
          runs: 14,
          wickets: 1,
          balls: 6,
        },
      ],
      overHistory: ['4', '1', '•', '6', '2', 'W'],
      commentaryLog: [
        { id: 'o1', overBall: '0.1', token: '4', runs: 4, isFour: true, speakerName: 'Vikram Rao', speakerRole: 'Analyst', text: 'Cracked through extra cover' },
        { id: 'o2', overBall: '0.2', token: '1', runs: 1, speakerName: 'Alistair Reid', speakerRole: 'Storyteller', text: 'Worked softly into the gap' },
        { id: 'o3', overBall: '0.3', token: '•', runs: 0, speakerName: 'Vikram Rao', speakerRole: 'Analyst', text: 'Tight back of a length' },
        { id: 'o4', overBall: '0.4', token: '6', runs: 6, isSix: true, speakerName: 'Tariq Hassan', speakerRole: 'Lead Call', text: 'Launched deep into the Pavilion stands' },
        { id: 'o5', overBall: '0.5', token: '2', runs: 2, speakerName: 'Alistair Reid', speakerRole: 'Storyteller', text: 'Pushed wide of mid-on for two' },
        { id: 'o6', overBall: '0.6', token: 'W', runs: 0, isWicket: true, speakerName: 'Tariq Hassan', speakerRole: 'Lead Call', text: 'Timber rattled by a searing yorker', bowlerCelebration: 'roar' },
      ],
      shotHistory: [
        { dirDeg: 42, distanceM: 74, runs: 4, isBoundary4: true, isSix: false, isWicket: false },
        { dirDeg: -38, distanceM: 98, runs: 6, isBoundary4: false, isSix: true, isWicket: false },
        { dirDeg: 4, distanceM: 32, runs: 2, isBoundary4: false, isSix: false, isWicket: false },
      ],
    };

    const { container, unmount } = render(
      <GameWorldCricketLeaguePage initialState={richMatchState} force2DFallback={true} />
    );
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

    // Zero center-screen run popup; top-left pill shows bowler celebration stage
    expect(screen.queryByTestId('cricket-center-outcome')).not.toBeInTheDocument();
    const pill = screen.getByTestId('cricket-wicket-replay-pill');
    expect(pill).toHaveAttribute('data-stage', 'bowler_celebration');
    expect(pill).toHaveTextContent('Cummins · Roar');
    expect(pill).toHaveTextContent('Skip');

    // Open mid-match Cricbuzz Match Center modal
    fireEvent.click(screen.getByTestId('cricket-scorecard-btn'));
    const modal = screen.getByTestId('cricket-scorecard-modal');
    expect(modal).not.toHaveTextContent('India Center');
    expect(within(modal).getByTestId('cricket-mc-breadcrumb')).toHaveTextContent(
      /IND vs AUS · Target Blitz · .*Sporting Track/
    );
    expect(within(modal).getByTestId('cricket-mc-live-score')).toHaveTextContent('42/2');
    expect(within(modal).getByTestId('cricket-mc-rates')).toHaveTextContent(/CRR .*RRR/);
    expect(within(modal).getByTestId('cricket-mc-equation')).toHaveTextContent('Target 56 · Need 14 off 6');
    expect(within(modal).getByTestId('cricket-mc-matchup-strip')).toHaveTextContent('Cummins');

    // Zero-scrollbar horizontal tab bar with Squads label and shrink-0 vertical-collapse guard
    const headerEl = within(modal).getByTestId('cricket-match-center-header');
    expect(headerEl.className).toContain('shrink-0');
    const tabBar = within(modal).getByTestId('cricket-match-center-tabs');
    expect(tabBar.className).not.toContain('overflow-x-auto');
    expect(tabBar.className).toContain('shrink-0');
    expect(tabBar.className).toContain('min-h-[42px]');
    expect(within(tabBar).getByTestId('cricket-mc-tab-summary')).toHaveTextContent('Live');
    expect(within(tabBar).getByTestId('cricket-mc-tab-scorecard')).toHaveTextContent('Scorecard');
    expect(within(tabBar).getByTestId('cricket-mc-tab-commentary')).toHaveTextContent('Commentary');
    expect(within(tabBar).getByTestId('cricket-mc-tab-teams')).toHaveTextContent('Squads');
    expect(within(tabBar).getByTestId('cricket-mc-tab-wagon')).toHaveTextContent('Wagon Wheel');

    // Scorecard tab: Extras row + Total with RR + Bowling table with Maidens (M)
    expect(within(modal).getByTestId('cricket-scorecard-extras')).toHaveTextContent('3 (b 1, lb 0, w 2, nb 0)');
    expect(within(modal).getByTestId('cricket-scorecard-total')).toHaveTextContent('RR');
    const bowlingCard = within(modal).getByTestId('cricket-bowling-card');
    expect(bowlingCard).toHaveTextContent('M');
    expect(bowlingCard).toHaveTextContent('Econ');
    expect(bowlingCard).toHaveTextContent('Cummins');

    // Commentary tab: over-end summary banner + zero-scrollbar filter pills
    fireEvent.click(within(tabBar).getByTestId('cricket-mc-tab-commentary'));
    expect(within(modal).getByTestId('cricket-commentary-over-summary-1')).toHaveTextContent('End of Over 1');
    expect(within(modal).getByTestId('cricket-commentary-over-summary-1')).toHaveTextContent('13 runs · 1 wkt');
    expect(within(modal).getByTestId('cricket-commentary-filters').className).not.toContain('overflow-x-auto');

    // Squads tab: Captain (C), WK, LHB, Rating badges for both XIs
    fireEvent.click(within(tabBar).getByTestId('cricket-mc-tab-teams'));
    expect(within(modal).getByTestId('cricket-squad-captain-user')).toHaveTextContent('C');
    expect(within(modal).getByTestId('cricket-squad-captain-opponent')).toHaveTextContent('C');
    expect(within(modal).getByTestId('cricket-teams-user')).toHaveTextContent('WK');

    // Wagon Wheel tab: Leg & Off labels sit strictly outside outer ring (no collision!)
    fireEvent.click(within(tabBar).getByTestId('cricket-mc-tab-wagon'));
    const outerRing = within(modal).getByTestId('cricket-wagon-outer-ring');
    const cx = Number(outerRing.getAttribute('cx'));
    const r = Number(outerRing.getAttribute('r'));
    const legX = Number(within(modal).getByTestId('cricket-wagon-label-leg').getAttribute('x'));
    const offX = Number(within(modal).getByTestId('cricket-wagon-label-off').getAttribute('x'));
    expect(legX).toBeLessThan(cx - r);
    expect(offX).toBeGreaterThan(cx + r);
    expect(within(modal).getByTestId('cricket-wagon-panel')).toHaveTextContent(/Leg 6 .*Straight 2 .*Off 4/);

    // Enforce repo UI rules across all rendered markup
    expect(container.textContent).not.toContain('!');
    const allClasses = Array.from(container.querySelectorAll('[class]'))
      .map((el) => el.getAttribute('class') || '')
      .join(' ');
    for (const m of allClasses.matchAll(/(?:bg|border|text|ring)-[^\s"']+\/(\d+)/g)) {
      expect(Number(m[1]) % 5).toBe(0);
    }
    unmount();
  });

  it('covers unified 5-stage lifecycle: Start format tabs/tutorial/back, Pause Resume 3-2-1-GO! & tab-blur auto-pause, Pause Scorecard return, and Pause -> End Game Session Complete card', () => {
    window.history.replaceState({}, '', '/');
    mock2DCanvasContext();
    vi.useFakeTimers();

    // 1. Start screen quick format switcher, Practice & Shots trigger, and <- Back button
    const { unmount } = render(<GameWorldCricketLeaguePage force2DFallback={true} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('cricket-intro-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('cricket-intro-mode-world_cup'));
    expect(screen.getByTestId('cricket-prematch-summary')).toHaveTextContent('2021 World Cup');
    fireEvent.click(screen.getByTestId('cricket-intro-mode-test_series'));
    expect(screen.getByTestId('cricket-prematch-summary')).toHaveTextContent('Test Series');
    fireEvent.click(screen.getByTestId('cricket-intro-mode-blitz'));
    expect(screen.getByTestId('cricket-prematch-summary')).toHaveTextContent('Target Blitz');

    // Open Tutorial directly from Start screen -> Skip starts match cleanly
    fireEvent.click(screen.getByTestId('cricket-intro-tutorial-btn'));
    expect(screen.queryByTestId('cricket-prematch-nudge')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-tutorial-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('cricket-tutorial-skip'));
    expect(screen.queryByTestId('cricket-tutorial-overlay')).not.toBeInTheDocument();

    // Pause -> Resume runs 3 -> 2 -> 1 -> GO! countdown; keyboard P toggles pause/resume; tab blur cancels countdown & pauses
    fireEvent.click(screen.getByTestId('cricket-pause-btn'));
    expect(screen.getByTestId('cricket-paused-overlay')).toBeInTheDocument();

    // Open Live Scorecard from Pause -> closing Scorecard restores Pause menu
    fireEvent.click(screen.getByTestId('cricket-pause-scorecard-btn'));
    expect(screen.getByTestId('cricket-scorecard-modal')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('cricket-scorecard-close-btn'));
    expect(screen.getByTestId('cricket-paused-overlay')).toBeInTheDocument();

    // Resume via keyboard P -> 3 -> 2 -> 1 -> GO!
    fireEvent.keyDown(window, { key: 'P' });
    expect(screen.getByTestId('cricket-countdown-value')).toHaveTextContent('3');
    act(() => {
      vi.advanceTimersByTime(680);
    });
    expect(screen.getByTestId('cricket-countdown-value')).toHaveTextContent('2');
    act(() => {
      vi.advanceTimersByTime(680);
    });
    expect(screen.getByTestId('cricket-countdown-value')).toHaveTextContent('1');
    act(() => {
      vi.advanceTimersByTime(680);
    });
    expect(screen.getByTestId('cricket-countdown-value')).toHaveTextContent('GO!');
    act(() => {
      vi.advanceTimersByTime(360);
    });
    expect(screen.queryByTestId('cricket-countdown-overlay')).not.toBeInTheDocument();

    // Browser tab visibility loss during active gameplay auto-pauses; during countdown also cancels & pauses
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.getByTestId('cricket-paused-overlay')).toBeInTheDocument();

    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    fireEvent.click(screen.getByTestId('cricket-resume-btn'));
    expect(screen.getByTestId('cricket-countdown-overlay')).toBeInTheDocument();
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.queryByTestId('cricket-countdown-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-paused-overlay')).toBeInTheDocument();
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    unmount();

    // 2. Start screen <- Back button exits fullscreen cleanly
    const { unmount: unmountBack } = render(<GameWorldCricketLeaguePage force2DFallback={true} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('cricket-intro-back-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    unmountBack();

    // 3. Pause -> End Game when match has progress (> 0 balls/runs) shows Session Complete PostGameResultCard + Full Scorecard modal
    const inProgress = {
      ...engineModule.createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 99 }),
      runs: 12,
      wickets: 1,
      ballsBowled: 4,
      oversText: '0.4',
    };
    const { unmount: unmountSession } = render(
      <GameWorldCricketLeaguePage initialState={inProgress} force2DFallback={true} />
    );
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('cricket-pause-btn'));
    fireEvent.click(screen.getByTestId('cricket-pause-end-btn'));
    expect(screen.getByTestId('cricket-result-card')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-summary-heading')).toHaveTextContent('Session Complete');
    expect(screen.getByTestId('cricket-summary-runs')).toHaveTextContent('12/1');

    // Open Full Scorecard from Session Complete card and end game from modal footer
    fireEvent.click(screen.getByTestId('cricket-open-scorecard-btn'));
    expect(screen.getByTestId('cricket-summary-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('cricket-summary-end-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    unmountSession();
  });

  it('delivers Workstream 10 Match Intro difficulty picker, live CRR/RRR & difficulty HUD, Cut/Pull/Defend shot controls, highlight replay badge, and Match Result meta strip', () => {
    mock2DCanvasContext();

    // Helper coverage: computeLiveRunRates & getCricketDifficultyMeta
    expect(computeLiveRunRates({ runs: 0, ballsBowled: 0, targetRuns: 20, runsNeeded: 20, ballsRemaining: 12 })).toMatchObject({
      crrText: '0.00',
      rrrText: '10.00',
      hasTarget: true,
    });
    expect(computeLiveRunRates({ runs: 15, ballsBowled: 10, targetRuns: 20, runsNeeded: 5, ballsRemaining: 2 })).toMatchObject({
      crrText: '9.00',
      rrrText: '15.00',
      hasTarget: true,
    });
    expect(computeLiveRunRates({ runs: 18, ballsBowled: 6, targetRuns: null })).toMatchObject({
      crrText: '18.00',
      rrrText: null,
      hasTarget: false,
    });
    expect(getCricketDifficultyMeta('easy').shortSub).toBe('Club');
    expect(getCricketDifficultyMeta('medium').shortSub).toBe('Intl');
    expect(getCricketDifficultyMeta('hard').shortSub).toBe('Legend');
    expect(getCricketDifficultyMeta('unknown').id).toBe('medium');

    // Highlight replay badge support (six / four / catch / wicket / fallback)
    expect(getWicketReplayBadge({ phase: 'ball_result', shotReplay: { active: true, kind: 'six' } })?.label).toBe('Replay · Six');
    expect(getWicketReplayBadge({ phase: 'ball_result', replay: { active: true, type: 'four' } })?.label).toBe('Replay · Four');
    expect(getWicketReplayBadge({ phase: 'ball_result', shotReplay: { playing: true, kind: 'catch' } })?.label).toBe('Replay · Catch');
    expect(getWicketReplayBadge({ phase: 'ball_result', replay: { isPlaying: true } })?.label).toBe('Replay · Highlight');

    // Engine Workstream 2-7 additive contract support (caught behind, slip catch, detailed timing categories)
    expect(
      formatShotCallout({ isWicket: true, dismissalType: 'caught', isCaughtBehind: true, caughtBy: 'Wicketkeeper' })
    ).toEqual({ tone: 'wicket', headline: 'OUT · Caught Behind · Wicketkeeper' });
    expect(
      formatShotCallout({ isWicket: true, dismissalType: 'caught', isSlipCatch: true, caughtBy: 'First Slip' })
    ).toEqual({ tone: 'wicket', headline: 'OUT · Slip Catch · First Slip' });
    expect(
      formatBallOutcomeCard({ kind: 'wicket', token: 'W', dismissalType: 'caught', headline: 'CAUGHT BEHIND' })?.subline
    ).toBe('Caught Behind · Wicketkeeper');
    expect(
      formatBallOutcomeCard({ kind: 'wicket', token: 'W', dismissalType: 'caught', isSlipCatch: true, caughtBy: 'Second Slip' })?.subline
    ).toBe('Slip Catch · Second Slip');
    expect(formatTimingFeedback({ grade: 'early', timingCategory: 'slightly_early', normalizedPos: -0.3 })?.label).toBe('Slightly Early');
    expect(formatTimingFeedback({ grade: 'late', timingCategory: 'very_late', normalizedPos: 0.85 })?.label).toBe('Very Late');

    // Match Intro difficulty quick-selector updates difficulty & summary before Start Match
    const swingSpy = vi.spyOn(engineModule, 'triggerBatSwing');
    const { container, unmount } = render(<GameWorldCricketLeaguePage force2DFallback={true} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('cricket-intro-difficulty-group')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-intro-difficulty-medium')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('cricket-intro-difficulty-desc')).toHaveTextContent('Balanced challenge');

    fireEvent.click(screen.getByTestId('cricket-intro-difficulty-hard'));
    expect(screen.getByTestId('cricket-intro-difficulty-hard')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('cricket-prematch-summary')).toHaveTextContent('Hard');
    expect(screen.getByTestId('cricket-intro-difficulty-desc')).toHaveTextContent('Tight timing');

    fireEvent.click(screen.getByTestId('cricket-prematch-start-btn'));

    // Live Broadcast HUD shows CRR/RRR and active Difficulty badge
    expect(screen.getByTestId('cricket-run-rates')).toHaveTextContent(/RR 0\.00.*RRR \d+\.\d{2}/);
    expect(screen.getByTestId('cricket-difficulty-badge')).toHaveTextContent('Hard');

    // Desktop Cut & Pull quick-shot buttons + Mobile Defend button trigger swings cleanly
    fireEvent.click(screen.getByTestId('cricket-btn-cut'));
    fireEvent.click(screen.getByTestId('cricket-btn-pull'));
    fireEvent.click(screen.getByTestId('cricket-mobile-defend-btn'));
    expect(swingSpy).toHaveBeenCalled();

    // Pause -> End Game -> verify Result Card meta strip + zero exclamation marks
    const stage = screen.getByTestId('world-cricket-stage');
    expect(stage).toHaveAttribute('data-difficulty', 'hard');
    expect(container.textContent).not.toContain('!');
    unmount();

    // Verify Match Result meta strip on completed innings (via Pause -> End Game with progress)
    const inProgressHard = {
      ...engineModule.createCricketMatchState({ mode: 'blitz', teamId: 'ind', difficulty: 'hard', seed: 123 }),
      runs: 22,
      wickets: 1,
      ballsBowled: 9,
      oversText: '1.3',
      targetRuns: 20,
    };
    const { unmount: unmountResult } = render(
      <GameWorldCricketLeaguePage initialState={inProgressHard} initialDifficulty="hard" force2DFallback={true} />
    );
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    fireEvent.click(screen.getByTestId('cricket-pause-btn'));
    fireEvent.click(screen.getByTestId('cricket-pause-end-btn'));
    const metaStrip = screen.getByTestId('cricket-result-meta-strip');
    expect(metaStrip).toHaveTextContent('Wickets 1/3');
    expect(metaStrip).toHaveTextContent('Overs 1.3/2');
    expect(metaStrip).toHaveTextContent('RR 14.67');
    expect(metaStrip).toHaveTextContent('Hard');
    fireEvent.click(screen.getByTestId('cricket-open-scorecard-btn'));
    const summaryOverlay = screen.getByTestId('cricket-summary-overlay');
    expect(summaryOverlay.className).toContain('[@media(max-height:520px)]:max-h-none');
    unmountResult();

    // Real (unmocked) skipBallResult on cricket-wicket-replay-pill during phase='bowled' at timer=0 immediately dismisses pill & advances
    const realBowledReplay = {
      ...engineModule.createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 444 }),
      phase: 'bowled',
      phaseTimerSec: 0,
      wickets: 1,
      ballsBowled: 1,
      wicketReplay: {
        dismissalType: 'bowled',
        frames: [{ t: 0 }, { t: 0.1 }],
        durationSec: 1.4,
      },
      bowlerCelebration: 'fist_pump',
    };
    const { unmount: unmountSkip } = render(
      <GameWorldCricketLeaguePage initialState={realBowledReplay} force2DFallback={true} />
    );
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    const livePill = screen.getByTestId('cricket-wicket-replay-pill');
    fireEvent.click(livePill);
    expect(screen.queryByTestId('cricket-wicket-replay-pill')).not.toBeInTheDocument();
    expect(screen.getByTestId('world-cricket-stage')).toHaveAttribute('data-phase', 'ready');
    unmountSkip();
  });

  it('delivers Wave 20 Replay <-> Live moving broadcast wipe transition, Live/Replay status pills, outgoing->incoming batter HUD hold & walk-in banner, and between-overs summary', () => {
    mock2DCanvasContext();
    vi.useFakeTimers();

    const base = engineModule.createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 2020 });
    const dismissedRohit = {
      id: base.scorecard[0]?.playerId || 'ind_rohit',
      playerId: base.scorecard[0]?.playerId || 'ind_rohit',
      name: 'Rohit Sharma',
      shortName: 'Rohit',
      handedness: 'RHB',
      index: 0,
      runs: 14,
      balls: 8,
      dismissalText: 'b Cummins',
    };
    const partnerRahul = {
      ...base.scorecard[1],
      shortName: 'KL Rahul',
      runs: 6,
      balls: 4,
      status: 'non_striker',
    };
    const incomingKohli = {
      id: base.scorecard[2]?.playerId || 'ind_kohli',
      playerId: base.scorecard[2]?.playerId || 'ind_kohli',
      name: 'Virat Kohli',
      shortName: 'Kohli',
      handedness: 'RHB',
      index: 2,
      runs: 0,
      balls: 0,
    };

    const updatedScorecard = base.scorecard.map((row, idx) => {
      if (idx === 0) return { ...row, shortName: 'Rohit', runs: 14, balls: 8, status: 'out', dismissalText: 'b Cummins' };
      if (idx === 1) return partnerRahul;
      if (idx === 2) return { ...row, shortName: 'Kohli', runs: 0, balls: 0, status: 'striker' };
      return row;
    });

    // 1. Pure helper unit checks (broadcast status, slow wipe dwell curve, batter HUD lock incl. over-end strike swap, walk-in & over-break banners, buildHudSyncKey)
    expect(BROADCAST_WIPE_DURATION_MS).toBe(1050);
    expect(resolveBroadcastStatus(null)).toMatchObject({ mode: 'live', isReplay: false, label: 'Live', transition: null });
    expect(computeBroadcastWipeMotion(0)).toEqual({ translatePct: -115, opacity: 0.95 });
    expect(computeBroadcastWipeMotion(0.22)).toEqual({ translatePct: -6, opacity: 1 });
    expect(computeBroadcastWipeMotion(0.5)).toEqual({ translatePct: 0, opacity: 1 });
    expect(computeBroadcastWipeMotion(0.78)).toEqual({ translatePct: 6, opacity: 1 });
    expect(computeBroadcastWipeMotion(1)).toEqual({ translatePct: 115, opacity: 0.95 });
    expect(computeBroadcastWipeMotion(0.22, true)).toEqual({ translatePct: 0, opacity: 1 });
    expect(computeBroadcastWipeMotion(0.5, true)).toEqual({ translatePct: 0, opacity: 1 });
    expect(computeBroadcastWipeMotion(0.78, true)).toEqual({ translatePct: 0, opacity: 1 });
    expect(computeBroadcastWipeMotion(0, true)).toEqual({ translatePct: 0, opacity: 0 });

    const liveCelebState = {
      ...base,
      phase: 'ball_result',
      runs: 20,
      wickets: 1,
      ballsBowled: 6,
      oversText: '1.0',
      scorecard: updatedScorecard,
      // Simulate over-end ball .6 wicket where engine rotated incoming batter to nonStrikerIndex
      strikerIndex: 1,
      nonStrikerIndex: 2,
      activeBatter: incomingKohli,
      activeBowler: { ...base.activeBowler, shortName: 'Cummins', name: 'Pat Cummins' },
      bowlerCelebration: 'airplane',
      wicketReplay: {
        active: true,
        stage: 'live_celebration',
        dismissalType: 'bowled',
        dismissedBatter: dismissedRohit,
        incomingBatter: incomingKohli,
        showDismissedBatter: true,
        frames: [{ t: 0 }, { t: 1.2 }],
      },
      wicketSequence: {
        active: true,
        stage: 'live_celebration',
        broadcastMode: 'live',
        isReplay: false,
        uiTransition: null,
        wipeProgress: 0,
        replayProgress: 0,
        showDismissedBatter: true,
        dismissedBatter: dismissedRohit,
        incomingBatter: incomingKohli,
      },
    };
    expect(resolveBroadcastStatus(liveCelebState)).toMatchObject({
      mode: 'live',
      isReplay: false,
      label: 'Live',
      transition: null,
    });
    expect(getWicketReplayBadge(liveCelebState)).toMatchObject({
      stage: 'live_celebration',
      isReplay: false,
      label: 'Cummins · Airplane',
    });
    // Both striker and non-striker keep outgoing Rohit + partner KL Rahul (incoming Kohli 0 (0) is NOT shown early)
    const heldBatters = resolveHudActiveBatters(liveCelebState);
    expect(heldBatters.isDismissedOnHud).toBe(true);
    expect(heldBatters.strikerRow).toMatchObject({ shortName: 'Rohit', runs: 14, balls: 8 });
    expect(heldBatters.nonStrikerRow).toMatchObject({ shortName: 'KL Rahul', runs: 6, balls: 4 });

    const wipeToReplayState = {
      ...liveCelebState,
      strikerIndex: 2,
      nonStrikerIndex: 1,
      wicketReplay: {
        ...liveCelebState.wicketReplay,
        stage: 'replay_wipe_in',
      },
      wicketSequence: {
        ...liveCelebState.wicketSequence,
        stage: 'replay_wipe_in',
        broadcastMode: 'replay',
        isReplay: true,
        uiTransition: 'wipe_to_replay',
        wipeProgress: 0.5,
      },
    };
    expect(resolveBroadcastStatus(wipeToReplayState)).toMatchObject({
      mode: 'replay',
      isReplay: true,
      label: 'Replay',
      transition: {
        direction: 'to_replay',
        targetMode: 'replay',
        headline: 'Replay',
        subline: 'Wicket Delivery · Bowled',
        progress: 0.5,
      },
    });
    expect(buildHudSyncKey(liveCelebState)).not.toBe(buildHudSyncKey(wipeToReplayState));
    expect(
      buildHudSyncKey({
        ...wipeToReplayState,
        wicketSequence: { ...wipeToReplayState.wicketSequence, wipeProgress: 0.1 },
      })
    ).not.toBe(
      buildHudSyncKey({
        ...wipeToReplayState,
        wicketSequence: { ...wipeToReplayState.wicketSequence, wipeProgress: 0.5 },
      })
    );

    const deliveryReplayState = {
      ...wipeToReplayState,
      wicketReplay: {
        ...wipeToReplayState.wicketReplay,
        stage: 'delivery_replay',
      },
      wicketSequence: {
        ...wipeToReplayState.wicketSequence,
        stage: 'delivery_replay',
        uiTransition: null,
        wipeProgress: 0,
        replayProgress: 0.45,
      },
    };
    expect(resolveBroadcastStatus(deliveryReplayState)).toMatchObject({
      mode: 'replay',
      isReplay: true,
      transition: null,
    });
    expect(resolveHudActiveBatters(deliveryReplayState).strikerRow.shortName).toBe('Rohit');

    const wipeToLiveState = {
      ...deliveryReplayState,
      wicketReplay: {
        ...deliveryReplayState.wicketReplay,
        stage: 'live_wipe_out',
      },
      wicketSequence: {
        ...deliveryReplayState.wicketSequence,
        stage: 'live_wipe_out',
        broadcastMode: 'live',
        isReplay: false,
        uiTransition: 'wipe_to_live',
        wipeProgress: 0.65,
        showDismissedBatter: false,
      },
    };
    expect(resolveBroadcastStatus(wipeToLiveState)).toMatchObject({
      mode: 'live',
      isReplay: false,
      label: 'Live',
      transition: {
        direction: 'to_live',
        targetMode: 'live',
        headline: 'Live',
        subline: 'Back to Match · Kohli',
        progress: 0.65,
      },
    });
    expect(getWicketReplayBadge(wipeToLiveState)).toBeNull();
    // Outgoing batter remains held on HUD until the Live wipe completes
    expect(resolveHudActiveBatters(wipeToLiveState).isDismissedOnHud).toBe(true);
    expect(resolveHudActiveBatters(wipeToLiveState).strikerRow.shortName).toBe('Rohit');

    const walkInState = {
      ...wipeToLiveState,
      phase: 'ready',
      wicketReplay: null,
      wicketSequence: {
        ...wipeToLiveState.wicketSequence,
        stage: 'batter_walk_in',
        uiTransition: null,
        showDismissedBatter: false,
      },
      batterWalkIn: {
        active: true,
        phase: 'walking',
        incomingBatter: incomingKohli,
        walkInProgress: 0.3,
      },
    };
    expect(resolveHudActiveBatters(walkInState).isDismissedOnHud).toBe(false);
    expect(resolveHudActiveBatters(walkInState).strikerRow).toMatchObject({
      shortName: 'Kohli',
      runs: 0,
      balls: 0,
    });
    expect(formatBatterWalkInBanner(walkInState)).toEqual({
      batterName: 'Virat Kohli',
      headline: 'New batter · Virat Kohli',
      detail: 'Walking to crease',
      phase: 'walking',
    });
    expect(
      formatBatterWalkInBanner({
        ...walkInState,
        batterWalkIn: {
          active: true,
          phase: 'taking_guard',
          handedness: 'LHB',
          incomingBatter: { name: 'Rishabh Pant', handedness: 'LHB' },
        },
      })
    ).toEqual({
      batterName: 'Rishabh Pant',
      headline: 'New batter · Rishabh Pant',
      detail: 'LHB · Taking guard',
      phase: 'taking_guard',
    });
    expect(formatBatterWalkInBanner({ ...base, phase: 'ready' })).toBeNull();

    const overBreakState = {
      ...walkInState,
      wicketSequence: null,
      batterWalkIn: null,
      overHistory: ['4', '6', '•', '2', '2', 'W'],
      overBreak: {
        active: true,
        completedOver: 1,
        nextOver: 2,
        totalOvers: 2,
        runs: 20,
        wickets: 1,
        overRuns: 14,
        overWickets: 1,
        nextBowlerName: 'Starc',
      },
    };
    expect(formatOverBreakBanner(overBreakState)).toMatchObject({
      completedOver: 1,
      headline: 'End of over 1 · 14 runs, 1 wkt · IND 20-1 · Next: Starc',
    });
    expect(
      formatOverBreakBanner({
        ...overBreakState,
        overBreak: {
          active: true,
          completedOver: 1,
          runsNeeded: 12,
          ballsRemaining: 6,
        },
      })?.headline
    ).toBe('End of over 1 · 14 runs, 1 wkt · IND 20-1 · Need 12 off 6');
    expect(formatOverBreakBanner({ ...base, overBreak: { active: false } })).toBeNull();
    expect(buildHudSyncKey(walkInState)).not.toBe(buildHudSyncKey(overBreakState));

    // 2. Interactive component verification across all 5 wicket broadcast stages + between-overs gap
    const queuedStates = [
      liveCelebState,
      wipeToReplayState,
      deliveryReplayState,
      wipeToLiveState,
      walkInState,
      overBreakState,
    ];
    let stepCursor = 0;
    const stepSpy = vi.spyOn(engineModule, 'stepCricketSimulation').mockImplementation((curr) => {
      const next = queuedStates[Math.min(stepCursor, queuedStates.length - 1)] || curr;
      stepCursor += 1;
      return { state: next, events: [] };
    });

    const preWicketState = {
      ...base,
      phase: 'flight',
      runs: 20,
      wickets: 0,
      ballsBowled: 5,
      scorecard: base.scorecard.map((r, i) =>
        i === 0 ? { ...r, shortName: 'Rohit', runs: 14, balls: 7 } : i === 1 ? partnerRahul : r
      ),
    };
    const { container, unmount } = render(
      <GameWorldCricketLeaguePage initialState={preWicketState} force2DFallback={true} />
    );
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

    // Pre-wicket Live HUD
    expect(screen.getByTestId('cricket-live-status-pill')).toHaveTextContent('Live');
    expect(screen.queryByTestId('cricket-replay-status-pill')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cricket-broadcast-transition')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-striker-hud')).toHaveTextContent('*Rohit 14 (7)');

    const assertZeroSlopInvariants = () => {
      expect(container.textContent).not.toContain('!');
      const stageEl = screen.getByTestId('world-cricket-stage');
      const stripEl = screen.getByTestId('cricket-broadcast-strip');
      for (const root of [stageEl, stripEl]) {
        expect(root.querySelector('.font-bold')).toBeNull();
        const classes = Array.from(root.querySelectorAll('[class]'))
          .map((el) => el.getAttribute('class') || '');
        for (const cls of classes) {
          expect(/\buppercase\b/.test(cls) && /\btracking-/.test(cls)).toBe(false);
          for (const m of cls.matchAll(/(?:bg|border|text|ring|from|via|to)-[^\s"']+\/(\d+)/g)) {
            expect(Number(m[1]) % 5).toBe(0);
          }
        }
      }
    };

    // Step 1 -> live_celebration: still Live, bowler celebration pill active, Rohit 14 (8) OUT held on HUD
    act(() => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.getByTestId('cricket-live-status-pill')).toHaveTextContent('Live');
    expect(screen.getByTestId('cricket-wicket-replay-pill')).toHaveAttribute('data-stage', 'live_celebration');
    expect(screen.getByTestId('cricket-wicket-replay-pill')).toHaveTextContent('Cummins · Airplane');
    expect(screen.getByTestId('cricket-striker-hud')).toHaveTextContent('*Rohit 14 (8)');
    expect(screen.getByTestId('cricket-striker-out-tag')).toHaveTextContent('OUT');
    expect(screen.getByTestId('cricket-nonstriker-hud')).toHaveTextContent('KL Rahul 6 (4)');
    assertZeroSlopInvariants();

    // Step 2 -> replay_wipe_in: moving broadcast transition sweeps into Replay mode
    act(() => {
      vi.advanceTimersByTime(16);
    });
    const toReplayWipe = screen.getByTestId('cricket-broadcast-transition');
    expect(toReplayWipe).toHaveAttribute('data-direction', 'to_replay');
    expect(toReplayWipe).toHaveAttribute('data-target-mode', 'replay');
    expect(toReplayWipe).toHaveAttribute('data-progress', '0.50');
    expect(toReplayWipe).toHaveClass('pointer-events-none');
    expect(toReplayWipe).toHaveTextContent('Replay');
    expect(toReplayWipe).toHaveTextContent('Wicket Delivery · Bowled');
    const toReplayTrack = screen.getByTestId('cricket-broadcast-wipe-track');
    expect(toReplayTrack.className).not.toContain('wcl-broadcast-wipe-track');
    expect(toReplayTrack.style.transform).toBe('translate3d(0%, 0, 0)');
    expect(toReplayTrack.style.opacity).toBe('1');
    expect(screen.getByTestId('cricket-replay-status-pill')).toHaveTextContent('Replay');
    expect(screen.queryByTestId('cricket-live-status-pill')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-striker-hud')).toHaveTextContent('*Rohit 14 (8)');
    assertZeroSlopInvariants();

    // Step 3 -> delivery_replay: wipe clears center pitch, Replay badge + Skip pill active, outgoing batter still held
    act(() => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.queryByTestId('cricket-broadcast-transition')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-replay-status-pill')).toHaveTextContent('Replay');
    expect(screen.getByTestId('cricket-wicket-replay-pill')).toHaveAttribute('data-stage', 'delivery_replay');
    expect(screen.getByTestId('cricket-wicket-replay-pill')).toHaveTextContent('Replay · Bowled');
    expect(screen.getByTestId('cricket-striker-hud')).toHaveTextContent('*Rohit 14 (8)');
    assertZeroSlopInvariants();

    // Step 4 -> live_wipe_out: moving broadcast transition sweeps back to Live, Replay pill dismissed, outgoing batter held until wipe finishes
    act(() => {
      vi.advanceTimersByTime(16);
    });
    const toLiveWipe = screen.getByTestId('cricket-broadcast-transition');
    expect(toLiveWipe).toHaveAttribute('data-direction', 'to_live');
    expect(toLiveWipe).toHaveAttribute('data-target-mode', 'live');
    expect(toLiveWipe).toHaveTextContent('Live');
    expect(toLiveWipe).toHaveTextContent('Back to Match · Kohli');
    expect(screen.getByTestId('cricket-live-status-pill')).toHaveTextContent('Live');
    expect(screen.queryByTestId('cricket-wicket-replay-pill')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-striker-hud')).toHaveTextContent('*Rohit 14 (8)');
    assertZeroSlopInvariants();

    // Step 5 -> batter_walk_in: HUD reveals incoming *Kohli 0 (0) + "New batter · Virat Kohli" in dynamic slot
    act(() => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.queryByTestId('cricket-broadcast-transition')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-live-status-pill')).toHaveTextContent('Live');
    expect(screen.getByTestId('cricket-striker-hud')).toHaveTextContent('*Kohli 0 (0)');
    expect(screen.queryByTestId('cricket-striker-out-tag')).not.toBeInTheDocument();
    const walkInSlot = screen.getByTestId('cricket-strip-dynamic-slot');
    expect(within(walkInSlot).getByTestId('cricket-batter-walkin-banner')).toHaveTextContent(
      'New batter · Virat Kohli'
    );
    assertZeroSlopInvariants();

    // Step 6 -> overBreak.active: surfaces "End of over 1 · ..." in dynamic slot
    act(() => {
      vi.advanceTimersByTime(16);
    });
    const overBreakSlot = screen.getByTestId('cricket-strip-dynamic-slot');
    expect(within(overBreakSlot).getByTestId('cricket-over-break-banner')).toHaveTextContent(
      'End of over 1 · 14 runs, 1 wkt · IND 20-1 · Next: Starc'
    );
    assertZeroSlopInvariants();

    unmount();
    stepSpy.mockRestore();

    // 3. Skipping mid-replay immediately sweeps the Replay -> Live transition wipe and restores Live status pill
    const skipSpy = vi.spyOn(engineModule, 'skipBallResult').mockImplementation((curr) => ({
      state: {
        ...curr,
        phase: 'ready',
        wicketReplay: null,
        wicketSequence: null,
        batterWalkIn: {
          active: true,
          phase: 'walking',
          incomingBatter: incomingKohli,
        },
      },
      events: [],
    }));
    const holdStepSpy = vi.spyOn(engineModule, 'stepCricketSimulation').mockImplementation((curr) => ({
      state: curr,
      events: [],
    }));

    const { unmount: unmountManualSkip } = render(
      <GameWorldCricketLeaguePage initialState={deliveryReplayState} force2DFallback={true} />
    );
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('cricket-replay-status-pill')).toHaveTextContent('Replay');

    fireEvent.click(screen.getByTestId('cricket-wicket-replay-pill'));
    expect(skipSpy).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('cricket-wicket-replay-pill')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-live-status-pill')).toHaveTextContent('Live');
    const skipToLiveWipe = screen.getByTestId('cricket-broadcast-transition');
    expect(skipToLiveWipe).toHaveAttribute('data-direction', 'to_live');
    expect(skipToLiveWipe).toHaveAttribute('data-progress', 'auto');
    expect(skipToLiveWipe).toHaveTextContent('Live');
    expect(skipToLiveWipe).toHaveTextContent('Back to Match · Kohli');
    expect(screen.getByTestId('cricket-broadcast-wipe-track')).toHaveClass('wcl-broadcast-wipe-track');
    expect(screen.getByTestId('cricket-batter-walkin-banner')).toHaveTextContent('New batter · Virat Kohli');

    // At 500ms into the slower 1050ms client fallback wipe, banner is still unmistakably visible on screen
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.getByTestId('cricket-broadcast-transition')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(screen.queryByTestId('cricket-broadcast-transition')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-live-status-pill')).toHaveTextContent('Live');

    unmountManualSkip();
    skipSpy.mockRestore();
    holdStepSpy.mockRestore();
    vi.useRealTimers();
  });

  it('delivers Wave 21 slow wipe mid-screen dwell, 14 team celebrations, field readiness / ball-return callouts, and spoken voice commentary with mute/pause/exit/unmount cleanup', () => {
    mock2DCanvasContext();
    vi.useFakeTimers();

    const speakSpy = vi
      .spyOn(audioModule, 'speakCricketCommentary')
      .mockImplementation(() => true);
    const stopSpeechSpy = vi
      .spyOn(audioModule, 'stopCricketCommentarySpeech')
      .mockImplementation(() => true);

    // 1. All 14 celebration variation labels map cleanly with zero exclamation marks
    const expectedCelebrations = {
      fist_pump: 'Fist Pump',
      airplane: 'Airplane',
      roar: 'Roar',
      shush: 'Shush',
      salute: 'Salute',
      finger_point: 'Send-off',
      chainsaw: 'Chainsaw',
      knee_slide: 'Knee Slide',
      sky_arms: 'Sky Arms',
      thigh_slap: 'Thigh Slap',
      heart_hands: 'Heart Salute',
      bow_crowd: 'Crowd Bow',
      star_jump: 'Star Jump',
      huddle_sky: 'Team Huddle',
    };
    for (const [id, label] of Object.entries(expectedCelebrations)) {
      expect(formatCelebrationLabel(id)).toBe(label);
      expect(formatCelebrationLabel({ leaderStyle: id })).toBe(label);
      expect(label).not.toContain('!');
    }
    expect(formatCelebrationLabel('unknown_style')).toBe('');

    // 2. Slow mid-screen dwell window (0.22..0.78 glides gently across -6% -> +6% at full opacity 1)
    for (const sampleP of [0.22, 0.36, 0.5, 0.64, 0.78]) {
      const m = computeBroadcastWipeMotion(sampleP, false);
      expect(m.opacity).toBe(1);
      expect(m.translatePct).toBeGreaterThanOrEqual(-6);
      expect(m.translatePct).toBeLessThanOrEqual(6);
    }

    // 3. Pure helper checks for team celebration banner, field readiness / return-to-keeper banner, and spoken commentary cues
    const base = engineModule.createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 2121 });
    expect(formatTeamCelebrationBanner(base)).toBeNull();
    expect(formatFieldReadinessBanner(base)).toBeNull();

    const teamCelebState = {
      ...base,
      phase: 'ball_result',
      ballsBowled: 1,
      wickets: 1,
      activeBowler: { ...base.activeBowler, shortName: 'Cummins' },
      bowlerCelebration: 'huddle_sky',
      teamCelebration: {
        active: true,
        leaderStyle: 'huddle_sky',
        anchorType: 'catcher',
        progress: 0.4,
      },
      wicketSequence: {
        active: true,
        stage: 'live_celebration',
        showDismissedBatter: true,
        dismissedBatter: { shortName: 'Rohit', runs: 8, balls: 3 },
      },
      commentary: 'Rohit edges Cummins and First Slip pouches a sharp low catch.',
    };
    expect(formatTeamCelebrationBanner(teamCelebState)).toEqual({
      headline: 'AUS Team Celebration · Cummins · Team Huddle',
      detail: 'Rohit 8 (3) OUT',
      celebrationLabel: 'Team Huddle',
      dismissedName: 'Rohit',
      anchorType: 'catcher',
    });

    const ballReturnState = {
      ...base,
      phase: 'ball_in_play',
      ballsBowled: 2,
      fielding: {
        phase: 'return_to_keeper',
        phaseElapsedSec: 0.45,
        returnThrow: {
          active: true,
          phase: 'return_to_keeper',
          from: { x: 18, y: 1.45, z: -12 },
          to: { x: 0.2, y: 1.05, z: 13.1 },
          progress: 0.5,
        },
      },
    };
    expect(canSkipCricketPhase(ballReturnState)).toBe(true);
    expect(formatFieldReadinessBanner(ballReturnState)).toEqual({
      kind: 'ball_return',
      headline: 'Return throw to keeper',
      displacedCount: 0,
    });

    const fieldResetState = {
      ...base,
      phase: 'ready',
      ballsBowled: 2,
      fieldReadiness: {
        ready: false,
        waitingForFielders: true,
        displacedCount: 2,
        maxDisplacedDistM: 4.8,
      },
    };
    expect(formatFieldReadinessBanner(fieldResetState)).toEqual({
      kind: 'fielders_resetting',
      headline: 'Fielders returning to marks',
      displacedCount: 2,
    });
    expect(
      formatFieldReadinessBanner({
        ...fieldResetState,
        fieldReadiness: { ready: false, waitingForFielders: true, displacedCount: 1, maxDisplacedDistM: 1.9 },
      })?.headline
    ).toBe('Fielder returning to mark');
    expect(
      formatFieldReadinessBanner({
        ...fieldResetState,
        fieldReadiness: { ready: true, waitingForFielders: false, displacedCount: 0, maxDisplacedDistM: 0.1 },
      })
    ).toBeNull();
    expect(buildHudSyncKey(fieldResetState)).not.toBe(
      buildHudSyncKey({
        ...fieldResetState,
        fieldReadiness: { ready: true, waitingForFielders: false, displacedCount: 0 },
      })
    );

    // Pure spoken commentary resolver across initial seed, boundaries, wickets, LHB walk-in, and chasing over-break
    const initKeys = buildInitialSpokenCommentaryKeys(base);
    expect(resolveSpokenCommentaryCue(base, initKeys).cue).toBeNull();

    const fourState = {
      ...base,
      phase: 'ball_result',
      ballsBowled: 1,
      runs: 4,
      lastShot: { shotName: 'Cover Drive', runs: 4, isBoundary4: true, isSix: false, isWicket: false },
      commentary: 'Rohit leans into a silky Cover Drive off Starc for four.',
    };
    const fourRes = resolveSpokenCommentaryCue(fourState, initKeys);
    expect(fourRes.cue).toMatchObject({
      kind: 'ball_commentary',
      speaker: 'hype',
      priority: 'four',
      text: 'Rohit leans into a silky Cover Drive off Starc for four.',
    });
    // Same ball & text does not re-trigger
    expect(resolveSpokenCommentaryCue(fourState, fourRes.nextKeys).cue).toBeNull();

    const lhbWalkInRes = resolveSpokenCommentaryCue(
      {
        ...base,
        status: 'playing',
        phase: 'ready',
        ballsBowled: 2,
        wickets: 1,
        batterWalkIn: {
          active: true,
          phase: 'walking',
          handedness: 'LHB',
          incomingBatter: { name: 'Rishabh Pant', handedness: 'LHB' },
        },
      },
      fourRes.nextKeys
    );
    expect(lhbWalkInRes.cue).toMatchObject({
      kind: 'batter_walk_in',
      speaker: 'storyteller',
      priority: 'normal',
      text: 'New batter Rishabh Pant, the left-hander, walks in to the crease.',
    });
    expect(lhbWalkInRes.cue.text).not.toContain('!');

    const chaseOverRes = resolveSpokenCommentaryCue(
      {
        ...base,
        status: 'playing',
        phase: 'ready',
        ballsBowled: 6,
        runs: 11,
        wickets: 1,
        overBreak: {
          active: true,
          completedOver: 1,
          runs: 11,
          wickets: 1,
          overRuns: 11,
          overWickets: 1,
          runsNeeded: 9,
          ballsRemaining: 6,
        },
      },
      lhbWalkInRes.nextKeys
    );
    expect(chaseOverRes.cue).toMatchObject({
      kind: 'over_break',
      speaker: 'storyteller',
      priority: 'normal',
    });
    expect(chaseOverRes.cue.text).toContain('End of over 1.');
    expect(chaseOverRes.cue.text).toContain('9 needed from 6 balls.');
    expect(chaseOverRes.cue.text).not.toContain('!');

    // Guided practice never fires match speech
    expect(
      resolveSpokenCommentaryCue(
        { ...fourState, ballsBowled: 3, guidedPractice: { active: true } },
        initKeys
      ).cue
    ).toBeNull();

    // 4. Live interactive component test: spoken commentary triggers on live deliveries, walk-in, and over-break,
    //    and silences immediately on mute, pause, exit fullscreen, and unmount
    const liveQueue = [
      // Ball 1: Dot ball / edge
      {
        ...base,
        phase: 'ball_result',
        ballsBowled: 1,
        runs: 0,
        lastShot: { shotName: 'Edged', runs: 0, isWicket: false, isSix: false, isBoundary4: false },
        commentary: 'Thick outside edge off Starc rolls safely to third slip for no run.',
        commentaryMeta: { speakerId: 'tactician', speakerName: 'Vikram Rao' },
      },
      // Ball 2: Towering Six
      {
        ...base,
        phase: 'ball_result',
        ballsBowled: 2,
        runs: 6,
        lastShot: { shotName: 'Lofted Drive', runs: 6, isSix: true, isBoundary4: false, isWicket: false },
        commentary: 'Rohit launches Starc high into the stands for a commanding six.',
        commentaryMeta: { speakerId: 'hype', speakerName: 'Tariq Hassan' },
      },
      // Ball 3: Wicket + Team Celebration
      teamCelebState,
      // Ball 3 post-replay: New batter walk-in
      {
        ...base,
        phase: 'ready',
        ballsBowled: 3,
        runs: 6,
        wickets: 1,
        commentary: teamCelebState.commentary,
        batterWalkIn: {
          active: true,
          phase: 'walking',
          incomingBatter: { name: 'Virat Kohli', shortName: 'Kohli', handedness: 'RHB' },
        },
      },
      // Return-to-keeper throw visible on radar & readiness banner
      ballReturnState,
      // Pre-bowl fielders returning to marks
      fieldResetState,
      // End-of-over breather (4.2s)
      {
        ...base,
        phase: 'ready',
        ballsBowled: 6,
        runs: 14,
        wickets: 1,
        overBreak: {
          active: true,
          completedOver: 1,
          runs: 14,
          wickets: 1,
          overRuns: 14,
          overWickets: 1,
          nextBowlerName: 'Zampa',
        },
      },
    ];
    let cursor = 0;
    const stepSpy = vi.spyOn(engineModule, 'stepCricketSimulation').mockImplementation((curr) => {
      const next = liveQueue[Math.min(cursor, liveQueue.length - 1)] || curr;
      cursor += 1;
      return { state: next, events: [] };
    });

    const { container, unmount } = render(
      <GameWorldCricketLeaguePage initialState={base} force2DFallback={true} />
    );
    speakSpy.mockClear();
    stopSpeechSpy.mockClear();

    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(speakSpy).not.toHaveBeenCalled();

    // Tick 1 -> Edge / dot ball spoken with tactician + normal priority + isMuted: false
    act(() => {
      vi.advanceTimersByTime(16);
    });
    expect(speakSpy).toHaveBeenLastCalledWith(
      'Thick outside edge off Starc rolls safely to third slip for no run.',
      expect.objectContaining({ speaker: 'tactician', priority: 'normal', isMuted: false })
    );

    // Tick 2 -> Six spoken with hype + six priority
    act(() => {
      vi.advanceTimersByTime(16);
    });
    expect(speakSpy).toHaveBeenLastCalledWith(
      'Rohit launches Starc high into the stands for a commanding six.',
      expect.objectContaining({ speaker: 'hype', priority: 'six', isMuted: false })
    );

    // Tick 3 -> Wicket + Team Celebration banner visible in dynamic slot with OUT tag on HUD
    act(() => {
      vi.advanceTimersByTime(16);
    });
    expect(speakSpy.mock.calls.some(([txt, opts]) =>
      txt.includes('First Slip pouches a sharp low catch') && opts.priority === 'wicket'
    )).toBe(true);

    // Step through remaining queued states (walk-in -> ball return -> fielders resetting -> over break)
    let sawTeamCelebDom = Boolean(screen.queryByTestId('cricket-team-celebration-banner'));
    let sawWalkInDom = Boolean(screen.queryByTestId('cricket-batter-walkin-banner'));
    let sawReturnDom = Boolean(screen.queryByTestId('cricket-field-readiness-banner'));
    let sawRadarThrow = Boolean(screen.queryByTestId('cricket-radar-throw'));
    let sawOverBreakDom = Boolean(screen.queryByTestId('cricket-over-break-banner'));
    for (let i = 0; i < 5; i += 1) {
      if (screen.queryByTestId('cricket-team-celebration-banner')) sawTeamCelebDom = true;
      if (screen.queryByTestId('cricket-batter-walkin-banner')) sawWalkInDom = true;
      if (screen.queryByTestId('cricket-field-readiness-banner')) sawReturnDom = true;
      if (screen.queryByTestId('cricket-radar-throw')) sawRadarThrow = true;
      if (screen.queryByTestId('cricket-over-break-banner')) sawOverBreakDom = true;
      act(() => {
        vi.advanceTimersByTime(16);
      });
    }
    if (screen.queryByTestId('cricket-over-break-banner')) sawOverBreakDom = true;

    expect(sawTeamCelebDom).toBe(true);
    expect(sawWalkInDom).toBe(true);
    expect(sawReturnDom).toBe(true);
    expect(sawRadarThrow).toBe(true);
    expect(sawOverBreakDom).toBe(true);
    expect(speakSpy.mock.calls.some(([txt]) => txt.includes('New batter Virat Kohli walks in to take guard'))).toBe(true);
    expect(speakSpy.mock.calls.some(([txt]) => txt.includes('End of over 1.') && txt.includes('Zampa comes into the attack'))).toBe(true);

    // Zero invariants violated across GameWorldCricketLeaguePage stage, retro dock, and broadcast strip DOM
    expect(container.textContent).not.toContain('!');
    for (const hudRoot of [
      screen.getByTestId('world-cricket-stage'),
      screen.getByTestId('cricket-broadcast-strip'),
      screen.getByTestId('cricket-retro-dock'),
    ]) {
      expect(hudRoot.querySelector('.font-bold')).toBeNull();
      const rootClasses = Array.from(hudRoot.querySelectorAll('[class]')).map(
        (el) => el.getAttribute('class') || ''
      );
      for (const cls of rootClasses) {
        expect(/\buppercase\b/.test(cls) && /\btracking-/.test(cls)).toBe(false);
        for (const m of cls.matchAll(/(?:bg|border|text|ring|from|via|to)-[^\s"']+\/(\d+)/g)) {
          expect(Number(m[1]) % 5).toBe(0);
        }
      }
    }

    // Toggling sound mute immediately silences active speech & passes isMuted: true on subsequent cues
    stopSpeechSpy.mockClear();
    act(() => {
      setSoundMuted(true);
    });
    expect(stopSpeechSpy).toHaveBeenCalled();

    // Next ball while muted passes isMuted: true
    liveQueue.push({
      ...base,
      phase: 'ball_result',
      ballsBowled: 7,
      runs: 18,
      lastShot: { shotName: 'Square Cut', runs: 4, isBoundary4: true },
      commentary: 'Kohli carves Zampa behind point for four.',
    });
    act(() => {
      vi.advanceTimersByTime(16);
    });
    expect(speakSpy).toHaveBeenLastCalledWith(
      'Kohli carves Zampa behind point for four.',
      expect.objectContaining({ priority: 'four', isMuted: true })
    );
    act(() => {
      setSoundMuted(false);
    });

    // Pause immediately silences speech
    stopSpeechSpy.mockClear();
    fireEvent.click(screen.getByTestId('cricket-pause-btn'));
    expect(screen.getByTestId('cricket-paused-overlay')).toBeInTheDocument();
    expect(stopSpeechSpy).toHaveBeenCalled();

    // Exit fullscreen immediately silences speech
    stopSpeechSpy.mockClear();
    fireEvent.click(screen.getByTestId('cricket-pause-exit-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(stopSpeechSpy).toHaveBeenCalled();

    // Unmount immediately silences speech
    stopSpeechSpy.mockClear();
    unmount();
    expect(stopSpeechSpy).toHaveBeenCalled();

    stepSpy.mockRestore();
    speakSpy.mockRestore();
    stopSpeechSpy.mockRestore();
    vi.useRealTimers();
  });

  it('formats Caught and Bowled shot callouts without exclamation marks and tracks broadcastLed transitions in buildHudSyncKey', () => {
    const cAndB = formatShotCallout({
      isWicket: true,
      dismissalType: 'caught',
      isCaughtAndBowled: true,
      catcherRole: 'Bowler',
      caughtBy: 'Cummins',
    });
    expect(cAndB).toEqual({ tone: 'wicket', headline: 'OUT · Caught and Bowled' });
    expect(cAndB.headline).not.toContain('!');

    const baseKey = buildHudSyncKey({
      status: 'playing',
      phase: 'ball_result',
      broadcastLed: { active: true, event: 'four', phase: 'perimeter_pulse' },
    });
    const zoomKey = buildHudSyncKey({
      status: 'playing',
      phase: 'ball_result',
      broadcastLed: { active: true, event: 'four', phase: 'big_led_verdict' },
    });
    expect(baseKey).not.toBe(zoomKey);
  });

  it('wires all 20 Wave 24 Cricket game-feel mechanics HUD, Tactical Draft modal, Dual-Use Energy, Bank Pot, Comeback Free Hit, and SoClose progress with zero exclamation marks', async () => {
    const keyA = buildHudSyncKey({
      status: 'playing',
      phase: 'runup',
      mechanics: {
        pot: { unbanked: 40 },
        combo: { count: 3, multiplier: 3 },
        energy: { current: 70 },
        powerSpike: { active: true, isEndingSoon: false },
        tacticalDraft: { open: false },
        telegraph: { cue: 'yorker', phase: 'windup' },
        hiddenShortcut: { glintActive: true },
        comeback: { freeHitReady: true },
        closingSpace: { warningActive: true },
        pacing: { phase: 'climax' },
        ghostSplit: { delta: 12 },
      },
    });
    const keyB = buildHudSyncKey({
      status: 'playing',
      phase: 'runup',
      mechanics: {
        pot: { unbanked: 0 },
        combo: { count: 0, multiplier: 1 },
        energy: { current: 10 },
        powerSpike: { active: false, isEndingSoon: false },
        tacticalDraft: { open: true },
        telegraph: { cue: null, phase: 'done' },
        hiddenShortcut: { glintActive: false },
        comeback: { freeHitReady: false },
        closingSpace: { warningActive: false },
        pacing: { phase: 'breathe' },
        ghostSplit: { delta: -4 },
      },
    });
    expect(keyA).not.toBe(keyB);

    vi.useFakeTimers();
    const base = engineModule.createCricketMatchState({ mode: 'blitz', overs: 2, seed: 710 });
    const stepSpy = vi.spyOn(engineModule, 'stepCricketSimulation');
    const injectedMechanics = {
      pot: { unbanked: 40, banked: 10, step: 2, nextStepValue: 80 },
      combo: { count: 3, multiplier: 3, remainingSec: 1.8, ratio: 0.75, pitchStep: 3, heatLevel: 2 },
      energy: { current: 80, max: 100, surviveCost: 50, overdriveCost: 60 },
      powerSpike: { active: true, remainingSec: 9, isEndingSoon: false, ratio: 0.7, ballsRemaining: 2, totalBalls: 3 },
      ghostSplit: { hasGhost: true, delta: 8, ahead: true, label: '+8 runs vs PB' },
      pacing: { phase: 'climax', wave: 3, intensity: 1, isClimax: true },
      telegraph: { cue: 'yorker', label: 'Yorker Tell', phase: 'windup', cueProgress: 0.5, punishable: false },
      hiddenShortcut: { glintActive: true, enhancedByLens: true, zoneLabel: 'Ramp Gap Behind Keeper' },
      comeback: { active: true, deficitRatio: 0.4, freeHitReady: true, label: 'Comeback Surge' },
      closingSpace: { warningActive: true, stageLabel: 'Death Ring Next Over' },
      hardCounter: { recommendedShotLabel: 'Pull or Cut' },
      tacticalDraft: { open: false, overNumber: 0, options: [] },
      ownedPerks: [],
      synergy: { multiplier: 1, activeSynergies: [] },
      bonusPoints: 0,
    };

    stepSpy.mockImplementation((curr) => ({
      state: {
        ...curr,
        phase: 'runup',
        ballsBowled: Math.max(1, curr.ballsBowled || 0),
        mechanics: curr.mechanics?.pot?.banked > 10 ? curr.mechanics : injectedMechanics,
      },
      events: [{ type: 'combo_step', pitchStep: 3 }, { type: 'telegraph_warning', cue: 'yorker' }],
    }));

    const { container } = render(
      <GameWorldCricketLeaguePage initialState={base} force2DFallback={true} />
    );
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    if (screen.queryByTestId('cricket-prematch-start-btn')) {
      fireEvent.click(screen.getByTestId('cricket-prematch-start-btn'));
    }

    act(() => {
      vi.advanceTimersByTime(16);
    });

    expect(screen.getByTestId('mechanics-hud-strip')).toBeInTheDocument();
    expect(screen.getByTestId('mechanics-combo-badge')).toHaveTextContent('x3');
    expect(screen.getByTestId('mechanics-pot-bar')).toHaveTextContent('+40');
    expect(screen.getByTestId('mechanics-energy-bar')).toBeInTheDocument();
    expect(screen.getByTestId('mechanics-ghost-split')).toHaveTextContent('+8 runs vs PB');
    expect(screen.getByTestId('mechanics-power-spike')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-telegraph-pill')).toHaveTextContent('Yorker Tell');
    expect(screen.getByTestId('cricket-shortcut-pill')).toHaveTextContent('Ramp Gap Open');
    expect(screen.getByTestId('cricket-closing-space-pill')).toHaveTextContent('Death Ring Next Over');
    expect(screen.getByTestId('cricket-counter-hint')).toHaveTextContent('Counter · Pull or Cut');
    expect(container.textContent).not.toContain('!');

    // Bank Pot + Spend Energy + Comeback Free Hit actions work cleanly
    fireEvent.click(screen.getByTestId('mechanics-bank-pot-btn'));
    fireEvent.click(screen.getByTestId('mechanics-energy-overdrive-btn'));
    fireEvent.click(screen.getByTestId('cricket-comeback-freehit-btn'));
    expect(container.textContent).not.toContain('!');

    // Open End-of-Over Tactical Draft (Pick One of Three) and select Perk #1
    const perkOptions = engineModule.CRICKET_TACTICAL_PERKS.slice(0, 3);
    stepSpy.mockImplementationOnce((curr) => ({
      state: {
        ...curr,
        mechanics: {
          ...curr.mechanics,
          tacticalDraft: {
            open: true,
            overNumber: 1,
            title: 'Over 1 Tactical Draft',
            subtitle: 'Pick one upgrade for the rest of this innings',
            options: perkOptions,
          },
        },
      },
      events: [],
    }));
    act(() => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.getByTestId('pick-one-of-three-modal')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('pick-perk-card-1'));
    expect(screen.queryByTestId('pick-one-of-three-modal')).not.toBeInTheDocument();
    expect(container.textContent).not.toContain('!');

    stepSpy.mockRestore();
    vi.useRealTimers();
  });
});
