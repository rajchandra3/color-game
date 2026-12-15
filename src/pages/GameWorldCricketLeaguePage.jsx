import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Award,
  ChevronRight,
  Flame,
  Gauge,
  Play,
  Radar,
  RotateCcw,
  SlidersHorizontal,
  Target,
  Trophy,
  Video,
  X,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import { GameLeaderboard } from '../components/GameLeaderboard.jsx';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
import { ShareScoreButton } from '../components/ShareScoreButton.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useGameFullscreen } from '../hooks/useGameFullscreen.js';
import { useTheme } from '../hooks/useTheme.js';
import {
  WorldCricketLeague3DScene,
  isWebGLAvailable,
} from '../scene/WorldCricketLeague3DScene.js';
import { unlockActionAds } from '../services/adsManager.js';
import {
  trackGameCompleted,
  trackGameStarted,
  trackLevelUp,
} from '../services/analytics.js';
import { playCricketEventAudio } from '../services/games/worldCricketAudio.js';
import {
  BATTER_CREASE_Z,
  BATTER_STUMPS_Z,
  BAT_CONTACT_Z,
  BOUNDARY_RADIUS_M,
  BOWLER_CREASE_Z,
  BOWLER_STUMPS_Z,
  INNER_CIRCLE_RADIUS_M,
  WCL_LEAGUE_STAGES,
  WCL_MODES,
  WCL_TEAMS,
  advanceLeagueStage,
  createCricketMatchState,
  getCricketMode,
  setAimDirection,
  setShotMode,
  skipBallResult,
  stepCricketSimulation,
  triggerBatSwing,
} from '../services/games/worldCricketLeagueEngine.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import { playClickSound } from '../services/sound.js';
import {
  readStudyBreakProfile,
  recordGameResult,
} from '../services/studyBreakProfile.js';

export const BEST_SCORE_STORAGE_KEY = 'sb_world_cricket_league_best';
const FALLBACK_WIDTH = 560;
const FALLBACK_HEIGHT = 380;
const SWIPE_TRIGGER_PX = 24;
const SWIPE_RELEASE_MIN_PX = 16;
const SWIPE_PREAIM_MAX_PX = 40;
const SKIP_BALL_RESULT_MIN_SEC = 0.45;
const SKIP_THROW_FLIGHT_MIN_SEC = 0.35;
const SWIPE_TRAIL_FADE_MS = 180;
export const RADAR_SIZE = 120;
export const RADAR_CENTER = 60;
export const RADAR_BOUNDARY_R = 52;
export const RADAR_BATTER_Y =
  RADAR_CENTER + (BAT_CONTACT_Z / BOUNDARY_RADIUS_M) * RADAR_BOUNDARY_R;

function readInitialBestScore() {
  let localBest = 0;
  try {
    localBest = Number(window.localStorage?.getItem(BEST_SCORE_STORAGE_KEY) || 0) || 0;
  } catch {
    localBest = 0;
  }
  let profileBest = 0;
  try {
    const profile = readStudyBreakProfile?.();
    const raw = profile?.bestScores?.['world-cricket-league'];
    profileBest = typeof raw === 'number' ? raw : Number(raw?.score || 0) || 0;
  } catch {
    profileBest = 0;
  }
  return Math.max(localBest, profileBest);
}

function persistBestScore(val) {
  try {
    window.localStorage?.setItem(BEST_SCORE_STORAGE_KEY, String(val));
  } catch {
    // Ignore storage issues
  }
}

function nextMatchSeed() {
  return (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
}

function getPointerCoords(e) {
  const touch = e?.changedTouches?.[0] || e?.touches?.[0];
  const x = touch ? touch.clientX : e?.clientX;
  const y = touch ? touch.clientY : e?.clientY;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x, y };
}

/**
 * Maps a screen-space direction ('left' | 'straight' | 'right') to world cricket directionDeg
 * (+48 = Off, 0 = Straight, -48 = Leg) aligned with the active camera perspective.
 */
export function getScreenDirectionDeg(screenSide, cameraMode = 'behind') {
  const sign = cameraMode === 'behind' ? 1 : -1;
  if (screenSide === 'left') return -48 * sign;
  if (screenSide === 'right') return 48 * sign;
  return 0;
}

/**
 * Maps a pointer swipe delta (dx, dy) on the stage to cricket shot directionDeg in [-75, +75].
 * In 'behind' camera: Left = negative (Leg), Up = 0 (Straight), Right = positive (Off).
 * In 'tv_front' camera: Left = positive (Off), Up = 0 (Straight), Right = negative (Leg).
 */
export function computeSwipeDirectionDeg(dx, dy, cameraMode = 'behind') {
  const safeDx = Number(dx) || 0;
  const safeDy = Number(dy) || 0;
  const forward = safeDy < 0 ? -safeDy : Math.max(10, Math.abs(safeDx) * 0.25);
  const rawDeg = (Math.atan2(safeDx, forward) * 180) / Math.PI;
  const orientedDeg = cameraMode === 'tv_front' ? -rawDeg : rawDeg;
  const rounded = Math.round(Math.max(-75, Math.min(75, orientedDeg)));
  return rounded === 0 ? 0 : rounded;
}

/**
 * Formats a concise TV broadcast shot callout with zero exclamation marks.
 */
export function formatShotCallout(lastShot, milestoneRuns = null) {
  if (!lastShot) {
    if (milestoneRuns) {
      return {
        tone: 'milestone',
        headline:
          milestoneRuns === 100
            ? 'Century · 100 Runs'
            : milestoneRuns === 50
              ? 'Half-Century · 50 Runs'
              : `Milestone · ${milestoneRuns} Runs`,
      };
    }
    return null;
  }

  if (lastShot.isWicket) {
    if (lastShot.dismissalType === 'bowled') {
      return { tone: 'wicket', headline: 'OUT · Bowled · Timber' };
    }
    if (lastShot.dismissalType === 'lbw') {
      return { tone: 'wicket', headline: 'OUT · LBW · Trapped in front' };
    }
    const caughtDetail = lastShot.caughtBy
      ? /^Deep|Long-/i.test(lastShot.caughtBy)
        ? 'OUT · Caught in the deep'
        : `OUT · Caught · ${lastShot.caughtBy}`
      : 'OUT · Caught in the deep';
    return { tone: 'wicket', headline: caughtDetail };
  }

  const timingLabel =
    lastShot.timingGrade === 'perfect'
      ? 'Perfect'
      : lastShot.timingGrade === 'good'
        ? 'Good'
        : lastShot.timingGrade === 'early'
          ? 'Early'
          : lastShot.timingGrade === 'late'
            ? 'Late'
            : '';

  if (lastShot.isSix) {
    const parts = ['SIX', `${lastShot.distanceM}m`, lastShot.shotName];
    if (timingLabel) parts.push(timingLabel);
    return { tone: 'six', headline: parts.join(' · ') };
  }

  if (lastShot.isBoundary4) {
    const parts = ['FOUR', `${lastShot.distanceM}m`, lastShot.shotName];
    if (timingLabel) parts.push(timingLabel);
    return { tone: 'four', headline: parts.join(' · ') };
  }

  if (lastShot.runs > 0) {
    const runText = lastShot.runs === 1 ? '1 run' : `${lastShot.runs} runs`;
    const parts = [lastShot.shotName, `${lastShot.distanceM}m`, runText];
    if (timingLabel) parts.push(timingLabel);
    return { tone: 'runs', headline: parts.join(' · ') };
  }

  return {
    tone: 'dot',
    headline: `${lastShot.shotName || 'Dot ball'} · Dot ball`,
  };
}

/**
 * Formats a compact diegetic pitch-length badge once the bowler releases the ball.
 */
export function formatPitchLengthBadge(length) {
  switch (length) {
    case 'yorker':
      return {
        label: 'Yorker',
        className: 'border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300',
      };
    case 'full':
      return {
        label: 'Full',
        className: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300',
      };
    case 'short':
      return {
        label: 'Short',
        className: 'border-orange-500/40 bg-orange-500/15 text-orange-800 dark:text-orange-300',
      };
    case 'good':
      return {
        label: 'Good',
        className: 'border-sky-500/40 bg-sky-500/15 text-sky-800 dark:text-sky-300',
      };
    default:
      return null;
  }
}

/**
 * Computes SVG curve and arrowhead coordinates for the live touch/mouse swipe trail.
 */
export function buildSwipeTrailGeometry(swipe) {
  if (!swipe) return null;
  const w = swipe.stageW > 0 ? swipe.stageW : FALLBACK_WIDTH;
  const h = swipe.stageH > 0 ? swipe.stageH : FALLBACK_HEIGHT;
  const originX = Math.max(16, Math.min(w - 16, Number(swipe.startX) || w / 2));
  const originY = Math.max(16, Math.min(h - 16, Number(swipe.startY) || h * 0.72));
  const rawDirDeg = Number(swipe.directionDeg) || 0;
  const screenDirDeg = swipe.cameraMode === 'tv_front' ? -rawDirDeg : rawDirDeg;
  const rad = (screenDirDeg * Math.PI) / 180;
  const arrowLen = Math.max(46, Math.min(120, (Number(swipe.dist) || 40) * 1.15));
  const tipX = originX + Math.sin(rad) * arrowLen;
  const tipY = originY - Math.cos(rad) * arrowLen;
  const midX = (originX + tipX) / 2;
  const midY = (originY + tipY) / 2;
  const bow = (screenDirDeg >= 0 ? 1 : -1) * Math.min(16, arrowLen * 0.16);
  const ctrlX = midX + Math.cos(rad) * bow;
  const ctrlY = midY + Math.sin(rad) * bow;
  const tanAngle = Math.atan2(tipY - ctrlY, tipX - ctrlX);
  const wingLen = 11;
  const leftX = tipX - Math.cos(tanAngle - 0.48) * wingLen;
  const leftY = tipY - Math.sin(tanAngle - 0.48) * wingLen;
  const rightX = tipX - Math.cos(tanAngle + 0.48) * wingLen;
  const rightY = tipY - Math.sin(tanAngle + 0.48) * wingLen;

  return {
    viewBox: `0 0 ${Math.round(w)} ${Math.round(h)}`,
    originX,
    originY,
    tipX,
    tipY,
    curvePath: `M ${originX.toFixed(1)} ${originY.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${tipX.toFixed(1)} ${tipY.toFixed(1)}`,
    headPath: `M ${leftX.toFixed(1)} ${leftY.toFixed(1)} L ${tipX.toFixed(1)} ${tipY.toFixed(1)} L ${rightX.toFixed(1)} ${rightY.toFixed(1)}`,
    stroke: swipe.loft ? '#F59E0B' : '#10B981',
  };
}

/**
 * Projects stadium world meters (+x = off, +z = batter) onto the circular 120x120 Field Radar SVG,
 * mirroring horizontal X in 'tv_front' so Off sits on screen-left and Leg sits on screen-right.
 */
export function projectFieldRadarPoint(worldX, worldZ, cameraMode = 'behind') {
  const xSign = cameraMode === 'tv_front' ? -1 : 1;
  const nx = ((Number(worldX) || 0) * xSign) / BOUNDARY_RADIUS_M;
  const nz = (Number(worldZ) || 0) / BOUNDARY_RADIUS_M;
  const rawX = RADAR_CENTER + nx * RADAR_BOUNDARY_R;
  const rawY = RADAR_CENTER + nz * RADAR_BOUNDARY_R;
  return {
    x: Math.max(6, Math.min(RADAR_SIZE - 6, rawX)),
    y: Math.max(6, Math.min(RADAR_SIZE - 6, rawY)),
  };
}

/**
 * Converts a click/tap position on the Field Positioning Radar into an aim angle in [-75, +75],
 * aligned with the active camera orientation ('tv_front' flips screen-left -> Off +deg).
 */
export function computeRadarAimDeg(clientX, clientY, rect, cameraMode = 'behind') {
  if (!rect || rect.width <= 0 || rect.height <= 0) return 0;
  if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return 0;
  const originX = rect.left + rect.width * (RADAR_CENTER / RADAR_SIZE);
  const originY = rect.top + rect.height * (RADAR_BATTER_Y / RADAR_SIZE);
  const dx = clientX - originX;
  const dy = clientY - originY;
  const forward = dy < 0 ? -dy : Math.max(8, Math.abs(dx) * 0.25);
  const rawDeg = (Math.atan2(dx, forward) * 180) / Math.PI;
  const orientedDeg = cameraMode === 'tv_front' ? -rawDeg : rawDeg;
  const rounded = Math.round(Math.max(-75, Math.min(75, orientedDeg)));
  return rounded === 0 ? 0 : rounded;
}

/**
 * Normalizes the active field setting preset into concise radar and scorecard labels.
 */
export function getFieldPresetDisplay(fieldPreset) {
  if (fieldPreset && typeof fieldPreset === 'object') {
    const label = fieldPreset.label || fieldPreset.shortLabel || 'Balanced';
    const shortLabel = fieldPreset.shortLabel || label;
    return { id: fieldPreset.id || 'balanced', label, shortLabel };
  }
  return { id: 'balanced', label: 'Balanced', shortLabel: 'Balanced' };
}

/**
 * Checks whether the current post-shot phase can be fast-skipped by tap, Space, or Enter.
 */
export function canSkipCricketPhase(state) {
  if (!state || state.status !== 'playing') return false;
  if (state.phase === 'ball_result') {
    return (state.phaseTimerSec ?? 0) >= SKIP_BALL_RESULT_MIN_SEC;
  }
  if (state.phase === 'ball_in_play' && state.fielding?.phase === 'throw_flight') {
    return (state.fielding.phaseElapsedSec ?? 0) >= SKIP_THROW_FLIGHT_MIN_SEC;
  }
  return false;
}

/**
 * Groups flat ball tokens into 6-ball over rows for the match summary strip.
 */
export function groupOverHistory(overHistory) {
  if (!Array.isArray(overHistory) || overHistory.length === 0) return [];
  const overs = [];
  for (let i = 0; i < overHistory.length; i += 6) {
    overs.push({
      overNumber: Math.floor(i / 6) + 1,
      balls: overHistory.slice(i, i + 6),
    });
  }
  return overs;
}

