import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BEST_SCORE_STORAGE_KEY,
  GameWorldCricketLeaguePage,
  buildSwipeTrailGeometry,
  computeSwipeDirectionDeg,
  draw2DCricketBroadcast,
  formatPitchLengthBadge,
  formatShotCallout,
  groupOverHistory,
  projectCricket2D,
} from '../pages/GameWorldCricketLeaguePage.jsx';
import * as engineModule from '../services/games/worldCricketLeagueEngine.js';
import * as audioModule from '../services/games/worldCricketAudio.js';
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
  it('maps directional swipes cleanly into [-75, +75] degrees', () => {
    expect(computeSwipeDirectionDeg(0, -80)).toBe(0);
    expect(computeSwipeDirectionDeg(-60, -60)).toBe(-45);
    expect(computeSwipeDirectionDeg(60, -60)).toBe(45);
    expect(computeSwipeDirectionDeg(-120, 0)).toBe(-75);
    expect(computeSwipeDirectionDeg(120, 0)).toBe(75);
    expect(computeSwipeDirectionDeg(-40, 20)).toBe(-75);
    expect(computeSwipeDirectionDeg(0, 0)).toBe(0);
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
    expect(formatPitchLengthBadge('full')?.label).toBe('Full');
    expect(formatPitchLengthBadge('short')?.label).toBe('Short');
    expect(formatPitchLengthBadge('good')?.label).toBe('Good');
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

    expect(groupOverHistory(null)).toEqual([]);
    expect(groupOverHistory([])).toEqual([]);
    expect(groupOverHistory(['4', '6', '1', '•', 'W', '2', '6'])).toEqual([
      { overNumber: 1, balls: ['4', '6', '1', '•', 'W', '2'] },
      { overNumber: 2, balls: ['6'] },
    ]);
  });

  it('projects coordinates and draws complete 2D broadcast pitch in Light and Dark themes', () => {
    const center = projectCricket2D(0, 0, 560, 380);
    expect(center.x).toBe(280);
    expect(center.y).toBe(190);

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
        { active: true, directionDeg: -35 }
      );
    }

    // Bowled shattered stumps rendering in dark mode
    draw2DCricketBroadcast(
      fakeCanvas,
      {
        ...base,
        phase: 'bowled',
        ball: { ...base.ball, visible: true, x: 0, y: 0.3, z: 10.2, hasBouncedInPlay: true },
        stumpDebris: base.stumpDebris.map((d) => ({ ...d, hit: true })),
        hawkEyeShot: [
          { x: 0, y: 0.5, z: 8.75, t: 0 },
          { x: 10, y: 0.2, z: 0, t: 0.6 },
        ],
      },
      true,
      null
    );

    expect(ctx.fillRect).toHaveBeenCalled();
    expect(ctx.ellipse).toHaveBeenCalled();
    expect(ctx.createRadialGradient).toHaveBeenCalled();
    expect(ctx.stroke).toHaveBeenCalled();
  });
});