/**
 * Builds the share-card headline, AHA highlight, and 3 telemetry stats for a completed innings.
 */
export function buildCricketShareMoment(
  state,
  { isFinalLeagueStage = false, isNewBest = false } = {}
) {
  const runs = Math.max(0, Math.round(Number(state?.runs) || 0));
  const wickets = Math.max(0, Math.round(Number(state?.wickets) || 0));
  const sixes = Math.max(0, Math.round(Number(state?.sixes) || 0));
  const fours = Math.max(0, Math.round(Number(state?.fours) || 0));
  const strikeRate = Number.isFinite(Number(state?.strikeRate))
    ? Number(state.strikeRate).toFixed(1)
    : '0.0';
  const longestSixM = Math.max(0, Math.round(Number(state?.longestSixM) || 0));
  const targetRuns = Math.max(0, Math.round(Number(state?.targetRuns) || 0));
  const teamName = String(state?.playerTeam?.name || '').trim();
  const opponentName = String(state?.opponentTeam?.name || '').trim();
  const stageName = String(state?.leagueStage?.name || '').trim();
  const oversText = String(state?.oversText || '0.0');
  const isStageWon = state?.status === 'stage_won';

  let headline = '';
  if (isStageWon && isFinalLeagueStage) {
    headline = targetRuns > 0 ? `Chased ${targetRuns} in the final` : 'World League Champions';
  } else if (runs >= 200) {
    headline = teamName ? `Double century for ${teamName}` : 'Double century knock';
  } else if (runs >= 100) {
    headline = teamName ? `Century for ${teamName}` : 'Century knock';
  } else if (runs >= 50) {
    headline = teamName ? `Fifty for ${teamName}` : 'Half-century knock';
  } else if (isStageWon) {
    headline = stageName ? `Won ${stageName}` : 'Stage chased down';
  } else if (isNewBest) {
    headline = 'New personal best';
  } else {
    headline = teamName ? `${teamName} innings` : 'Innings complete';
  }

  let highlight = '';
  if (longestSixM >= 95 && sixes > 0) {
    highlight = `${sixes} ${sixes === 1 ? 'six' : 'sixes'}, ${fours} ${fours === 1 ? 'four' : 'fours'} — ${longestSixM}m monster six at SR ${strikeRate}`;
  } else if (sixes > 0 && longestSixM > 0) {
    highlight = `${sixes} ${sixes === 1 ? 'six' : 'sixes'}, ${fours} ${fours === 1 ? 'four' : 'fours'} · ${longestSixM}m longest six (SR ${strikeRate})`;
  } else if (isStageWon && targetRuns > 0) {
    highlight = `Chased ${targetRuns} vs ${opponentName || 'rivals'} at SR ${strikeRate} (${runs}/${wickets})`;
  } else if (fours > 0) {
    highlight = `${fours} ${fours === 1 ? 'four' : 'fours'} in ${runs}/${wickets} at strike rate ${strikeRate}`;
  } else {
    highlight = `${runs}/${wickets} in ${oversText} overs at strike rate ${strikeRate}`;
  }

  const stats = [
    { label: 'Runs', value: `${runs}/${wickets}` },
    { label: 'Strike Rate', value: strikeRate },
    sixes > 0 && longestSixM > 0
      ? { label: 'Longest Six', value: `${longestSixM}m` }
      : { label: '4s / 6s', value: `${fours} / ${sixes}` },
  ];

  return {
    headline: headline.slice(0, 32),
    highlight: highlight.slice(0, 70),
    stats,
  };
}

/**
 * Projects stadium world coordinates (meters, +x = off, +z = batter) onto 2D broadcast canvas,
 * mirroring horizontal X in 'tv_front' so Off aligns to screen-left and Leg to screen-right.
 */
export function projectCricket2D(
  worldX,
  worldZ,
  width = FALLBACK_WIDTH,
  height = FALLBACK_HEIGHT,
  cameraMode = 'behind'
) {
  const cx = width / 2;
  const cy = height / 2;
  const rx = width * 0.44;
  const ry = height * 0.44;
  const xSign = cameraMode === 'tv_front' ? -1 : 1;
  const nx = ((Number(worldX) || 0) * xSign) / BOUNDARY_RADIUS_M;
  const nz = (Number(worldZ) || 0) / BOUNDARY_RADIUS_M;
  return {
    x: cx + nx * rx,
    y: cy + nz * ry,
    rx,
    ry,
  };
}

function getBounceColor2D(length) {
  switch (length) {
    case 'yorker':
      return '#D4A024';
    case 'full':
      return '#2E8B57';
    case 'short':
      return '#C85A32';
    case 'good':
    default:
      return '#C98A2E';
  }
}

/**
 * Renders the playable 2D Canvas broadcast pitch view when WebGL is unavailable.
 */
export function draw2DCricketBroadcast(
  canvas,
  sim,
  isDark = false,
  swipeVisual = null,
  cameraMode = 'behind'
) {
  const ctx = canvas?.getContext?.('2d');
  if (!ctx || !sim) return;

  const w = canvas.width || FALLBACK_WIDTH;
  const h = canvas.height || FALLBACK_HEIGHT;
  const cx = w / 2;
  const cy = h / 2;
  const rx = w * 0.44;
  const ry = h * 0.44;
  const xSign = cameraMode === 'tv_front' ? -1 : 1;

  // Stadium apron / surrounding stands backdrop
  ctx.fillStyle = isDark ? '#111827' : '#E7E2D6';
  ctx.fillRect(0, 0, w, h);

  // Subtle dark-mode corner floodlight glows
  if (isDark && typeof ctx.createRadialGradient === 'function') {
    const corners = [
      [w * 0.08, h * 0.1],
      [w * 0.92, h * 0.1],
      [w * 0.08, h * 0.9],
      [w * 0.92, h * 0.9],
    ];
    for (const [fx, fy] of corners) {
      const grad = ctx.createRadialGradient(fx, fy, 2, fx, fy, 74);
      grad.addColorStop(0, 'rgba(226, 240, 255, 0.28)');
      grad.addColorStop(1, 'rgba(226, 240, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fx, fy, 74, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Outer stadium bowl ring
  ctx.fillStyle = isDark ? '#1E293B' : '#D4CCBC';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx + 14, ry + 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Oval grass outfield base
  ctx.fillStyle = isDark ? '#144226' : '#2D7A43';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx + 4, ry + 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Alternating concentric mowed turf stripes
  const stripeRings = [0.86, 0.68, 0.5, 0.34];
  stripeRings.forEach((factor, idx) => {
    ctx.fillStyle =
      idx % 2 === 0
        ? isDark
          ? 'rgba(34, 102, 58, 0.45)'
          : 'rgba(58, 148, 82, 0.45)'
        : isDark
          ? 'rgba(15, 58, 32, 0.42)'
          : 'rgba(36, 110, 58, 0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * factor, ry * factor, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // White boundary rope
  ctx.strokeStyle = isDark ? 'rgba(241, 245, 249, 0.85)' : 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 30-yard inner fielding circle (dashed)
  const innerFactor = INNER_CIRCLE_RADIUS_M / BOUNDARY_RADIUS_M;
  ctx.save?.();
  ctx.setLineDash?.([5, 4]);
  ctx.strokeStyle = isDark ? 'rgba(226, 232, 240, 0.42)' : 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * innerFactor, ry * innerFactor, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore?.();

  // 22-yard rolled clay turf pitch (slightly widened for crisp broadcast visibility)
  const pitchTop = projectCricket2D(0, BOWLER_STUMPS_Z - 1.4, w, h);
  const pitchBot = projectCricket2D(0, BATTER_STUMPS_Z + 1.4, w, h);
  const pitchW = 24;
  ctx.fillStyle = isDark ? '#9E8C6E' : '#D9C39A';
  ctx.strokeStyle = isDark ? '#786A53' : '#BFA476';
  ctx.lineWidth = 1;
  ctx.fillRect(cx - pitchW / 2, pitchTop.y, pitchW, pitchBot.y - pitchTop.y);
  ctx.strokeRect(cx - pitchW / 2, pitchTop.y, pitchW, pitchBot.y - pitchTop.y);

  // Popping creases
  const bowlerCreaseY = projectCricket2D(0, BOWLER_CREASE_Z, w, h).y;
  const batterCreaseY = projectCricket2D(0, BATTER_CREASE_Z, w, h).y;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - pitchW * 0.46, bowlerCreaseY);
  ctx.lineTo(cx + pitchW * 0.46, bowlerCreaseY);
  ctx.moveTo(cx - pitchW * 0.46, batterCreaseY);
  ctx.lineTo(cx + pitchW * 0.46, batterCreaseY);
  ctx.stroke();

  // Subtle pitch bounce ring + contracting concentric timing ring during flight
  if (sim.delivery?.pitchSpot && (sim.phase === 'ready' || sim.phase === 'runup' || sim.phase === 'flight')) {
    const spot = sim.delivery.pitchSpot;
    const spotPx = projectCricket2D(spot.x * 5, spot.z, w, h, cameraMode);
    const bounceColor = getBounceColor2D(spot.length);
    ctx.strokeStyle = bounceColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(spotPx.x, spotPx.y, 5.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = bounceColor;
    ctx.beginPath();
    ctx.arc(spotPx.x, spotPx.y, 2, 0, Math.PI * 2);
    ctx.fill();

    if (sim.phase === 'flight') {
      const progress = Math.max(0, Math.min(1, Number(sim.delivery.flightProgress) || 0));
      const inSweet = Boolean(sim.delivery.inSweetSpotWindow) || progress >= 0.85;
      const outerR = 5.5 + (1 - progress) * 14;
      ctx.strokeStyle = inSweet ? '#F59E0B' : bounceColor;
      ctx.lineWidth = inSweet ? 2.4 : 1.4;
      ctx.beginPath();
      ctx.arc(spotPx.x, spotPx.y, outerR, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Stumps (both ends; LED Zing crimson flash when bowled)
  const bowlerStumps = projectCricket2D(0, BOWLER_STUMPS_Z, w, h, cameraMode);
  const batterStumps = projectCricket2D(0, BATTER_STUMPS_Z, w, h, cameraMode);
  const isBowled = sim.phase === 'bowled' || Boolean(sim.stumpDebris?.some((d) => d.hit));

  for (const offset of [-4, 0, 4]) {
    ctx.fillStyle = isDark ? '#E7D6B8' : '#F3E5CA';
    ctx.fillRect(bowlerStumps.x + offset - 1, bowlerStumps.y - 2, 2, 4);

    ctx.fillStyle = isBowled ? '#EF4444' : isDark ? '#38BDF8' : '#F3E5CA';
    const scatter = isBowled ? offset * 1.4 : 0;
    ctx.fillRect(batterStumps.x + offset + scatter - 1, batterStumps.y - 2, 2.2, 4.5);
  }

  // Hawk-Eye delivery trail
  if (Array.isArray(sim.hawkEyeDelivery) && sim.hawkEyeDelivery.length > 1) {
    ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.55)' : 'rgba(180, 35, 45, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    sim.hawkEyeDelivery.forEach((pt, idx) => {
      const p = projectCricket2D(pt.x * 5, pt.z, w, h, cameraMode);
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  }

  // Hawk-Eye shot trail
  if (Array.isArray(sim.hawkEyeShot) && sim.hawkEyeShot.length > 1) {
    const isSixTrail = Boolean(sim.lastShot?.isSix || (sim.ball && !sim.ball.hasBouncedInPlay && sim.ball.y > 2.5));
    const isFourTrail = Boolean(sim.lastShot?.isBoundary4);
    ctx.strokeStyle = isSixTrail
      ? '#F59E0B'
      : isFourTrail
        ? '#34D399'
        : isDark
          ? '#60A5FA'
          : '#0EA5E9';
    ctx.lineWidth = isSixTrail ? 3 : 2.2;
    ctx.beginPath();
    sim.hawkEyeShot.forEach((pt, idx) => {
      const p = projectCricket2D(pt.x, pt.z, w, h, cameraMode);
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  }

  // 9 Fielders around oval in opponent team primary color
  const oppPrimary = sim.opponentTeam?.primaryHex || '#1C3B7A';
  const oppAccent = sim.opponentTeam?.accentHex || '#E5B82E';
  const activeFielderId = sim.fielding?.activeFielderId || null;
  for (const f of sim.fielders || []) {
    const fp = projectCricket2D(f.x, f.z, w, h, cameraMode);
    if (f.isChasing || (activeFielderId && f.id === activeFielderId)) {
      ctx.strokeStyle = oppAccent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(fp.x, fp.y, 7.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = oppPrimary;
    ctx.beginPath();
    ctx.arc(fp.x, fp.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Crouched wicketkeeper behind batter stumps
  const keeperPos = sim.keeper
    ? projectCricket2D(sim.keeper.x, sim.keeper.z, w, h, cameraMode)
    : projectCricket2D(0, BATTER_STUMPS_Z + 2.6, w, h, cameraMode);
  const keeperAction = sim.keeper?.action || 'crouch';
  if (
    keeperAction === 'gather' ||
    keeperAction === 'dive_left' ||
    keeperAction === 'dive_right' ||
    keeperAction === 'appeal'
  ) {
    ctx.strokeStyle = oppAccent;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(keeperPos.x, keeperPos.y, 6.8, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = oppPrimary;
  ctx.beginPath();
  ctx.ellipse(keeperPos.x, keeperPos.y, 4.6, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Bowler marker running in
  if (sim.bowler) {
    const bp = projectCricket2D(sim.bowler.x * 4, sim.bowler.z, w, h, cameraMode);
    ctx.fillStyle = oppPrimary;
    ctx.beginPath();
    ctx.arc(bp.x, bp.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = oppAccent;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Batter aim direction indicator + willow bat swing arc at contact crease
  const batOrigin = projectCricket2D(0, BAT_CONTACT_Z, w, h, cameraMode);
  const aimRad = (((sim.aimDirectionDeg || 0) * xSign) * Math.PI) / 180;
  const aimLen = sim.shotLoft ? 42 : 30;
  ctx.strokeStyle = sim.shotLoft
    ? 'rgba(245, 158, 11, 0.72)'
    : isDark
      ? 'rgba(167, 243, 208, 0.62)'
      : 'rgba(21, 128, 61, 0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(batOrigin.x, batOrigin.y);
  ctx.lineTo(
    batOrigin.x + Math.sin(aimRad) * aimLen,
    batOrigin.y - Math.cos(aimRad) * aimLen
  );
  ctx.stroke();

  // Animated willow bat blade arc
  const swingProg = sim.bat?.isSwinging ? sim.bat.swingProgress || 0 : 0;
  const batAngle =
    (((sim.bat?.swingDirectionDeg ?? sim.aimDirectionDeg ?? 0) * xSign) * Math.PI) / 180 +
    (swingProg > 0 ? (swingProg - 0.5) * 1.35 * xSign : 0);
  const bladeLen = 13;
  ctx.strokeStyle = '#E6C792';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(batOrigin.x, batOrigin.y + 2);
  ctx.lineTo(
    batOrigin.x + Math.sin(batAngle) * bladeLen,
    batOrigin.y - Math.cos(batAngle) * bladeLen
  );
  ctx.stroke();

  // Player batter dot
  ctx.fillStyle = sim.playerTeam?.primaryHex || '#1B5FD1';
  ctx.beginPath();
  ctx.arc(batOrigin.x - 4 * xSign, batOrigin.y + 3, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = sim.playerTeam?.accentHex || '#F58220';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Animated stitched leather ball + height-scaled shadow
  if (sim.ball?.visible) {
    const scaleX = sim.phase === 'flight' ? sim.ball.x * 5 : sim.ball.x;
    const bp = projectCricket2D(scaleX, sim.ball.z, w, h, cameraMode);
    const heightPx = Math.min(26, Math.max(0, (sim.ball.y || 0) * 1.4));
    const ballR = Math.min(7, 3.6 + (sim.ball.y || 0) * 0.14);

    // Shadow on grass
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(bp.x + 2, bp.y + 2, ballR * 0.9, ballR * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();

    // Red cherry (Light) or glossy white Kookaburra (Dark)
    ctx.fillStyle = isDark ? '#F8FAFC' : '#9B1C1C';
    ctx.beginPath();
    ctx.arc(bp.x, bp.y - heightPx, ballR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isDark ? '#64748B' : '#F8FAFC';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Active swipe indicator arrow on 2D canvas
  if (swipeVisual && swipeVisual.active) {
    const sRad = ((swipeVisual.directionDeg * xSign) * Math.PI) / 180;
    ctx.strokeStyle = isDark ? '#38BDF8' : '#0F766E';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(batOrigin.x, batOrigin.y);
    ctx.lineTo(batOrigin.x + Math.sin(sRad) * 52, batOrigin.y - Math.cos(sRad) * 52);
    ctx.stroke();
  }
}

function getTokenBadgeClass(token) {
  if (token === '6') {
    return 'bg-emerald-600 text-white border-emerald-600';
  }
  if (token === '4') {
    return 'bg-sky-600 text-white border-sky-600';
  }
  if (token === 'W') {
    return 'bg-rose-600 text-white border-rose-600';
  }
  if (token === '•') {
    return 'bg-paper-surface/90 dark:bg-graphite-surface/90 text-paper-muted dark:text-graphite-muted border-paper-border dark:border-graphite-border';
  }
  return 'bg-paper-card/90 dark:bg-graphite-card/90 text-paper-ink dark:text-graphite-ink border-paper-border dark:border-graphite-border';
}

function CricketWagonWheel({ shotHistory, isDark }) {
  const scoringShots = Array.isArray(shotHistory)
    ? shotHistory.filter((shot) => shot && !shot.isWicket && Number(shot.runs) > 0)
    : [];
  const cx = 80;
  const cy = 80;
  const originY = 84;

  return (
    <div className="flex flex-col items-center gap-1">
      <svg
        data-testid="cricket-wagon-wheel"
        viewBox="0 0 160 160"
        role="img"
        aria-label={`Wagon wheel showing ${scoringShots.length} scoring ${scoringShots.length === 1 ? 'shot' : 'shots'}`}
        className="h-[116px] w-[116px] shrink-0"
      >
        <circle
          cx={cx}
          cy={cy}
          r={72}
          fill={isDark ? 'rgba(21, 128, 61, 0.25)' : 'rgba(21, 128, 61, 0.15)'}
          stroke={isDark ? 'rgba(148, 163, 184, 0.35)' : 'rgba(15, 23, 42, 0.2)'}
          strokeWidth={1}
        />
        <circle
          cx={cx}
          cy={cy}
          r={64}
          fill="none"
          stroke={isDark ? 'rgba(241, 245, 249, 0.65)' : 'rgba(21, 128, 61, 0.55)'}
          strokeWidth={1.5}
        />
        <circle
          cx={cx}
          cy={cy}
          r={27}
          fill="none"
          stroke={isDark ? 'rgba(226, 232, 240, 0.35)' : 'rgba(21, 128, 61, 0.35)'}
          strokeWidth={1}
          strokeDasharray="3 3"
        />
        <rect
          x={cx - 4}
          y={cy - 12}
          width={8}
          height={24}
          rx={2}
          fill={isDark ? '#A69374' : '#D9C39A'}
        />

        {scoringShots.map((shot, idx) => {
          const rad = ((Number(shot.dirDeg) || 0) * Math.PI) / 180;
          const dist = Math.max(10, Math.min(72, Number(shot.distanceM) || 24));
          const rayLen = shot.isSix ? 66 : shot.isBoundary4 ? 63 : (dist / 68) * 56;
          const x2 = cx + Math.sin(rad) * rayLen;
          const y2 = originY - Math.cos(rad) * rayLen;
          const tone = shot.isSix ? 'six' : shot.isBoundary4 ? 'four' : 'runs';
          const stroke = shot.isSix
            ? '#F59E0B'
            : shot.isBoundary4
              ? '#10B981'
              : isDark
                ? '#94A3B8'
                : '#64748B';
          return (
            <g key={idx}>
              <line
                x1={cx}
                y1={originY}
                x2={x2.toFixed(1)}
                y2={y2.toFixed(1)}
                stroke={stroke}
                strokeWidth={shot.isSix ? 2.4 : shot.isBoundary4 ? 2 : 1.4}
                strokeLinecap="round"
                data-testid="cricket-wagon-ray"
                data-tone={tone}
              />
              {(shot.isSix || shot.isBoundary4) && (
                <circle
                  cx={x2.toFixed(1)}
                  cy={y2.toFixed(1)}
                  r={shot.isSix ? 2.5 : 2}
                  fill={stroke}
                />
              )}
            </g>
          );
        })}

        <circle cx={cx} cy={originY} r={2.2} fill={isDark ? '#F8FAFC' : '#0F172A'} />
        <text
          x={cx}
          y={14}
          textAnchor="middle"
          fontSize="8"
          fill={isDark ? '#CBD5E1' : '#475569'}
        >
          Straight
        </text>
        <text
          x={14}
          y={83}
          textAnchor="start"
          fontSize="8"
          fill={isDark ? '#CBD5E1' : '#475569'}
        >
          Leg
        </text>
        <text
          x={146}
          y={83}
          textAnchor="end"
          fontSize="8"
          fill={isDark ? '#CBD5E1' : '#475569'}
        >
          Off
        </text>
      </svg>

      <div className="flex items-center justify-center gap-2.5 text-[10px] font-medium text-paper-muted dark:text-graphite-muted">
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
          <span>6s</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
          <span>4s</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-slate-500 dark:bg-slate-400" aria-hidden="true" />
          <span>1–3s</span>
        </span>
      </div>
    </div>
  );
}

function CricketFieldRadar({ simState, isDark, cameraMode = 'behind', onAimSelect }) {
  const innerCircleR = (INNER_CIRCLE_RADIUS_M / BOUNDARY_RADIUS_M) * RADAR_BOUNDARY_R;
  const pitchTopY = RADAR_CENTER + ((BOWLER_STUMPS_Z - 0.8) / BOUNDARY_RADIUS_M) * RADAR_BOUNDARY_R;
  const pitchBotY = RADAR_CENTER + ((BATTER_STUMPS_Z + 0.8) / BOUNDARY_RADIUS_M) * RADAR_BOUNDARY_R;

  const isTvFront = cameraMode === 'tv_front';
  const xSign = isTvFront ? -1 : 1;
  const aimDeg = Number(simState.aimDirectionDeg) || 0;
  const screenAimRad = ((aimDeg * xSign) * Math.PI) / 180;
  const aimLen = simState.shotLoft ? 48 : 38;
  const aimTipX = RADAR_CENTER + Math.sin(screenAimRad) * aimLen;
  const aimTipY = RADAR_BATTER_Y - Math.cos(screenAimRad) * aimLen;
  const wedgeHalfRad = (12 * Math.PI) / 180;
  const wedgeLeftX = RADAR_CENTER + Math.sin(screenAimRad - wedgeHalfRad) * aimLen;
  const wedgeLeftY = RADAR_BATTER_Y - Math.cos(screenAimRad - wedgeHalfRad) * aimLen;
  const wedgeRightX = RADAR_CENTER + Math.sin(screenAimRad + wedgeHalfRad) * aimLen;
  const wedgeRightY = RADAR_BATTER_Y - Math.cos(screenAimRad + wedgeHalfRad) * aimLen;
  const headAngle = Math.atan2(aimTipY - RADAR_BATTER_Y, aimTipX - RADAR_CENTER);
  const headLen = 5.5;
  const headLeftX = aimTipX - Math.cos(headAngle - 0.5) * headLen;
  const headLeftY = aimTipY - Math.sin(headAngle - 0.5) * headLen;
  const headRightX = aimTipX - Math.cos(headAngle + 0.5) * headLen;
  const headRightY = aimTipY - Math.sin(headAngle + 0.5) * headLen;
  const aimColor = simState.shotLoft ? '#F59E0B' : isDark ? '#52B788' : '#10B981';

  const oppPrimary = simState.opponentTeam?.primaryHex || '#1C3B7A';
  const oppAccent = simState.opponentTeam?.accentHex || '#E5B82E';
  const activeFielderId = simState.fielding?.activeFielderId || null;
  const fielders = Array.isArray(simState.fielders) ? simState.fielders : [];
  const keeperPos = simState.keeper
    ? projectFieldRadarPoint(simState.keeper.x, simState.keeper.z, cameraMode)
    : null;

  const ballPos = simState.ball?.visible
    ? projectFieldRadarPoint(
        simState.phase === 'flight' ? (Number(simState.ball.x) || 0) * 4 : simState.ball.x,
        simState.ball.z,
        cameraMode
      )
    : null;

  const throwLine =
    simState.fielding?.phase === 'throw_flight' &&
    simState.fielding.throwFrom &&
    simState.fielding.throwTo
      ? {
          from: projectFieldRadarPoint(
            simState.fielding.throwFrom.x,
            simState.fielding.throwFrom.z,
            cameraMode
          ),
          to: projectFieldRadarPoint(
            simState.fielding.throwTo.x,
            simState.fielding.throwTo.z,
            cameraMode
          ),
        }
      : null;

  const handleRadarClick = (e) => {
    e.stopPropagation();
    const rect = e.currentTarget?.getBoundingClientRect?.();
    const pt = getPointerCoords(e);
    if (!pt || !rect) return;
    onAimSelect(computeRadarAimDeg(pt.x, pt.y, rect, cameraMode));
  };

  return (
    <svg
      data-testid="cricket-field-radar"
      data-aim={aimDeg}
      data-camera={cameraMode}
      data-preset={simState.fieldPreset?.id || 'balanced'}
      viewBox={`0 0 ${RADAR_SIZE} ${RADAR_SIZE}`}
      role="button"
      tabIndex={0}
      aria-label={`Live field positioning radar showing ${fielders.length} fielders — tap a gap to aim`}
      onClick={handleRadarClick}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          e.stopPropagation();
          onAimSelect(Math.max(-75, Math.min(75, aimDeg - 15 * xSign)));
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          e.stopPropagation();
          onAimSelect(Math.max(-75, Math.min(75, aimDeg + 15 * xSign)));
        } else if (e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onAimSelect(0);
        }
      }}
      className="h-[84px] w-[84px] md:h-[112px] md:w-[112px] shrink-0 cursor-crosshair rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] dark:focus-visible:ring-[#52B788]"
    >
      {/* Stadium apron & emerald oval outfield */}
      <circle
        cx={RADAR_CENTER}
        cy={RADAR_CENTER}
        r={57}
        fill={isDark ? '#18241C' : '#E5EFE8'}
        stroke={isDark ? 'rgba(148, 163, 184, 0.35)' : 'rgba(21, 128, 61, 0.35)'}
        strokeWidth={1.2}
      />
      <circle
        cx={RADAR_CENTER}
        cy={RADAR_CENTER}
        r={54}
        fill={isDark ? '#144226' : '#2D7A43'}
      />
      <circle
        cx={RADAR_CENTER}
        cy={RADAR_CENTER}
        r={37}
        fill={isDark ? 'rgba(34, 102, 58, 0.45)' : 'rgba(58, 148, 82, 0.4)'}
      />

      {/* White boundary rope */}
      <circle
        cx={RADAR_CENTER}
        cy={RADAR_CENTER}
        r={RADAR_BOUNDARY_R}
        fill="none"
        stroke={isDark ? 'rgba(241, 245, 249, 0.85)' : 'rgba(255, 255, 255, 0.92)'}
        strokeWidth={1.4}
      />

      {/* 30-yard inner fielding circle */}
      <circle
        cx={RADAR_CENTER}
        cy={RADAR_CENTER}
        r={innerCircleR}
        fill="none"
        stroke={isDark ? 'rgba(226, 232, 240, 0.45)' : 'rgba(255, 255, 255, 0.6)'}
        strokeWidth={1}
        strokeDasharray="3 2.5"
      />

      {/* 22-yard central clay pitch */}
      <rect
        x={RADAR_CENTER - 2.6}
        y={pitchTopY}
        width={5.2}
        height={pitchBotY - pitchTopY}
        rx={1.5}
        fill={isDark ? '#A69374' : '#DFC79C'}
        stroke={isDark ? '#786A53' : '#BFA476'}
        strokeWidth={0.7}
      />

      {/* Batter aim direction wedge & arrow */}
      <g data-testid="cricket-radar-aim" data-aim={aimDeg}>
        <path
          d={`M ${RADAR_CENTER} ${RADAR_BATTER_Y.toFixed(1)} L ${wedgeLeftX.toFixed(1)} ${wedgeLeftY.toFixed(1)} L ${wedgeRightX.toFixed(1)} ${wedgeRightY.toFixed(1)} Z`}
          fill={aimColor}
          fillOpacity={0.22}
        />
        <line
          x1={RADAR_CENTER}
          y1={RADAR_BATTER_Y.toFixed(1)}
          x2={aimTipX.toFixed(1)}
          y2={aimTipY.toFixed(1)}
          stroke={aimColor}
          strokeWidth={1.8}
          strokeLinecap="round"
        />
        <path
          d={`M ${headLeftX.toFixed(1)} ${headLeftY.toFixed(1)} L ${aimTipX.toFixed(1)} ${aimTipY.toFixed(1)} L ${headRightX.toFixed(1)} ${headRightY.toFixed(1)}`}
          fill="none"
          stroke={aimColor}
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Return throw arc projection during throw_flight */}
      {throwLine && (
        <line
          data-testid="cricket-radar-throw"
          x1={throwLine.from.x.toFixed(1)}
          y1={throwLine.from.y.toFixed(1)}
          x2={throwLine.to.x.toFixed(1)}
          y2={throwLine.to.y.toFixed(1)}
          stroke="#F8FAFC"
          strokeOpacity={0.85}
          strokeWidth={1.3}
          strokeDasharray="2.5 2"
        />
      )}

      {/* All 9 live fielders */}
      {fielders.map((f, idx) => {
        const pos = projectFieldRadarPoint(f.x, f.z, cameraMode);
        const action = f.action || 'ready';
        const isActiveFielder =
          Boolean(f.isChasing) ||
          (activeFielderId !== null && f.id === activeFielderId) ||
          action === 'sprint' ||
          action === 'catch' ||
          action === 'pickup' ||
          action === 'throw';
        const isActionHighlight =
          action === 'catch' || action === 'pickup' || action === 'throw';
        return (
          <g
            key={f.id || idx}
            data-testid={`cricket-radar-fielder-${f.id || idx}`}
            data-action={action}
            data-active={isActiveFielder ? 'true' : 'false'}
          >
            {isActiveFielder && (
              <circle
                cx={pos.x.toFixed(1)}
                cy={pos.y.toFixed(1)}
                r={5.8}
                fill="none"
                stroke={isActionHighlight ? '#F59E0B' : oppAccent}
                strokeWidth={1.5}
              />
            )}
            <circle
              cx={pos.x.toFixed(1)}
              cy={pos.y.toFixed(1)}
              r={3.2}
              fill={oppPrimary}
              stroke="#FFFFFF"
              strokeWidth={1}
            />
          </g>
        );
      })}

      {/* Crouched wicketkeeper behind stumps */}
      {keeperPos && (
        <circle
          data-testid="cricket-radar-keeper"
          cx={keeperPos.x.toFixed(1)}
          cy={keeperPos.y.toFixed(1)}
          r={2.3}
          fill={oppPrimary}
          stroke="#FFFFFF"
          strokeWidth={0.9}
        />
      )}

      {/* Batter marker at crease */}
      <circle
        cx={RADAR_CENTER}
        cy={RADAR_BATTER_Y.toFixed(1)}
        r={3}
        fill={simState.playerTeam?.primaryHex || '#1B5FD1'}
        stroke={simState.playerTeam?.accentHex || '#F58220'}
        strokeWidth={1.2}
      />

      {/* Live ball dot */}
      {ballPos && (
        <circle
          data-testid="cricket-radar-ball"
          cx={ballPos.x.toFixed(1)}
          cy={ballPos.y.toFixed(1)}
          r={2.5}
          fill={isDark ? '#F8FAFC' : '#DC2626'}
          stroke={isDark ? '#0F172A' : '#FFFFFF'}
          strokeWidth={0.9}
        />
      )}

      {/* Compact camera-aligned Off / Leg orientation hints */}
      <text
        data-testid="cricket-radar-left-label"
        x={10}
        y={62.5}
        textAnchor="start"
        fontSize="7.5"
        fill="rgba(255, 255, 255, 0.85)"
      >
        {isTvFront ? 'O' : 'L'}
      </text>
      <text
        data-testid="cricket-radar-right-label"
        x={110}
        y={62.5}
        textAnchor="end"
        fontSize="7.5"
        fill="rgba(255, 255, 255, 0.85)"
      >
        {isTvFront ? 'L' : 'O'}
      </text>
    </svg>
  );
}

export function GameWorldCricketLeaguePage({
  initialMode = 'blitz',
  initialTeamId = 'ind',
  initialStageIndex = 0,
  initialState = null,
  initialCameraMode = 'behind',
  force2DFallback = false,
  forceWebGL = false,
  sceneFactory = null,
} = {}) {
  const auth = useAuth();
  const { isDark } = useTheme();
  const {
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
    resetExitPreference,
  } = useGameFullscreen(false);

  const [webglSupported, setWebglSupported] = useState(() =>
    force2DFallback ? false : forceWebGL ? true : isWebGLAvailable()
  );
  const [simState, setSimState] = useState(
    () =>
      initialState ||
      createCricketMatchState({
        mode: initialMode,
        teamId: initialTeamId,
        stageIndex: initialStageIndex,
        seed: 2026,
      })
  );
  const [hasStarted, setHasStarted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [bestScore, setBestScore] = useState(() => readInitialBestScore());
  const [isNewBest, setIsNewBest] = useState(false);
  const [burstTick, setBurstTick] = useState(0);
  const [burstVariant, setBurstVariant] = useState('win');
  const [shotCallout, setShotCallout] = useState(null);
  const [swipeFeedback, setSwipeFeedback] = useState(null);
  const [swipeTrail, setSwipeTrail] = useState(null);
  const [radarOpen, setRadarOpen] = useState(true);
  const [cameraMode, setCameraMode] = useState(() =>
    initialCameraMode === 'tv_front' ? 'tv_front' : 'behind'
  );

  const webglHostRef = useRef(null);
  const canvas2DRef = useRef(null);
  const sceneRef = useRef(null);
  const simRef = useRef(simState);
  simRef.current = simState;
  const hasStartedRef = useRef(hasStarted);
  hasStartedRef.current = hasStarted;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const setupOpenRef = useRef(setupOpen);
  setupOpenRef.current = setupOpen;
  const isFullscreenRef = useRef(isFullscreen);
  isFullscreenRef.current = isFullscreen;
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const cameraModeRef = useRef(cameraMode);
  cameraModeRef.current = cameraMode;
  const bestScoreRef = useRef(bestScore);
  bestScoreRef.current = bestScore;

  const startedAtRef = useRef(Date.now());
  const runRecordedKeyRef = useRef('');
  const rafRef = useRef(null);
  const lastFrameTsRef = useRef(typeof performance !== 'undefined' ? performance.now() : Date.now());
  const swipeStartRef = useRef(null);
  const swipeVisualRef = useRef(null);
  const swipeFadeTimerRef = useRef(null);
  const shiftHeldLoftRef = useRef(null);

  const clearSwipeState = useCallback(() => {
    if (swipeFadeTimerRef.current !== null) {
      clearTimeout(swipeFadeTimerRef.current);
      swipeFadeTimerRef.current = null;
    }
    swipeStartRef.current = null;
    swipeVisualRef.current = null;
    setSwipeFeedback(null);
    setSwipeTrail(null);
  }, []);

  useEffect(
    () => () => {
      if (swipeFadeTimerRef.current !== null) {
        clearTimeout(swipeFadeTimerRef.current);
        swipeFadeTimerRef.current = null;
      }
    },
    []
  );

  // Mount Three.js 3D stadium scene when WebGL is supported
  useEffect(() => {
    if (!webglSupported || !webglHostRef.current) return undefined;
    try {
      const curr = simRef.current;
      const options = {
        isDark: isDarkRef.current,
        playerTeam: curr.playerTeam,
        opponentTeam: curr.opponentTeam,
        cameraMode: cameraModeRef.current,
      };
      const scene = sceneFactory
        ? sceneFactory(webglHostRef.current, options)
        : new WorldCricketLeague3DScene(webglHostRef.current, options);
      sceneRef.current = scene;
      scene.syncState?.(curr);
      scene.setPaused?.(!isFullscreenRef.current || isPausedRef.current || setupOpenRef.current);
      return () => {
        scene.dispose?.();
        if (sceneRef.current === scene) {
          sceneRef.current = null;
        }
      };
    } catch {
      setWebglSupported(false);
      return undefined;
    }
  }, [sceneFactory, webglSupported]);

  // Sync theme to 3D scene and 2D fallback
  useEffect(() => {
    sceneRef.current?.setTheme?.(isDark);
    if (!webglSupported && canvas2DRef.current) {
      draw2DCricketBroadcast(
        canvas2DRef.current,
        simRef.current,
        isDark,
        swipeVisualRef.current,
        cameraModeRef.current
      );
    }
  }, [isDark, webglSupported]);

  // Sync camera perspective to 3D scene and 2D fallback
  useEffect(() => {
    sceneRef.current?.setCameraMode?.(cameraMode);
    if (!webglSupported && canvas2DRef.current) {
      draw2DCricketBroadcast(
        canvas2DRef.current,
        simRef.current,
        isDarkRef.current,
        swipeVisualRef.current,
        cameraMode
      );
    }
  }, [cameraMode, webglSupported]);

  // Sync teams to 3D scene when player or opponent changes
  useEffect(() => {
    sceneRef.current?.setTeams?.({
      playerTeam: simState.playerTeam,
      opponentTeam: simState.opponentTeam,
    });
  }, [simState.playerTeam, simState.opponentTeam]);

  // Sync pause & resize when fullscreen / pause / setup drawer changes
  useEffect(() => {
    const pausedScene = !isFullscreen || isPaused || setupOpen;
    sceneRef.current?.setPaused?.(pausedScene);
    if (isFullscreen) {
      sceneRef.current?.resize?.();
    }
    if (!webglSupported && canvas2DRef.current) {
      draw2DCricketBroadcast(
        canvas2DRef.current,
        simRef.current,
        isDark,
        swipeVisualRef.current,
        cameraModeRef.current
      );
    }
  }, [isDark, isFullscreen, isPaused, setupOpen, webglSupported]);

  const recordOutcomeIfNeeded = useCallback((endedState, outcomeKind) => {
    const key = `${endedState.mode}:${endedState.stageIndex}:${endedState.ballsBowled}:${endedState.score}:${outcomeKind}`;
    if (runRecordedKeyRef.current === key) return;
    runRecordedKeyRef.current = key;

    const finalScore = Math.max(0, Math.round(Number(endedState.score) || 0));
    const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    const beatLocal = finalScore > 0 && finalScore > bestScoreRef.current;

    if (beatLocal) {
      bestScoreRef.current = finalScore;
      setBestScore(finalScore);
      persistBestScore(finalScore);
    }

    const isStageWin = outcomeKind === 'stage_won';
    const xpEarned = isStageWin ? 25 : finalScore > 0 ? 15 : 5;

    const rec = recordGameResult({
      gameId: 'world-cricket-league',
      score: finalScore,
      label: `${finalScore} runs`,
      xpEarned,
    });

    const wonNewBest = Boolean(rec?.isNewBest || beatLocal);
    if (wonNewBest) {
      const nextBest = Math.max(bestScoreRef.current, finalScore);
      bestScoreRef.current = nextBest;
      setBestScore(nextBest);
      persistBestScore(nextBest);
      setIsNewBest(true);
    }

    if (isStageWin) {
      setBurstVariant('win');
      setBurstTick((t) => t + 1);
      if (!rec?.leveledUp) {
        trackLevelUp({
          level: endedState.stageIndex + 2,
          xp: rec?.profile?.xp || 0,
          gameId: 'world-cricket-league',
          dailyStreak: rec?.profile?.dailyStreak || 0,
        });
      }
    } else if (wonNewBest) {
      setBurstVariant('milestone');
      setBurstTick((t) => t + 1);
    }

    unlockActionAds({
      trigger: isStageWin ? 'world_cricket_stage_won' : 'world_cricket_innings_over',
    });
    requestInterRunBreak();

    trackGameCompleted({
      gameId: 'world-cricket-league',
      mode: endedState.mode,
      score: finalScore,
      durationSec,
      moves: endedState.ballsBowled,
      level: endedState.mode === 'league' ? endedState.stageIndex + 1 : endedState.endlessTier,
      won: isStageWin || (endedState.mode !== 'league' && endedState.runs >= 20),
      isNewBest: wonNewBest,
      extra: {
        runs: endedState.runs,
        wickets: endedState.wickets,
        sixes: endedState.sixes,
        fours: endedState.fours,
        strike_rate: endedState.strikeRate,
        longest_shot_m: endedState.highestShotM,
        longest_six_m: endedState.longestSixM || 0,
        team: endedState.playerTeam?.id || 'ind',
      },
    });
  }, []);

  const resetMatch = useCallback(
    ({
      mode = simRef.current.mode,
      teamId = simRef.current.playerTeam?.id || 'ind',
      stageIndex = 0,
      restart = false,
      trackStart = false,
    } = {}) => {
      const fresh = createCricketMatchState({
        mode,
        teamId,
        stageIndex,
        seed: nextMatchSeed(),
      });
      simRef.current = fresh;
      setSimState(fresh);
      setIsNewBest(false);
      setShotCallout(null);
      clearSwipeState();
      shiftHeldLoftRef.current = null;
      runRecordedKeyRef.current = '';
      startedAtRef.current = Date.now();
      lastFrameTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
      sceneRef.current?.setTeams?.({
        playerTeam: fresh.playerTeam,
        opponentTeam: fresh.opponentTeam,
      });
      sceneRef.current?.syncState?.(fresh);
      if (trackStart) {
        trackGameStarted({
          gameId: 'world-cricket-league',
          mode: fresh.mode,
          restart,
        });
      }
      return fresh;
    },
    [clearSwipeState]
  );

  const handleStartFullscreen = useCallback(() => {
    const firstStart = !hasStartedRef.current;
    playClickSound();
    setHasStarted(true);
    setIsPaused(false);
    setSetupOpen(false);
    startedAtRef.current = Date.now();
    lastFrameTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (firstStart) {
      trackGameStarted({
        gameId: 'world-cricket-league',
        mode: simRef.current.mode,
        restart: false,
      });
    }
    enterFullscreen();
  }, [enterFullscreen]);

  const handleExitFullscreen = useCallback(() => {
    if (hasStartedRef.current && simRef.current.status === 'playing') {
      setIsPaused(true);
    }
    setSetupOpen(false);
    clearSwipeState();
    shiftHeldLoftRef.current = null;
    exitFullscreen();
  }, [clearSwipeState, exitFullscreen]);

  const handleResumeFullscreen = useCallback(() => {
    playClickSound();
    setHasStarted(true);
    setIsPaused(false);
    setSetupOpen(false);
    lastFrameTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    enterFullscreen();
  }, [enterFullscreen]);

  const handleEndGame = useCallback(() => {
    playClickSound();
    resetMatch({
      mode: simRef.current.mode,
      teamId: simRef.current.playerTeam?.id || 'ind',
      stageIndex: 0,
      restart: false,
      trackStart: false,
    });
    setHasStarted(false);
    setIsPaused(false);
    setSetupOpen(false);
    exitFullscreen();
  }, [exitFullscreen, resetMatch]);

  const handleRestartMatch = useCallback(() => {
    playClickSound();
    resetExitPreference();
    setHasStarted(true);
    setIsPaused(false);
    setSetupOpen(false);
    resetMatch({
      mode: simRef.current.mode,
      teamId: simRef.current.playerTeam?.id || 'ind',
      stageIndex: 0,
      restart: true,
      trackStart: true,
    });
    enterFullscreen();
  }, [enterFullscreen, resetExitPreference, resetMatch]);

  const handleNextLeagueStage = useCallback(() => {
    playClickSound();
    resetExitPreference();
    const advanced = advanceLeagueStage(simRef.current);
    simRef.current = advanced;
    setSimState(advanced);
    setIsNewBest(false);
    setShotCallout(null);
    setSetupOpen(false);
    setHasStarted(true);
    setIsPaused(false);
    runRecordedKeyRef.current = '';
    startedAtRef.current = Date.now();
    lastFrameTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    sceneRef.current?.setTeams?.({
      playerTeam: advanced.playerTeam,
      opponentTeam: advanced.opponentTeam,
    });
    sceneRef.current?.syncState?.(advanced);
    enterFullscreen();
    trackGameStarted({
      gameId: 'world-cricket-league',
      mode: advanced.mode,
      restart: false,
    });
  }, [enterFullscreen, resetExitPreference]);

  const handleSelectMode = useCallback(
    (nextMode) => {
      playClickSound();
      setHasStarted(true);
      setIsPaused(false);
      setSetupOpen(false);
      resetMatch({
        mode: nextMode,
        teamId: simRef.current.playerTeam?.id || 'ind',
        stageIndex: 0,
        restart: true,
        trackStart: true,
      });
    },
    [resetMatch]
  );

  const handleSelectTeam = useCallback(
    (nextTeamId) => {
      playClickSound();
      setHasStarted(true);
      setIsPaused(false);
      setSetupOpen(false);
      resetMatch({
        mode: simRef.current.mode,
        teamId: nextTeamId,
        stageIndex: 0,
        restart: true,
        trackStart: true,
      });
    },
    [resetMatch]
  );

  const handleToggleSetup = useCallback(() => {
    playClickSound();
    setSetupOpen((prev) => !prev);
  }, []);

  const handleToggleRadar = useCallback(() => {
    playClickSound();
    setRadarOpen((prev) => !prev);
  }, []);

  const handleToggleCamera = useCallback(() => {
    playClickSound();
    setCameraMode((prev) => (prev === 'tv_front' ? 'behind' : 'tv_front'));
  }, []);

  const handleRadarAimSelect = useCallback((directionDeg) => {
    if (!isFullscreenRef.current || isPausedRef.current || setupOpenRef.current) return;
    const curr = simRef.current;
    if (curr.status !== 'playing') return;
    const aimed = setAimDirection(curr, directionDeg);
    simRef.current = aimed;
    setSimState(aimed);
    sceneRef.current?.syncState?.(aimed);
  }, []);

  const applyShotSwing = useCallback((directionDeg, loftOverride) => {
    if (!isFullscreenRef.current || isPausedRef.current || setupOpenRef.current) return;
    const curr = simRef.current;
    if (curr.status !== 'playing') return;

    const loft = loftOverride !== undefined ? Boolean(loftOverride) : curr.shotLoft;
    const next = triggerBatSwing(curr, {
      directionDeg,
      loft,
      timestamp: Date.now(),
    });
    simRef.current = next;
    setSimState(next);
    sceneRef.current?.syncState?.(next);
  }, []);

  const handleToggleLoft = useCallback((forcedValue) => {
    if (!isFullscreenRef.current || isPausedRef.current) return;
    const curr = simRef.current;
    const nextLoft = typeof forcedValue === 'boolean' ? forcedValue : !curr.shotLoft;
    const next = setShotMode(curr, nextLoft);
    simRef.current = next;
    setSimState(next);
    sceneRef.current?.syncState?.(next);
  }, []);

  const handleSkipBallResult = useCallback(() => {
    if (!isFullscreenRef.current || isPausedRef.current || setupOpenRef.current) return false;
    const curr = simRef.current;
    if (!canSkipCricketPhase(curr)) return false;

    const { state: next, events } = skipBallResult(curr);
    if (!next || next === curr) return false;

    simRef.current = next;
    setSimState(next);
    setShotCallout(null);
    if (events?.length > 0) {
      playCricketEventAudio(events);
    }
    if (next.status === 'stage_won') {
      recordOutcomeIfNeeded(next, 'stage_won');
    } else if (next.status === 'innings_over') {
      recordOutcomeIfNeeded(next, 'innings_over');
    }
    sceneRef.current?.syncState?.(next, events);
    return true;
  }, [recordOutcomeIfNeeded]);

  // Main 60fps simulation loop
  useEffect(() => {
    lastFrameTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let active = true;

    const tick = (nowTs) => {
      if (!active) return;
      const now = typeof nowTs === 'number' ? nowTs : Date.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTsRef.current) / 1000));
      lastFrameTsRef.current = now;

      const curr = simRef.current;
      if (
        curr.status === 'playing' &&
        isFullscreenRef.current &&
        !isPausedRef.current &&
        !setupOpenRef.current
      ) {
        const prevPhase = curr.phase;
        const { state: nextState, events } = stepCricketSimulation(curr, dt);
        simRef.current = nextState;

        if (events.length > 0) {
          playCricketEventAudio(events);

          let milestoneHit = null;
          for (const ev of events) {
            if (ev.type === 'bat_sweet' || ev.type === 'bat_edge') {
              const label =
                ev.timingGrade === 'perfect'
                  ? 'Perfect'
                  : ev.timingGrade === 'good'
                    ? 'Good'
                    : ev.type === 'bat_edge'
                      ? 'Edge'
                      : '';
              const parts = [ev.shotName || 'Shot'];
              if (ev.exitSpeedKmh) parts.push(`${ev.exitSpeedKmh} km/h`);
              if (label) parts.push(label);
              setShotCallout({
                tone: ev.type === 'bat_sweet' ? 'runs' : 'dot',
                headline: parts.join(' · '),
              });
            } else if (ev.type === 'bat_miss') {
              const missHeadline =
                typeof ev.timingDeltaMs === 'number'
                  ? ev.timingDeltaMs < 0
                    ? 'Early swing · Missed'
                    : 'Late swing · Missed'
                  : 'Play and Miss';
              setShotCallout({ tone: 'dot', headline: missHeadline });
            } else if (ev.type === 'bouncer_duck') {
              setShotCallout({ tone: 'dot', headline: 'Ducked Bouncer' });
            } else if (ev.type === 'boundary_6') {
              setBurstVariant('combo');
              setBurstTick((t) => t + 1);
            } else if (ev.type === 'milestone') {
              milestoneHit = ev.milestone;
              setBurstVariant('milestone');
              setBurstTick((t) => t + 1);
            }
          }

          if (nextState.lastShot && (nextState.phase === 'ball_result' || nextState.phase === 'bowled' || nextState.phase === 'lbw')) {
            const isDuckedBouncer =
              nextState.bat?.reflexPose === 'bouncer_duck' || Boolean(nextState.delivery?.bouncerDucked);
            const calloutShot =
              isDuckedBouncer && !nextState.lastShot.isWicket && nextState.lastShot.runs === 0
                ? { ...nextState.lastShot, shotName: 'Ducked Bouncer' }
                : nextState.lastShot;
            const formatted = formatShotCallout(calloutShot, milestoneHit);
            if (formatted) {
              setShotCallout({
                ...formatted,
                milestone: milestoneHit,
              });
            }
          } else if (milestoneHit) {
            setShotCallout(formatShotCallout(null, milestoneHit));
          }
        }

        if (prevPhase !== 'runup' && nextState.phase === 'runup') {
          setShotCallout(null);
        }

        if (nextState.score > bestScoreRef.current) {
          bestScoreRef.current = nextState.score;
          setBestScore(nextState.score);
          persistBestScore(nextState.score);
        }

        if (nextState.status === 'stage_won') {
          recordOutcomeIfNeeded(nextState, 'stage_won');
        } else if (nextState.status === 'innings_over') {
          recordOutcomeIfNeeded(nextState, 'innings_over');
        }

        setSimState(nextState);
        sceneRef.current?.syncState?.(nextState, events);
      }

      if (!webglSupported && canvas2DRef.current) {
        draw2DCricketBroadcast(
          canvas2DRef.current,
          simRef.current,
          isDarkRef.current,
          swipeVisualRef.current,
          cameraModeRef.current
        );
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    if (!webglSupported && canvas2DRef.current) {
      draw2DCricketBroadcast(
        canvas2DRef.current,
        simRef.current,
        isDark,
        swipeVisualRef.current,
        cameraModeRef.current
      );
    }
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      active = false;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isDark, recordOutcomeIfNeeded, webglSupported]);

  // Desktop keyboard batting controls (ignored outside fullscreen or when paused/setup open)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.defaultPrevented) return;
      if (!isFullscreenRef.current || isPausedRef.current || setupOpenRef.current) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('[role="dialog"], dialog[open]')) return;

      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        applyShotSwing(getScreenDirectionDeg('left', cameraModeRef.current));
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        applyShotSwing(0);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        applyShotSwing(getScreenDirectionDeg('right', cameraModeRef.current));
      } else if (e.key === 'Enter') {
        if (tag === 'BUTTON' || tag === 'A') return;
        e.preventDefault();
        if (!handleSkipBallResult()) {
          applyShotSwing(0);
        }
      } else if (e.key === ' ' || e.code === 'Space') {
        if (tag === 'BUTTON' || tag === 'A') return;
        e.preventDefault();
        if (!handleSkipBallResult()) {
          shiftHeldLoftRef.current = null;
          handleToggleLoft();
        }
      } else if (e.key === 'Shift' && !e.repeat) {
        if (shiftHeldLoftRef.current === null) {
          shiftHeldLoftRef.current = simRef.current.shotLoft;
          if (!simRef.current.shotLoft) {
            handleToggleLoft(true);
          }
        }
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleRestartMatch();
      }
    };

    const onKeyUp = (e) => {
      if (e.key === 'Shift' && shiftHeldLoftRef.current !== null) {
        const restoreLoft = shiftHeldLoftRef.current;
        shiftHeldLoftRef.current = null;
        if (isFullscreenRef.current && simRef.current.shotLoft !== restoreLoft) {
          handleToggleLoft(restoreLoft);
        }
      }
    };

    const onBlur = () => {
      clearSwipeState();
      shiftHeldLoftRef.current = null;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [applyShotSwing, clearSwipeState, handleRestartMatch, handleSkipBallResult, handleToggleLoft]);

  // Direct canvas directional swipe (mobile touch & desktop mouse drag)
  const handleStagePointerDown = (e) => {
    if (!isFullscreenRef.current || isPausedRef.current || setupOpenRef.current) return;
    if (simRef.current.status !== 'playing') return;
    const pt = getPointerCoords(e);
    if (!pt) return;
    if (swipeFadeTimerRef.current !== null) {
      clearTimeout(swipeFadeTimerRef.current);
      swipeFadeTimerRef.current = null;
    }
    const rect = e.currentTarget?.getBoundingClientRect?.();
    const stageW = rect?.width > 0 ? rect.width : FALLBACK_WIDTH;
    const stageH = rect?.height > 0 ? rect.height : FALLBACK_HEIGHT;
    const startX = rect?.width > 0 ? pt.x - rect.left : pt.x;
    const startY = rect?.height > 0 ? pt.y - rect.top : pt.y;
    swipeStartRef.current = {
      x: pt.x,
      y: pt.y,
      startX,
      startY,
      stageW,
      stageH,
      startedPhase: simRef.current.phase,
      swung: false,
      dragged: false,
      directionDeg: simRef.current.aimDirectionDeg || 0,
    };
  };

  const handleStagePointerMove = (e) => {
    const start = swipeStartRef.current;
    if (!start || !isFullscreenRef.current || isPausedRef.current || setupOpenRef.current) return;
    const pt = getPointerCoords(e);
    if (!pt) return;
    const dx = pt.x - start.x;
    const dy = pt.y - start.y;
    const dist = Math.hypot(dx, dy);
    if (!Number.isFinite(dist) || dist < 10) return;

    const dirDeg = computeSwipeDirectionDeg(dx, dy, cameraModeRef.current);
    start.directionDeg = dirDeg;
    start.dragged = true;
    const curr = simRef.current;
    const visual = { active: true, directionDeg: dirDeg };
    swipeVisualRef.current = visual;
    setSwipeFeedback(visual);
    setSwipeTrail({
      active: true,
      fading: false,
      directionDeg: dirDeg,
      cameraMode: cameraModeRef.current,
      startX: start.startX,
      startY: start.startY,
      stageW: start.stageW,
      stageH: start.stageH,
      dist,
      loft: curr.shotLoft,
    });

    const canFlickSwing =
      !start.swung &&
      ((curr.phase === 'flight' &&
        !curr.bat.hasSwungThisBall &&
        dist >= SWIPE_TRIGGER_PX &&
        (start.startedPhase === 'flight' || dist >= SWIPE_PREAIM_MAX_PX)) ||
        ((curr.phase === 'ready' || curr.phase === 'runup') && dist >= SWIPE_PREAIM_MAX_PX));

    if (canFlickSwing) {
      start.swung = true;
      applyShotSwing(dirDeg);
    } else if (!start.swung) {
      const aimed = setAimDirection(curr, dirDeg);
      simRef.current = aimed;
      setSimState(aimed);
      sceneRef.current?.syncState?.(aimed);
    }
  };

  const handleStagePointerUp = (e) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    swipeVisualRef.current = null;
    setSwipeFeedback(null);

    if (start?.dragged) {
      setSwipeTrail((prev) => (prev ? { ...prev, fading: true } : null));
      swipeFadeTimerRef.current = setTimeout(() => {
        swipeFadeTimerRef.current = null;
        setSwipeTrail(null);
      }, SWIPE_TRAIL_FADE_MS);
    } else {
      setSwipeTrail(null);
    }

    if (!start || !isFullscreenRef.current || isPausedRef.current || setupOpenRef.current) return;
    const curr = simRef.current;
    if (start.swung || curr.status !== 'playing') return;

    const pt = getPointerCoords(e);
    const dx = (pt ? pt.x : start.x) - start.x;
    const dy = (pt ? pt.y : start.y) - start.y;
    const dist = Math.hypot(dx, dy);

    // Tap during ball_result (>= 450ms) or late throw_flight (>= 350ms) advances cleanly
    if (canSkipCricketPhase(curr) && (!Number.isFinite(dist) || dist < SWIPE_RELEASE_MIN_PX)) {
      handleSkipBallResult();
      return;
    }

    if (curr.phase === 'flight' && !curr.bat.hasSwungThisBall) {
      if (start.startedPhase === 'flight') {
        if (Number.isFinite(dist) && dist >= SWIPE_RELEASE_MIN_PX) {
          applyShotSwing(computeSwipeDirectionDeg(dx, dy, cameraModeRef.current));
        } else {
          applyShotSwing(curr.aimDirectionDeg || 0);
        }
      } else if (Number.isFinite(dist) && dist >= SWIPE_PREAIM_MAX_PX) {
        applyShotSwing(computeSwipeDirectionDeg(dx, dy, cameraModeRef.current));
      } else if (Number.isFinite(dist) && dist >= 10) {
        const aimed = setAimDirection(curr, computeSwipeDirectionDeg(dx, dy, cameraModeRef.current));
        simRef.current = aimed;
        setSimState(aimed);
        sceneRef.current?.syncState?.(aimed);
      }
      return;
    }

    // Pre-release ready/runup: quick tap triggers a non-locking shadow swing; short drag pre-aims smoothly
    if (curr.phase === 'ready' || curr.phase === 'runup') {
      if (!Number.isFinite(dist) || dist < 10) {
        applyShotSwing(curr.aimDirectionDeg || 0);
      } else {
        const aimed = setAimDirection(curr, computeSwipeDirectionDeg(dx, dy, cameraModeRef.current));
        simRef.current = aimed;
        setSimState(aimed);
        sceneRef.current?.syncState?.(aimed);
      }
    }
  };

  const handleStagePointerCancel = () => {
    clearSwipeState();
  };

  const modeCfg = getCricketMode(simState.mode);
  const currentOverSlots = useMemo(() => {
    const tokens = Array.isArray(simState.currentOver) ? simState.currentOver.slice(-6) : [];
    return Array.from({ length: 6 }, (_, i) => tokens[i] ?? null);
  }, [simState.currentOver]);

  const isFinalLeagueStage =
    simState.mode === 'league' && simState.stageIndex >= WCL_LEAGUE_STAGES.length - 1;
  const isMatchEnded = simState.status === 'innings_over' || simState.status === 'stage_won';
  const compactTargetLabel =
    simState.targetRuns !== null
      ? `Need ${simState.runsNeeded} (${simState.ballsRemaining}b)`
      : null;
  const fieldPresetDisplay = getFieldPresetDisplay(simState.fieldPreset);

  const calloutClass =
    shotCallout?.tone === 'six'
      ? 'border-amber-400/90 bg-amber-500/95 text-slate-950 ring-1 ring-amber-300/60 shadow-lg px-4 py-1.5 text-xs sm:text-sm font-semibold'
      : shotCallout?.tone === 'four'
        ? 'border-emerald-400/80 bg-emerald-600/95 text-white ring-1 ring-emerald-300/50 shadow-lg px-4 py-1.5 text-xs sm:text-sm font-semibold'
        : shotCallout?.tone === 'wicket'
          ? 'border-rose-400/80 bg-rose-600/95 text-white ring-1 ring-rose-300/50 shadow-lg px-4 py-1.5 text-xs sm:text-sm font-semibold'
          : shotCallout?.tone === 'milestone'
            ? 'border-amber-500/70 bg-paper-card/95 dark:bg-graphite-card/95 text-amber-700 dark:text-amber-300 shadow-lg px-4 py-1.5 text-xs font-semibold'
            : 'border-paper-border/85 dark:border-graphite-border/85 bg-paper-card/90 dark:bg-graphite-card/90 text-paper-ink dark:text-graphite-ink shadow-md px-3.5 py-1 text-xs font-medium';

  const isBallReleased =
    simState.phase === 'flight' ||
    simState.phase === 'ball_in_play' ||
    simState.phase === 'ball_result' ||
    simState.phase === 'bowled' ||
    simState.phase === 'lbw';
  const pitchLengthBadge = isBallReleased
    ? formatPitchLengthBadge(simState.delivery?.pitchSpot?.length)
    : null;
  const canSkipBallResult = canSkipCricketPhase(simState);
  const swipeTrailGeo = useMemo(() => buildSwipeTrailGeometry(swipeTrail), [swipeTrail]);
  const summaryOvers = useMemo(() => groupOverHistory(simState.overHistory), [simState.overHistory]);
  const hasSixes = simState.sixes > 0;
  const longestLabel = hasSixes ? 'Longest Six' : 'Longest Shot';
  const longestValueM = hasSixes
    ? simState.longestSixM || simState.highestShotM || 0
    : simState.highestShotM || 0;
  const cricketShareMoment = useMemo(
    () =>
      buildCricketShareMoment(simState, {
        isFinalLeagueStage,
        isNewBest,
      }),
    [simState, isFinalLeagueStage, isNewBest]
  );
  const isTvFront = cameraMode === 'tv_front';
  const leftPad = isTvFront
    ? { testId: 'cricket-btn-off', label: 'Off', ariaLabel: 'Swing off side', deg: 48 }
    : { testId: 'cricket-btn-leg', label: 'Leg', ariaLabel: 'Swing leg side', deg: -48 };
  const rightPad = isTvFront
    ? { testId: 'cricket-btn-leg', label: 'Leg', ariaLabel: 'Swing leg side', deg: -48 }
    : { testId: 'cricket-btn-off', label: 'Off', ariaLabel: 'Swing off side', deg: 48 };

  return (
    <AppShell
      routeKey="game-world-cricket-league"
      contentGroup="study_break_world_cricket_league"
      gameId="world-cricket-league"
      auth={auth}
      showVaultRail={false}
      localSessionStats={{
        score: Math.max(bestScore, simState.score),
        streak: simState.bestBoundaryStreak || simState.streakBoundaries,
      }}
    >
      <div className="space-y-4">
        <section className="relative overflow-hidden rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-3 sm:p-5 space-y-4">
          <CelebrationBurst trigger={burstTick} variant={burstVariant} />

          {/* Clean Editorial Header (zero outside-stage action buttons) */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-paper-border dark:border-graphite-border">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#15803D]/15 text-[#15803D] dark:text-[#52B788]">
                <Trophy className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h1 className="font-display text-lg sm:text-xl font-medium tracking-tight text-balance text-paper-ink dark:text-graphite-ink">
                  World Cricket League
                </h1>
                <p
                  data-testid="cricket-matchup-subtitle"
                  className="text-xs text-pretty text-paper-muted dark:text-graphite-muted"
                >
                  {modeCfg.label} · {simState.playerTeam.code} vs {simState.opponentTeam.code} — face express pace, swing, and spin
                </p>
              </div>
            </div>

            <div
              data-testid="cricket-best-hud"
              className="inline-flex self-start sm:self-auto min-h-[34px] items-center gap-1.5 rounded-xl border border-[#15803D]/35 bg-[#15803D]/10 px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-[#15803D] dark:text-[#52B788]"
            >
              <Award className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Best {bestScore > 0 ? `${bestScore} runs` : '—'}</span>
            </div>
          </div>

          {/* 4-Tile Scoreboard Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 sm:py-2">
              <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                Runs
              </div>
              <div
                data-testid="cricket-runs-hud"
                className="font-mono text-sm font-medium tabular-nums text-paper-ink dark:text-graphite-ink"
              >
                {simState.runs}/{simState.wickets}
              </div>
            </div>

            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 sm:py-2">
              <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                Overs
              </div>
              <div
                data-testid="cricket-overs-hud"
                className="font-mono text-sm font-medium tabular-nums text-paper-ink dark:text-graphite-ink"
              >
                {simState.maxBalls
                  ? `${simState.oversText} / ${simState.maxBalls / 6}.0`
                  : simState.oversText}
              </div>
            </div>

            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 sm:py-2">
              <div className="flex items-center gap-1 text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                <Gauge className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Strike Rate</span>
              </div>
              <div
                data-testid="cricket-sr-hud"
                className="font-mono text-sm font-medium tabular-nums text-paper-ink dark:text-graphite-ink"
              >
                {simState.strikeRate.toFixed(1)}
              </div>
            </div>

            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 sm:py-2">
              <div className="flex items-center gap-1 text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                <Flame className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <span>4s / 6s</span>
              </div>
              <div
                data-testid="cricket-boundaries-hud"
                className="font-mono text-sm font-medium tabular-nums text-paper-ink dark:text-graphite-ink"
              >
                {simState.fours} / {simState.sixes}
              </div>
            </div>
          </div>

          {/* Fullscreen-Only Cricket Arena */}
          <GamePlayArena
            active={isFullscreen}
            requireFullscreen={true}
            paused={isPaused && simState.status === 'playing'}
            ended={isMatchEnded}
            overlayControls={true}
            musicMood="arcade"
            musicPlaying={isFullscreen && !isPaused && !setupOpen && simState.status === 'playing'}
            title="World Cricket League"
            metrics={[]}
            headerActions={
              <button
                type="button"
                data-testid="cricket-setup-btn"
                aria-expanded={setupOpen}
                aria-label="Open match mode and team selector"
                onClick={handleToggleSetup}
                className="sb-touch-hit shrink-0 inline-flex h-8 items-center gap-1 md:gap-1.5 whitespace-nowrap rounded-full md:rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/80 dark:bg-graphite-card/80 md:bg-paper-card md:dark:bg-graphite-card backdrop-blur-md shadow-sm md:backdrop-blur-none md:shadow-none px-2 md:px-2.5 text-xs font-medium text-paper-ink dark:text-graphite-ink hover:opacity-90"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="font-mono text-[11px] tabular-nums">
                  {simState.playerTeam.code} · {modeCfg.shortLabel}
                </span>
              </button>
            }
            onStartFullscreen={handleStartFullscreen}
            onResume={handleResumeFullscreen}
            onEndGame={handleEndGame}
            onExit={handleExitFullscreen}
            stageClassName={isFullscreen ? 'w-full h-full' : ''}
            controls={
              <div className="flex flex-col items-center gap-1.5 w-full">
                {/* Authentic TV-Broadcast Bottom Scorecard (2-row compact ticker on < md, single sleek bar on md+) */}
                {isFullscreen && (
                  <div
                    data-testid="cricket-bottom-scorecard"
                    role="region"
                    aria-label="Live cricket broadcast scorecard"
                    className="pointer-events-auto mx-auto flex w-full max-w-[760px] flex-col gap-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card/95 dark:bg-graphite-card/95 backdrop-blur-md shadow-md px-2 py-1.5 md:flex-row md:items-center md:justify-between md:gap-2 md:px-2.5 md:py-1.5 text-paper-ink dark:text-graphite-ink"
                  >
                    {/* Row A on mobile / Left + Center on desktop: Score Block + 6-Ball Over Strip */}
                    <div className="flex items-center justify-between gap-2 md:contents">
                      <div
                        data-testid="cricket-score-block"
                        className="flex min-w-0 items-center gap-1.5 shrink-0"
                      >
                        <span
                          data-testid="cricket-team-accent"
                          className="h-4 w-1 shrink-0 rounded-full"
                          style={{ backgroundColor: simState.playerTeam.primaryHex }}
                          aria-hidden="true"
                        />
                        <span className="font-mono text-xs font-semibold text-paper-ink dark:text-graphite-ink">
                          {simState.playerTeam.code}
                        </span>
                        <span
                          data-testid="cricket-live-score"
                          className="font-mono text-xs md:text-sm font-semibold tabular-nums text-paper-ink dark:text-graphite-ink"
                        >
                          {simState.runs}/{simState.wickets}
                        </span>
                        <span
                          className="text-[11px] text-paper-muted dark:text-graphite-muted"
                          aria-hidden="true"
                        >
                          ·
                        </span>
                        <span
                          data-testid="cricket-live-overs"
                          className="font-mono text-[11px] font-medium tabular-nums text-paper-muted dark:text-graphite-muted whitespace-nowrap"
                        >
                          {simState.maxBalls
                            ? `${simState.oversText}/${simState.maxBalls / 6}`
                            : simState.oversText}
                        </span>
                        {simState.leagueStage && (
                          <span
                            data-testid="cricket-stage-chip"
                            className="hidden md:inline-flex items-center rounded-md border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/85 dark:bg-graphite-surface/85 px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none text-paper-muted dark:text-graphite-muted whitespace-nowrap"
                          >
                            {simState.leagueStage.shortName}
                          </span>
                        )}
                        {compactTargetLabel && (
                          <span
                            data-testid="cricket-target-badge"
                            className="inline-flex items-center rounded-md border border-[#15803D]/35 bg-[#15803D]/10 px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none tabular-nums text-[#15803D] dark:text-[#52B788] whitespace-nowrap"
                          >
                            {compactTargetLabel}
                          </span>
                        )}
                      </div>

                      <div
                        data-testid="cricket-over-strip"
                        aria-label="Current over ball outcomes"
                        className="inline-flex shrink-0 items-center gap-0.5 md:gap-1"
                      >
                        {currentOverSlots.map((tok, idx) => (
                          <span
                            key={idx}
                            data-testid={`cricket-over-ball-${idx}`}
                            aria-hidden={tok === null ? 'true' : undefined}
                            className={`inline-flex h-[18px] w-[18px] md:h-5 md:w-5 items-center justify-center rounded-full border font-mono text-[10px] font-medium tabular-nums ${
                              tok !== null
                                ? getTokenBadgeClass(tok)
                                : 'border-paper-ink/30 dark:border-graphite-ink/35 bg-paper-surface/60 dark:bg-graphite-surface/60'
                            }`}
                          >
                            {tok ?? ''}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Row B on mobile / Right side on desktop: Bowler Telemetry + Camera & Radar Toggles */}
                    <div className="flex min-w-0 items-center justify-between gap-1.5 border-t border-paper-border/60 dark:border-graphite-border/60 pt-1 md:border-t-0 md:pt-0 md:gap-2">
                      <div
                        data-testid="cricket-bowler-pill"
                        className="inline-flex min-w-0 items-center gap-1 text-[11px] font-medium text-paper-ink dark:text-graphite-ink"
                      >
                        <span
                          data-testid="cricket-opponent-dot"
                          className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/40 dark:ring-white/50"
                          style={{ backgroundColor: simState.opponentTeam.primaryHex }}
                          aria-hidden="true"
                        />
                        <span className="font-mono tabular-nums whitespace-nowrap">
                          {simState.delivery?.speedKmh || 132} km/h
                        </span>
                        <span
                          className="text-paper-muted dark:text-graphite-muted"
                          aria-hidden="true"
                        >
                          ·
                        </span>
                        <span className="truncate max-w-[54px] sm:max-w-[76px]">
                          {simState.delivery?.bowlerLabel || 'Swing'}
                        </span>
                        {pitchLengthBadge && (
                          <span
                            data-testid="cricket-pitch-length-badge"
                            className={`inline-flex shrink-0 items-center rounded-full border px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none whitespace-nowrap ${pitchLengthBadge.className}`}
                          >
                            {pitchLengthBadge.label}
                          </span>
                        )}
                      </div>

                      <div className="inline-flex shrink-0 items-center gap-1">
                        <span
                          data-testid="cricket-field-preset"
                          className="hidden sm:inline-flex items-center rounded-full border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/85 dark:bg-graphite-surface/85 px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none text-paper-muted dark:text-graphite-muted whitespace-nowrap"
                        >
                          {fieldPresetDisplay.shortLabel}
                        </span>
                        <button
                          type="button"
                          data-testid="cricket-camera-toggle"
                          data-camera={cameraMode}
                          aria-pressed={isTvFront}
                          aria-label={
                            isTvFront
                              ? 'TV front broadcast camera active, switch to behind stumps camera'
                              : 'Behind stumps camera active, switch to TV front broadcast camera'
                          }
                          onClick={handleToggleCamera}
                          className={`inline-flex h-6 items-center gap-1 rounded-full border px-1.5 md:px-2 text-[10px] font-medium transition-colors whitespace-nowrap ${
                            isTvFront
                              ? 'border-[#15803D]/45 bg-[#15803D]/15 text-[#15803D] dark:border-[#52B788]/45 dark:bg-[#52B788]/15 dark:text-[#52B788]'
                              : 'border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/85 dark:bg-graphite-surface/85 text-paper-muted dark:text-graphite-muted'
                          }`}
                        >
                          <Video className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>{isTvFront ? 'TV Cam' : 'Behind'}</span>
                        </button>
                        <button
                          type="button"
                          data-testid="cricket-radar-toggle"
                          aria-pressed={radarOpen}
                          aria-label={
                            radarOpen ? 'Hide field positioning radar' : 'Show field positioning radar'
                          }
                          onClick={handleToggleRadar}
                          className={`inline-flex h-6 items-center gap-1 rounded-full border px-1.5 md:px-2 text-[10px] font-medium transition-colors whitespace-nowrap ${
                            radarOpen
                              ? 'border-[#15803D]/45 bg-[#15803D]/15 text-[#15803D] dark:border-[#52B788]/45 dark:bg-[#52B788]/15 dark:text-[#52B788]'
                              : 'border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/85 dark:bg-graphite-surface/85 text-paper-muted dark:text-graphite-muted'
                          }`}
                        >
                          <Radar className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>Field</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div
                  role="group"
                  aria-label="Batting direction and shot elevation controls"
                  className={`pointer-events-auto mx-auto flex w-full max-w-[460px] items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-paper-border/80 dark:border-graphite-border/80 p-1.5 ${
                    isFullscreen
                      ? 'bg-paper-card/80 dark:bg-graphite-card/80 backdrop-blur-md shadow-sm'
                      : 'bg-paper-surface dark:bg-graphite-surface'
                  }`}
                >
                  <button
                    type="button"
                    data-testid={leftPad.testId}
                    data-screen-side="left"
                    aria-label={leftPad.ariaLabel}
                    onClick={() => applyShotSwing(leftPad.deg)}
                    className="inline-flex flex-1 min-w-0 min-h-[44px] items-center justify-center gap-1 rounded-xl border border-paper-border/85 dark:border-graphite-border/85 bg-paper-card/85 dark:bg-graphite-card/85 px-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 active:scale-95 transition-transform"
                  >
                    <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap">{leftPad.label}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="cricket-btn-straight"
                    data-screen-side="center"
                    aria-label="Swing straight"
                    onClick={() => applyShotSwing(0)}
                    className="inline-flex flex-1 min-w-0 min-h-[44px] items-center justify-center gap-1 rounded-xl border border-paper-border/85 dark:border-graphite-border/85 bg-paper-card/85 dark:bg-graphite-card/85 px-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 active:scale-95 transition-transform"
                  >
                    <ArrowUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap">Straight</span>
                  </button>

                  <button
                    type="button"
                    data-testid={rightPad.testId}
                    data-screen-side="right"
                    aria-label={rightPad.ariaLabel}
                    onClick={() => applyShotSwing(rightPad.deg)}
                    className="inline-flex flex-1 min-w-0 min-h-[44px] items-center justify-center gap-1 rounded-xl border border-paper-border/85 dark:border-graphite-border/85 bg-paper-card/85 dark:bg-graphite-card/85 px-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 active:scale-95 transition-transform"
                  >
                    <span className="whitespace-nowrap">{rightPad.label}</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    data-testid="cricket-btn-loft"
                    aria-pressed={simState.shotLoft}
                    aria-label={
                      simState.shotLoft
                        ? 'Loft shot selected, toggle to ground shot'
                        : 'Ground shot selected, toggle to loft shot'
                    }
                    onClick={() => handleToggleLoft()}
                    className={`inline-flex flex-1 min-w-0 min-h-[44px] items-center justify-center gap-1 rounded-xl border px-2 text-xs font-semibold active:scale-95 transition-colors ${
                      simState.shotLoft
                        ? 'border-[#15803D] bg-[#15803D] text-white dark:border-[#52B788] dark:bg-[#52B788] dark:text-[#0F1411]'
                        : 'border-paper-border/85 dark:border-graphite-border/85 bg-paper-surface/90 dark:bg-graphite-surface/90 text-paper-ink dark:text-graphite-ink'
                    }`}
                  >
                    {simState.shotLoft ? (
                      <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span className="whitespace-nowrap">
                      {simState.shotLoft ? 'Loft' : 'Ground'}
                    </span>
                  </button>
                </div>

                {isFullscreen && (
                  <p className="hidden md:block text-[11px] text-paper-muted dark:text-graphite-muted text-center">
                    Swipe canvas or press <kbd className="font-mono">A</kbd>/<kbd className="font-mono">W</kbd>/<kbd className="font-mono">D</kbd>, Arrows, or <kbd className="font-mono">Enter</kbd> to swing · <kbd className="font-mono">Space</kbd> or hold <kbd className="font-mono">Shift</kbd> for Loft
                  </p>
                )}
              </div>
            }
          >
            <div
              data-testid="world-cricket-stage"
              data-phase={simState.phase}
              data-status={simState.status}
              data-mode={simState.mode}
              data-team={simState.playerTeam.id}
              data-loft={simState.shotLoft ? 'true' : 'false'}
              data-aim={simState.aimDirectionDeg}
              data-camera={cameraMode}
              data-renderer={webglSupported ? 'webgl' : 'canvas2d'}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerCancel={handleStagePointerCancel}
              onPointerLeave={handleStagePointerCancel}
              style={{ touchAction: 'none' }}
              className={`sb-play-surface touch-none overscroll-none relative mx-auto overflow-hidden bg-paper-surface dark:bg-graphite-surface select-none ${
                isFullscreen
                  ? 'w-full h-full rounded-none border-0 md:rounded-2xl md:border md:border-paper-border md:dark:border-graphite-border md:max-w-[1200px]'
                  : 'w-full max-w-[540px] h-[300px] sm:h-[360px] rounded-2xl border border-paper-border dark:border-graphite-border'
              }`}
            >
              {/* 3D WebGL Stadium OR Playable 2D Canvas Broadcast Pitch */}
              {webglSupported ? (
                <div
                  ref={webglHostRef}
                  data-testid="world-cricket-webgl-host"
                  className="w-full h-full"
                />
              ) : (
                <canvas
                  ref={canvas2DRef}
                  width={FALLBACK_WIDTH}
                  height={FALLBACK_HEIGHT}
                  data-testid="world-cricket-2d-canvas"
                  aria-label="World Cricket League 2D broadcast pitch"
                  className="block w-full h-full object-contain"
                />
              )}

              {/* Live Touch/Pointer Swipe Direction Arc & Arrow Overlay */}
              {isFullscreen && swipeTrailGeo && !setupOpen && (
                <svg
                  data-testid="cricket-swipe-trail"
                  data-fading={swipeTrail?.fading ? 'true' : 'false'}
                  viewBox={swipeTrailGeo.viewBox}
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 z-10 h-full w-full transition-opacity duration-150 ${
                    swipeTrail?.fading ? 'opacity-0' : 'opacity-100'
                  }`}
                >
                  <circle
                    cx={swipeTrailGeo.originX}
                    cy={swipeTrailGeo.originY}
                    r={10}
                    fill="none"
                    stroke={swipeTrailGeo.stroke}
                    strokeOpacity={0.35}
                    strokeWidth={2}
                  />
                  <circle
                    cx={swipeTrailGeo.originX}
                    cy={swipeTrailGeo.originY}
                    r={3.5}
                    fill={swipeTrailGeo.stroke}
                  />
                  <path
                    d={swipeTrailGeo.curvePath}
                    fill="none"
                    stroke={swipeTrailGeo.stroke}
                    strokeWidth={3}
                    strokeLinecap="round"
                  />
                  <path
                    d={swipeTrailGeo.headPath}
                    fill="none"
                    stroke={swipeTrailGeo.stroke}
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}

              {/* Dead-Center Transient Shot Callout Banner in Open Upper Sky */}
              {isFullscreen && (shotCallout || canSkipBallResult) && !isMatchEnded && !setupOpen && (
                <div
                  data-testid="cricket-shot-callout-wrap"
                  className="pointer-events-none absolute inset-x-0 top-14 md:top-4 z-20 flex flex-col items-center justify-center gap-1 px-3"
                >
                  {shotCallout && (
                    <div
                      key={shotCallout.headline}
                      data-testid="cricket-shot-callout"
                      role="status"
                      aria-live="polite"
                      className={`sb-tile-pop max-w-[92%] rounded-full border text-center font-mono tabular-nums backdrop-blur-md ${calloutClass}`}
                    >
                      {shotCallout.headline}
                    </div>
                  )}
                  {canSkipBallResult && (
                    <span
                      data-testid="cricket-skip-hint"
                      className="rounded-full border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/85 dark:bg-graphite-card/85 px-2.5 py-0.5 text-[10px] font-medium text-paper-muted dark:text-graphite-muted shadow-sm backdrop-blur-md"
                    >
                      Tap to continue
                    </span>
                  )}
                </div>
              )}

              {/* Interactive Live Field Positioning Radar */}
              {isFullscreen && radarOpen && !isMatchEnded && !setupOpen && (
                <div
                  data-testid="cricket-field-radar-wrap"
                  onPointerDown={(e) => e.stopPropagation()}
                  onPointerMove={(e) => e.stopPropagation()}
                  onPointerUp={(e) => e.stopPropagation()}
                  className="pointer-events-auto absolute bottom-[158px] right-2.5 md:bottom-3 md:right-3 z-20 flex flex-col items-center gap-0.5 rounded-2xl border border-paper-border/85 dark:border-graphite-border/85 bg-paper-card/90 dark:bg-graphite-card/90 backdrop-blur-md p-1.5 shadow-md select-none"
                >
                  <CricketFieldRadar
                    simState={simState}
                    isDark={isDark}
                    cameraMode={cameraMode}
                    onAimSelect={handleRadarAimSelect}
                  />
                  <span
                    data-testid="cricket-radar-preset-label"
                    className="font-mono text-[9px] md:text-[10px] font-medium leading-none text-paper-muted dark:text-graphite-muted whitespace-nowrap"
                  >
                    {fieldPresetDisplay.shortLabel}
                  </span>
                </div>
              )}

              {/* Active Swipe Direction Pill */}
              {isFullscreen && swipeFeedback?.active && !setupOpen && (
                <div className="pointer-events-none absolute inset-x-0 bottom-[164px] md:bottom-4 z-10 flex justify-center px-3">
                  <div
                    data-testid="cricket-swipe-indicator"
                    className="rounded-full border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/85 dark:bg-graphite-card/85 backdrop-blur-md px-3 py-1 font-mono text-[11px] font-medium tabular-nums text-paper-ink dark:text-graphite-ink shadow-sm"
                  >
                    {swipeFeedback.directionDeg < -14
                      ? `Leg · ${Math.abs(swipeFeedback.directionDeg)} deg`
                      : swipeFeedback.directionDeg > 14
                        ? `Off · ${swipeFeedback.directionDeg} deg`
                        : 'Straight · 0 deg'}
                  </div>
                </div>
              )}

              {/* In-Stage Mode & Team Selector Overlay */}
              {isFullscreen && setupOpen && (
                <div
                  data-testid="cricket-setup-overlay"
                  role="region"
                  aria-label="Match setup"
                  onPointerDown={(e) => e.stopPropagation()}
                  className="absolute inset-0 z-30 flex items-center justify-center bg-paper-bg/80 dark:bg-graphite-bg/85 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
                >
                  <div className="w-full max-w-[560px] rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 sm:p-5 shadow-xl space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display text-lg font-medium text-balance text-paper-ink dark:text-graphite-ink">
                          Match Setup
                        </h2>
                        <p className="text-xs text-paper-muted dark:text-graphite-muted">
                          Choose format and national team inside the stadium.
                        </p>
                      </div>
                      <button
                        type="button"
                        data-testid="cricket-setup-close-btn"
                        aria-label="Close match setup"
                        onClick={() => setSetupOpen(false)}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink hover:opacity-85"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    {/* Format / Mode Switcher */}
                    <div className="space-y-1.5">
                      <div className="text-xs font-medium text-paper-muted dark:text-graphite-muted">
                        Format
                      </div>
                      <div
                        role="tablist"
                        aria-label="Cricket match formats"
                        className="grid grid-cols-3 gap-1.5"
                      >
                        {Object.values(WCL_MODES).map((m) => {
                          const active = simState.mode === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              data-testid={`cricket-mode-${m.id}`}
                              onClick={() => handleSelectMode(m.id)}
                              className={`min-h-[44px] rounded-xl border px-2 py-1.5 text-xs font-semibold transition-colors ${
                                active
                                  ? 'border-[#15803D] bg-[#15803D] text-white dark:border-[#52B788] dark:bg-[#52B788] dark:text-[#0F1411]'
                                  : 'border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40'
                              }`}
                            >
                              {m.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 8 National Teams Grid */}
                    <div className="space-y-1.5">
                      <div className="text-xs font-medium text-paper-muted dark:text-graphite-muted">
                        National Team
                      </div>
                      <div
                        role="group"
                        aria-label="Select national team"
                        className="grid grid-cols-2 sm:grid-cols-4 gap-1.5"
                      >
                        {WCL_TEAMS.map((team) => {
                          const selected = simState.playerTeam.id === team.id;
                          return (
                            <button
                              key={team.id}
                              type="button"
                              aria-pressed={selected}
                              data-testid={`cricket-team-${team.id}`}
                              onClick={() => handleSelectTeam(team.id)}
                              className={`flex min-h-[44px] items-center gap-1.5 rounded-xl border px-2 py-1.5 text-left transition-colors ${
                                selected
                                  ? 'border-[#15803D] bg-[#15803D]/15 text-paper-ink dark:border-[#52B788] dark:bg-[#52B788]/15 dark:text-graphite-ink'
                                  : 'border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink hover:border-paper-ink/35'
                              }`}
                            >
                              <span
                                className="h-3.5 w-3.5 shrink-0 rounded-full border-2"
                                style={{
                                  backgroundColor: team.primaryHex,
                                  borderColor: team.accentHex,
                                }}
                                aria-hidden="true"
                              />
                              <span className="min-w-0">
                                <span className="block font-mono text-[11px] font-medium leading-tight">
                                  {team.code}
                                </span>
                                <span className="block text-[11px] leading-tight text-paper-muted dark:text-graphite-muted whitespace-nowrap">
                                  {team.name}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Actions inside setup sheet */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        data-testid="cricket-setup-restart-btn"
                        onClick={handleRestartMatch}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3.5 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Restart Innings</span>
                      </button>

                      <button
                        type="button"
                        data-testid="cricket-setup-resume-btn"
                        onClick={() => setSetupOpen(false)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#15803D] dark:bg-[#52B788] px-4 py-2 text-xs font-semibold text-white dark:text-[#0F1411] hover:opacity-90"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                        <span>Back to Pitch</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Compact Translucent Match Summary / Stage Won Overlay with SVG Wagon Wheel */}
              {isMatchEnded && !setupOpen && (
                <div
                  data-testid="cricket-summary-backdrop"
                  onPointerDown={(e) => e.stopPropagation()}
                  className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/35 dark:bg-slate-950/50 backdrop-blur-[2px] p-3 sm:p-4 overflow-y-auto"
                >
                  <div
                    data-testid="cricket-summary-overlay"
                    role="status"
                    aria-live="polite"
                    className="sb-tile-pop my-auto w-full max-w-[500px] mx-auto flex flex-col items-center gap-3 rounded-2xl border border-[#15803D]/35 bg-paper-card/90 dark:bg-graphite-card/90 backdrop-blur-md p-4 sm:p-5 text-center shadow-xl"
                  >
                    {isNewBest && (
                      <span
                        data-testid="cricket-new-best"
                        className="rounded-full bg-amber-600 px-3 py-0.5 font-mono text-[11px] font-medium text-white"
                      >
                        New personal best
                      </span>
                    )}

                    <div className="space-y-0.5">
                      <h2
                        data-testid="cricket-summary-heading"
                        className="font-display text-xl sm:text-2xl font-medium text-balance text-paper-ink dark:text-graphite-ink"
                      >
                        {simState.status === 'stage_won'
                          ? isFinalLeagueStage
                            ? 'World League Champions'
                            : `${simState.leagueStage?.name || 'Stage'} Won`
                          : simState.mode === 'league'
                            ? `Chased Short · ${simState.leagueStage?.name || 'League'}`
                            : 'Innings Complete'}
                      </h2>
                      <p className="text-xs text-paper-muted dark:text-graphite-muted">
                        {simState.playerTeam.name} vs {simState.opponentTeam.name} ·{' '}
                        {simState.status === 'stage_won'
                          ? `Target ${simState.targetRuns} chased`
                          : simState.inningsOverReason === 'all_out'
                            ? 'All out'
                            : 'Overs complete'}
                      </p>
                    </div>

                    {/* Match Telemetry Summary Grid */}
                    <div className="grid w-full grid-cols-3 gap-1.5 sm:gap-2">
                      <div className="rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/85 dark:bg-graphite-surface/85 px-2.5 py-1.5">
                        <div className="text-[11px] text-paper-muted dark:text-graphite-muted">
                          Total Runs
                        </div>
                        <div
                          data-testid="cricket-summary-runs"
                          className="font-mono text-sm font-medium tabular-nums text-paper-ink dark:text-graphite-ink"
                        >
                          {simState.runs}/{simState.wickets}
                        </div>
                      </div>

                      <div className="rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/85 dark:bg-graphite-surface/85 px-2.5 py-1.5">
                        <div className="text-[11px] text-paper-muted dark:text-graphite-muted">
                          Overs
                        </div>
                        <div className="font-mono text-sm font-medium tabular-nums text-paper-ink dark:text-graphite-ink">
                          {simState.oversText}
                        </div>
                      </div>

                      <div className="rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/85 dark:bg-graphite-surface/85 px-2.5 py-1.5">
                        <div className="text-[11px] text-paper-muted dark:text-graphite-muted">
                          Strike Rate
                        </div>
                        <div className="font-mono text-sm font-medium tabular-nums text-paper-ink dark:text-graphite-ink">
                          {simState.strikeRate.toFixed(1)}
                        </div>
                      </div>

                      <div className="rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/85 dark:bg-graphite-surface/85 px-2.5 py-1.5">
                        <div className="text-[11px] text-paper-muted dark:text-graphite-muted">
                          4s / 6s
                        </div>
                        <div className="font-mono text-sm font-medium tabular-nums text-paper-ink dark:text-graphite-ink">
                          {simState.fours} / {simState.sixes}
                        </div>
                      </div>

                      <div className="rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/85 dark:bg-graphite-surface/85 px-2.5 py-1.5">
                        <div
                          data-testid="cricket-summary-longest-label"
                          className="text-[11px] text-paper-muted dark:text-graphite-muted"
                        >
                          {longestLabel}
                        </div>
                        <div
                          data-testid="cricket-summary-longest"
                          className="font-mono text-sm font-medium tabular-nums text-paper-ink dark:text-graphite-ink"
                        >
                          {longestValueM > 0 ? `${longestValueM}m` : '—'}
                        </div>
                      </div>

                      <div className="rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/85 dark:bg-graphite-surface/85 px-2.5 py-1.5">
                        <div className="text-[11px] text-paper-muted dark:text-graphite-muted">
                          Score
                        </div>
                        <div className="font-mono text-sm font-medium tabular-nums text-[#15803D] dark:text-[#52B788]">
                          {simState.score} runs
                        </div>
                      </div>
                    </div>

                    {/* Wagon Wheel + Over-by-Over Strip */}
                    <div className="grid w-full grid-cols-1 sm:grid-cols-[132px_1fr] items-center gap-3 rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/75 dark:bg-graphite-surface/75 p-2.5">
                      <CricketWagonWheel shotHistory={simState.shotHistory} isDark={isDark} />

                      <div
                        data-testid="cricket-summary-overs"
                        className="flex flex-col gap-1.5 text-left min-w-0"
                      >
                        <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                          Over-by-Over
                        </div>
                        {summaryOvers.length > 0 ? (
                          <div className="space-y-1 max-h-[112px] overflow-y-auto pr-1">
                            {summaryOvers.map((ov) => (
                              <div
                                key={ov.overNumber}
                                data-testid={`cricket-summary-over-${ov.overNumber}`}
                                className="flex items-center gap-1.5"
                              >
                                <span className="w-9 shrink-0 font-mono text-[10px] font-medium text-paper-muted dark:text-graphite-muted tabular-nums">
                                  Ov {ov.overNumber}
                                </span>
                                <div className="flex flex-wrap items-center gap-1">
                                  {ov.balls.map((tok, bIdx) => (
                                    <span
                                      key={bIdx}
                                      className={`inline-flex h-5 w-5 items-center justify-center rounded-full border font-mono text-[10px] font-medium tabular-nums ${getTokenBadgeClass(tok)}`}
                                    >
                                      {tok}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[11px] text-paper-muted dark:text-graphite-muted">
                            No deliveries recorded yet.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                      {simState.status === 'stage_won' && !isFinalLeagueStage && (
                        <button
                          type="button"
                          data-testid="cricket-next-stage-btn"
                          onClick={handleNextLeagueStage}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#15803D] dark:bg-[#52B788] px-4 py-2 text-xs font-semibold text-white dark:text-[#0F1411] hover:opacity-90"
                        >
                          <span>Next Match</span>
                          <ChevronRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}

                      <button
                        type="button"
                        data-testid="cricket-play-again-btn"
                        onClick={handleRestartMatch}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-paper-ink dark:bg-graphite-ink px-4 py-2 text-xs font-semibold text-paper-card dark:text-graphite-bg hover:opacity-90"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Play Again</span>
                      </button>

                      <ShareScoreButton
                        gameId="world-cricket-league"
                        score={simState.score}
                        unit="runs"
                        isNewBest={isNewBest}
                        headline={cricketShareMoment.headline}
                        highlight={cricketShareMoment.highlight}
                        stats={cricketShareMoment.stats}
                        playerName={auth?.user?.name || auth?.user?.displayName || ''}
                        testId="cricket-share-btn"
                      />

                      <button
                        type="button"
                        data-testid="cricket-summary-setup-btn"
                        onClick={() => {
                          enterFullscreen();
                          setSetupOpen(true);
                        }}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3.5 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Team and Mode</span>
                      </button>

                      <button
                        type="button"
                        data-testid="cricket-summary-end-btn"
                        onClick={handleEndGame}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-transparent px-3.5 py-2 text-xs font-semibold text-paper-muted dark:text-graphite-muted hover:text-paper-ink dark:hover:text-graphite-ink hover:border-paper-ink/40"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>End Game</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </GamePlayArena>
        </section>

        <GameLeaderboard
          gameId="world-cricket-league"
          gameName="World Cricket League"
          auth={auth}
          localBest={bestScore}
        />

        <HowToPlayCard
          storageKey="world-cricket-league"
          defaultOpen={true}
          goal="Read each delivery off the pitch, time your swing as the ball reaches the popping crease, and pierce the field for boundaries across 2-Over Blitz, World League knockouts, and Endless innings."
          controls={[
            {
              label: 'Swipe shot',
              value: 'Drag left, up, or right on the stadium canvas to drive the ball into that side of the screen',
            },
            {
              label: 'Quick pads',
              value: 'Tap Off, Straight, or Leg and toggle Ground, Loft, or TV Cam in the bottom bar',
            },
            {
              label: 'Keyboard',
              value: 'A / W / D, Arrow keys, or Enter to swing; Space or hold Shift for Loft',
            },
            {
              label: 'Field radar',
              value: 'Tap any gap on the live field map to aim between fielders before swinging',
            },
            {
              label: 'Teams and formats',
              value: 'Open the header setup pill inside full screen to pick from 8 teams and 3 modes',
            },
          ]}
          tips={[
            'Watch the subtle pitch bounce ring to judge yorkers, full drives, and short pull shots before swinging.',
            'Use Ground shots to thread gaps safely, and toggle Loft on full or good lengths to clear the 68m boundary rope for six.',
          ]}
        />
      </div>
    </AppShell>
  );
}