describe('GameWorldCricketLeaguePage interactive flows', () => {
  it('enforces fullscreen-only gate, zero outside buttons, leaderboard, HowToPlayCard, pause/resume/end, and clean copy', () => {
    const ctx = mock2DCanvasContext();
    window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, '48');

    const { container } = render(<GameWorldCricketLeaguePage />);

    // 2D fallback rendered & best score hydrated
    expect(screen.getByTestId('world-cricket-2d-canvas')).toBeInTheDocument();
    expect(ctx.fillRect).toHaveBeenCalled();
    expect(screen.getByTestId('cricket-best-hud')).toHaveTextContent('Best 48 runs');
    expect(screen.getByTestId('cricket-runs-hud')).toHaveTextContent('0/0');
    expect(screen.getByTestId('cricket-overs-hud')).toHaveTextContent('0.0 / 2.0');
    expect(screen.getByTestId('cricket-sr-hud')).toHaveTextContent('0.0');
    expect(screen.getByTestId('cricket-boundaries-hud')).toHaveTextContent('0 / 0');

    // Fullscreen-only gate active inline; zero outside mode/team/restart buttons
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();
    expect(screen.queryByTestId('cricket-mode-blitz')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cricket-team-ind')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cricket-broadcast-strip')).not.toBeInTheDocument();

    // Inputs ignored outside fullscreen
    const stage = screen.getByTestId('world-cricket-stage');
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    fireEvent.click(screen.getByTestId('cricket-btn-leg'));
    fireEvent.click(screen.getByTestId('cricket-btn-loft'));
    fireEvent.pointerDown(stage, { clientX: 200, clientY: 200 });
    fireEvent.pointerMove(stage, { clientX: 120, clientY: 140 });
    fireEvent.pointerUp(stage, { clientX: 120, clientY: 140 });
    expect(stage).toHaveAttribute('data-aim', '0');
    expect(stage).toHaveAttribute('data-loft', 'false');
    expect(trackGameStarted).not.toHaveBeenCalled();

    // Enter fullscreen via unified Play CTA
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    expect(trackGameStarted).toHaveBeenCalledWith({
      gameId: 'world-cricket-league',
      mode: 'blitz',
      restart: false,
    });
    expect(screen.getByTestId('cricket-broadcast-strip')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-bowler-pill')).toHaveTextContent(/km\/h/);
    expect(screen.getByTestId('cricket-over-strip')).toBeInTheDocument();
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Runs');
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Overs');

    // Typography & copy invariants: zero exclamation marks, zero bold/uppercase tracked classes, valid Tailwind v3 opacities
    expect(container.textContent).not.toContain('!');
    expect(container.querySelector('.font-bold')).toBeNull();
    expect(container.querySelector('.uppercase')).toBeNull();
    expect(container.querySelector('.tracking-wider')).toBeNull();
    const allClassNames = Array.from(container.querySelectorAll('[class]'))
      .map((el) => el.getAttribute('class') || '')
      .join(' ');
    const opacityMatches = [...allClassNames.matchAll(/(?:bg|border|text)-[^\s"']+\/(\d+)/g)].map(
      (m) => Number(m[1])
    );
    for (const op of opacityMatches) {
      expect(op % 5).toBe(0);
    }
    expect(screen.getByTestId('cricket-setup-btn')).toHaveClass('shrink-0', 'px-2');
    expect(screen.getByTestId('cricket-bowler-pill')).toHaveClass('bg-paper-card/90');
    expect(screen.getByTestId('cricket-opponent-dot')).toHaveClass('ring-1', 'ring-white/40', 'dark:ring-white/50');
    expect(screen.queryByTestId('cricket-pitch-length-badge')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-over-strip')).toHaveClass('bg-paper-card/90');
    expect(screen.getByTestId('cricket-over-ball-0')).toHaveClass('border-paper-ink/30');

    // Exit via Escape -> auto-pauses inline with Resume + End Game
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-paused-overlay')).toBeInTheDocument();

    // Inputs ignored while paused
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(stage).toHaveAttribute('data-aim', '0');

    // Resume re-enters fullscreen
    fireEvent.click(screen.getByTestId('arena-resume-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');

    // Exit button -> End Game resets to inline gate
    fireEvent.click(screen.getByTestId('arena-exit-btn'));
    expect(screen.getByTestId('arena-paused-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('arena-end-game-btn'));
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();

    // Enter again & use HUD End button directly
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'true');
    fireEvent.click(screen.getByTestId('arena-hud-end-btn'));
    expect(screen.getByTestId('game-play-arena')).toHaveAttribute('data-fullscreen', 'false');
    expect(screen.getByTestId('arena-inline-gate')).toBeInTheDocument();

    // GameLeaderboard & HowToPlayCard below arena
    expect(screen.getByText('World Cricket League Leaderboard')).toBeInTheDocument();
    const htpToggle = screen.getByTestId('how-to-play-toggle-world-cricket-league');
    expect(htpToggle).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(htpToggle);
    expect(htpToggle).toHaveAttribute('aria-expanded', 'false');
    expect(window.localStorage.getItem('sb_htp_world-cricket-league')).toBe('0');
  });

  it('supports in-stage mode switcher, 8-team selector, quick-tap pads, keyboard controls, and directional canvas swipe', () => {
    mock2DCanvasContext();
    const baseFlightState = {
      ...engineModule.createCricketMatchState({ mode: 'blitz', teamId: 'ind', seed: 2026 }),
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

    render(<GameWorldCricketLeaguePage initialState={baseFlightState} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    const stage = screen.getByTestId('world-cricket-stage');

    // Open in-stage Match Setup -> switch to World League & select Australia
    fireEvent.click(screen.getByTestId('cricket-setup-btn'));
    expect(screen.getByTestId('cricket-setup-overlay')).toBeInTheDocument();
    // Clicking inside setup overlay should not propagate to stage swipe
    fireEvent.pointerDown(screen.getByTestId('cricket-setup-overlay'), { clientX: 100, clientY: 100 });
    expect(screen.getAllByRole('tab')).toHaveLength(3);

    fireEvent.click(screen.getByTestId('cricket-mode-league'));
    expect(screen.queryByTestId('cricket-setup-overlay')).not.toBeInTheDocument();
    expect(stage).toHaveAttribute('data-mode', 'league');
    expect(screen.getByTestId('cricket-target-badge')).toHaveTextContent(/Need 18 off 12/);
    expect(screen.getByTestId('cricket-stage-chip')).toHaveTextContent('Qualifier');
    expect(screen.getByTestId('arena-fullscreen-header')).toHaveTextContent('Need');

    // Open setup -> select Australia team
    fireEvent.click(screen.getByTestId('cricket-setup-btn'));
    fireEvent.click(screen.getByTestId('cricket-team-aus'));
    expect(stage).toHaveAttribute('data-team', 'aus');
    expect(screen.getByTestId('cricket-matchup-subtitle')).toHaveTextContent(/AUS vs/);

    // Open setup -> switch to Endless, open again -> restart & close buttons
    fireEvent.click(screen.getByTestId('cricket-setup-btn'));
    fireEvent.click(screen.getByTestId('cricket-mode-endless'));
    expect(stage).toHaveAttribute('data-mode', 'endless');

    fireEvent.click(screen.getByTestId('cricket-setup-btn'));
    fireEvent.click(screen.getByTestId('cricket-setup-close-btn'));
    expect(screen.queryByTestId('cricket-setup-overlay')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('cricket-setup-btn'));
    fireEvent.click(screen.getByTestId('cricket-setup-resume-btn'));
    expect(screen.queryByTestId('cricket-setup-overlay')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('cricket-setup-btn'));
    fireEvent.click(screen.getByTestId('cricket-setup-restart-btn'));
    expect(screen.queryByTestId('cricket-setup-overlay')).not.toBeInTheDocument();

    // Quick-tap direction pads + Ground/Loft toggle
    fireEvent.click(screen.getByTestId('cricket-btn-leg'));
    expect(stage).toHaveAttribute('data-aim', '-42');
    fireEvent.click(screen.getByTestId('cricket-btn-straight'));
    expect(stage).toHaveAttribute('data-aim', '0');
    fireEvent.click(screen.getByTestId('cricket-btn-off'));
    expect(stage).toHaveAttribute('data-aim', '42');

    const loftBtn = screen.getByTestId('cricket-btn-loft');
    expect(loftBtn).toHaveAttribute('aria-pressed', 'false');
    expect(loftBtn).toHaveTextContent('Ground');
    fireEvent.click(loftBtn);
    expect(loftBtn).toHaveAttribute('aria-pressed', 'true');
    expect(loftBtn).toHaveTextContent('Loft');
    fireEvent.click(loftBtn);
    expect(loftBtn).toHaveAttribute('aria-pressed', 'false');

    // Keyboard controls: Arrows, WASD, Enter, Space, Shift hold, R restart
    fireEvent.keyDown(window, { key: 'a' });
    expect(stage).toHaveAttribute('data-aim', '-42');
    fireEvent.keyDown(window, { key: 'w' });
    expect(stage).toHaveAttribute('data-aim', '0');
    fireEvent.keyDown(window, { key: 'd' });
    expect(stage).toHaveAttribute('data-aim', '42');
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(stage).toHaveAttribute('data-aim', '0');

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
      gameId: 'world-cricket-league',
      mode: 'endless',
      restart: true,
    });

    // Direct canvas directional swipe: Leg, Off, Straight, cancel & blur
    fireEvent.pointerDown(stage, { clientX: 200, clientY: 220 });
    fireEvent.pointerMove(stage, { clientX: 204, clientY: 218 }); // < 10px ignored
    fireEvent.pointerMove(stage, { clientX: 150, clientY: 170 }); // Leg swipe
    expect(screen.getByTestId('cricket-swipe-indicator')).toHaveTextContent(/Leg/);
    fireEvent.pointerMove(stage, { clientX: 250, clientY: 170 }); // Off swipe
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
  });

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
            phase: 'stage_won',
            status: 'stage_won',
            runs: 26,
            score: 26,
            targetRuns: 18,
            runsNeeded: 0,
          },
          events: [{ type: 'stage_won', stageIndex: 0 }],
        };
      }
      return { state: curr, events: [] };
    });

    render(<GameWorldCricketLeaguePage initialMode="league" initialTeamId="ind" />);

    // Stays paused inline until fullscreen
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(stepNum).toBe(0);

    // Start fullscreen
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

    // Frame 1: bat_sweet live callout
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.getByTestId('cricket-shot-callout')).toHaveTextContent('Cover Drive · 136 km/h · Perfect');
    expect(audioSpy).toHaveBeenCalled();

    // Frame 2: boundary_6 + milestone + ball_result callout + CelebrationBurst + over strip tokens
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    const topHud = screen.getByTestId('cricket-top-hud');
    const broadcastStrip = screen.getByTestId('cricket-broadcast-strip');
    const calloutWrap = screen.getByTestId('cricket-shot-callout-wrap');
    expect(topHud).toHaveClass('flex', 'flex-col', 'gap-2');
    expect(topHud).toContainElement(broadcastStrip);
    expect(topHud).toContainElement(calloutWrap);
    expect(calloutWrap).toHaveClass('w-full', 'flex', 'flex-col', 'items-center', 'justify-center');
    expect(calloutWrap).not.toHaveClass('absolute');
    expect(calloutWrap).not.toHaveClass('sb-tile-pop');
    const calloutBanner = screen.getByTestId('cricket-shot-callout');
    expect(calloutBanner).toHaveClass('sb-tile-pop');
    expect(calloutBanner).not.toHaveClass('-translate-x-1/2');
    expect(calloutBanner).toHaveTextContent('SIX · 104m · Cover Drive · Perfect');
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

    // Frame 6: stage_won -> summary overlay, personal best, recordGameResult, trackLevelUp, trackGameCompleted, ads
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.getByTestId('cricket-summary-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-summary-overlay')).toHaveClass('max-w-[500px]');
    expect(screen.getByTestId('cricket-summary-heading')).toHaveTextContent('Qualifier Won');
    expect(screen.getByTestId('cricket-new-best')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-summary-longest-label')).toHaveTextContent('Longest Six');
    expect(screen.getByTestId('cricket-summary-longest')).toHaveTextContent('104m');
    expect(screen.getByTestId('cricket-wagon-wheel')).toBeInTheDocument();
    expect(screen.getAllByTestId('cricket-wagon-ray')).toHaveLength(3);
    expect(screen.getByTestId('cricket-summary-over-1')).toBeInTheDocument();
    expect(runCompletedListener).toHaveBeenCalledTimes(1);
    expect(readStudyBreakProfile().bestScores['world-cricket-league'].score).toBe(26);
    expect(trackLevelUp).toHaveBeenCalledWith(
      expect.objectContaining({
        level: 2,
        gameId: 'world-cricket-league',
      })
    );
    expect(trackGameCompleted).toHaveBeenCalledWith(
      expect.objectContaining({
        gameId: 'world-cricket-league',
        mode: 'league',
        score: 26,
        won: true,
        isNewBest: true,
      })
    );
    expect(unlockActionAds).toHaveBeenCalledWith({ trigger: 'world_cricket_stage_won' });
    expect(requestInterRunBreak).toHaveBeenCalledTimes(1);

    // Click Next Match -> advances to Quarter-Final carrying score
    fireEvent.click(screen.getByTestId('cricket-next-stage-btn'));
    expect(screen.queryByTestId('cricket-summary-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('cricket-stage-chip')).toHaveTextContent('QF');

    window.removeEventListener(GAMING_HUB_RUN_COMPLETED_EVENT, runCompletedListener);
  });

  it('handles innings_over summary, Play Again, Team & Mode shortcut, and final Champions Cup banner', async () => {
    mock2DCanvasContext();
    vi.useFakeTimers();

    // Case 1: innings_over (all_out) in Blitz
    let called = false;
    vi.spyOn(engineModule, 'stepCricketSimulation').mockImplementation((curr) => {
      if (!called) {
        called = true;
        return {
          state: {
            ...curr,
            phase: 'innings_over',
            status: 'innings_over',
            inningsOverReason: 'all_out',
            runs: 34,
            score: 34,
            wickets: 2,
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

    const { unmount } = render(<GameWorldCricketLeaguePage initialMode="blitz" />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    await act(async () => {
      vi.advanceTimersByTime(20);
    });

    expect(screen.getByTestId('cricket-summary-overlay')).toBeInTheDocument();
    expect(screen.getByTestId('cricket-summary-heading')).toHaveTextContent('Innings Complete');
    expect(screen.getByTestId('cricket-summary-runs')).toHaveTextContent('34/2');
    expect(screen.getByTestId('cricket-summary-longest-label')).toHaveTextContent('Longest Shot');
    expect(screen.getByTestId('cricket-summary-longest')).toHaveTextContent('88m');
    expect(screen.queryByTestId('cricket-next-stage-btn')).not.toBeInTheDocument();
    expect(unlockActionAds).toHaveBeenCalledWith({ trigger: 'world_cricket_innings_over' });

    // Open Team & Mode from summary overlay & verify summary pointerDown stops propagation
    fireEvent.pointerDown(screen.getByTestId('cricket-summary-backdrop'), { clientX: 100, clientY: 100 });
    fireEvent.click(screen.getByTestId('cricket-summary-setup-btn'));
    expect(screen.getByTestId('cricket-setup-overlay')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('cricket-setup-close-btn'));

    // Click Play Again
    fireEvent.click(screen.getByTestId('cricket-play-again-btn'));
    expect(screen.queryByTestId('cricket-summary-overlay')).not.toBeInTheDocument();
    unmount();

    // Case 2: World League Champions Cup final victory
    const champState = {
      ...engineModule.createCricketMatchState({ mode: 'league', teamId: 'ind', stageIndex: 4 }),
      phase: 'stage_won',
      status: 'stage_won',
      runs: 44,
      score: 160,
    };
    const { unmount: unmountChamp } = render(<GameWorldCricketLeaguePage initialState={champState} />);
    expect(screen.getByTestId('cricket-summary-heading')).toHaveTextContent('World League Champions');
    expect(screen.queryByTestId('cricket-next-stage-btn')).not.toBeInTheDocument();
    unmountChamp();

    // Case 3: World League Chased Short (overs_complete) & zero highestShotM dash
    const shortState = {
      ...engineModule.createCricketMatchState({ mode: 'league', teamId: 'ind', stageIndex: 0 }),
      phase: 'innings_over',
      status: 'innings_over',
      inningsOverReason: 'overs_complete',
      runs: 10,
      score: 10,
      highestShotM: 0,
    };
    render(<GameWorldCricketLeaguePage initialState={shortState} />);
    expect(screen.getByTestId('cricket-summary-heading')).toHaveTextContent('Chased Short · Qualifier');
    expect(screen.getByTestId('cricket-summary-longest')).toHaveTextContent('—');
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
    expect(screen.getByTestId('cricket-best-hud')).toHaveTextContent('Best —');
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));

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

    // Frame 4: bowled wicket callout tone
    await act(async () => {
      vi.advanceTimersByTime(16);
    });
    expect(screen.getByTestId('cricket-shot-callout')).toHaveTextContent('OUT · Bowled · Timber');

    getSpy.mockRestore();
    setSpy.mockRestore();
  });

  it('mounts 3D scene when WebGL is available and falls back to 2D canvas if scene constructor throws', () => {
    mock2DCanvasContext();

    const mockScene = {
      syncState: vi.fn(),
      setTheme: vi.fn(),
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
    expect(sceneFactory).toHaveBeenCalledTimes(1);
    expect(mockScene.syncState).toHaveBeenCalled();
    expect(mockScene.setPaused).toHaveBeenCalledWith(true);

    // Entering fullscreen unpauses & resizes 3D scene
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(mockScene.setPaused).toHaveBeenCalledWith(false);
    expect(mockScene.resize).toHaveBeenCalled();

    unmount();
    expect(mockScene.dispose).toHaveBeenCalledTimes(1);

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

    fireEvent.pointerDown(runupStage, { clientX: 200, clientY: 200 });
    fireEvent.pointerMove(runupStage, { clientX: 180, clientY: 192 });
    fireEvent.pointerUp(runupStage, { clientX: 180, clientY: 192 });
    expect(swingSpy).not.toHaveBeenCalled();
    expect(Number(runupStage.getAttribute('data-aim'))).toBeLessThan(0);

    // Short pre-aim drag started in runup still does not misfire if ball releases into flight before pointerUp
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
    expect(screen.getByTestId('cricket-summary-overlay')).toBeInTheDocument();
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
    expect(screen.getByTestId('cricket-summary-overlay')).toBeInTheDocument();
    unmountEnter();

    // Case C: Too early (< 450ms) does NOT skip ball_result
    skipSpy.mockReset();
    const ballResultEarly = { ...ballResultReady, phaseTimerSec: 0.2 };
    render(<GameWorldCricketLeaguePage initialState={ballResultEarly} />);
    fireEvent.click(screen.getByTestId('arena-start-fullscreen-btn'));
    expect(screen.queryByTestId('cricket-skip-hint')).not.toBeInTheDocument();
    fireEvent.pointerDown(screen.getByTestId('world-cricket-stage'), { clientX: 200, clientY: 200 });
    fireEvent.pointerUp(screen.getByTestId('world-cricket-stage'), { clientX: 201, clientY: 200 });
    expect(skipSpy).not.toHaveBeenCalled();
  });
});
