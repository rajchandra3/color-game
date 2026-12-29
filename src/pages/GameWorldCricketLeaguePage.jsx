import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  HelpCircle,
  Link2,
  MapPin,
  Play,
  Radar,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Target,
  Trophy,
  Users,
  Video,
  X,
  Zap,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import {
  ArcadePauseButton,
  GameCountdownOverlay,
  GameIntroOverlay,
  GamePauseOverlay,
  useGameResumeCountdown,
} from '../components/GameArcadeLifecycle.jsx';
import { GameLeaderboard } from '../components/GameLeaderboard.jsx';
import { GamePageHeader } from '../components/GamePageHeader.jsx';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
import {
  MechanicsHudStrip,
  PickOneOfThreeModal,
  SoCloseProgressBar,
} from '../components/GameMechanicsOverlays.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
import { PostGameResultCard } from '../components/PostGameResultCard.jsx';
import { ShareScoreButton } from '../components/ShareScoreButton.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { isDirectPlayLocation, useGameFullscreen } from '../hooks/useGameFullscreen.js';
import { useTheme } from '../hooks/useTheme.js';
import {
  WorldCricketLeague3DScene,
  isWebGLAvailable,
} from '../scene/WorldCricketLeague3DScene.js';
import { unlockActionAds } from '../services/adsManager.js';
import {
  trackEvent,
  trackGameCompleted,
  trackGameStarted,
} from '../services/analytics.js';
import * as cricketAudio from '../services/games/worldCricketAudio.js';
import {
  buildChallengeShareUrl,
  buildCommentaryLogEntry,
  decodeChallengeParams,
  encodeChallengeParams,
  generateCricketCommentary,
  readChallengeFromSearch,
  selectCommentatorSpeaker,
} from '../services/games/worldCricketBroadcast.js';
import {
  bankBowlingPot,
  createBowlingInningsState,
  getDeliveriesForBowlerStyle,
  releaseBowlingDelivery,
  selectBowlingTacticalPerk,
  selectUserBowler,
  setBowlingAim,
  setBowlingDeliveryType,
  skipBowlingBallResult,
  spendBowlingEnergy,
  startBowlingMeter,
  stepBowlingSimulation,
} from '../services/games/worldCricketBowlingEngine.js';
import {
  BATTER_CREASE_MAX_X,
  BATTER_CREASE_MIN_X,
  BATTER_CREASE_STEP_X,
  BATTER_CREASE_Z,
  BATTER_STUMPS_Z,
  BAT_CONTACT_Z,
  BOUNDARY_RADIUS_M,
  BOWLER_CREASE_Z,
  BOWLER_STUMPS_Z,
  INNER_CIRCLE_RADIUS_M,
  WCL_DIFFICULTIES,
  WCL_GUIDED_PRACTICE_BALLS,
  WCL_LEAGUE_STAGES,
  WCL_MODES,
  WCL_PITCH_LIST,
  WCL_SHOT_CATALOG,
  WCL_TEAMS,
  WCL_TEST_STAGES,
  activateCricketComebackFreeHit,
  advanceLeagueStage,
  bankCricketPot,
  computeTeamRatings,
  createCricketMatchState,
  createGuidedPracticeState,
  createSuperOverState,
  declineDrsReview,
  dismissCricketTacticalDraft,
  getAllowedOversForMode,
  getCricketDifficulty,
  getCricketMode,
  getCricketPitch,
  getDefaultPlayingXI,
  getTeamSquad,
  getWicketsForOvers,
  moveBatterPosition,
  requestDrsReview,
  resolvePlayingXI,
  selectCricketTacticalPerk,
  setAimDirection,
  setBatterPosition,
  setShotIntent,
  setShotMode,
  skipBallResult,
  spendCricketEnergy,
  stepCricketSimulation,
  triggerBatSwing,
  triggerLeaveBall,
} from '../services/games/worldCricketLeagueEngine.js';
import { computeSoCloseProgress } from '../services/gameFeelMechanics.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import { AUDIO_CHANGE_EVENT } from '../services/music.js';
import {
  isSoundMuted,
  playBankPotSound,
  playClickSound,
  playComboStepSound,
  playJackpotSound,
  playPerfectTimingSound,
  playPowerSpikeSound,
  playTelegraphWarningSound,
} from '../services/sound.js';
import { recordGameResult } from '../services/studyBreakProfile.js';

function playCricketEventAudio(events) {
  const res = cricketAudio.playCricketEventAudio(events);
  if (Array.isArray(events) && events.length > 0 && !isSoundMuted()) {
    for (const ev of events) {
      if (!ev || typeof ev !== 'object') continue;
      if (ev.type === 'combo_step') {
        playComboStepSound(ev.pitchStep || 1);
      } else if (ev.type === 'perfect_timing' || ev.type === 'hidden_shortcut') {
        playPerfectTimingSound();
      } else if (ev.type === 'pot_banked') {
        playBankPotSound();
      } else if (ev.type === 'power_spike') {
        playPowerSpikeSound();
      } else if (ev.type === 'telegraph_warning') {
        playTelegraphWarningSound();
      }
    }
  }
  return res;
}

function triggerSpokenCricketCommentary(text, options) {
  if (typeof cricketAudio.speakCricketCommentary !== 'function') return false;
  return cricketAudio.speakCricketCommentary(text, options);
}

function silenceCricketCommentarySpeech() {
  if (typeof cricketAudio.stopCricketCommentarySpeech !== 'function') return false;
  return cricketAudio.stopCricketCommentarySpeech();
}

export const CAREER_RECORD_STORAGE_KEY = 'sb_wcl_career_v1';
export const WCL_TUTORIAL_STORAGE_KEY = 'wcl_tutorial_done_v1';
export const CRICKET_MODE_LEADERBOARDS = Object.freeze({
  blitz: Object.freeze({
    mode: 'blitz',
    label: 'Target Blitz',
    gameId: 'world-cricket-league',
    gameName: 'World Cricket League (Target Blitz)',
  }),
  world_cup: Object.freeze({
    mode: 'world_cup',
    label: '2021 World Cup',
    gameId: 'world-cricket-league-world-cup',
    gameName: 'World Cricket League (2021 World Cup)',
  }),
  test_series: Object.freeze({
    mode: 'test_series',
    label: 'Test Series',
    gameId: 'world-cricket-league-test-series',
    gameName: 'World Cricket League (Test Series)',
  }),
});
const CRICKET_LEADERBOARD_TAB_LIST = Object.freeze([
  CRICKET_MODE_LEADERBOARDS.blitz,
  CRICKET_MODE_LEADERBOARDS.world_cup,
  CRICKET_MODE_LEADERBOARDS.test_series,
]);
const CRICKET_MODE_ORDER = Object.freeze(['blitz', 'world_cup', 'test_series']);
const CRICKET_MODE_SUBTITLES = Object.freeze({
  blitz: 'Quick Chase',
  world_cup: 'Tournament',
  test_series: 'Red Ball',
});
const CRICKET_DIFFICULTY_ORDER = Object.freeze(['easy', 'medium', 'hard']);
export const CRICKET_DIFFICULTY_META = Object.freeze({
  easy: Object.freeze({
    id: 'easy',
    shortSub: 'Club',
    stars: 1,
    description: 'Generous timing & forgiving bowling',
    badgeClass: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200',
    dotClass: 'bg-emerald-400',
  }),
  medium: Object.freeze({
    id: 'medium',
    shortSub: 'Intl',
    stars: 2,
    description: 'Balanced challenge & adaptive AI',
    badgeClass: 'border-amber-400/50 bg-amber-500/20 text-amber-200',
    dotClass: 'bg-amber-400',
  }),
  hard: Object.freeze({
    id: 'hard',
    shortSub: 'Legend',
    stars: 3,
    description: 'Tight timing & sharp bowling/fielding',
    badgeClass: 'border-rose-400/50 bg-rose-500/20 text-rose-200',
    dotClass: 'bg-rose-400',
  }),
});

export function getCricketDifficultyMeta(difficultyId = 'medium') {
  return CRICKET_DIFFICULTY_META[difficultyId] || CRICKET_DIFFICULTY_META.medium;
}

export function computeLiveRunRates(simState) {
  const runs = Math.max(0, Number(simState?.runs) || 0);
  const ballsBowled = Math.max(0, Number(simState?.ballsBowled) || 0);
  const explicitCrr = Number(simState?.currentRunRate);
  const crr = Number.isFinite(explicitCrr)
    ? Math.max(0, explicitCrr)
    : ballsBowled > 0
      ? (runs / ballsBowled) * 6
      : 0;
  const hasTarget = simState?.targetRuns !== null && simState?.targetRuns !== undefined;
  const runsNeeded = hasTarget
    ? Math.max(0, Number(simState?.runsNeeded ?? Number(simState.targetRuns) - runs) || 0)
    : null;
  const ballsRemaining = hasTarget
    ? Math.max(
        0,
        Number(simState?.ballsRemaining ?? Math.max(0, (Number(simState?.maxBalls) || 0) - ballsBowled)) || 0
      )
    : null;
  const explicitRrr = Number(simState?.requiredRunRate);
  const rrr =
    hasTarget && ballsRemaining > 0
      ? Number.isFinite(explicitRrr) && explicitRrr >= 0
        ? explicitRrr
        : (runsNeeded / ballsRemaining) * 6
      : null;
  return {
    crr,
    crrText: crr.toFixed(2),
    rrr,
    rrrText: rrr !== null ? rrr.toFixed(2) : null,
    hasTarget,
  };
}
export const CRICKET_MATCH_ROLES = Object.freeze([
  Object.freeze({ id: 'bat', label: 'Bat Chase' }),
  Object.freeze({ id: 'bowl', label: 'Bowl & Defend' }),
  Object.freeze({ id: 'full', label: 'Full Match' }),
]);
export const BOWLING_LENGTH_PRESETS = Object.freeze([
  Object.freeze({ id: 'yorker', label: 'Yorker', aimZ: 7.9 }),
  Object.freeze({ id: 'good', label: 'Good', aimZ: 4.8 }),
  Object.freeze({ id: 'bouncer', label: 'Bouncer', aimZ: 1.6 }),
]);
const TIMING_BAR_DISPLAY_MS = 2200;
const CHALLENGE_COPY_FEEDBACK_MS = 2500;
export const BROADCAST_WIPE_DURATION_MS = 1050;
export const HUD_CONTINUOUS_SYNC_INTERVAL_MS = 75;
const CRICKET_SETUP_TABS = Object.freeze([
  Object.freeze({ id: 'mode', label: 'Mode', shortLabel: 'Mode' }),
  Object.freeze({ id: 'pitch', label: 'Pitch & Overs', shortLabel: 'Pitch' }),
  Object.freeze({ id: 'squad', label: 'Team & XI', shortLabel: 'Squad' }),
  Object.freeze({ id: 'challenge', label: 'Challenge', shortLabel: 'Challenge' }),
]);
const FALLBACK_WIDTH = 560;
const FALLBACK_HEIGHT = 380;
const SWIPE_TRIGGER_PX = 24;
const SWIPE_RELEASE_MIN_PX = 16;
const SWIPE_PREAIM_MAX_PX = 40;
const SWIPE_STRAIGHT_CONE_DEG = 18;
const CREASE_DRAG_ZONE_MIN_RATIO = 0.65;
const CREASE_DRAG_MIN_PX = 12;
const SKIP_BALL_RESULT_MIN_SEC = 0.35;
const SKIP_THROW_FLIGHT_MIN_SEC = 0.35;
const SWIPE_TRAIL_FADE_MS = 180;
export const RADAR_SIZE = 120;
export const RADAR_CENTER = 60;
export const RADAR_BOUNDARY_R = 52;
export const RADAR_BATTER_Y =
  RADAR_CENTER + (BAT_CONTACT_Z / BOUNDARY_RADIUS_M) * RADAR_BOUNDARY_R;

export function getCricketModeLeaderboard(mode) {
  if (mode === 'league') return CRICKET_MODE_LEADERBOARDS.world_cup;
  return CRICKET_MODE_LEADERBOARDS[mode] || CRICKET_MODE_LEADERBOARDS.blitz;
}

export function normalizeCricketCameraMode(mode = 'behind') {
  return mode === 'front' || mode === 'tv_front' ? 'front' : 'behind';
}

export function normalizeMatchRole(role = 'bat') {
  if (role === 'bowl' || role === 'full') return role;
  return 'bat';
}

export function buildHudSyncKey(state) {
  if (!state || typeof state !== 'object') return '';
  const bowler = state.activeBowler;
  const drs = state.drs;
  const gp = state.guidedPractice;
  const drama = state.drama;
  const timing = state.lastTimingFeedback;
  const banner = state.ballBanner;
  const bc = state.bowlingControl;
  const ws = state.wicketSequence;
  const bwi = state.batterWalkIn;
  const ob = state.overBreak;
  const isWipeStage =
    Boolean(ws?.uiTransition || state.wicketReplay?.uiTransition) ||
    ws?.stage === 'replay_wipe_in' ||
    ws?.stage === 'live_wipe_out' ||
    state.wicketReplay?.stage === 'replay_wipe_in' ||
    state.wicketReplay?.stage === 'live_wipe_out';
  const wipeStep = isWipeStage
    ? Math.round(
        Math.max(
          0,
          Math.min(1, Number(ws?.wipeProgress ?? state.wicketReplay?.wipeProgress) || 0)
        ) * 60
      )
    : '';
  const tc = state.teamCelebration;
  const dbwo = state.dismissedBatterWalkOff || ws?.dismissedBatterWalkOff;
  const fr = state.fieldReadiness;
  const rt = state.fielding?.returnThrow;
  const creaseX = Number(state.bat?.creaseOffsetX ?? state.creaseOffsetX ?? 0);
  return [
    state.status ?? '',
    state.phase ?? '',
    state.runs ?? 0,
    state.wickets ?? 0,
    state.ballsBowled ?? 0,
    state.targetRuns ?? '',
    state.strikerIndex ?? 0,
    state.nonStrikerIndex ?? 1,
    bowler?.playerId ?? '',
    bowler?.runs ?? 0,
    bowler?.wickets ?? 0,
    state.aimDirectionDeg ?? 0,
    state.shotLoft ? 1 : 0,
    state.shotIntent ?? 'ground',
    Number.isFinite(creaseX) ? creaseX.toFixed(2) : '0.00',
    state.commentary ?? '',
    drs?.pending ? 1 : 0,
    drs?.activeReview?.verdict ?? '',
    gp?.ballIndex ?? '',
    gp?.inCueWindow ? 1 : 0,
    gp?.completed ? 1 : 0,
    drama?.crowdMood ?? '',
    drama?.bannerLabel ?? '',
    timing?.ballKey ?? '',
    banner?.headline ?? '',
    bc?.deliveryTypeId ?? '',
    bc?.aimX ?? '',
    bc?.aimZ ?? '',
    bc?.meterActive ? 1 : 0,
    state.inningsComplete ? 1 : 0,
    state.wicketReplay?.active ||
    state.wicketReplay?.playing ||
    state.wicketReplay?.isPlaying ||
    (Array.isArray(state.wicketReplay?.frames) && state.wicketReplay.frames.length > 0)
      ? 1
      : 0,
    state.wicketReplay?.dismissalType ?? '',
    state.wicketReplay?.stage ?? '',
    ws?.stage ?? '',
    ws?.broadcastMode ?? '',
    ws?.uiTransition ?? '',
    wipeStep,
    ws?.showDismissedBatter === undefined ? '' : ws.showDismissedBatter ? 1 : 0,
    ws?.dismissedBatter?.playerId ?? ws?.dismissedBatter?.id ?? ws?.dismissedBatter?.shortName ?? '',
    ws?.incomingBatter?.playerId ?? ws?.incomingBatter?.id ?? ws?.incomingBatter?.shortName ?? '',
    bwi?.active ? 1 : 0,
    bwi?.phase ?? '',
    bwi?.incomingBatter?.playerId ?? bwi?.batter?.playerId ?? bwi?.incomingBatter?.shortName ?? '',
    ob?.active ? 1 : 0,
    ob?.completedOver ?? '',
    ob?.nextBowlerName ?? '',
    state.shotReplay?.active || state.replay?.active ? 1 : 0,
    state.shotReplay?.kind ?? state.replay?.kind ?? '',
    state.difficulty ?? '',
    typeof state.bowlerCelebration === 'string'
      ? state.bowlerCelebration
      : (state.bowlerCelebration?.style ?? tc?.leaderStyle ?? state.bowler?.celebrationStyle ?? ''),
    tc?.active ? 1 : 0,
    tc?.leaderStyle ?? '',
    dbwo?.active ? 1 : 0,
    dbwo?.phase ?? '',
    state.fielding?.phase ?? '',
    rt?.active ? 1 : 0,
    rt?.phase ?? '',
    fr?.waitingForFielders ? 1 : 0,
    fr?.displacedCount ?? 0,
    state.broadcastLed?.active ? 1 : 0,
    state.broadcastLed?.event ?? '',
    state.broadcastLed?.phase ?? '',
    state.mechanics?.pot?.unbanked ?? 0,
    state.mechanics?.combo?.count ?? 0,
    state.mechanics?.combo?.multiplier ?? 1,
    Math.round(Number(state.mechanics?.energy?.current) || 0),
    state.mechanics?.powerSpike?.active ? 1 : 0,
    state.mechanics?.powerSpike?.isEndingSoon ? 1 : 0,
    state.mechanics?.tacticalDraft?.open ? 1 : 0,
    state.mechanics?.telegraph?.cue ?? '',
    state.mechanics?.telegraph?.phase ?? '',
    state.mechanics?.hiddenShortcut?.glintActive ? 1 : 0,
    state.mechanics?.comeback?.freeHitReady ? 1 : 0,
    state.mechanics?.closingSpace?.warningActive ? 1 : 0,
    state.mechanics?.pacing?.phase ?? '',
    state.mechanics?.ghostSplit?.delta ?? '',
    state.commentaryMeta?.speakerId ?? state.commentarySpeaker?.speakerId ?? '',
    Array.isArray(state.commentaryLog) ? state.commentaryLog.length : 0,
  ].join('|');
}

function resolveSceneKitTeams(state) {
  return state?.isUserBowling
    ? { playerTeam: state.opponentTeam, opponentTeam: state.playerTeam }
    : { playerTeam: state?.playerTeam, opponentTeam: state?.opponentTeam };
}

export function cleanCricketCopy(value = '') {
  return String(value ?? '')
    .replace(/!+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatTimingFeedback(feedback) {
  if (!feedback || typeof feedback !== 'object') return null;
  const rawPos = Number(feedback.normalizedPos);
  const normalizedPos = Number.isFinite(rawPos) ? Math.max(-1, Math.min(1, rawPos)) : 0;
  const dotPct = Math.round((50 + normalizedPos * 45) * 10) / 10;
  const grade = String(feedback.grade || 'good').toLowerCase();
  const timingCategory = String(feedback.timingCategory || '').toLowerCase();
  const fallbackLabel =
    timingCategory === 'slightly_early'
      ? 'Slightly Early'
      : timingCategory === 'slightly_late'
        ? 'Slightly Late'
        : timingCategory === 'very_early'
          ? 'Very Early'
          : timingCategory === 'very_late'
            ? 'Very Late'
            : grade === 'perfect'
              ? 'Perfect'
              : grade === 'good'
                ? 'Good'
                : grade === 'early'
                  ? 'Early'
                  : grade === 'late'
                    ? 'Late'
                    : 'Miss';
  const label = cleanCricketCopy(feedback.label) || fallbackLabel;
  const dotClass =
    grade === 'perfect'
      ? 'bg-emerald-400 ring-2 ring-emerald-200/80'
      : grade === 'good'
        ? 'bg-sky-400 ring-2 ring-sky-200/70'
        : grade === 'miss'
          ? 'bg-rose-400 ring-2 ring-rose-200/70'
          : 'bg-amber-400 ring-2 ring-amber-200/75';
  const badgeClass =
    grade === 'perfect'
      ? 'text-emerald-300'
      : grade === 'good'
        ? 'text-sky-300'
        : grade === 'miss'
          ? 'text-rose-300'
          : 'text-amber-300';
  return { normalizedPos, dotPct, grade, label, dotClass, badgeClass };
}

export function getDrsChipClass(value, kind) {
  const norm = String(value || '').toUpperCase();
  if (
    (kind === 'pitching' && norm === 'OUTSIDE LEG') ||
    (kind === 'impact' && norm === 'OUTSIDE OFF') ||
    (kind === 'wickets' && norm === 'MISSING')
  ) {
    return 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200';
  }
  if (norm === 'UMPIRES CALL') {
    return 'border-amber-400/70 bg-amber-500/20 text-amber-200';
  }
  return 'border-rose-400/70 bg-rose-500/20 text-rose-200';
}

export function mapStagePointToBowlingAim(clientX, clientY, rect) {
  if (!rect || rect.width <= 0 || rect.height <= 0) {
    return { aimX: 0, aimZ: 4.8 };
  }
  const relX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  const relY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
  // Front camera: screen-left maps to Off (+X), screen-right maps to Leg (-X)
  const normX = (relX - 0.5) * 2;
  const aimX = Math.round(Math.max(-0.65, Math.min(0.65, -normX * 0.65)) * 100) / 100;
  // Higher on screen (smaller relY) = closer to batter stumps (Yorker 8.2), lower = shorter (Bouncer 1.2)
  const clampedY = Math.max(0.18, Math.min(0.78, relY));
  const t = (clampedY - 0.18) / (0.78 - 0.18);
  const aimZ = Math.round((8.2 - t * (8.2 - 1.2)) * 100) / 100;
  return { aimX: aimX === 0 ? 0 : aimX, aimZ };
}

function createEmptyCareerRecord() {
  return {
    blitz: { wins: 0, losses: 0 },
    world_cup: { wins: 0, losses: 0 },
    test_series: { wins: 0, losses: 0 },
  };
}

function normalizeWinLossBucket(raw) {
  return {
    wins: Math.max(0, Math.floor(Number(raw?.wins) || 0)),
    losses: Math.max(0, Math.floor(Number(raw?.losses) || 0)),
  };
}

export function readCricketCareerRecord() {
  const empty = createEmptyCareerRecord();
  try {
    const raw = window.localStorage?.getItem(CAREER_RECORD_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return empty;
    return {
      blitz: normalizeWinLossBucket(parsed.blitz),
      world_cup: normalizeWinLossBucket(parsed.world_cup),
      test_series: normalizeWinLossBucket(parsed.test_series),
    };
  } catch {
    return empty;
  }
}

function persistCricketCareerRecord(record) {
  try {
    window.localStorage?.setItem(CAREER_RECORD_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage issues
  }
}

export function computeWinLossStats(bucket = {}) {
  const wins = Math.max(0, Math.floor(Number(bucket?.wins) || 0));
  const losses = Math.max(0, Math.floor(Number(bucket?.losses) || 0));
  const played = wins + losses;
  const winPct = played > 0 ? Math.round((wins / played) * 100) : 0;
  const lossPct = played > 0 ? 100 - winPct : 0;
  const label = played > 0 ? `${winPct}% (${wins}W-${losses}L)` : '0W-0L';
  return { wins, losses, played, winPct, lossPct, label };
}

export function computeOverallCareerStats(record) {
  const safe = record || createEmptyCareerRecord();
  const totals = CRICKET_MODE_ORDER.reduce(
    (acc, key) => ({
      wins: acc.wins + (Number(safe[key]?.wins) || 0),
      losses: acc.losses + (Number(safe[key]?.losses) || 0),
    }),
    { wins: 0, losses: 0 }
  );
  return computeWinLossStats(totals);
}

export function formatEconomyRate(runs = 0, balls = 0) {
  const safeBalls = Math.max(0, Number(balls) || 0);
  if (safeBalls <= 0) return '0.0';
  return ((Math.max(0, Number(runs) || 0) / safeBalls) * 6).toFixed(1);
}

export function hasCompletedCricketTutorial() {
  try {
    return window.localStorage?.getItem(WCL_TUTORIAL_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function persistCricketTutorialDone() {
  try {
    window.localStorage?.setItem(WCL_TUTORIAL_STORAGE_KEY, '1');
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
  const isFront = normalizeCricketCameraMode(cameraMode) === 'front';
  const sign = isFront ? -1 : 1;
  if (screenSide === 'left') return -48 * sign;
  if (screenSide === 'right') return 48 * sign;
  return 0;
}

/**
 * Maps a screen-space crease step ('left' | 'right') to world X delta in meters,
 * always moving the batsman toward the tapped side of the screen.
 */
export function getScreenCreaseStepDelta(screenSide, cameraMode = 'behind') {
  const isFront = normalizeCricketCameraMode(cameraMode) === 'front';
  const sign = isFront ? -1 : 1;
  if (screenSide === 'left') return -BATTER_CREASE_STEP_X * sign;
  if (screenSide === 'right') return BATTER_CREASE_STEP_X * sign;
  return 0;
}

/**
 * Formats a concise batsman guard stance label for the crease position indicator.
 */
export function formatCreaseGuardLabel(creaseOffsetX = 0) {
  const x = Number(creaseOffsetX) || 0;
  if (Math.abs(x) < 0.08) return 'Mid';
  return x > 0 ? 'Off' : 'Leg';
}

/**
 * Maps a pointer swipe delta (dx, dy) on the stage to cricket shot directionDeg in [-75, +75].
 * In 'behind' camera: Left = negative (Leg), Up = 0 (Straight), Right = positive (Off).
 * In 'front' camera: Left = positive (Off), Up = 0 (Straight), Right = negative (Leg).
 * An upward flick within +-18 degrees snaps cleanly to 0 for a crisp Straight Drive.
 */
export function computeSwipeDirectionDeg(dx, dy, cameraMode = 'behind') {
  const safeDx = Number(dx) || 0;
  const safeDy = Number(dy) || 0;
  const forward = safeDy < 0 ? -safeDy : Math.max(10, Math.abs(safeDx) * 0.25);
  const rawDeg = (Math.atan2(safeDx, forward) * 180) / Math.PI;
  if (safeDy < 0 && Math.abs(rawDeg) <= SWIPE_STRAIGHT_CONE_DEG) {
    return 0;
  }
  const orientedDeg = normalizeCricketCameraMode(cameraMode) === 'front' ? -rawDeg : rawDeg;
  const rounded = Math.round(Math.max(-75, Math.min(75, orientedDeg)));
  return rounded === 0 ? 0 : rounded;
}

/**
 * Classifies a stage swipe gesture into swing or defensive/leave actions while preserving `computeSwipeDirectionDeg`.
 */
export function classifySwipeGesture(dx, dy, cameraMode = 'behind', shotIntent = 'ground') {
  const safeDx = Number(dx) || 0;
  const safeDy = Number(dy) || 0;
  if (safeDy >= 28 && Math.abs(safeDx) <= safeDy * 0.45) {
    if (shotIntent === 'defend') {
      return { action: 'leave' };
    }
    if (shotIntent === 'unorthodox') {
      return { action: 'swing', directionDeg: 0, shotIntent: 'unorthodox' };
    }
    return { action: 'swing', directionDeg: 0, shotIntent: 'defend' };
  }
  return {
    action: 'swing',
    directionDeg: computeSwipeDirectionDeg(safeDx, safeDy, cameraMode),
    shotIntent,
  };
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
    if (lastShot.isCaughtAndBowled || lastShot.catcherRole === 'Bowler') {
      return { tone: 'wicket', headline: 'OUT · Caught and Bowled' };
    }
    if (lastShot.isCaughtBehind || lastShot.catchZone === 'keeper') {
      return { tone: 'wicket', headline: 'OUT · Caught Behind · Wicketkeeper' };
    }
    if (lastShot.isSlipCatch || lastShot.catchZone === 'slip') {
      return {
        tone: 'wicket',
        headline: `OUT · Slip Catch · ${lastShot.caughtBy || 'Slip'}`,
      };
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
 * Formats a concise 1-word bowler style label for tight mobile scorecard layouts.
 */
export function formatCompactBowlerStyle(bowlerLabel) {
  const raw = String(bowlerLabel || '').trim();
  if (!raw) return 'Swing';
  const lower = raw.toLowerCase();
  if (lower.includes('pace') || lower.includes('fast') || lower.includes('seam')) return 'Pace';
  if (lower.includes('swing')) return 'Swing';
  if (lower.includes('off')) return 'Off';
  if (lower.includes('leg') || lower.includes('wrist') || lower.includes('googly')) return 'Leg';
  if (lower.includes('spin')) return 'Spin';
  return raw.split(/\s+/)[0] || 'Swing';
}

/**
 * Formats active cricket drama banner telemetry without exclamation marks.
 */
export function formatDramaBanner(drama) {
  if (!drama || typeof drama !== 'object') return null;
  const label = String(drama.bannerLabel || '').replace(/!+/g, '').trim();
  if (!label) return null;
  if (drama.milestoneActive) {
    return {
      tone: 'milestone',
      label,
      className:
        'border-amber-400/90 bg-amber-500/95 text-slate-950 ring-1 ring-amber-300/60 shadow-md',
    };
  }
  if (drama.hatTrickBall) {
    return {
      tone: 'hat_trick',
      label,
      className:
        'border-rose-400/85 bg-rose-600/95 text-white ring-1 ring-rose-300/50 shadow-md',
    };
  }
  if (drama.onFire) {
    return {
      tone: 'on_fire',
      label,
      className:
        'border-amber-500/80 bg-amber-600/95 text-white ring-1 ring-amber-300/50 shadow-md',
    };
  }
  if (drama.closeChase) {
    return {
      tone: 'close_chase',
      label,
      className:
        'border-[#15803D]/80 bg-[#15803D]/95 text-white dark:border-[#52B788]/80 dark:bg-[#52B788]/95 dark:text-[#0F1411] shadow-md',
    };
  }
  return {
    tone: 'drama',
    label,
    className:
      'border-paper-border/85 dark:border-graphite-border/85 bg-paper-card/95 dark:bg-graphite-card/95 text-paper-ink dark:text-graphite-ink shadow-md',
  };
}

/**
 * Resolves camera-aligned swipe direction and device-adaptive prompts for a guided practice ball.
 */
export function resolveCoachingCueSpec(currentSpec, cameraMode = 'behind', shotLoft = false) {
  const spec = currentSpec || WCL_GUIDED_PRACTICE_BALLS[0];
  const isFront = normalizeCricketCameraMode(cameraMode) === 'front';
  const rawHint = spec.swipeHint === 'left' || spec.swipeHint === 'right' ? spec.swipeHint : 'up';
  const screenDirection =
    rawHint === 'up'
      ? 'up'
      : isFront
        ? rawHint === 'right'
          ? 'left'
          : 'right'
        : rawHint;
  const loft = Boolean(spec.loft);
  const needsLoft = loft && !shotLoft;

  const dirWord =
    screenDirection === 'up' ? 'UP' : screenDirection === 'right' ? 'RIGHT' : 'LEFT';
  const dirKeys =
    screenDirection === 'up'
      ? ['W', '↑']
      : screenDirection === 'right'
        ? ['D', '→']
        : ['A', '←'];

  const mobilePrompt = needsLoft
    ? `Tap Loft, then Swipe ${dirWord}`
    : `Swipe ${dirWord} now`;
  const desktopKeys = needsLoft ? ['Space', ...dirKeys] : dirKeys;
  const desktopPrompt = needsLoft
    ? `Press Space then ${dirKeys[0]} or ${dirKeys[1]}`
    : `Press ${dirKeys[0]} or ${dirKeys[1]} now`;

  return {
    id: spec.id || 'straight_drive',
    label: spec.label || 'Straight Drive',
    screenDirection,
    loft,
    needsLoft,
    mobilePrompt,
    desktopKeys,
    desktopPrompt,
  };
}

export function isCoarsePointerDevice() {
  try {
    return Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
  } catch {
    return false;
  }
}

/**
 * Formats a compact diegetic pitch-length badge once the bowler releases the ball.
 */
export function formatPitchLengthBadge(length) {
  // Bottom broadcast scorecard is always dark slate across Day & Night — keep crisp high-contrast bright pill text
  switch (length) {
    case 'yorker':
      return {
        label: 'Yorker',
        className: 'border-amber-400/50 bg-amber-500/20 text-amber-200',
      };
    case 'full':
      return {
        label: 'Full',
        className: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200',
      };
    case 'short':
      return {
        label: 'Short',
        className: 'border-orange-400/50 bg-orange-500/20 text-orange-200',
      };
    case 'good':
      return {
        label: 'Good',
        className: 'border-sky-400/50 bg-sky-500/20 text-sky-200',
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
  const screenDirDeg = normalizeCricketCameraMode(swipe.cameraMode) === 'front' ? -rawDirDeg : rawDirDeg;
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
 * rotating both X and Z by 180° in 'front' so Off sits on screen-left, Leg on screen-right,
 * and the batter sits at the top end of the pitch facing downward toward the bowler.
 */
export function projectFieldRadarPoint(worldX, worldZ, cameraMode = 'behind') {
  const rotSign = normalizeCricketCameraMode(cameraMode) === 'front' ? -1 : 1;
  const nx = ((Number(worldX) || 0) * rotSign) / BOUNDARY_RADIUS_M;
  const nz = ((Number(worldZ) || 0) * rotSign) / BOUNDARY_RADIUS_M;
  const rawX = RADAR_CENTER + nx * RADAR_BOUNDARY_R;
  const rawY = RADAR_CENTER + nz * RADAR_BOUNDARY_R;
  return {
    x: Math.max(6, Math.min(RADAR_SIZE - 6, rawX)),
    y: Math.max(6, Math.min(RADAR_SIZE - 6, rawY)),
  };
}

/**
 * Converts a click/tap position on the Field Positioning Radar into an aim angle in [-75, +75],
 * aligned with the active camera orientation ('front' rotates 180°: batter at top, forward down,
 * screen-left -> Off +deg, screen-right -> Leg -deg).
 */
export function computeRadarAimDeg(clientX, clientY, rect, cameraMode = 'behind') {
  if (!rect || rect.width <= 0 || rect.height <= 0) return 0;
  if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return 0;
  const isFront = normalizeCricketCameraMode(cameraMode) === 'front';
  const radarBatterY = isFront ? 2 * RADAR_CENTER - RADAR_BATTER_Y : RADAR_BATTER_Y;
  const originX = rect.left + rect.width * (RADAR_CENTER / RADAR_SIZE);
  const originY = rect.top + rect.height * (radarBatterY / RADAR_SIZE);
  const dx = clientX - originX;
  const dy = clientY - originY;
  const forward = isFront
    ? dy > 0
      ? dy
      : Math.max(8, Math.abs(dx) * 0.25)
    : dy < 0
      ? -dy
      : Math.max(8, Math.abs(dx) * 0.25);
  const rawDeg = (Math.atan2(dx, forward) * 180) / Math.PI;
  const orientedDeg = isFront ? -rawDeg : rawDeg;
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
  if (
    state.phase === 'ball_in_play' &&
    (state.fielding?.phase === 'throw_flight' || state.fielding?.phase === 'return_to_keeper')
  ) {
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
  const isStageWon =
    state?.matchOutcome === 'won' ||
    state?.status === 'victory' ||
    state?.status === 'stage_won';

  let headline = '';
  if (isStageWon && isFinalLeagueStage) {
    headline = targetRuns > 0 ? `Chased ${targetRuns} in the final` : 'World Cup Champions';
  } else if (runs >= 200) {
    headline = teamName ? `Double century for ${teamName}` : 'Double century knock';
  } else if (runs >= 100) {
    headline = teamName ? `Century for ${teamName}` : 'Century knock';
  } else if (runs >= 50) {
    headline = teamName ? `Fifty for ${teamName}` : 'Half-century knock';
  } else if (isStageWon) {
    headline = stageName ? `Won ${stageName}` : 'Target chased down';
  } else if (isNewBest) {
    headline = 'Match victory';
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
 * mirroring horizontal X in 'front' so Off aligns to screen-left and Leg to screen-right.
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
  const xSign = normalizeCricketCameraMode(cameraMode) === 'front' ? -1 : 1;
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
  const xSign = normalizeCricketCameraMode(cameraMode) === 'front' ? -1 : 1;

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

  // Bowling aim reticle in 2D broadcast view when user is bowling
  if (sim.isUserBowling && sim.bowlingControl && (sim.phase === 'bowling_aim' || sim.phase === 'bowling_meter')) {
    const aimPx = projectCricket2D(
      (Number(sim.bowlingControl.aimX) || 0) * 5,
      Number(sim.bowlingControl.aimZ) || 4.8,
      w,
      h,
      cameraMode
    );
    const zVal = Number(sim.bowlingControl.aimZ) || 4.8;
    const reticleColor = zVal >= 6.5 ? '#10B981' : zVal >= 3.2 ? '#38BDF8' : '#F97316';
    ctx.strokeStyle = reticleColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(aimPx.x, aimPx.y, 7.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = reticleColor;
    ctx.beginPath();
    ctx.arc(aimPx.x, aimPx.y, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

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
  const batOrigin = projectCricket2D((sim.bat?.creaseOffsetX || 0) * 5, BAT_CONTACT_Z, w, h, cameraMode);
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

function CricketWagonWheel({ shotHistory, isDark, size = 'sm' }) {
  const scoringShots = Array.isArray(shotHistory)
    ? shotHistory.filter((shot) => shot && !shot.isWicket && Number(shot.runs) > 0)
    : [];
  const cx = 100;
  const cy = 100;
  const originY = 104;
  const outerR = 72;
  const sizeClass = size === 'lg' ? 'h-[212px] w-[212px] sm:h-[224px] sm:w-[224px]' : 'h-[126px] w-[126px]';

  return (
    <div className="flex flex-col items-center gap-1.5">
      <svg
        data-testid="cricket-wagon-wheel"
        viewBox="0 0 200 200"
        role="img"
        aria-label={`Wagon wheel showing ${scoringShots.length} scoring ${scoringShots.length === 1 ? 'shot' : 'shots'}`}
        className={`${sizeClass} shrink-0`}
      >
        <circle
          data-testid="cricket-wagon-outer-ring"
          cx={cx}
          cy={cy}
          r={outerR}
          fill={isDark ? 'rgba(21, 128, 61, 0.25)' : 'rgba(21, 128, 61, 0.15)'}
          stroke={isDark ? 'rgba(148, 163, 184, 0.4)' : 'rgba(15, 23, 42, 0.2)'}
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
          data-testid="cricket-wagon-label-straight"
          x={cx}
          y={16}
          textAnchor="middle"
          fontSize="9"
          fontWeight="500"
          fill={isDark ? '#CBD5E1' : '#475569'}
        >
          Straight
        </text>
        <text
          data-testid="cricket-wagon-label-leg"
          x={12}
          y={103}
          textAnchor="middle"
          fontSize="9"
          fontWeight="500"
          fill={isDark ? '#CBD5E1' : '#475569'}
        >
          Leg
        </text>
        <text
          data-testid="cricket-wagon-label-off"
          x={188}
          y={103}
          textAnchor="middle"
          fontSize="9"
          fontWeight="500"
          fill={isDark ? '#CBD5E1' : '#475569'}
        >
          Off
        </text>
        <text
          data-testid="cricket-wagon-label-behind"
          x={cx}
          y={192}
          textAnchor="middle"
          fontSize="9"
          fontWeight="500"
          fill={isDark ? '#94A3B8' : '#64748B'}
        >
          Behind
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

  const isFrontCam = normalizeCricketCameraMode(cameraMode) === 'front';
  const rotSign = isFrontCam ? -1 : 1;
  const batterY = projectFieldRadarPoint(0, BAT_CONTACT_Z, cameraMode).y;
  const ySign = isFrontCam ? 1 : -1;
  const aimDeg = Number(simState.aimDirectionDeg) || 0;
  const screenAimRad = ((aimDeg * rotSign) * Math.PI) / 180;
  const aimLen = simState.shotLoft ? 48 : 38;
  const aimTipX = RADAR_CENTER + Math.sin(screenAimRad) * aimLen;
  const aimTipY = batterY + ySign * Math.cos(screenAimRad) * aimLen;
  const wedgeHalfRad = (12 * Math.PI) / 180;
  const wedgeLeftX = RADAR_CENTER + Math.sin(screenAimRad - wedgeHalfRad) * aimLen;
  const wedgeLeftY = batterY + ySign * Math.cos(screenAimRad - wedgeHalfRad) * aimLen;
  const wedgeRightX = RADAR_CENTER + Math.sin(screenAimRad + wedgeHalfRad) * aimLen;
  const wedgeRightY = batterY + ySign * Math.cos(screenAimRad + wedgeHalfRad) * aimLen;
  const headAngle = Math.atan2(aimTipY - batterY, aimTipX - RADAR_CENTER);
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

  const returnThrowFrom =
    simState.fielding?.returnThrow?.from || simState.fielding?.throwFrom || null;
  const returnThrowTo =
    simState.fielding?.returnThrow?.to || simState.fielding?.throwTo || null;
  const isThrowActiveOnRadar =
    (simState.fielding?.phase === 'throw_flight' &&
      simState.fielding.throwFrom &&
      simState.fielding.throwTo) ||
    ((simState.fielding?.phase === 'return_to_keeper' ||
      (simState.fielding?.returnThrow?.active &&
        simState.fielding?.returnThrow?.phase !== 'keeper_received')) &&
      returnThrowFrom &&
      returnThrowTo);
  const throwLine = isThrowActiveOnRadar
    ? {
        from: projectFieldRadarPoint(returnThrowFrom.x, returnThrowFrom.z, cameraMode),
        to: projectFieldRadarPoint(returnThrowTo.x, returnThrowTo.z, cameraMode),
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
          onAimSelect(Math.max(-75, Math.min(75, aimDeg - 15 * rotSign)));
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          e.stopPropagation();
          onAimSelect(Math.max(-75, Math.min(75, aimDeg + 15 * rotSign)));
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
          d={`M ${RADAR_CENTER} ${batterY.toFixed(1)} L ${wedgeLeftX.toFixed(1)} ${wedgeLeftY.toFixed(1)} L ${wedgeRightX.toFixed(1)} ${wedgeRightY.toFixed(1)} Z`}
          fill={aimColor}
          fillOpacity={0.22}
        />
        <line
          data-testid="cricket-radar-aim-line"
          x1={RADAR_CENTER}
          y1={batterY.toFixed(1)}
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
          action === 'throw' ||
          action === 'return_throw' ||
          action === 'celebrate_run' ||
          action === 'celebrate';
        const isActionHighlight =
          action === 'catch' ||
          action === 'pickup' ||
          action === 'throw' ||
          action === 'return_throw' ||
          action === 'celebrate';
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
        data-testid="cricket-radar-batter"
        cx={RADAR_CENTER}
        cy={batterY.toFixed(1)}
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
        {isFrontCam ? 'O' : 'L'}
      </text>
      <text
        data-testid="cricket-radar-right-label"
        x={110}
        y={62.5}
        textAnchor="end"
        fontSize="7.5"
        fill="rgba(255, 255, 255, 0.85)"
      >
        {isFrontCam ? 'L' : 'O'}
      </text>
    </svg>
  );
}

/**
 * Formats a resolved engine ballBanner into display props for the Center-Screen Outcome Card.
 */
export function formatBallOutcomeCard(ballBanner) {
  if (!ballBanner || typeof ballBanner !== 'object') return null;
  const kind = ballBanner.kind || 'dot';
  const runs = Math.max(0, Math.round(Number(ballBanner.runs) || 0));
  const cleanText = (val) => String(val || '').replace(/!+/g, '').trim();

  if (kind === 'six') {
    const details = [];
    if (ballBanner.shotName) details.push(cleanText(ballBanner.shotName));
    if (ballBanner.distanceM > 0) details.push(`${Math.round(ballBanner.distanceM)}m`);
    if (ballBanner.timingGrade === 'perfect') details.push('Perfect');
    else if (ballBanner.timingGrade === 'good') details.push('Good');
    return {
      kind: 'six',
      badge: '6',
      title: 'SIX',
      subline: cleanText(ballBanner.subline) || details.join(' · ') || 'Maximum',
      cardClass:
        'border-amber-300/90 bg-amber-500/95 text-slate-950 ring-4 ring-amber-300/40 px-6 py-3.5 min-w-[180px] max-w-[290px]',
      badgeClass: 'font-mono text-4xl sm:text-5xl font-semibold leading-none tabular-nums text-slate-950',
      titleClass: 'font-display text-base sm:text-lg font-semibold leading-tight text-slate-950',
      sublineClass: 'font-mono text-[11px] sm:text-xs font-medium tabular-nums text-slate-900/90',
    };
  }

  if (kind === 'four') {
    const details = [];
    if (ballBanner.shotName) details.push(cleanText(ballBanner.shotName));
    if (ballBanner.distanceM > 0) details.push(`${Math.round(ballBanner.distanceM)}m`);
    return {
      kind: 'four',
      badge: '4',
      title: 'FOUR',
      subline: cleanText(ballBanner.subline) || details.join(' · ') || 'Boundary',
      cardClass:
        'border-emerald-300/90 bg-emerald-600/95 text-white ring-2 ring-amber-300/45 px-5 py-3 min-w-[168px] max-w-[280px]',
      badgeClass: 'font-mono text-4xl sm:text-5xl font-semibold leading-none tabular-nums text-amber-200',
      titleClass: 'font-display text-base sm:text-lg font-semibold leading-tight text-white',
      sublineClass: 'font-mono text-[11px] sm:text-xs font-medium tabular-nums text-emerald-50/90',
    };
  }

  if (kind === 'wicket') {
    const headlineClean = cleanText(ballBanner.headline);
    const dismissalSubline =
      cleanText(ballBanner.subline) ||
      (ballBanner.dismissalType === 'bowled'
        ? 'Bowled · Timber'
        : ballBanner.dismissalType === 'lbw'
          ? 'LBW · Trapped in front'
          : ballBanner.isCaughtBehind || ballBanner.catchZone === 'keeper' || /^caught behind$/i.test(headlineClean)
            ? 'Caught Behind · Wicketkeeper'
            : ballBanner.isSlipCatch || ballBanner.catchZone === 'slip' || /^slip catch$/i.test(headlineClean)
              ? `Slip Catch · ${cleanText(ballBanner.caughtBy) || 'Slip'}`
              : 'Caught');
    return {
      kind: 'wicket',
      badge: 'OUT',
      title: cleanText(ballBanner.headline) || 'Wicket',
      subline: dismissalSubline,
      cardClass:
        'border-rose-300/85 bg-rose-600/95 text-white ring-2 ring-rose-300/40 px-5 py-3 min-w-[168px] max-w-[280px]',
      badgeClass: 'font-display text-3xl sm:text-4xl font-semibold leading-none text-white',
      titleClass: 'font-display text-xs sm:text-sm font-medium leading-tight text-rose-100',
      sublineClass: 'font-mono text-[11px] sm:text-xs font-medium tabular-nums text-rose-50/95',
    };
  }

  if (kind === 'runs' && runs > 0) {
    const details = [];
    if (ballBanner.shotName) details.push(cleanText(ballBanner.shotName));
    if (ballBanner.distanceM > 0) details.push(`${Math.round(ballBanner.distanceM)}m`);
    return {
      kind: 'runs',
      badge: `+${runs}`,
      title: runs === 1 ? '1 Run' : `${runs} Runs`,
      subline: cleanText(ballBanner.subline) || details.join(' · ') || 'Quick running',
      cardClass:
        'border-sky-400/80 bg-paper-card/95 dark:bg-graphite-card/95 text-paper-ink dark:text-graphite-ink ring-1 ring-sky-400/35 px-4 py-2.5 min-w-[148px] max-w-[250px]',
      badgeClass:
        'font-mono text-2xl sm:text-3xl font-semibold leading-none tabular-nums text-[#15803D] dark:text-[#52B788]',
      titleClass: 'font-display text-xs sm:text-sm font-medium leading-tight text-paper-ink dark:text-graphite-ink',
      sublineClass: 'font-mono text-[11px] font-medium tabular-nums text-paper-muted dark:text-graphite-muted',
    };
  }

  const dotSubline =
    cleanText(ballBanner.subline) ||
    (ballBanner.missReason === 'out_of_reach'
      ? 'Out of reach'
      : cleanText(ballBanner.headline) || 'Dot ball');
  return {
    kind: 'dot',
    badge: '•',
    title: 'Dot ball',
    subline: dotSubline,
    cardClass:
      'border-paper-border/90 dark:border-graphite-border/90 bg-paper-card/90 dark:bg-graphite-card/90 text-paper-muted dark:text-graphite-muted px-4 py-2 min-w-[140px] max-w-[240px]',
    badgeClass: 'font-mono text-2xl font-semibold leading-none text-paper-muted dark:text-graphite-muted',
    titleClass: 'font-display text-xs font-medium leading-tight text-paper-ink dark:text-graphite-ink',
    sublineClass: 'font-mono text-[11px] font-medium text-paper-muted dark:text-graphite-muted',
  };
}

/**
 * Returns translucent broadcast-strip pill styling for a ball outcome card kind.
 */
export function buildStripOutcomePillClass(kind = 'dot') {
  if (kind === 'six') {
    return {
      wrap: 'border-amber-300/85 bg-amber-500/90 text-slate-950 ring-1 ring-amber-200/60',
      badge: 'bg-slate-950/20 text-slate-950',
      detail: 'text-slate-950/85',
    };
  }
  if (kind === 'four') {
    return {
      wrap: 'border-emerald-300/85 bg-emerald-600/90 text-white ring-1 ring-emerald-200/50',
      badge: 'bg-white/20 text-amber-200',
      detail: 'text-emerald-50/90',
    };
  }
  if (kind === 'wicket') {
    return {
      wrap: 'border-rose-300/85 bg-rose-600/90 text-white ring-1 ring-rose-200/50',
      badge: 'bg-white/20 text-white',
      detail: 'text-rose-50/95',
    };
  }
  if (kind === 'runs') {
    return {
      wrap: 'border-sky-300/60 bg-sky-500/25 text-white',
      badge: 'bg-sky-400/25 text-sky-100',
      detail: 'text-slate-200',
    };
  }
  return {
    wrap: 'border-white/20 bg-white/10 text-slate-100',
    badge: 'bg-white/15 text-slate-200',
    detail: 'text-slate-300',
  };
}

/**
 * Converts total legal deliveries bowled into cricket over.ball notation (e.g. 6 -> 0.6, 7 -> 1.1).
 */
export function formatOverBallFromBalls(ballsBowled = 0) {
  const n = Math.max(0, Math.floor(Number(ballsBowled) || 0));
  if (n <= 0) return '0.0';
  const completed = Math.floor((n - 1) / 6);
  const ball = ((n - 1) % 6) + 1;
  return `${completed}.${ball}`;
}

/**
 * Formats an engine bowlerCelebration style key into concise broadcast display text.
 */
export function formatCelebrationLabel(style) {
  const raw = typeof style === 'string' ? style : style?.style || style?.leaderStyle || '';
  switch (String(raw).toLowerCase()) {
    case 'fist_pump':
      return 'Fist Pump';
    case 'airplane':
      return 'Airplane';
    case 'roar':
      return 'Roar';
    case 'shush':
      return 'Shush';
    case 'salute':
      return 'Salute';
    case 'finger_point':
      return 'Send-off';
    case 'chainsaw':
      return 'Chainsaw';
    case 'knee_slide':
      return 'Knee Slide';
    case 'sky_arms':
      return 'Sky Arms';
    case 'thigh_slap':
      return 'Thigh Slap';
    case 'heart_hands':
      return 'Heart Salute';
    case 'bow_crowd':
      return 'Crowd Bow';
    case 'star_jump':
      return 'Star Jump';
    case 'huddle_sky':
      return 'Team Huddle';
    default:
      return '';
  }
}

/**
 * Resolves a non-blocking Wicket Replay badge when a dismissal celebration or replay is active.
 */
export function getWicketReplayBadge(simState) {
  if (!simState || typeof simState !== 'object') return null;
  const ws =
    simState.wicketSequence && typeof simState.wicketSequence === 'object'
      ? simState.wicketSequence
      : null;
  const replay = simState.wicketReplay;
  if (replay && typeof replay === 'object' && replay.active === false) {
    return null;
  }
  const rawStage = String(ws?.stage || replay?.stage || '');
  if (rawStage === 'live_wipe_out' || rawStage === 'batter_walk_in') {
    return null;
  }
  const isWicketPhase =
    simState.phase === 'bowled' ||
    simState.phase === 'lbw' ||
    simState.phase === 'caught' ||
    simState.phase === 'wicket_caught' ||
    Boolean(
      simState.lastShot?.isWicket &&
        simState.lastShot?.dismissalType === 'caught' &&
        simState.phase === 'ball_result'
    );
  const hasActiveWicketSeq = Boolean(
    ws &&
      ws.active !== false &&
      (rawStage === 'live_celebration' ||
        rawStage === 'replay_wipe_in' ||
        rawStage === 'delivery_replay')
  );
  const hasActiveReplay = Boolean(
    hasActiveWicketSeq ||
      (replay &&
        typeof replay === 'object' &&
        replay.active !== false &&
        (replay.active ||
          replay.playing ||
          replay.isPlaying ||
          (Array.isArray(replay.frames) &&
            replay.frames.length > 0 &&
            (isWicketPhase || simState.phase === 'ball_result' || Number(replay.timerSec) > 0))))
  );
  const highlightReplay = simState.shotReplay || simState.replay;
  const hasHighlightReplay = Boolean(
    !hasActiveReplay &&
      !isWicketPhase &&
      highlightReplay &&
      typeof highlightReplay === 'object' &&
      (highlightReplay.active || highlightReplay.playing || highlightReplay.isPlaying)
  );
  if (hasHighlightReplay) {
    const rawKind = String(highlightReplay.kind || highlightReplay.type || 'highlight').toLowerCase();
    const kindLabel =
      rawKind === 'six'
        ? 'Six'
        : rawKind === 'four'
          ? 'Four'
          : rawKind === 'catch'
            ? 'Catch'
            : rawKind === 'wicket'
              ? 'Wicket'
              : 'Highlight';
    return {
      label: `Replay · ${kindLabel}`,
      stage: 'shot_replay',
      isReplay: true,
      broadcastMode: 'replay',
      dismissalType: rawKind,
      dismissalLabel: `Replay · ${kindLabel}`,
      bowlerName: '',
      celebration: null,
      celebrationLabel: '',
    };
  }
  if (!hasActiveReplay && !isWicketPhase) return null;
  const rawType = String(
    replay?.dismissalType ||
      ws?.dismissalType ||
      simState.lastShot?.dismissalType ||
      simState.ballBanner?.dismissalType ||
      (simState.phase === 'bowled'
        ? 'bowled'
        : simState.phase === 'lbw'
          ? 'lbw'
          : simState.phase === 'caught' || simState.phase === 'wicket_caught'
            ? 'caught'
            : 'wicket')
  ).toLowerCase();
  const typeLabel =
    rawType === 'bowled'
      ? 'Bowled'
      : rawType === 'lbw'
        ? 'LBW'
        : rawType === 'caught'
          ? 'Caught'
          : rawType === 'run_out'
            ? 'Run Out'
            : rawType === 'stumped'
              ? 'Stumped'
              : 'Wicket';
  const celebration =
    simState.bowlerCelebration ||
    simState.teamCelebration?.leaderStyle ||
    replay?.bowlerCelebration ||
    ws?.bowlerCelebration ||
    simState.bowler?.celebrationStyle ||
    simState.bowler?.celebration ||
    null;
  const celebrationLabel = formatCelebrationLabel(celebration);
  const bowlerName = cleanCricketCopy(
    replay?.bowlerName ||
      ws?.bowlerName ||
      simState.activeBowler?.shortName ||
      simState.activeBowler?.name ||
      ''
  );
  const stage =
    rawStage === 'bowler_celebration' || replay?.celebrationActive
      ? 'bowler_celebration'
      : rawStage === 'live_celebration'
        ? 'live_celebration'
        : rawStage === 'replay_wipe_in'
          ? 'replay_wipe_in'
          : rawStage === 'delivery_replay'
            ? 'delivery_replay'
            : 'impact_replay';
  const isCelebrationStage = stage === 'bowler_celebration' || stage === 'live_celebration';
  const isReplay = !isCelebrationStage;
  const dismissalLabel = `Replay · ${typeLabel}`;
  const celebrationStageLabel =
    bowlerName && celebrationLabel
      ? `${bowlerName} · ${celebrationLabel}`
      : celebrationLabel || (bowlerName ? `${bowlerName} · Wicket` : dismissalLabel);
  return {
    label: isCelebrationStage ? celebrationStageLabel : dismissalLabel,
    stage,
    isReplay,
    broadcastMode: isReplay ? 'replay' : 'live',
    dismissalType: rawType,
    dismissalLabel,
    bowlerName,
    celebration: typeof celebration === 'string' ? celebration : celebration?.style || null,
    celebrationLabel,
  };
}

/**
 * Resolves live vs replay TV broadcast feed status and any active sliding wipe transition.
 */
export function resolveBroadcastStatus(simState, wicketReplayBadge = undefined) {
  if (!simState || typeof simState !== 'object') {
    return {
      mode: 'live',
      isReplay: false,
      stage: 'live',
      label: 'Live',
      detailLabel: 'Match Feed',
      transition: null,
    };
  }
  const ws =
    simState.wicketSequence && typeof simState.wicketSequence === 'object'
      ? simState.wicketSequence
      : null;
  const wr =
    simState.wicketReplay &&
    typeof simState.wicketReplay === 'object' &&
    simState.wicketReplay.active !== false
      ? simState.wicketReplay
      : null;
  const badge =
    wicketReplayBadge !== undefined ? wicketReplayBadge : getWicketReplayBadge(simState);
  const rawStage = String(ws?.stage || wr?.stage || badge?.stage || '');
  const uiTransition =
    ws?.uiTransition ||
    wr?.uiTransition ||
    (rawStage === 'replay_wipe_in'
      ? 'wipe_to_replay'
      : rawStage === 'live_wipe_out'
        ? 'wipe_to_live'
        : null);
  const rawWipeProgress = Number(ws?.wipeProgress ?? wr?.wipeProgress);
  const wipeProgress = Number.isFinite(rawWipeProgress)
    ? Math.max(0, Math.min(1, rawWipeProgress))
    : null;

  let isReplay = false;
  if (uiTransition === 'wipe_to_replay') {
    isReplay = true;
  } else if (uiTransition === 'wipe_to_live') {
    isReplay = false;
  } else if (ws && typeof ws.broadcastMode === 'string') {
    isReplay = ws.broadcastMode === 'replay';
  } else if (ws && typeof ws.isReplay === 'boolean') {
    isReplay = ws.isReplay;
  } else if (rawStage === 'replay_wipe_in' || rawStage === 'delivery_replay') {
    isReplay = true;
  } else if (rawStage === 'live_celebration' || rawStage === 'bowler_celebration' || rawStage === 'batter_walk_in') {
    isReplay = false;
  } else if (badge) {
    isReplay = Boolean(badge.isReplay);
  }

  const rawType = String(
    badge?.dismissalType ||
      wr?.dismissalType ||
      ws?.dismissalType ||
      simState.lastShot?.dismissalType ||
      simState.ballBanner?.dismissalType ||
      'wicket'
  ).toLowerCase();
  const typeLabel =
    rawType === 'bowled'
      ? 'Bowled'
      : rawType === 'lbw'
        ? 'LBW'
        : rawType === 'caught'
          ? 'Caught'
          : rawType === 'run_out'
            ? 'Run Out'
            : rawType === 'stumped'
              ? 'Stumped'
              : rawType === 'six'
                ? 'Six'
                : rawType === 'four'
                  ? 'Four'
                  : 'Wicket';
  const replayDetail =
    badge?.stage === 'shot_replay'
      ? cleanCricketCopy(badge.label || `Highlight · ${typeLabel}`)
      : `Wicket Delivery · ${typeLabel}`;
  const incoming =
    ws?.incomingBatter ||
    wr?.incomingBatter ||
    simState.batterWalkIn?.incomingBatter ||
    simState.batterWalkIn?.batter ||
    null;
  const incomingShort = cleanCricketCopy(incoming?.shortName || incoming?.name || '');
  const liveReturnSubline = incomingShort ? `Back to Match · ${incomingShort}` : 'Back to Match';

  const transition =
    uiTransition === 'wipe_to_replay'
      ? {
          direction: 'to_replay',
          targetMode: 'replay',
          headline: 'Replay',
          subline: replayDetail,
          progress: wipeProgress,
        }
      : uiTransition === 'wipe_to_live'
        ? {
            direction: 'to_live',
            targetMode: 'live',
            headline: 'Live',
            subline: liveReturnSubline,
            progress: wipeProgress,
          }
        : null;

  return {
    mode: isReplay ? 'replay' : 'live',
    isReplay,
    stage: rawStage || (isReplay ? 'replay' : 'live'),
    label: isReplay ? 'Replay' : 'Live',
    detailLabel: isReplay ? replayDetail : 'Match Feed',
    transition,
  };
}

function matchesBatterIdentity(candidate, target) {
  if (!candidate || !target) return false;
  const cId = candidate.playerId || candidate.id || '';
  const tId = target.playerId || target.id || '';
  if (cId && tId && cId === tId) return true;
  const cName = cleanCricketCopy(candidate.shortName || candidate.name || '');
  const tName = cleanCricketCopy(target.shortName || target.name || '');
  return Boolean(cName && tName && cName === tName);
}

/**
 * Preserves the outgoing dismissed batter on the broadcast HUD throughout live celebration,
 * delivery replay, and the return-to-Live wipe so the incoming batter never flashes at 0 (0) early.
 */
export function resolveHudActiveBatters(simState) {
  const isUserBowling = Boolean(simState?.isUserBowling);
  const rows = isUserBowling
    ? simState?.aiScorecard || simState?.scorecard || []
    : simState?.scorecard || [];
  const ws =
    simState?.wicketSequence && typeof simState.wicketSequence === 'object'
      ? simState.wicketSequence
      : null;
  const wr =
    simState?.wicketReplay &&
    typeof simState.wicketReplay === 'object' &&
    simState.wicketReplay.active !== false
      ? simState.wicketReplay
      : null;
  const dismissed = ws?.dismissedBatter || wr?.dismissedBatter || null;
  const incoming =
    ws?.incomingBatter ||
    wr?.incomingBatter ||
    simState?.batterWalkIn?.incomingBatter ||
    simState?.batterWalkIn?.batter ||
    null;
  const stage = String(ws?.stage || wr?.stage || '');
  const holdDismissed = Boolean(
    dismissed &&
      (ws?.showDismissedBatter === true ||
        wr?.showDismissedBatter === true ||
        stage === 'live_celebration' ||
        stage === 'bowler_celebration' ||
        stage === 'replay_wipe_in' ||
        stage === 'delivery_replay' ||
        stage === 'impact_replay' ||
        stage === 'live_wipe_out')
  );

  if (holdDismissed) {
    const matchedRow =
      (Number.isInteger(dismissed.index) && rows[dismissed.index]) ||
      rows.find((r) => matchesBatterIdentity(r, dismissed)) ||
      null;
    const strikerRow = {
      ...(matchedRow || {}),
      ...dismissed,
      shortName:
        cleanCricketCopy(
          dismissed.shortName ||
            matchedRow?.shortName ||
            dismissed.name ||
            matchedRow?.name ||
            'Batter'
        ) || 'Batter',
      runs: Math.max(0, Number(dismissed.runs ?? matchedRow?.runs) || 0),
      balls: Math.max(0, Number(dismissed.balls ?? matchedRow?.balls) || 0),
    };

    const candidateRows = [
      rows[simState?.nonStrikerIndex],
      rows[simState?.strikerIndex],
      simState?.nonStriker
        ? {
            ...simState.nonStriker,
            shortName: simState.nonStriker.shortName || simState.nonStriker.name,
            runs: Number(simState.nonStriker.runs) || 0,
            balls: Number(simState.nonStriker.balls) || 0,
          }
        : null,
    ].filter(Boolean);

    const nonStrikerRow =
      candidateRows.find(
        (r) => !matchesBatterIdentity(r, dismissed) && !matchesBatterIdentity(r, incoming)
      ) || null;
    const handedness = dismissed.handedness || matchedRow?.handedness || 'RHB';
    return {
      strikerRow,
      nonStrikerRow,
      handedness,
      isLeftHandedStriker: handedness === 'LHB',
      isDismissedOnHud: true,
    };
  }

  const handedness =
    simState?.activeBatterHandedness || simState?.activeBatter?.handedness || 'RHB';
  const strikerRow =
    rows[simState?.strikerIndex] ||
    (simState?.activeBatter
      ? {
          shortName: simState.activeBatter.shortName || simState.activeBatter.name,
          runs: 0,
          balls: 0,
        }
      : { shortName: 'Batter', runs: 0, balls: 0 });
  const nonStrikerRow =
    rows[simState?.nonStrikerIndex] ||
    (simState?.nonStriker
      ? {
          shortName: simState.nonStriker.shortName || simState.nonStriker.name,
          runs: 0,
          balls: 0,
        }
      : null);
  return {
    strikerRow,
    nonStrikerRow,
    handedness,
    isLeftHandedStriker: handedness === 'LHB',
    isDismissedOnHud: false,
  };
}

/**
 * Formats a clean broadcast walk-in callout when a new batter enters after a wicket replay returns to Live.
 */
export function formatBatterWalkInBanner(simState) {
  if (!simState || typeof simState !== 'object' || simState.status !== 'playing') return null;
  const bwi =
    simState.batterWalkIn &&
    typeof simState.batterWalkIn === 'object' &&
    simState.batterWalkIn.active !== false
      ? simState.batterWalkIn
      : null;
  const ws =
    simState.wicketSequence && typeof simState.wicketSequence === 'object'
      ? simState.wicketSequence
      : null;
  if (!bwi?.active && ws?.stage !== 'batter_walk_in') return null;
  const incoming =
    bwi?.incomingBatter ||
    bwi?.batter ||
    ws?.incomingBatter ||
    simState.activeBatter ||
    null;
  const batterName = cleanCricketCopy(incoming?.name || incoming?.shortName || '');
  if (!batterName) return null;
  const phaseLabel = bwi?.phase === 'taking_guard' ? 'Taking guard' : 'Walking to crease';
  const hand = (bwi?.handedness || incoming?.handedness) === 'LHB' ? 'LHB' : '';
  return {
    batterName,
    headline: `New batter · ${batterName}`,
    detail: hand ? `${hand} · ${phaseLabel}` : phaseLabel,
    phase: bwi?.phase || 'walking',
  };
}

/**
 * Formats an authentic between-overs broadcast summary pill during the overBreak breather.
 */
export function formatOverBreakBanner(simState) {
  if (!simState || typeof simState !== 'object' || simState.status !== 'playing') return null;
  const ob = simState.overBreak;
  if (!ob || typeof ob !== 'object' || !ob.active) return null;

  const completedOver = Math.max(
    1,
    Math.floor(Number(ob.completedOver) || Math.floor((Number(simState.ballsBowled) || 6) / 6))
  );
  const sliceStart = (completedOver - 1) * 6;
  const overTokens = Array.isArray(simState.overHistory)
    ? simState.overHistory.slice(sliceStart, sliceStart + 6)
    : [];

  let overRuns = Number.isFinite(Number(ob.overRuns))
    ? Math.max(0, Math.round(Number(ob.overRuns)))
    : null;
  if (overRuns === null && overTokens.length > 0) {
    overRuns = overTokens.reduce((sum, tok) => {
      const n = Number(tok);
      return Number.isFinite(n) ? sum + n : sum;
    }, 0);
  }
  const overWickets = Number.isFinite(Number(ob.overWickets))
    ? Math.max(0, Math.round(Number(ob.overWickets)))
    : overTokens.filter((tok) => tok === 'W').length;

  const parts = [`End of over ${completedOver}`];
  if (overRuns !== null) {
    const runPart = `${overRuns} ${overRuns === 1 ? 'run' : 'runs'}`;
    const wktPart =
      overWickets > 0 ? `, ${overWickets} ${overWickets === 1 ? 'wkt' : 'wkts'}` : '';
    parts.push(`${runPart}${wktPart}`);
  } else if (ob.thisOverSummary) {
    const cleaned = cleanCricketCopy(ob.thisOverSummary);
    if (cleaned) parts.push(cleaned);
  }

  const teamCode = cleanCricketCopy(
    (simState.isUserBowling ? simState.opponentTeam?.code : simState.playerTeam?.code) || ''
  );
  const runs = Math.max(0, Math.round(Number(ob.runs ?? simState.runs) || 0));
  const wickets = Math.max(0, Math.round(Number(ob.wickets ?? simState.wickets) || 0));
  parts.push(`${teamCode ? `${teamCode} ` : ''}${runs}-${wickets}`);

  const nextBowler = cleanCricketCopy(ob.nextBowlerName || '');
  if (nextBowler) {
    parts.push(`Next: ${nextBowler}`);
  } else if (
    Number.isFinite(Number(ob.runsNeeded)) &&
    Number(ob.runsNeeded) > 0 &&
    Number.isFinite(Number(ob.ballsRemaining))
  ) {
    parts.push(`Need ${Math.round(Number(ob.runsNeeded))} off ${Math.round(Number(ob.ballsRemaining))}`);
  }

  return {
    completedOver,
    overRuns,
    overWickets,
    nextBowlerName: nextBowler,
    headline: parts.join(' · '),
  };
}

/**
 * Formats a full-team wicket celebration callout banner during live_celebration while outgoing batter is marked OUT.
 */
export function formatTeamCelebrationBanner(simState) {
  if (!simState || typeof simState !== 'object' || simState.status !== 'playing') return null;
  if (simState.phase === 'drs_prompt' || simState.phase === 'drs_review') return null;
  const ws =
    simState.wicketSequence && typeof simState.wicketSequence === 'object'
      ? simState.wicketSequence
      : null;
  const wr =
    simState.wicketReplay &&
    typeof simState.wicketReplay === 'object' &&
    simState.wicketReplay.active !== false
      ? simState.wicketReplay
      : null;
  const stage = String(ws?.stage || wr?.stage || '');
  if (
    stage === 'replay_wipe_in' ||
    stage === 'delivery_replay' ||
    stage === 'live_wipe_out' ||
    stage === 'batter_walk_in'
  ) {
    return null;
  }
  const isCelebrationActive =
    stage === 'live_celebration' ||
    stage === 'bowler_celebration' ||
    Boolean(simState.teamCelebration?.active);
  if (!isCelebrationActive) return null;

  const teamCode = cleanCricketCopy(
    (simState.isUserBowling ? simState.playerTeam?.code : simState.opponentTeam?.code) || ''
  );
  const bowlerName = cleanCricketCopy(
    wr?.bowlerName ||
      ws?.bowlerName ||
      simState.activeBowler?.shortName ||
      simState.activeBowler?.name ||
      ''
  );
  const styleRaw =
    simState.teamCelebration?.leaderStyle ||
    simState.bowlerCelebration ||
    wr?.bowlerCelebration ||
    ws?.bowlerCelebration ||
    simState.bowler?.celebrationStyle ||
    '';
  const celebrationLabel = formatCelebrationLabel(styleRaw);
  const dismissed =
    ws?.dismissedBatter ||
    wr?.dismissedBatter ||
    simState.dismissedBatterWalkOff?.batter ||
    null;
  const dismissedName = cleanCricketCopy(dismissed?.shortName || dismissed?.name || '');
  const hasDismissedScore =
    dismissed && (dismissed.runs !== undefined || dismissed.balls !== undefined);
  const dismissedScore = hasDismissedScore
    ? `${Math.max(0, Number(dismissed.runs) || 0)} (${Math.max(0, Number(dismissed.balls) || 0)})`
    : '';
  const detail = dismissedName
    ? `${dismissedName}${dismissedScore ? ` ${dismissedScore}` : ''} OUT`
    : 'Wicket · OUT';

  const headlineParts = [teamCode ? `${teamCode} Team Celebration` : 'Team Celebration'];
  if (bowlerName && celebrationLabel) {
    headlineParts.push(`${bowlerName} · ${celebrationLabel}`);
  } else if (bowlerName) {
    headlineParts.push(bowlerName);
  } else if (celebrationLabel) {
    headlineParts.push(celebrationLabel);
  }

  return {
    headline: headlineParts.join(' · '),
    detail,
    celebrationLabel,
    dismissedName,
    anchorType: simState.teamCelebration?.anchorType || 'bowler',
  };
}

/**
 * Formats a subtle broadcast readiness pill when the ball is thrown back to the keeper or fielders reset to their marks.
 */
export function formatFieldReadinessBanner(simState) {
  if (!simState || typeof simState !== 'object' || simState.status !== 'playing') return null;
  if (simState.overBreak?.active || simState.batterWalkIn?.active) return null;
  if (simState.wicketSequence?.active || simState.teamCelebration?.active) return null;
  if (simState.wicketReplay && simState.wicketReplay.active !== false && simState.wicketReplay.stage) {
    return null;
  }

  const returnPhase = simState.fielding?.phase;
  const rt = simState.fielding?.returnThrow;
  if (
    returnPhase === 'return_to_keeper' ||
    (rt?.active && rt?.phase === 'return_to_keeper')
  ) {
    return {
      kind: 'ball_return',
      headline: 'Return throw to keeper',
      displacedCount: 0,
    };
  }

  if (simState.phase === 'ready' || simState.phase === 'bowling_aim') {
    const fr = simState.fieldReadiness;
    const displacedCount = Math.max(0, Math.round(Number(fr?.displacedCount) || 0));
    const maxDist = Number(fr?.maxDisplacedDistM);
    const explicitWaiting = Boolean(
      fr?.waitingForFielders &&
        (displacedCount > 0 || !Number.isFinite(maxDist) || maxDist > 0.3)
    );
    let fallbackDisplaced = 0;
    if (!fr && (Number(simState.ballsBowled) || 0) > 0 && Array.isArray(simState.fielders)) {
      for (const f of simState.fielders) {
        if (
          f &&
          Number.isFinite(Number(f.homeX)) &&
          Number.isFinite(Number(f.homeZ)) &&
          Math.hypot((Number(f.x) || 0) - Number(f.homeX), (Number(f.z) || 0) - Number(f.homeZ)) > 0.55
        ) {
          fallbackDisplaced += 1;
        }
      }
    }
    const activeCount = explicitWaiting ? Math.max(1, displacedCount) : fallbackDisplaced;
    if (activeCount > 0) {
      return {
        kind: 'fielders_resetting',
        headline:
          activeCount === 1 ? 'Fielder returning to mark' : 'Fielders returning to marks',
        displacedCount: activeCount,
      };
    }
  }
  return null;
}

export function computeBroadcastWipeMotion(progress, reducedMotion = false) {
  const p = Math.max(0, Math.min(1, Number(progress) || 0));
  if (reducedMotion) {
    const fadeOpacity =
      p <= 0.22 ? p / 0.22 : p >= 0.78 ? (1 - p) / 0.22 : 1;
    return {
      translatePct: 0,
      opacity: Math.round(Math.max(0, Math.min(1, fadeOpacity)) * 1000) / 1000,
    };
  }
  let rawTx;
  let rawOp;
  if (p <= 0.22) {
    const t = p / 0.22;
    rawTx = -115 + t * 109;
    rawOp = 0.95 + t * 0.05;
  } else if (p < 0.78) {
    const t = (p - 0.22) / 0.56;
    rawTx = -6 + t * 12;
    rawOp = 1;
  } else {
    const t = (p - 0.78) / 0.22;
    rawTx = 6 + t * 109;
    rawOp = 1 - t * 0.05;
  }
  const roundedTx = Math.round(rawTx * 100) / 100;
  return {
    translatePct: Object.is(roundedTx, -0) ? 0 : roundedTx,
    opacity: Math.round(Math.max(0, Math.min(1, rawOp)) * 1000) / 1000,
  };
}

function prefersReducedMotionNow() {
  try {
    return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  } catch {
    return false;
  }
}

function CricketBroadcastTransition({ wipe }) {
  if (!wipe) return null;
  const isToReplay = wipe.direction === 'to_replay';
  const hasEngineProgress =
    wipe.progress !== null && wipe.progress !== undefined && Number.isFinite(Number(wipe.progress));
  const progressAttr = hasEngineProgress ? Number(wipe.progress).toFixed(2) : 'auto';
  const motion = hasEngineProgress
    ? computeBroadcastWipeMotion(wipe.progress, prefersReducedMotionNow())
    : null;
  return (
    <div
      data-testid="cricket-broadcast-transition"
      data-direction={wipe.direction}
      data-target-mode={wipe.targetMode}
      data-progress={progressAttr}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center overflow-hidden"
    >
      {!hasEngineProgress && (
        <style>{`
          @keyframes wclBroadcastStinger {
            0% { transform: translate3d(-115%, 0, 0); opacity: 0.95; }
            22% { transform: translate3d(-6%, 0, 0); opacity: 1; }
            78% { transform: translate3d(6%, 0, 0); opacity: 1; }
            100% { transform: translate3d(115%, 0, 0); opacity: 0.95; }
          }
          @keyframes wclBroadcastFade {
            0% { opacity: 0; }
            22% { opacity: 1; }
            78% { opacity: 1; }
            100% { opacity: 0; }
          }
          .wcl-broadcast-wipe-track {
            will-change: transform, opacity;
            animation: wclBroadcastFade ${BROADCAST_WIPE_DURATION_MS}ms ease-out both;
          }
          @media (prefers-reduced-motion: no-preference) {
            .wcl-broadcast-wipe-track {
              animation: wclBroadcastStinger ${BROADCAST_WIPE_DURATION_MS}ms linear both;
            }
          }
        `}</style>
      )}
      <div
        key={`${wipe.direction}-${wipe.key || 'engine'}`}
        data-testid="cricket-broadcast-wipe-track"
        className={
          hasEngineProgress
            ? 'flex w-full items-center justify-center'
            : 'wcl-broadcast-wipe-track flex w-full items-center justify-center'
        }
        style={
          motion
            ? {
                willChange: 'transform, opacity',
                transform: `translate3d(${motion.translatePct}%, 0, 0)`,
                opacity: motion.opacity,
              }
            : undefined
        }
      >
        <div
          className={`relative flex w-[115%] max-w-none -skew-x-12 items-center justify-center border-y-2 py-3 sm:py-4 text-white shadow-2xl backdrop-blur-md ${
            isToReplay
              ? 'border-rose-400/85 bg-gradient-to-r from-[#0F172A]/95 via-rose-950/95 to-[#0F172A]/95'
              : 'border-emerald-400/85 bg-gradient-to-r from-[#0F172A]/95 via-emerald-950/95 to-[#0F172A]/95'
          }`}
        >
          <span
            className={`mr-3 h-6 w-1.5 rounded-full ${
              isToReplay ? 'bg-rose-500' : 'bg-[#52B788]'
            }`}
          />
          <div className="flex skew-x-12 items-center gap-2 sm:gap-2.5 px-3">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                isToReplay ? 'bg-rose-400' : 'bg-[#52B788]'
              }`}
            />
            {isToReplay ? (
              <RotateCcw className="h-4 w-4 shrink-0 text-rose-300" />
            ) : (
              <Video className="h-4 w-4 shrink-0 text-emerald-300" />
            )}
            <span className="font-display text-sm sm:text-base font-semibold leading-none text-white whitespace-nowrap">
              {wipe.headline}
            </span>
            {wipe.subline && (
              <span
                className={`font-mono text-[11px] sm:text-xs font-medium leading-none whitespace-nowrap ${
                  isToReplay ? 'text-rose-100/95' : 'text-emerald-100/95'
                }`}
              >
                · {cleanCricketCopy(wipe.subline)}
              </span>
            )}
          </div>
          <span
            className={`ml-3 h-6 w-1.5 rounded-full ${
              isToReplay ? 'bg-amber-400/85' : 'bg-sky-400/85'
            }`}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * Extracts commentator speaker metadata and cleaned text safely across evolving engine/broadcast payloads.
 */
export function extractCommentaryMeta(simState) {
  const rawText = cleanCricketCopy(
    simState?.commentary ||
      simState?.lastCommentary?.text ||
      simState?.commentaryEntry?.text ||
      simState?.latestCommentary?.text ||
      ''
  );
  const meta =
    simState?.commentaryMeta ||
    simState?.lastCommentary ||
    simState?.commentaryEntry ||
    simState?.latestCommentary ||
    simState?.commentarySpeaker ||
    null;
  const fallbackSpeaker =
    !meta?.speakerName && !meta?.speaker && !meta?.name && rawText
      ? selectCommentatorSpeaker({
          type: simState?.lastShot?.isWicket
            ? 'wicket'
            : simState?.lastShot?.runs > 0
              ? 'shot'
              : 'innings_summary',
          runs: simState?.lastShot?.runs || 0,
          isWicket: Boolean(simState?.lastShot?.isWicket),
          isSix: Boolean(simState?.lastShot?.isSix),
          isBoundary4: Boolean(simState?.lastShot?.isBoundary4),
          variationLabel: simState?.delivery?.variationLabel || '',
          bowlerCelebration:
            typeof simState?.bowlerCelebration === 'string'
              ? simState.bowlerCelebration
              : simState?.bowlerCelebration?.style || '',
          closeChase: Boolean(simState?.drama?.closeChase),
          legalBalls: simState?.ballsBowled || 0,
        })
      : null;
  const speakerName = cleanCricketCopy(
    meta?.speakerName || meta?.speaker || meta?.name || fallbackSpeaker?.speakerName || ''
  );
  const speakerRole = cleanCricketCopy(
    meta?.speakerRole || meta?.role || fallbackSpeaker?.speakerRole || ''
  );
  const speakerId = String(
    meta?.speakerId || meta?.id || fallbackSpeaker?.speakerId || ''
  ).trim();
  if (!rawText && !speakerName) {
    return { speakerId: '', speakerName: '', speakerRole: '', text: '' };
  }
  return {
    speakerId: speakerId || (speakerName ? speakerName.toLowerCase().replace(/\s+/g, '_') : 'comm_box'),
    speakerName: speakerName || 'Comm Box',
    speakerRole,
    text: rawText,
  };
}

/**
 * Seeds spoken commentary deduplication keys from a snapshot so static initial setup strings do not speak prematurely.
 */
export function buildInitialSpokenCommentaryKeys(simState) {
  if (!simState || typeof simState !== 'object') {
    return { ballKey: '', walkInKey: '', overKey: '' };
  }
  const meta = extractCommentaryMeta(simState);
  const walkIn = formatBatterWalkInBanner(simState);
  const overBreak = formatOverBreakBanner(simState);
  return {
    ballKey: meta.text ? `ball:${simState.ballsBowled || 0}:${meta.text}` : '',
    walkInKey: walkIn
      ? `walkin:${simState.ballsBowled || 0}:${simState.wickets || 0}:${walkIn.batterName}`
      : '',
    overKey: overBreak ? `over:${overBreak.completedOver}` : '',
  };
}

/**
 * Resolves the next spoken TV broadcast utterance (ball outcome, new batter walk-in, or end-of-over summary)
 * with commentator persona and priority while avoiding duplicate speech across replay/phase transitions.
 */
export function resolveSpokenCommentaryCue(simState, prevKeys = {}) {
  const safePrev = {
    ballKey: prevKeys?.ballKey || '',
    walkInKey: prevKeys?.walkInKey || '',
    overKey: prevKeys?.overKey || '',
  };
  if (
    !simState ||
    typeof simState !== 'object' ||
    simState.guidedPractice?.active ||
    simState.guidedPractice?.completed
  ) {
    return { cue: null, nextKeys: safePrev };
  }

  const meta = extractCommentaryMeta(simState);
  const ballKey = meta.text ? `ball:${simState.ballsBowled || 0}:${meta.text}` : '';
  const overBreak = formatOverBreakBanner(simState);
  const overKey = overBreak ? `over:${overBreak.completedOver}` : '';
  if (
    overBreak &&
    overKey !== safePrev.overKey &&
    !simState.wicketSequence?.active &&
    !simState.batterWalkIn?.active
  ) {
    const teamLabel = cleanCricketCopy(
      (simState.isUserBowling
        ? simState.opponentTeam?.name || simState.opponentTeam?.code
        : simState.playerTeam?.name || simState.playerTeam?.code) || 'Score'
    );
    const runs = Math.max(0, Math.round(Number(simState.overBreak?.runs ?? simState.runs) || 0));
    const wickets = Math.max(
      0,
      Math.round(Number(simState.overBreak?.wickets ?? simState.wickets) || 0)
    );
    const sentences = [`End of over ${overBreak.completedOver}.`];
    if (overBreak.overRuns !== null) {
      const runWord = overBreak.overRuns === 1 ? 'run' : 'runs';
      const wktClause =
        overBreak.overWickets > 0
          ? ` and ${overBreak.overWickets} ${overBreak.overWickets === 1 ? 'wicket' : 'wickets'}`
          : '';
      sentences.push(`${overBreak.overRuns} ${runWord}${wktClause} from the over.`);
    }
    sentences.push(`${teamLabel} ${runs} for ${wickets}.`);
    if (overBreak.nextBowlerName) {
      sentences.push(`${overBreak.nextBowlerName} comes into the attack.`);
    } else if (
      Number(simState.overBreak?.runsNeeded ?? simState.runsNeeded) > 0 &&
      Number(simState.overBreak?.ballsRemaining ?? simState.ballsRemaining) > 0
    ) {
      const rn = Math.round(Number(simState.overBreak?.runsNeeded ?? simState.runsNeeded));
      const br = Math.round(Number(simState.overBreak?.ballsRemaining ?? simState.ballsRemaining));
      sentences.push(`${rn} needed from ${br} ${br === 1 ? 'ball' : 'balls'}.`);
    }
    return {
      cue: {
        kind: 'over_break',
        key: overKey,
        text: cleanCricketCopy(sentences.join(' ')),
        speaker: 'storyteller',
        priority: 'normal',
      },
      nextKeys: {
        ...safePrev,
        ballKey: ballKey || safePrev.ballKey,
        overKey,
      },
    };
  }

  const walkIn = formatBatterWalkInBanner(simState);
  const walkInKey = walkIn
    ? `walkin:${simState.ballsBowled || 0}:${simState.wickets || 0}:${walkIn.batterName}`
    : '';
  if (walkIn && walkInKey !== safePrev.walkInKey) {
    const isLhb = String(walkIn.detail || '').includes('LHB');
    const text = cleanCricketCopy(
      isLhb
        ? `New batter ${walkIn.batterName}, the left-hander, walks in to the crease.`
        : `New batter ${walkIn.batterName} walks in to take guard.`
    );
    return {
      cue: {
        kind: 'batter_walk_in',
        key: walkInKey,
        text,
        speaker: 'storyteller',
        priority: 'normal',
      },
      nextKeys: {
        ...safePrev,
        ballKey: ballKey || safePrev.ballKey,
        walkInKey,
      },
    };
  }

  const hasLiveDeliveryEvent =
    (Number(simState.ballsBowled) || 0) > 0 ||
    Boolean(simState.lastShot) ||
    simState.phase === 'bowled' ||
    simState.phase === 'lbw' ||
    simState.phase === 'caught' ||
    simState.phase === 'wicket_caught' ||
    simState.phase === 'ball_result' ||
    simState.phase === 'drs_prompt' ||
    simState.phase === 'drs_review' ||
    simState.status !== 'playing';

  if (meta.text && hasLiveDeliveryEvent && ballKey !== safePrev.ballKey) {
    const isWicket = Boolean(
      simState.lastShot?.isWicket ||
        simState.ballBanner?.kind === 'wicket' ||
        simState.phase === 'bowled' ||
        simState.phase === 'lbw' ||
        simState.phase === 'caught' ||
        simState.phase === 'wicket_caught' ||
        simState.phase === 'drs_prompt' ||
        simState.wicketSequence?.active
    );
    const isSix = !isWicket && Boolean(simState.lastShot?.isSix || simState.ballBanner?.kind === 'six');
    const isFour =
      !isWicket &&
      !isSix &&
      Boolean(simState.lastShot?.isBoundary4 || simState.ballBanner?.kind === 'four');
    const explicitSpeakerId = String(
      simState.commentaryMeta?.speakerId ||
        simState.lastCommentary?.speakerId ||
        simState.commentaryEntry?.speakerId ||
        simState.latestCommentary?.speakerId ||
        simState.commentarySpeaker?.speakerId ||
        ''
    ).trim();
    const validSpeakers = ['storyteller', 'tactician', 'hype'];
    const speaker = validSpeakers.includes(explicitSpeakerId)
      ? explicitSpeakerId
      : selectCommentatorSpeaker({
          type: isWicket ? 'wicket' : simState.status !== 'playing' ? 'match_end' : 'shot',
          runs: simState.lastShot?.runs || 0,
          isWicket,
          isSix,
          isBoundary4: isFour,
          shotName: isWicket || isSix || isFour ? '' : simState.lastShot?.shotName || '',
          variationLabel:
            isWicket || isSix || isFour ? '' : simState.delivery?.variationLabel || '',
          legalBalls: simState.ballsBowled || 0,
        }).speakerId;
    const priority = isWicket
      ? 'wicket'
      : isSix
        ? 'six'
        : isFour
          ? 'four'
          : simState.drama?.milestoneActive || simState.status !== 'playing'
            ? 'high'
            : 'normal';

    return {
      cue: {
        kind: 'ball_commentary',
        key: ballKey,
        text: meta.text,
        speaker,
        priority,
      },
      nextKeys: {
        ...safePrev,
        ballKey,
      },
    };
  }

  return { cue: null, nextKeys: safePrev };
}

/**
 * Returns Cricbuzz-style badge classes for a commentary ball token or mood.
 */
export function getCommentaryBadgeClass(token = '•', mood = 'dot') {
  const normToken = String(token ?? '•').trim();
  const normMood = String(mood || '').toLowerCase();
  if (normToken === 'W' || normMood === 'wicket') {
    return 'border-rose-500/70 bg-rose-600 text-white';
  }
  if (normToken === '6' || normMood === 'six') {
    return 'border-amber-400/80 bg-amber-500 text-slate-950';
  }
  if (normToken === '4' || normMood === 'four') {
    return 'border-emerald-500/70 bg-emerald-600 text-white';
  }
  if (normMood === 'milestone' || normToken === '50' || normToken === '100') {
    return 'border-amber-400/80 bg-amber-500/20 text-amber-800 dark:text-amber-200';
  }
  if (normToken !== '•' && normToken !== '0' && normToken !== '') {
    return 'border-sky-500/60 bg-sky-500/15 text-sky-800 dark:text-sky-200';
  }
  return 'border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-muted dark:text-graphite-muted';
}

function normalizeCommentaryEntry(raw, fallbackIdx = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const text = cleanCricketCopy(raw.text || raw.commentary || raw.line || '');
  if (!text) return null;
  const isWicket = Boolean(raw.isWicket || raw.token === 'W' || raw.badge === 'W' || raw.mood === 'wicket');
  const runs = Math.max(0, Math.round(Number(raw.runs) || 0));
  const isSix = Boolean(raw.isSix || raw.token === '6' || raw.badge === '6' || runs === 6);
  const isFour = Boolean(raw.isFour || raw.isBoundary4 || raw.token === '4' || raw.badge === '4' || (runs === 4 && !isSix));
  const token = cleanCricketCopy(
    raw.token ||
      raw.badge ||
      (isWicket ? 'W' : isSix ? '6' : isFour ? '4' : runs > 0 ? String(runs) : '•')
  ) || '•';
  const milestone = Number(raw.milestone) > 0 ? Number(raw.milestone) : null;
  const mood =
    raw.mood ||
    raw.highlightMood ||
    (isWicket
      ? 'wicket'
      : isSix
        ? 'six'
        : isFour
          ? 'four'
          : milestone
            ? 'milestone'
            : runs > 0
              ? 'runs'
              : 'dot');
  const speakerName = cleanCricketCopy(raw.speakerName || raw.speaker?.speakerName || raw.speaker || '') || 'Comm Box';
  const speakerRole = cleanCricketCopy(raw.speakerRole || raw.speaker?.speakerRole || '');
  const overBall = cleanCricketCopy(
    raw.overBall || raw.over || (raw.ballsBowled ? formatOverBallFromBalls(raw.ballsBowled) : '0.0')
  );
  return {
    id: String(raw.id || `${overBall}-${token}-${fallbackIdx}`),
    overBall,
    token,
    runs,
    isWicket,
    isFour,
    isSix,
    milestone,
    speakerId: String(raw.speakerId || raw.speaker?.speakerId || ''),
    speakerName,
    speakerRole,
    text,
    shotName: cleanCricketCopy(raw.shotName || ''),
    variationLabel: cleanCricketCopy(raw.variationLabel || ''),
    celebrationLabel: formatCelebrationLabel(raw.bowlerCelebration || raw.celebrationLabel || ''),
    mood,
  };
}

/**
 * Merges engine/broadcast commentaryLog (when available) with locally captured ball-by-ball entries,
 * returning newest-first normalized rows for the Cricbuzz-style Commentary tab.
 */
export function buildBallByBallCommentaryLog(simState, localEntries = []) {
  const source =
    Array.isArray(simState?.commentaryLog) && simState.commentaryLog.length > 0
      ? simState.commentaryLog
      : Array.isArray(localEntries)
        ? localEntries
        : [];
  const normalized = source
    .map((item, idx) => normalizeCommentaryEntry(item, idx))
    .filter(Boolean);
  // If engine log is oldest-first, reverse for newest-first feed display
  const usesEngineLog = Array.isArray(simState?.commentaryLog) && simState.commentaryLog.length > 0;
  if (usesEngineLog && normalized.length > 1) {
    const firstOv = parseFloat(normalized[0].overBall) || 0;
    const lastOv = parseFloat(normalized[normalized.length - 1].overBall) || 0;
    if (lastOv > firstOv) {
      normalized.reverse();
    }
  }
  return normalized;
}

const COMMENTARY_FILTER_OPTIONS = Object.freeze([
  Object.freeze({ id: 'all', label: 'All' }),
  Object.freeze({ id: 'highlights', label: 'Highlights' }),
  Object.freeze({ id: 'boundaries', label: '4s & 6s' }),
  Object.freeze({ id: 'wickets', label: 'Wickets' }),
]);

const MATCH_CENTER_TABS = Object.freeze([
  Object.freeze({ id: 'summary', modalLabel: 'Live', summaryLabel: 'Live', shortLabel: 'Live' }),
  Object.freeze({ id: 'scorecard', modalLabel: 'Scorecard', summaryLabel: 'Scorecard', shortLabel: 'Score' }),
  Object.freeze({ id: 'commentary', modalLabel: 'Commentary', summaryLabel: 'Commentary', shortLabel: 'Comm' }),
  Object.freeze({ id: 'teams', modalLabel: 'Squads', summaryLabel: 'Squads', shortLabel: 'Squads' }),
  Object.freeze({ id: 'wagon', modalLabel: 'Wagon Wheel', summaryLabel: 'Wagon Wheel', shortLabel: 'Wagon' }),
]);

const WCL_CAPTAIN_IDS = new Set([
  'ind_virat_kohli',
  'aus_aaron_finch',
  'eng_eoin_morgan',
  'rsa_temba_bavuma',
  'nzl_kane_williamson',
  'pak_babar_azam',
  'wi_kieron_pollard',
  'sl_dasun_shanaka',
  'ban_mahmudullah',
  'afg_mohammad_nabi',
]);

function resolveTeamCaptainId(squad = []) {
  if (!Array.isArray(squad) || squad.length === 0) return null;
  const explicit = squad.find((p) => p?.isCaptain || p?.captain || WCL_CAPTAIN_IDS.has(p?.id));
  return explicit?.id || squad[0]?.id || null;
}

function buildMatchCenterSubtitle(simState) {
  const modeCfg = getCricketMode(simState?.mode);
  const pitchCfg = simState?.pitchConfig || getCricketPitch(simState?.pitchId);
  const teamA = simState?.playerTeam?.code || 'IND';
  const teamB = simState?.opponentTeam?.code || 'AUS';
  const primaryVenue = String(pitchCfg?.venue || "Lord's")
    .split('·')[0]
    .trim();
  const modeLabel = simState?.isSuperOver ? 'Super Over' : modeCfg?.label || 'Target Blitz';
  return `${teamA} vs ${teamB} · ${modeLabel} · ${primaryVenue} / ${pitchCfg.label}`;
}

function CricketMatchCenterHeader({
  simState,
  variant = 'modal',
  resultBanner = null,
  summaryHeading = null,
  isVictory = false,
  onClose,
  closeTestId = 'cricket-scorecard-close-btn',
  closeLabel = 'Close live scorecard',
}) {
  const isUserBowling = Boolean(simState?.isUserBowling);
  const battingTeam = isUserBowling
    ? simState?.opponentTeam || { code: 'AUS', name: 'Australia', primaryHex: '#d4a017' }
    : simState?.playerTeam || { code: 'IND', name: 'India', primaryHex: '#1b5fd1' };
  const oversLimit = simState?.oversLimit || (simState?.maxBalls ? simState.maxBalls / 6 : 2);
  const ballsBowled = Math.max(0, Number(simState?.ballsBowled) || 0);
  const runs = Math.max(0, Number(simState?.runs) || 0);
  const wickets = Math.max(0, Number(simState?.wickets) || 0);
  const crr = ballsBowled > 0 ? ((runs / ballsBowled) * 6).toFixed(2) : '0.00';
  const hasTarget = simState?.targetRuns !== null && simState?.targetRuns !== undefined;
  const ballsRem = Math.max(0, Number(simState?.ballsRemaining) || 0);
  const runsNeeded = Math.max(0, Number(simState?.runsNeeded) || 0);
  const rrr = hasTarget && ballsRem > 0 ? ((runsNeeded / ballsRem) * 6).toFixed(2) : null;
  const rows = isUserBowling
    ? simState?.aiScorecard || simState?.scorecard || []
    : simState?.scorecard || [];
  const striker = rows[simState?.strikerIndex] || simState?.activeBatter || null;
  const nonStriker = rows[simState?.nonStrikerIndex] || simState?.nonStriker || null;
  const bowler = simState?.activeBowler || null;
  const overs = groupOverHistory(simState?.overHistory);
  const currentOverBalls = overs.length > 0 ? overs[overs.length - 1].balls : [];
  const subtitle = buildMatchCenterSubtitle(simState);
  const equationText =
    variant === 'summary'
      ? isVictory
        ? hasTarget
          ? `Target ${simState.targetRuns} chased`
          : 'Match Won'
        : simState?.inningsOverReason === 'all_out'
          ? 'All out'
          : 'Overs complete'
      : hasTarget
        ? `${isUserBowling ? 'Defend' : 'Target'} ${simState.targetRuns} · Need ${runsNeeded} off ${ballsRem}`
        : '1st Innings';

  return (
    <div
      data-testid="cricket-match-center-header"
      className="shrink-0 w-full border-b border-paper-border dark:border-graphite-border bg-gradient-to-b from-[#15803D]/10 via-paper-card to-paper-card dark:from-[#52B788]/10 dark:via-graphite-card dark:to-graphite-card px-3 sm:px-4 pt-2.5 sm:pt-3 pb-2.5 [@media(max-height:520px)]:py-1.5 text-left"
    >
      {/* Top Broadcast Meta Row */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {variant === 'modal' ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#15803D]/40 bg-[#15803D]/15 px-2 py-0.5 font-mono text-[10px] font-medium text-[#15803D] dark:border-[#52B788]/40 dark:bg-[#52B788]/15 dark:text-[#52B788]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#15803D] dark:bg-[#52B788]" aria-hidden="true" />
                <span>Live</span>
              </span>
            ) : (
              resultBanner && (
                <span
                  data-testid="cricket-result-banner"
                  className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 font-mono text-[10px] sm:text-xs font-semibold ${
                    isVictory
                      ? 'bg-[#15803D] text-white dark:bg-[#52B788] dark:text-[#0F1411]'
                      : 'bg-rose-600 text-white'
                  }`}
                >
                  {resultBanner}
                </span>
              )
            )}
            <p
              data-testid="cricket-mc-breadcrumb"
              className="min-w-0 truncate text-[11px] sm:text-xs font-medium text-paper-muted dark:text-graphite-muted"
            >
              {subtitle}
            </p>
          </div>

          {variant === 'summary' && summaryHeading && (
            <h2
              data-testid="cricket-summary-heading"
              className="font-display text-lg sm:text-xl [@media(max-height:520px)]:text-base font-medium leading-tight text-paper-ink dark:text-graphite-ink"
            >
              {summaryHeading}
            </h2>
          )}
        </div>

        <button
          type="button"
          data-testid={closeTestId}
          aria-label={closeLabel}
          onClick={onClose}
          className="touch-manipulation inline-flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink hover:opacity-85"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Main Cricbuzz Scoreboard Band */}
      <div className="mt-2 [@media(max-height:520px)]:mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex min-w-0 items-baseline gap-2">
          <span
            className="h-5 w-1.5 shrink-0 self-center rounded-full"
            style={{ backgroundColor: battingTeam.primaryHex || '#15803D' }}
            aria-hidden="true"
          />
          <span className="font-display text-base sm:text-lg font-semibold text-paper-ink dark:text-graphite-ink">
            {battingTeam.code}
          </span>
          <span
            data-testid="cricket-mc-live-score"
            className="font-mono text-lg sm:text-xl font-semibold tabular-nums text-paper-ink dark:text-graphite-ink"
          >
            {runs}/{wickets}
          </span>
          <span className="font-mono text-xs sm:text-sm tabular-nums text-paper-muted dark:text-graphite-muted">
            ({simState?.oversText || '0.0'}/{oversLimit} ov)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span
            data-testid="cricket-mc-rates"
            className="inline-flex items-center gap-1.5 rounded-lg border border-paper-border dark:border-graphite-border bg-paper-surface/85 dark:bg-graphite-surface/85 px-2 py-0.5 font-mono text-[10px] sm:text-[11px] tabular-nums text-paper-ink dark:text-graphite-ink"
          >
            <span>CRR {crr}</span>
            {rrr && (
              <>
                <span className="text-paper-muted dark:text-graphite-muted" aria-hidden="true">
                  ·
                </span>
                <span className="text-[#15803D] dark:text-[#52B788]">RRR {rrr}</span>
              </>
            )}
          </span>
          <span
            data-testid="cricket-mc-equation"
            className={`inline-flex items-center rounded-lg border px-2 py-0.5 font-mono text-[10px] sm:text-[11px] font-medium tabular-nums ${
              variant === 'summary' && !isVictory
                ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                : 'border-[#15803D]/35 bg-[#15803D]/10 text-[#15803D] dark:border-[#52B788]/35 dark:bg-[#52B788]/15 dark:text-[#52B788]'
            }`}
          >
            {equationText}
          </span>
        </div>
      </div>

      {/* Active Striker / Non-Striker & Current Bowler Mini-Strip */}
      {(striker || bowler) && (
        <div
          data-testid="cricket-mc-matchup-strip"
          className="mt-2 [@media(max-height:520px)]:mt-1 grid grid-cols-1 gap-1.5 [@media(max-height:520px)]:gap-1 rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/80 dark:bg-graphite-surface/80 px-2.5 py-1.5 [@media(max-height:520px)]:py-1 sm:grid-cols-2 sm:items-center"
        >
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[11px] tabular-nums">
            {striker && (
              <span className="truncate font-semibold text-[#15803D] dark:text-[#52B788]">
                *{striker.shortName || striker.name} {striker.runs || 0}({striker.balls || 0})
              </span>
            )}
            {nonStriker && (
              <span className="truncate text-paper-muted dark:text-graphite-muted">
                {nonStriker.shortName || nonStriker.name} {nonStriker.runs || 0}({nonStriker.balls || 0})
              </span>
            )}
          </div>
          <div className="flex min-w-0 items-center justify-between gap-2 sm:justify-end">
            {bowler && (
              <span className="truncate font-mono text-[11px] tabular-nums text-paper-ink dark:text-graphite-ink">
                {bowler.shortName || bowler.name}{' '}
                <span className="text-paper-muted dark:text-graphite-muted">
                  {bowler.wickets || 0}-{bowler.runs || 0} ({bowler.oversText || '0.0'})
                </span>
              </span>
            )}
            {currentOverBalls.length > 0 && (
              <div className="flex shrink-0 items-center gap-1">
                {currentOverBalls.slice(-6).map((tok, idx) => (
                  <span
                    key={idx}
                    className={`inline-flex h-4 w-4 items-center justify-center rounded-full border font-mono text-[9px] font-medium tabular-nums ${getCommentaryBadgeClass(tok)}`}
                  >
                    {tok}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function CricketMatchCenterSkeleton({
  rows = 5,
  label = 'Loading match center data',
  variant = 'default',
}) {
  return (
    <div
      data-testid="cricket-match-center-skeleton"
      data-variant={variant}
      role="status"
      aria-label={label}
      className="w-full space-y-2 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface/75 dark:bg-graphite-surface/75 p-3"
    >
      <div className="flex items-center justify-between gap-2 border-b border-paper-border/70 dark:border-graphite-border/70 pb-2">
        <div className="h-3.5 w-1/3 rounded bg-paper-border/70 dark:bg-graphite-border/70" />
        <div className="h-3 w-14 rounded-full bg-paper-border/60 dark:bg-graphite-border/60" />
      </div>
      <div className="space-y-1.5 pt-0.5">
        {Array.from({ length: rows }).map((_, idx) =>
          variant === 'commentary' ? (
            <div
              key={idx}
              className="flex items-start gap-2.5 rounded-xl border border-paper-border/60 dark:border-graphite-border/60 bg-paper-card/70 dark:bg-graphite-card/70 p-2.5"
            >
              <div className="flex w-9 shrink-0 flex-col items-center gap-1">
                <div className="h-2.5 w-6 rounded bg-paper-border/60 dark:bg-graphite-border/60" />
                <div className="h-6 w-6 rounded-full bg-paper-border/75 dark:bg-graphite-border/75" />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="h-3.5 w-24 rounded-full bg-paper-border/70 dark:bg-graphite-border/70" />
                <div className="h-3 w-5/6 rounded bg-paper-border/55 dark:bg-graphite-border/55" />
              </div>
            </div>
          ) : variant === 'squads' ? (
            <div
              key={idx}
              className="flex items-center justify-between gap-2 rounded-lg border border-paper-border/60 dark:border-graphite-border/60 px-2.5 py-1.5"
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div className="h-3 w-4 shrink-0 rounded bg-paper-border/60 dark:bg-graphite-border/60" />
                <div className="h-3 w-28 rounded bg-paper-border/75 dark:bg-graphite-border/75" />
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <div className="h-4 w-9 rounded bg-paper-border/60 dark:bg-graphite-border/60" />
                <div className="h-3 w-6 rounded bg-paper-border/70 dark:bg-graphite-border/70" />
              </div>
            </div>
          ) : (
            <div
              key={idx}
              className="flex items-center justify-between gap-2 rounded-lg border border-paper-border/60 dark:border-graphite-border/60 px-2.5 py-2"
            >
              <div className="h-3 w-2/5 rounded bg-paper-border/75 dark:bg-graphite-border/75" />
              <div className="flex items-center gap-2">
                <div className="h-3 w-8 rounded bg-paper-border/60 dark:bg-graphite-border/60" />
                <div className="h-3 w-8 rounded bg-paper-border/60 dark:bg-graphite-border/60" />
                <div className="h-3 w-10 rounded bg-paper-border/60 dark:bg-graphite-border/60" />
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}

function CricketCommentaryFeed({ entries, fallbackMeta, showFilters = false, simState = null }) {
  const [filter, setFilter] = useState('all');
  const safeList = useMemo(() => (Array.isArray(entries) ? entries : []), [entries]);

  const filterCounts = useMemo(() => {
    const wickets = safeList.filter((e) => e.isWicket || e.token === 'W').length;
    const boundaries = safeList.filter((e) => e.isFour || e.isSix || e.token === '4' || e.token === '6').length;
    const highlights = safeList.filter(
      (e) =>
        e.mood === 'wicket' ||
        e.mood === 'six' ||
        e.mood === 'four' ||
        e.mood === 'milestone' ||
        e.mood === 'tension' ||
        e.mood === 'celebrate'
    ).length;
    return { all: safeList.length, highlights, boundaries, wickets };
  }, [safeList]);

  const overSummariesByOverNum = useMemo(() => {
    const map = new Map();
    for (const item of safeList) {
      const parts = String(item.overBall || '').split('.');
      const ovIdx = Number(parts[0]);
      const ballInOv = Number(parts[1]);
      if (!Number.isFinite(ovIdx) || !Number.isFinite(ballInOv) || ballInOv <= 0) continue;
      const overNum = ovIdx + 1;
      const curr = map.get(overNum) || { overNumber: overNum, runs: 0, wickets: 0, balls: [] };
      curr.runs += Number(item.runs) || 0;
      if (item.isWicket || item.token === 'W') curr.wickets += 1;
      curr.balls.unshift(item.token || '•');
      map.set(overNum, curr);
    }
    return map;
  }, [safeList]);

  const filteredEntries = useMemo(() => {
    if (!showFilters || filter === 'all') return safeList;
    if (filter === 'wickets') return safeList.filter((e) => e.isWicket || e.token === 'W');
    if (filter === 'boundaries') return safeList.filter((e) => e.isFour || e.isSix || e.token === '4' || e.token === '6');
    if (filter === 'highlights') {
      return safeList.filter(
        (e) =>
          e.mood === 'wicket' ||
          e.mood === 'six' ||
          e.mood === 'four' ||
          e.mood === 'milestone' ||
          e.mood === 'tension' ||
          e.mood === 'celebrate'
      );
    }
    return safeList;
  }, [safeList, filter, showFilters]);

  if (!entries || entries.length === 0) {
    if (fallbackMeta?.text) {
      return (
        <div
          data-testid="cricket-commentary-feed"
          className="w-full space-y-2 text-left"
        >
          <div className="flex items-start gap-2.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface/75 dark:bg-graphite-surface/75 p-3">
            <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card font-mono text-[10px] font-medium text-paper-muted dark:text-graphite-muted">
              0.0
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center rounded-full border border-[#15803D]/35 bg-[#15803D]/10 dark:border-[#52B788]/35 dark:bg-[#52B788]/15 px-2 py-0.5 font-mono text-[10px] font-medium text-[#15803D] dark:text-[#52B788]">
                  {fallbackMeta.speakerName}
                </span>
                {fallbackMeta.speakerRole && (
                  <span className="text-[10px] text-paper-muted dark:text-graphite-muted">
                    {fallbackMeta.speakerRole}
                  </span>
                )}
              </div>
              <p className="text-xs leading-relaxed text-paper-ink dark:text-graphite-ink">
                {fallbackMeta.text}
              </p>
            </div>
          </div>
        </div>
      );
    }
    return (
      <div data-testid="cricket-commentary-feed" className="w-full">
        <CricketMatchCenterSkeleton
          rows={4}
          variant="commentary"
          label="Waiting for ball-by-ball commentary"
        />
      </div>
    );
  }

  const battingCode = simState?.isUserBowling
    ? simState?.opponentTeam?.code || 'AUS'
    : simState?.playerTeam?.code || 'IND';

  return (
    <div data-testid="cricket-commentary-feed" className="w-full space-y-2 text-left">
      {showFilters && (
        <div
          data-testid="cricket-commentary-filters"
          className="flex flex-wrap items-center gap-1.5 pb-0.5"
        >
          {COMMENTARY_FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id;
            const count = filterCounts[opt.id] ?? 0;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`cricket-comm-filter-${opt.id}`}
                aria-pressed={active}
                onClick={() => setFilter(opt.id)}
                className={`touch-manipulation inline-flex items-center gap-1 shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] sm:text-[11px] font-medium transition-colors ${
                  active
                    ? 'border-[#15803D]/50 bg-[#15803D]/15 text-[#15803D] dark:border-[#52B788]/50 dark:bg-[#52B788]/20 dark:text-[#52B788]'
                    : 'border-paper-border dark:border-graphite-border bg-paper-surface/75 dark:bg-graphite-surface/75 text-paper-muted dark:text-graphite-muted hover:text-paper-ink dark:hover:text-graphite-ink'
                }`}
              >
                <span>{opt.label}</span>
                <span className="font-mono text-[9px] tabular-nums opacity-80">{count}</span>
              </button>
            );
          })}
        </div>
      )}
      {filteredEntries.length === 0 ? (
        <div
          data-testid="cricket-commentary-empty-filter"
          className="rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/75 dark:bg-graphite-surface/75 p-3 text-center text-xs text-paper-muted dark:text-graphite-muted"
        >
          No deliveries match this filter yet.
        </div>
      ) : (
        filteredEntries.map((entry) => {
          const highlightWrap =
            entry.mood === 'wicket'
              ? 'border-rose-500/40 bg-rose-500/10'
              : entry.mood === 'six'
                ? 'border-amber-500/45 bg-amber-500/10'
                : entry.mood === 'four'
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : entry.mood === 'milestone'
                    ? 'border-amber-400/50 bg-amber-500/10'
                    : 'border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/75 dark:bg-graphite-surface/75';
          const overParts = String(entry.overBall || '').split('.');
          const isOverEnd = filter === 'all' && Number(overParts[1]) === 6;
          const overNum = Number(overParts[0]) + 1;
          const overSummary = isOverEnd ? overSummariesByOverNum.get(overNum) : null;

          return (
            <React.Fragment key={entry.id}>
              {overSummary && (
                <div
                  data-testid={`cricket-commentary-over-summary-${overSummary.overNumber}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#15803D]/35 bg-[#15803D]/10 dark:border-[#52B788]/35 dark:bg-[#52B788]/15 px-3 py-2 text-[11px]"
                >
                  <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
                    <span className="font-semibold text-[#15803D] dark:text-[#52B788]">
                      End of Over {overSummary.overNumber}
                    </span>
                    <span className="text-paper-ink dark:text-graphite-ink">
                      {overSummary.runs} {overSummary.runs === 1 ? 'run' : 'runs'}
                      {overSummary.wickets > 0
                        ? ` · ${overSummary.wickets} ${overSummary.wickets === 1 ? 'wkt' : 'wkts'}`
                        : ''}
                    </span>
                    {simState && (
                      <span className="text-paper-muted dark:text-graphite-muted">
                        · {battingCode} {simState.runs}/{simState.wickets}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {overSummary.balls.map((tok, bIdx) => (
                      <span
                        key={bIdx}
                        className={`inline-flex h-5 w-5 items-center justify-center rounded-full border font-mono text-[9px] font-medium tabular-nums ${getCommentaryBadgeClass(tok)}`}
                      >
                        {tok}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div
                data-testid={`cricket-commentary-row-${entry.id}`}
                data-mood={entry.mood}
                className={`flex items-start gap-2.5 rounded-xl border p-2.5 sm:p-3 ${highlightWrap}`}
              >
                <div className="flex w-10 shrink-0 flex-col items-center gap-1 pt-0.5">
                  <span className="font-mono text-[10px] font-medium tabular-nums text-paper-muted dark:text-graphite-muted">
                    {entry.overBall}
                  </span>
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full border font-mono text-[10px] font-semibold tabular-nums ${getCommentaryBadgeClass(entry.token, entry.mood)}`}
                  >
                    {entry.token}
                  </span>
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center rounded-full border border-paper-border dark:border-graphite-border bg-paper-card/90 dark:bg-graphite-card/90 px-2 py-0.5 font-mono text-[10px] font-medium text-paper-ink dark:text-graphite-ink">
                      {entry.speakerName}
                    </span>
                    {entry.speakerRole && (
                      <span className="text-[10px] text-paper-muted dark:text-graphite-muted">
                        {entry.speakerRole}
                      </span>
                    )}
                    {entry.shotName && (
                      <span className="rounded bg-paper-card/80 dark:bg-graphite-card/80 px-1.5 py-0.5 font-mono text-[9px] text-paper-muted dark:text-graphite-muted">
                        {entry.shotName}
                      </span>
                    )}
                    {entry.variationLabel && (
                      <span className="rounded border border-sky-500/35 bg-sky-500/10 px-1.5 py-0.5 font-mono text-[9px] text-sky-800 dark:text-sky-200">
                        {entry.variationLabel}
                      </span>
                    )}
                    {entry.celebrationLabel && (
                      <span className="rounded border border-rose-500/35 bg-rose-500/10 px-1.5 py-0.5 font-mono text-[9px] text-rose-800 dark:text-rose-200">
                        {entry.celebrationLabel}
                      </span>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-paper-ink dark:text-graphite-ink">
                    {entry.text}
                  </p>
                </div>
              </div>
            </React.Fragment>
          );
        })
      )}
    </div>
  );
}

function CricketPlayingXIPanel({ simState }) {
  const playerTeam = simState?.playerTeam || { name: 'Team A', code: 'A', primaryHex: '#15803D' };
  const opponentTeam = simState?.opponentTeam || { name: 'Team B', code: 'B', primaryHex: '#0284C7' };
  const userXI = Array.isArray(simState?.userXI) ? simState.userXI : [];
  const opponentXI = Array.isArray(simState?.opponentXI) ? simState.opponentXI : [];
  const activeBatterId = simState?.activeBatter?.id || null;
  const nonStrikerId = simState?.nonStriker?.id || null;
  const activeBowlerId = simState?.activeBowler?.playerId || simState?.activeBowler?.id || null;
  const isUserBowling = Boolean(simState?.isUserBowling);
  const userCaptainId = resolveTeamCaptainId(userXI);
  const oppCaptainId = resolveTeamCaptainId(opponentXI);

  const renderSquad = (team, squad, sideKey, captainId, sideRoleLabel) => (
    <div
      key={sideKey}
      data-testid={`cricket-teams-${sideKey}`}
      className="min-w-0 overflow-hidden rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface/75 dark:bg-graphite-surface/75"
    >
      <div className="flex items-center justify-between gap-2 border-b border-paper-border dark:border-graphite-border bg-paper-card/85 dark:bg-graphite-card/85 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="h-3.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: team.primaryHex || '#15803D' }}
            aria-hidden="true"
          />
          <span className="truncate font-display text-xs sm:text-sm font-medium text-paper-ink dark:text-graphite-ink">
            {team.name}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="rounded-full border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-1.5 py-0.5 font-mono text-[9px] text-paper-muted dark:text-graphite-muted">
            {sideRoleLabel}
          </span>
          <span className="font-mono text-[10px] font-medium text-paper-muted dark:text-graphite-muted">
            {team.code}
          </span>
        </div>
      </div>

      {squad.length === 0 ? (
        <div className="p-2.5">
          <CricketMatchCenterSkeleton
            rows={4}
            variant="squads"
            label={`Loading ${team.name} XI`}
          />
        </div>
      ) : (
        <ul className="divide-y divide-paper-border/70 dark:divide-graphite-border/70">
          {squad.map((player, idx) => {
            const isStriker = activeBatterId && player.id === activeBatterId;
            const isNonStriker = nonStrikerId && player.id === nonStrikerId;
            const isBowler = activeBowlerId && player.id === activeBowlerId;
            const isCaptain = Boolean(captainId && player.id === captainId);
            const isKeeper = player.role === 'WK' || Boolean(player.isWicketKeeper);
            const rating = Number(
              player?.batting?.overall && player?.bowling?.overall
                ? Math.max(player.batting.overall, player.bowling.overall)
                : player?.batting?.overall || player?.bowling?.overall || player?.rating || 0
            );
            return (
              <li
                key={player.id || idx}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-left text-[11px] sm:text-xs ${
                  isStriker
                    ? 'bg-[#15803D]/10 dark:bg-[#52B788]/15'
                    : isBowler
                      ? 'bg-sky-500/10'
                      : ''
                }`}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="w-5 shrink-0 font-mono text-[10px] tabular-nums text-paper-muted dark:text-graphite-muted">
                    {player.jerseyNumber ?? idx + 1}
                  </span>
                  <span className="truncate font-medium text-paper-ink dark:text-graphite-ink">
                    {isStriker ? '*' : ''}
                    {player.name || player.shortName}
                  </span>
                  {isCaptain && (
                    <span
                      data-testid={`cricket-squad-captain-${sideKey}`}
                      title="Captain"
                      className="shrink-0 rounded border border-[#15803D]/40 bg-[#15803D]/15 px-1 py-0.5 font-mono text-[9px] font-semibold leading-none text-[#15803D] dark:border-[#52B788]/40 dark:bg-[#52B788]/15 dark:text-[#52B788]"
                    >
                      C
                    </span>
                  )}
                  {player.handedness === 'LHB' && (
                    <span className="shrink-0 rounded border border-amber-500/40 bg-amber-500/15 px-1 py-0.5 font-mono text-[9px] leading-none text-amber-800 dark:text-amber-300">
                      LHB
                    </span>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {isStriker && (
                    <span className="rounded border border-[#15803D]/40 bg-[#15803D]/15 px-1 py-0.5 font-mono text-[9px] leading-none text-[#15803D] dark:border-[#52B788]/40 dark:bg-[#52B788]/15 dark:text-[#52B788]">
                      Bat
                    </span>
                  )}
                  {isNonStriker && !isStriker && (
                    <span className="rounded border border-paper-border dark:border-graphite-border bg-paper-card/80 dark:bg-graphite-card/80 px-1 py-0.5 font-mono text-[9px] leading-none text-paper-muted dark:text-graphite-muted">
                      Crease
                    </span>
                  )}
                  {isBowler && (
                    <span className="rounded border border-sky-500/40 bg-sky-500/15 px-1 py-0.5 font-mono text-[9px] leading-none text-sky-800 dark:text-sky-200">
                      Bowl
                    </span>
                  )}
                  {isKeeper ? (
                    <span className="rounded border border-sky-500/35 bg-sky-500/10 px-1 py-0.5 font-mono text-[9px] leading-none text-sky-800 dark:text-sky-200">
                      WK
                    </span>
                  ) : (
                    player.role && (
                      <span className="rounded bg-paper-card/80 dark:bg-graphite-card/80 px-1 py-0.5 font-mono text-[9px] leading-none text-paper-muted dark:text-graphite-muted">
                        {player.role}
                      </span>
                    )
                  )}
                  {rating > 0 && (
                    <span className="w-6 text-right font-mono text-[10px] font-medium tabular-nums text-paper-ink dark:text-graphite-ink">
                      {Math.round(rating)}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );

  return (
    <div data-testid="cricket-teams-panel" className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
      {renderSquad(playerTeam, userXI, 'user', userCaptainId, isUserBowling ? 'Bowling XI' : 'Batting XI')}
      {renderSquad(opponentTeam, opponentXI, 'opponent', oppCaptainId, isUserBowling ? 'Batting XI' : 'Bowling XI')}
    </div>
  );
}

function CricketWagonBreakdownPanel({ simState, isDark }) {
  const shots = Array.isArray(simState?.shotHistory) ? simState.shotHistory : [];
  const counts = shots.reduce(
    (acc, shot) => {
      if (!shot || shot.isWicket) return acc;
      const r = Math.max(0, Number(shot.runs) || 0);
      if (shot.isSix || r === 6) acc.sixes += 1;
      else if (shot.isBoundary4 || r === 4) acc.fours += 1;
      else if (r === 3) acc.threes += 1;
      else if (r === 2) acc.twos += 1;
      else if (r === 1) acc.ones += 1;
      if (r > 0) {
        acc.scoring += 1;
        acc.totalRuns += r;
        const deg = Number(shot.dirDeg) || 0;
        if (deg > 18) acc.offRuns += r;
        else if (deg < -18) acc.legRuns += r;
        else acc.straightRuns += r;
      }
      if ((Number(shot.distanceM) || 0) > acc.longest) acc.longest = Math.round(Number(shot.distanceM) || 0);
      return acc;
    },
    {
      ones: 0,
      twos: 0,
      threes: 0,
      fours: 0,
      sixes: 0,
      scoring: 0,
      longest: 0,
      totalRuns: 0,
      offRuns: 0,
      legRuns: 0,
      straightRuns: 0,
    }
  );
  const totalZoneRuns = Math.max(1, counts.totalRuns);
  const legPct = counts.totalRuns > 0 ? Math.round((counts.legRuns / totalZoneRuns) * 100) : 0;
  const straightPct = counts.totalRuns > 0 ? Math.round((counts.straightRuns / totalZoneRuns) * 100) : 0;
  const offPct = counts.totalRuns > 0 ? Math.max(0, 100 - legPct - straightPct) : 0;

  return (
    <div
      data-testid="cricket-wagon-panel"
      className="flex w-full flex-col items-center gap-3 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface/75 dark:bg-graphite-surface/75 p-3 sm:p-4"
    >
      <CricketWagonWheel shotHistory={simState?.shotHistory} isDark={isDark} size="lg" />

      <div className="w-full space-y-1.5 rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/85 dark:bg-graphite-card/85 px-3 py-2">
        <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] font-mono tabular-nums text-paper-muted dark:text-graphite-muted">
          <span>Leg {counts.legRuns} ({legPct}%)</span>
          <span>Straight {counts.straightRuns} ({straightPct}%)</span>
          <span>Off {counts.offRuns} ({offPct}%)</span>
        </div>
        <div className="flex h-2 w-full overflow-hidden rounded-full bg-paper-border/60 dark:bg-graphite-border/60">
          <div className="bg-amber-500 transition-all" style={{ width: `${legPct}%` }} />
          <div className="bg-sky-500 transition-all" style={{ width: `${straightPct}%` }} />
          <div className="bg-[#15803D] dark:bg-[#52B788] transition-all" style={{ width: `${offPct}%` }} />
        </div>
      </div>

      <div className="grid w-full grid-cols-3 gap-1.5 sm:grid-cols-6">
        {[
          { label: '1s', value: counts.ones },
          { label: '2s', value: counts.twos },
          { label: '3s', value: counts.threes },
          { label: '4s', value: counts.fours },
          { label: '6s', value: counts.sixes },
          { label: 'Longest', value: counts.longest > 0 ? `${counts.longest}m` : '—' },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/85 dark:bg-graphite-card/85 px-2 py-1.5 text-center"
          >
            <div className="text-[10px] text-paper-muted dark:text-graphite-muted">{item.label}</div>
            <div className="font-mono text-xs sm:text-sm font-medium tabular-nums text-paper-ink dark:text-graphite-ink">
              {item.value}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CricketLiveOverviewTab({ simState, commentaryEntries, fallbackMeta }) {
  const isUserBowling = Boolean(simState?.isUserBowling);
  const oversLimit = simState?.oversLimit || (simState?.maxBalls ? simState.maxBalls / 6 : 2);
  const ballsBowled = Math.max(0, Number(simState?.ballsBowled) || 0);
  const runs = Math.max(0, Number(simState?.runs) || 0);
  const crr = ballsBowled > 0 ? ((runs / ballsBowled) * 6).toFixed(2) : '0.00';
  const ballsRem = Math.max(0, Number(simState?.ballsRemaining) || 0);
  const runsNeeded = Math.max(0, Number(simState?.runsNeeded) || 0);
  const rrr =
    simState?.targetRuns !== null && simState?.targetRuns !== undefined && ballsRem > 0
      ? ((runsNeeded / ballsRem) * 6).toFixed(2)
      : '—';
  const rows = isUserBowling
    ? simState?.aiScorecard || simState?.scorecard || []
    : simState?.scorecard || [];
  const striker = rows[simState?.strikerIndex] || simState?.activeBatter || null;
  const nonStriker = rows[simState?.nonStrikerIndex] || simState?.nonStriker || null;
  const bowler = simState?.activeBowler || null;
  const partnership = simState?.partnership || { runs: 0, balls: 0 };
  const overs = groupOverHistory(simState?.overHistory);
  const recentComm = commentaryEntries.slice(0, 4);

  return (
    <div data-testid="cricket-live-overview-tab" className="w-full space-y-3 text-left">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/80 dark:bg-graphite-surface/80 px-2.5 py-2">
          <div className="text-[10px] text-paper-muted dark:text-graphite-muted">Score</div>
          <div className="font-mono text-sm font-semibold tabular-nums text-paper-ink dark:text-graphite-ink">
            {runs}/{simState?.wickets || 0} ({simState?.oversText || '0.0'}/{oversLimit})
          </div>
        </div>
        <div className="rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/80 dark:bg-graphite-surface/80 px-2.5 py-2">
          <div className="text-[10px] text-paper-muted dark:text-graphite-muted">CRR / RRR</div>
          <div className="font-mono text-sm font-medium tabular-nums text-paper-ink dark:text-graphite-ink">
            {crr} / {rrr}
          </div>
        </div>
        <div className="rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/80 dark:bg-graphite-surface/80 px-2.5 py-2">
          <div className="text-[10px] text-paper-muted dark:text-graphite-muted">Partnership</div>
          <div className="font-mono text-sm font-medium tabular-nums text-paper-ink dark:text-graphite-ink">
            {partnership.runs} ({partnership.balls})
          </div>
        </div>
        <div className="rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/80 dark:bg-graphite-surface/80 px-2.5 py-2">
          <div className="text-[10px] text-paper-muted dark:text-graphite-muted">
            {simState?.targetRuns !== null && simState?.targetRuns !== undefined ? 'Equation' : 'Innings'}
          </div>
          <div className="font-mono text-xs sm:text-sm font-medium tabular-nums text-[#15803D] dark:text-[#52B788]">
            {simState?.targetRuns !== null && simState?.targetRuns !== undefined
              ? `${runsNeeded} off ${ballsRem}`
              : '1st Innings'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface/75 dark:bg-graphite-surface/75 p-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-medium text-paper-muted dark:text-graphite-muted">
            <span>Batters</span>
            <span className="font-mono">R (B) · 4s/6s · SR</span>
          </div>
          {striker && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-[#15803D] dark:text-[#52B788]">
                *{striker.shortName || striker.name}
              </span>
              <span className="shrink-0 font-mono text-[11px] tabular-nums text-paper-ink dark:text-graphite-ink">
                {striker.runs || 0} ({striker.balls || 0}) · {striker.fours || 0}/{striker.sixes || 0}
              </span>
            </div>
          )}
          {nonStriker && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate text-paper-muted dark:text-graphite-muted">
                {nonStriker.shortName || nonStriker.name}
              </span>
              <span className="shrink-0 font-mono text-[11px] tabular-nums text-paper-muted dark:text-graphite-muted">
                {nonStriker.runs || 0} ({nonStriker.balls || 0}) · {nonStriker.fours || 0}/{nonStriker.sixes || 0}
              </span>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface/75 dark:bg-graphite-surface/75 p-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-medium text-paper-muted dark:text-graphite-muted">
            <span>Bowler</span>
            <span className="font-mono">W-R (Ov) · Econ</span>
          </div>
          {bowler ? (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-paper-ink dark:text-graphite-ink">
                {bowler.shortName || bowler.name}
              </span>
              <span className="shrink-0 font-mono text-[11px] tabular-nums text-paper-ink dark:text-graphite-ink">
                {bowler.wickets || 0}-{bowler.runs || 0} ({bowler.oversText || '0.0'}) ·{' '}
                {formatEconomyRate(bowler.runs, bowler.balls)}
              </span>
            </div>
          ) : (
            <p className="text-xs text-paper-muted dark:text-graphite-muted">Next bowler ready</p>
          )}
          {overs.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 pt-0.5">
              {overs[overs.length - 1].balls.map((tok, idx) => (
                <span
                  key={idx}
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full border font-mono text-[10px] font-medium tabular-nums ${getCommentaryBadgeClass(tok)}`}
                >
                  {tok}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <CricketCommentaryFeed entries={recentComm} fallbackMeta={fallbackMeta} simState={simState} />
    </div>
  );
}

function CricketMatchCenterTabBar({ activeTab, onTabChange, variant = 'modal' }) {
  return (
    <div
      data-testid="cricket-match-center-tabs"
      role="tablist"
      aria-label="Match center sections"
      className="flex shrink-0 min-h-[42px] [@media(max-height:520px)]:min-h-[34px] w-full items-stretch justify-between gap-0.5 sm:gap-1 border-b border-paper-border dark:border-graphite-border bg-paper-surface/60 dark:bg-graphite-surface/60 px-1.5 sm:px-3 overflow-hidden"
    >
      {MATCH_CENTER_TABS.map((tab) => {
        const isActive = activeTab === tab.id;
        const label = variant === 'modal' ? tab.modalLabel : tab.summaryLabel;
        const shortLabel = tab.shortLabel || label;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            data-testid={`cricket-mc-tab-${tab.id}`}
            aria-selected={isActive}
            aria-label={label}
            onClick={() => onTabChange(tab.id)}
            className={`touch-manipulation relative flex min-w-0 flex-1 items-center justify-center whitespace-nowrap border-b-2 px-1 sm:px-2.5 py-2.5 [@media(max-height:520px)]:py-1.5 text-[11px] sm:text-xs font-medium transition-colors ${
              isActive
                ? 'border-[#15803D] bg-[#15803D]/10 text-[#15803D] dark:border-[#52B788] dark:bg-[#52B788]/15 dark:text-[#52B788]'
                : 'border-transparent bg-transparent text-paper-muted dark:text-graphite-muted hover:bg-paper-card/70 dark:hover:bg-graphite-card/70 hover:text-paper-ink dark:hover:text-graphite-ink'
            }`}
          >
            <span aria-hidden="true" className="sm:hidden">{shortLabel}</span>
            <span className="hidden sm:inline">{label}</span>
          </button>
        );
      })}
    </div>
  );
}

const WCL_TUTORIAL_STEPS = Object.freeze([
  Object.freeze({
    id: 'pitch-timing',
    title: 'Read the Pitch & Timing Ring',
    mobileCopy:
      'Color-coded pitch marker (green = full or yorker, blue = good, orange = short) and shrinking ring show the sweet spot.',
    desktopCopy:
      'Color-coded pitch marker (green = full or yorker, blue = good, orange = short) and shrinking ring show the sweet spot.',
  }),
  Object.freeze({
    id: 'play-shot',
    title: 'Play Your Shot',
    mobileCopy:
      'Swipe Left (Leg), Up (Straight), Right (Off), or Down (Defend) as the ball bounces — tap Loft for Sixes or 360° for Modern Shots.',
    desktopCopy:
      'Click Leg / Straight / Off or press A / W / D as the ball bounces — press Space for Loft, S / ↓ to Defend, X to Leave, or C for 360°.',
  }),
  Object.freeze({
    id: 'step-gaps',
    title: 'Step & Find Gaps',
    mobileCopy:
      'Drag left or right before release to adjust guard, and check the Field Radar for open gaps.',
    desktopCopy:
      'Use Q / E to shift guard across the crease and target open gaps on the Field Radar.',
  }),
]);

function CricketTutorialOverlay({ step, onBack, onNext, onSkip, onStartPractice }) {
  const [shotBookOpen, setShotBookOpen] = useState(false);
  const safeStep = Math.max(0, Math.min(WCL_TUTORIAL_STEPS.length - 1, Number(step) || 0));
  const current = WCL_TUTORIAL_STEPS[safeStep];
  const isLastStep = safeStep === WCL_TUTORIAL_STEPS.length - 1;

  return (
    <div
      data-testid="cricket-tutorial-overlay"
      data-step={safeStep + 1}
      data-scrollable="true"
      role="dialog"
      aria-modal="true"
      aria-label="World Cricket League tutorial"
      onPointerDown={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
      className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/45 dark:bg-slate-950/60 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto overscroll-contain"
    >
      <div className="sb-tile-pop my-auto w-full max-w-[460px] rounded-2xl border border-[#15803D]/35 bg-paper-card/95 dark:bg-graphite-card/95 backdrop-blur-md p-4 sm:p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5">
            {WCL_TUTORIAL_STEPS.map((item, idx) => (
              <span
                key={item.id}
                aria-hidden="true"
                className={`h-1.5 rounded-full transition-all ${
                  idx === safeStep
                    ? 'w-6 bg-[#15803D] dark:bg-[#52B788]'
                    : idx < safeStep
                      ? 'w-3 bg-[#15803D]/45 dark:bg-[#52B788]/45'
                      : 'w-2 bg-paper-border dark:bg-graphite-border'
                }`}
              />
            ))}
            <span className="ml-1.5 whitespace-nowrap shrink-0 font-mono text-[11px] font-medium tabular-nums text-paper-muted dark:text-graphite-muted">
              Step {safeStep + 1} of {WCL_TUTORIAL_STEPS.length}
            </span>
          </div>

          <div className="inline-flex flex-wrap items-center gap-1">
            <button
              type="button"
              data-testid="cricket-tutorial-shotbook-btn"
              aria-expanded={shotBookOpen}
              onClick={() => setShotBookOpen((v) => !v)}
              className={`inline-flex min-h-[36px] items-center rounded-lg border px-2 py-1 font-mono text-[11px] font-medium transition-colors whitespace-nowrap ${
                shotBookOpen
                  ? 'border-sky-500/70 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                  : 'border-paper-border dark:border-graphite-border text-paper-muted dark:text-graphite-muted hover:text-paper-ink dark:hover:text-graphite-ink'
              }`}
            >
              {shotBookOpen ? 'Steps' : 'Shot Book (23)'}
            </button>
            {!isLastStep && onStartPractice && (
              <button
                type="button"
                data-testid="cricket-tutorial-practice-quick"
                onClick={onStartPractice}
                className="inline-flex min-h-[36px] items-center rounded-lg border border-[#15803D]/35 bg-[#15803D]/10 px-2.5 py-1 text-xs font-medium text-[#15803D] dark:border-[#52B788]/40 dark:bg-[#52B788]/15 dark:text-[#52B788] hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                Practice 3 Balls
              </button>
            )}
            <button
              type="button"
              data-testid="cricket-tutorial-skip"
              onClick={onSkip}
              className="inline-flex min-h-[36px] items-center rounded-lg px-2.5 py-1 text-xs font-medium text-paper-muted dark:text-graphite-muted hover:text-paper-ink dark:hover:text-graphite-ink transition-colors"
            >
              Skip
            </button>
          </div>
        </div>

        {shotBookOpen ? (
          <div
            data-testid="cricket-shot-book"
            data-scrollable="true"
            style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
            className="max-h-[300px] overflow-y-auto overscroll-contain space-y-2.5 pr-1 text-left"
          >
            {WCL_SHOT_CATALOG.map((group) => (
              <div
                key={group.category}
                className="rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/85 dark:bg-graphite-surface/85 p-2.5 space-y-1.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-xs font-semibold text-paper-ink dark:text-graphite-ink">
                    {group.category}
                  </span>
                  <span className="font-mono text-[10px] text-paper-muted dark:text-graphite-muted">
                    {group.shots.length} shots
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-1">
                  {group.shots.map((shot) => (
                    <div
                      key={shot.id}
                      className="flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="font-medium text-paper-ink dark:text-graphite-ink whitespace-nowrap">
                        {shot.name}
                      </span>
                      <span className="font-mono text-[10px] text-paper-muted dark:text-graphite-muted text-right truncate">
                        {shot.hint}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
        <>
        {/* Visual Step Illustration */}
        <div className="rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/85 dark:bg-graphite-surface/85 p-3">
          {safeStep === 0 && (
            <div className="flex flex-col items-center gap-2.5">
              <div className="flex items-center justify-center gap-4">
                <div className="flex flex-col items-center gap-1">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border-2 border-emerald-500 bg-emerald-500/15">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  </span>
                  <span className="font-mono text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                    Full / Yorker
                  </span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border-2 border-amber-500 bg-sky-500/15 ring-2 ring-amber-400/40">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-sky-500">
                      <span className="h-2 w-2 rounded-full bg-sky-500" />
                    </span>
                  </span>
                  <span className="font-mono text-[10px] font-medium text-sky-700 dark:text-sky-300">
                    Good · Sweet Spot
                  </span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border-2 border-orange-500 bg-orange-500/15">
                    <span className="h-2.5 w-2.5 rounded-full bg-orange-500" />
                  </span>
                  <span className="font-mono text-[10px] font-medium text-orange-700 dark:text-orange-300">
                    Short
                  </span>
                </div>
              </div>
            </div>
          )}

          {safeStep === 1 && (
            <div className="flex flex-col items-center gap-2">
              <div className="flex md:hidden items-center justify-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-2.5 py-1.5 text-xs font-medium text-paper-ink dark:text-graphite-ink">
                  <ArrowLeft className="h-3.5 w-3.5 text-[#15803D] dark:text-[#52B788]" aria-hidden="true" />
                  <span>Leg</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-xl border border-[#15803D]/45 bg-[#15803D]/15 px-2.5 py-1.5 text-xs font-medium text-[#15803D] dark:text-[#52B788]">
                  <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Straight</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-2.5 py-1.5 text-xs font-medium text-paper-ink dark:text-graphite-ink">
                  <span>Off</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#15803D] dark:text-[#52B788]" aria-hidden="true" />
                </span>
              </div>

              <div className="hidden md:flex items-center justify-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-2.5 py-1.5 font-mono text-xs font-medium text-paper-ink dark:text-graphite-ink">
                  A / ← Leg
                </span>
                <span className="inline-flex items-center gap-1 rounded-xl border border-[#15803D]/45 bg-[#15803D]/15 px-2.5 py-1.5 font-mono text-xs font-medium text-[#15803D] dark:text-[#52B788]">
                  W / ↑ Straight
                </span>
                <span className="inline-flex items-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-2.5 py-1.5 font-mono text-xs font-medium text-paper-ink dark:text-graphite-ink">
                  D / → Off
                </span>
              </div>

              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-amber-800 dark:text-amber-300">
                <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Loft clears the rope for Six</span>
              </span>
            </div>
          )}

          {safeStep === 2 && (
            <div className="flex items-center justify-center gap-4">
              <div className="flex flex-col items-center gap-1.5">
                <div className="flex items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-2.5 py-1.5 font-mono text-[11px] font-medium text-paper-ink dark:text-graphite-ink">
                  <ChevronLeft className="h-3.5 w-3.5 text-[#15803D] dark:text-[#52B788]" aria-hidden="true" />
                  <span>Leg · Mid · Off</span>
                  <ChevronRight className="h-3.5 w-3.5 text-[#15803D] dark:text-[#52B788]" aria-hidden="true" />
                </div>
                <span className="font-mono text-[10px] text-paper-muted dark:text-graphite-muted">
                  Crease Guard
                </span>
              </div>

              <div className="flex flex-col items-center gap-1.5">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#15803D]/50 bg-[#15803D]/15 text-[#15803D] dark:border-[#52B788]/50 dark:bg-[#52B788]/15 dark:text-[#52B788]">
                  <Radar className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="font-mono text-[10px] text-paper-muted dark:text-graphite-muted">
                  Field Radar
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Adaptive Title & Description */}
        <div className="space-y-1.5 text-center">
          <h2 className="font-display text-lg font-medium text-balance text-paper-ink dark:text-graphite-ink">
            {current.title}
          </h2>
          <p
            data-testid="cricket-tutorial-mobile-copy"
            className="md:hidden text-xs leading-relaxed text-pretty text-paper-muted dark:text-graphite-muted"
          >
            {current.mobileCopy}
          </p>
          <p
            data-testid="cricket-tutorial-desktop-copy"
            className="hidden md:block text-xs leading-relaxed text-pretty text-paper-muted dark:text-graphite-muted"
          >
            {current.desktopCopy}
          </p>
        </div>
        </>
        )}

        {/* Footer Navigation */}
        <div className="flex items-center justify-between gap-2 pt-1">
          {safeStep > 0 ? (
            <button
              type="button"
              data-testid="cricket-tutorial-back"
              onClick={onBack}
              className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3.5 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 transition-colors"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back</span>
            </button>
          ) : (
            <span aria-hidden="true" />
          )}

          <div className="flex items-center gap-2">
            {isLastStep && (
              <button
                type="button"
                data-testid="cricket-tutorial-skip-to-match"
                onClick={onSkip}
                className="inline-flex min-h-[42px] items-center rounded-xl px-2.5 py-2 text-xs font-medium text-paper-muted dark:text-graphite-muted hover:text-paper-ink dark:hover:text-graphite-ink transition-colors whitespace-nowrap"
              >
                Skip to Match
              </button>
            )}
            <button
              type="button"
              data-testid="cricket-tutorial-next"
              onClick={onNext}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#15803D] dark:bg-[#52B788] px-4 py-2 text-xs font-semibold text-white dark:text-[#0F1411] hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              {isLastStep ? (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Practice 3 Balls</span>
                </>
              ) : (
                <>
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CricketCoachingCueOverlay({
  guidedPractice,
  phase,
  shotLoft,
  cameraMode,
  isCoarsePointer,
  onSkipPractice,
  onStartMatch,
  onPracticeAgain,
}) {
  if (guidedPractice.completed) {
    return (
      <div
        data-testid="cricket-practice-complete"
        role="region"
        aria-label="Practice complete"
        onPointerDown={(e) => e.stopPropagation()}
        onPointerMove={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/40 dark:bg-slate-950/55 backdrop-blur-sm p-3 sm:p-5"
      >
        <div className="sb-tile-pop w-full max-w-[390px] rounded-2xl border border-[#15803D]/40 bg-paper-card/95 dark:bg-graphite-card/95 backdrop-blur-md p-5 text-center shadow-xl space-y-3.5">
          <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#15803D]/15 text-[#15803D] dark:bg-[#52B788]/15 dark:text-[#52B788]">
            <Trophy className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-lg font-medium text-balance text-paper-ink dark:text-graphite-ink">
              Practice Complete — Match Ready
            </h2>
            <p className="text-xs text-pretty text-paper-muted dark:text-graphite-muted">
              You completed Straight Drive, Cover Drive, and Lofted Six. Step into the stadium for your match.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              data-testid="cricket-practice-again-btn"
              onClick={onPracticeAgain}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3.5 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Practice Again</span>
            </button>
            <button
              type="button"
              data-testid="cricket-practice-start-match-btn"
              onClick={onStartMatch}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#15803D] dark:bg-[#52B788] px-4 py-2 text-xs font-semibold text-white dark:text-[#0F1411] hover:opacity-90 transition-opacity"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>Start Match</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const totalBalls = Math.max(1, Number(guidedPractice.totalBalls) || 3);
  const ballIndex = Math.max(0, Math.min(totalBalls - 1, Number(guidedPractice.ballIndex) || 0));
  const completedBalls = Math.max(0, Number(guidedPractice.completedBalls) || 0);
  const spec = guidedPractice.currentSpec || WCL_GUIDED_PRACTICE_BALLS?.[ballIndex];
  const cue = resolveCoachingCueSpec(spec, cameraMode, shotLoft);
  const inCue = Boolean(guidedPractice.inCueWindow);
  const showCueVisual = phase === 'flight' || phase === 'runup';
  const cleanFeedback = String(guidedPractice.feedbackText || '').replace(/!+/g, '').trim();

  const swipeGeom =
    cue.screenDirection === 'right'
      ? {
          x1: 38,
          y1: 72,
          x2: 142,
          y2: 42,
          headPath: 'M 128 38 L 142 42 L 132 54',
          animValues: '38 72; 138 44; 138 44',
        }
      : cue.screenDirection === 'left'
        ? {
            x1: 142,
            y1: 72,
            x2: 38,
            y2: 42,
            headPath: 'M 52 38 L 38 42 L 48 54',
            animValues: '142 72; 42 44; 42 44',
          }
        : {
            x1: 90,
            y1: 94,
            x2: 90,
            y2: 20,
            headPath: 'M 79 31 L 90 20 L 101 31',
            animValues: '90 94; 90 26; 90 26',
          };
  const cueAccent = cue.loft || inCue ? '#F59E0B' : '#10B981';

  return (
    <div
      data-testid="cricket-coaching-cue"
      data-ball-index={ballIndex}
      data-direction={cue.screenDirection}
      data-in-cue={inCue ? 'true' : 'false'}
      data-input-mode={isCoarsePointer ? 'finger' : 'responsive'}
      className="pointer-events-none absolute inset-0 z-20"
    >
      {/* Top-Center Compact Coaching Progress Pill (cleanly below floating header) */}
      <div className="absolute inset-x-0 top-[calc(max(0.5rem,env(safe-area-inset-top))+56px)] flex flex-col items-center gap-1.5 px-3">
        <div
          data-testid="cricket-practice-pill"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerMove={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          className="pointer-events-auto inline-flex max-w-[95%] items-center gap-2 rounded-full border border-[#15803D]/40 bg-paper-card/95 dark:bg-graphite-card/95 backdrop-blur-md px-3 py-1 shadow-md"
        >
          <span className="inline-flex items-center gap-1" aria-hidden="true">
            {Array.from({ length: totalBalls }, (_, idx) => (
              <span
                key={idx}
                className={`h-2 w-2 rounded-full transition-colors ${
                  idx < completedBalls
                    ? 'bg-[#15803D] dark:bg-[#52B788]'
                    : idx === ballIndex
                      ? 'bg-amber-500 animate-pulse'
                      : 'bg-paper-border dark:bg-graphite-border'
                }`}
              />
            ))}
          </span>
          <span
            data-testid="cricket-practice-progress"
            className="font-mono text-[11px] font-medium tabular-nums text-paper-ink dark:text-graphite-ink whitespace-nowrap"
          >
            Practice {ballIndex + 1}/{totalBalls} · {cue.label}
          </span>
          <button
            type="button"
            data-testid="cricket-practice-skip-btn"
            onClick={onSkipPractice}
            className="inline-flex min-h-[26px] items-center rounded-full border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/90 dark:bg-graphite-surface/90 px-2 py-0.5 text-[10px] font-medium text-paper-muted dark:text-graphite-muted hover:text-paper-ink dark:hover:text-graphite-ink transition-colors"
          >
            Skip
          </button>
        </div>

        {cleanFeedback && (
          <div
            data-testid="cricket-practice-feedback"
            role="status"
            aria-live="polite"
            className={`rounded-full border px-3 py-0.5 text-[11px] font-medium backdrop-blur-md shadow-sm ${
              guidedPractice.lastAttemptResult === 'success'
                ? 'border-emerald-400/80 bg-emerald-600/95 text-white'
                : 'border-amber-500/50 bg-paper-card/95 dark:bg-graphite-card/95 text-amber-800 dark:text-amber-300'
            }`}
          >
            {cleanFeedback}
          </div>
        )}
      </div>

      {/* Live Device-Adaptive Coaching Visual directly over lower-mid pitch (100% pointer-events-none) */}
      {showCueVisual && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[104px] md:bottom-[148px] flex flex-col items-center justify-center px-3">
          {/* Mobile & Tablet (< lg or coarse pointer): Animated Finger Swipe Guide */}
          <div
            data-testid="cricket-coaching-finger"
            className={
              isCoarsePointer
                ? 'flex flex-col items-center gap-1.5'
                : 'flex lg:hidden flex-col items-center gap-1.5'
            }
          >
            {cue.needsLoft && (
              <span
                data-testid="cricket-coaching-loft-hint"
                className="inline-flex items-center gap-1 rounded-full border border-amber-400/80 bg-amber-500/95 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-950 shadow-md animate-pulse"
              >
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Tap Loft first</span>
              </span>
            )}

            <svg
              viewBox="0 0 180 116"
              aria-hidden="true"
              className={`h-24 w-40 drop-shadow-md transition-opacity ${
                inCue ? 'opacity-100' : 'opacity-80'
              }`}
            >
              {/* Origin touch pulse ripple */}
              <circle
                cx={swipeGeom.x1}
                cy={swipeGeom.y1}
                r={10}
                fill="none"
                stroke={cueAccent}
                strokeWidth={2}
                strokeOpacity={0.65}
              >
                <animate
                  attributeName="r"
                  values="8;18;8"
                  dur="1.15s"
                  repeatCount="indefinite"
                />
                <animate
                  attributeName="stroke-opacity"
                  values="0.8;0.1;0.8"
                  dur="1.15s"
                  repeatCount="indefinite"
                />
              </circle>

              {/* Glowing swipe path */}
              <line
                x1={swipeGeom.x1}
                y1={swipeGeom.y1}
                x2={swipeGeom.x2}
                y2={swipeGeom.y2}
                stroke={cueAccent}
                strokeWidth={5}
                strokeLinecap="round"
                strokeDasharray="6 6"
                strokeOpacity={inCue ? 0.95 : 0.7}
              />
              <path
                d={swipeGeom.headPath}
                fill="none"
                stroke={cueAccent}
                strokeWidth={4.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Animated Hand / Finger pointer gliding smoothly along the swipe vector */}
              <g>
                <animateTransform
                  attributeName="transform"
                  type="translate"
                  values={swipeGeom.animValues}
                  keyTimes="0;0.78;1"
                  dur="1.15s"
                  repeatCount="indefinite"
                />
                <circle cx={0} cy={0} r={11} fill={cueAccent} fillOpacity={0.25} />
                <path
                  d="M -3 -8 C -3 -11 3 -11 3 -8 L 3 2 L 7 1 C 9 1 10 3 10 5 L 10 11 C 10 16 6 19 0 19 C -6 19 -10 15 -10 10 L -10 4 C -10 2 -8 1 -6 2 L -3 3 Z"
                  fill="#FFFFFF"
                  stroke="#0F172A"
                  strokeWidth={1.6}
                  strokeLinejoin="round"
                />
              </g>
            </svg>

            <div
              data-testid="cricket-coaching-mobile-prompt"
              className={`rounded-full border px-3.5 py-1 font-mono text-xs font-semibold shadow-lg backdrop-blur-md ${
                inCue
                  ? 'border-amber-300/90 bg-amber-500/95 text-slate-950 ring-2 ring-amber-300/60 animate-pulse'
                  : 'border-paper-border/85 dark:border-graphite-border/85 bg-paper-card/95 dark:bg-graphite-card/95 text-paper-ink dark:text-graphite-ink'
              }`}
            >
              {cue.mobilePrompt}
            </div>
          </div>

          {/* Desktop (>= lg fine pointer): Animated Keyboard Keycaps */}
          <div
            data-testid="cricket-coaching-keycaps"
            className={
              isCoarsePointer
                ? 'hidden'
                : 'hidden lg:flex flex-col items-center gap-2'
            }
          >
            <div className="flex items-center justify-center gap-2">
              {cue.desktopKeys.map((keyLabel, idx) => {
                const isSpace = keyLabel === 'Space';
                const prevWasSpace = idx > 0 && cue.desktopKeys[idx - 1] === 'Space';
                const showOr = idx > 0 && !prevWasSpace;
                return (
                  <React.Fragment key={keyLabel}>
                    {prevWasSpace && (
                      <span className="font-mono text-xs font-semibold text-white drop-shadow">
                        +
                      </span>
                    )}
                    {showOr && (
                      <span className="font-mono text-xs font-medium text-white/90 drop-shadow">
                        or
                      </span>
                    )}
                    <kbd
                      data-testid={`cricket-coaching-key-${keyLabel}`}
                      className={`inline-flex min-h-[40px] ${
                        isSpace ? 'min-w-[74px] px-3' : 'min-w-[42px] px-2.5'
                      } items-center justify-center rounded-xl border border-b-2 font-mono text-sm font-semibold shadow-lg backdrop-blur-md transition-transform ${
                        inCue
                          ? 'border-amber-300/90 bg-amber-500/95 text-slate-950 ring-2 ring-amber-300/60 scale-105 animate-pulse'
                          : 'border-paper-border dark:border-graphite-border bg-paper-card/95 dark:bg-graphite-card/95 text-paper-ink dark:text-graphite-ink'
                      }`}
                    >
                      {keyLabel}
                    </kbd>
                  </React.Fragment>
                );
              })}
            </div>

            <div
              data-testid="cricket-coaching-desktop-prompt"
              className={`rounded-full border px-3.5 py-1 font-mono text-xs font-semibold shadow-lg backdrop-blur-md ${
                inCue
                  ? 'border-amber-300/90 bg-amber-500/95 text-slate-950 ring-2 ring-amber-300/60'
                  : 'border-paper-border/85 dark:border-graphite-border/85 bg-paper-card/95 dark:bg-graphite-card/95 text-paper-ink dark:text-graphite-ink'
              }`}
            >
              {cue.desktopPrompt}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CricketScorecardTable({ simState }) {
  const isUserBowling = Boolean(simState?.isUserBowling);
  const scorecard = Array.isArray(isUserBowling ? simState?.aiScorecard || simState?.scorecard : simState?.scorecard)
    ? (isUserBowling ? simState?.aiScorecard || simState?.scorecard : simState?.scorecard)
    : [];
  const bowlingCard = Array.isArray(simState?.bowlingCard) ? simState.bowlingCard : [];
  const fallOfWickets = Array.isArray(simState?.fallOfWickets) ? simState.fallOfWickets : [];
  const partnership = simState?.partnership || { runs: 0, balls: 0 };
  const activeBowlerId = simState?.activeBowler?.playerId || null;
  const oversLimit = simState?.oversLimit || (simState?.maxBalls ? simState.maxBalls / 6 : 2);
  const firstInnings = simState?.firstInningsSummary || null;
  const battingTeam = isUserBowling
    ? simState?.opponentTeam || { code: 'AUS', name: 'Australia', primaryHex: '#d4a017' }
    : simState?.playerTeam || { code: 'IND', name: 'India', primaryHex: '#1b5fd1' };
  const bowlingTeamCode = isUserBowling
    ? simState?.playerTeam?.code || 'Your'
    : simState?.opponentTeam?.code || 'Opp';
  const ballsBowled = Math.max(0, Number(simState?.ballsBowled) || 0);
  const totalRuns = Math.max(0, Number(simState?.runs) || 0);
  const crr = ballsBowled > 0 ? ((totalRuns / ballsBowled) * 6).toFixed(2) : '0.00';
  const rawExtras = simState?.extras && typeof simState.extras === 'object' ? simState.extras : null;
  const extrasByes = Math.max(0, Number(rawExtras?.byes ?? rawExtras?.b) || 0);
  const extrasLegByes = Math.max(0, Number(rawExtras?.legByes ?? rawExtras?.lb) || 0);
  const extrasWides = Math.max(0, Number(rawExtras?.wides ?? rawExtras?.w) || 0);
  const extrasNoBalls = Math.max(0, Number(rawExtras?.noBalls ?? rawExtras?.nb) || 0);
  const extrasTotal =
    rawExtras && Number.isFinite(Number(rawExtras.total))
      ? Math.max(0, Number(rawExtras.total))
      : extrasByes + extrasLegByes + extrasWides + extrasNoBalls;

  return (
    <div data-testid="cricket-scorecard-table" className="w-full space-y-3 text-left">
      {firstInnings?.summaryText && (
        <div
          data-testid="cricket-scorecard-first-innings"
          className="rounded-xl border border-[#15803D]/30 bg-[#15803D]/10 px-3 py-2 text-[11px] font-medium text-paper-ink dark:text-graphite-ink"
        >
          {simState?.opponentTeam?.code ? `${simState.opponentTeam.code} ` : ''}
          {firstInnings.summaryText}
        </div>
      )}

      {/* Batting Scorecard Table */}
      <div className="overflow-hidden rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface/75 dark:bg-graphite-surface/75">
        <div className="flex items-center justify-between gap-2 border-b border-paper-border dark:border-graphite-border bg-[#15803D]/10 dark:bg-[#52B788]/15 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="h-3.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: battingTeam.primaryHex || '#15803D' }}
              aria-hidden="true"
            />
            <span className="truncate font-display text-xs sm:text-sm font-medium text-paper-ink dark:text-graphite-ink">
              {battingTeam.name || battingTeam.code} Innings
            </span>
          </div>
          <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[#15803D] dark:text-[#52B788]">
            {totalRuns}/{simState?.wickets || 0} ({simState?.oversText || '0.0'} ov)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[11px] sm:text-xs">
            <thead>
              <tr className="border-b border-paper-border dark:border-graphite-border bg-paper-card/70 dark:bg-graphite-card/70 text-[10px] sm:text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                <th scope="col" className="px-2.5 py-2">
                  Batter
                </th>
                <th scope="col" className="px-2 py-2">
                  Status
                </th>
                <th scope="col" className="px-2 py-2 text-right font-mono">
                  R
                </th>
                <th scope="col" className="px-2 py-2 text-right font-mono">
                  B
                </th>
                <th scope="col" className="px-2 py-2 text-right font-mono">
                  4s
                </th>
                <th scope="col" className="px-2 py-2 text-right font-mono">
                  6s
                </th>
                <th scope="col" className="px-2.5 py-2 text-right font-mono">
                  SR
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-paper-border/70 dark:divide-graphite-border/70">
              {scorecard.map((row, idx) => {
                const isStriker = row.status === 'striker';
                const isNotOut = row.status === 'striker' || row.status === 'non_striker';
                const isOut = row.status === 'out';
                const statusLabel = isStriker
                  ? 'batting'
                  : isNotOut
                    ? 'not out'
                    : isOut
                      ? row.dismissalText || 'out'
                      : 'Yet to bat';
                const sr =
                  row.balls > 0
                    ? ((Number(row.runs) / Number(row.balls)) * 100).toFixed(1)
                    : '0.0';
                return (
                  <tr
                    key={row.playerId || idx}
                    data-testid={`cricket-scorecard-batter-${idx}`}
                    className={
                      isStriker
                        ? 'bg-[#15803D]/10 text-paper-ink dark:bg-[#52B788]/15 dark:text-graphite-ink'
                        : 'text-paper-ink dark:text-graphite-ink'
                    }
                  >
                    <td className="px-2.5 py-1.5 font-medium whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <span>
                          {isStriker ? '*' : ''}
                          {row.shortName || row.name}
                        </span>
                        {row.handedness === 'LHB' && (
                          <span
                            data-testid={`cricket-scorecard-hand-${idx}`}
                            className="rounded border border-amber-500/40 bg-amber-500/15 px-1 py-0.5 font-mono text-[9px] font-medium text-amber-800 dark:text-amber-300"
                          >
                            LHB
                          </span>
                        )}
                        {row.role && (
                          <span className="rounded bg-paper-card/80 dark:bg-graphite-card/80 px-1 py-0.5 font-mono text-[9px] text-paper-muted dark:text-graphite-muted">
                            {row.role}
                          </span>
                        )}
                      </span>
                    </td>
                    <td
                      className={`px-2 py-1.5 text-[10px] sm:text-[11px] ${
                        isOut
                          ? 'text-rose-700 dark:text-rose-300'
                          : isNotOut
                            ? 'text-[#15803D] dark:text-[#52B788]'
                            : 'text-paper-muted dark:text-graphite-muted'
                      }`}
                    >
                      {statusLabel}
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono font-semibold tabular-nums">
                      {row.status === 'dnb' ? '—' : row.runs}
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums text-paper-muted dark:text-graphite-muted">
                      {row.status === 'dnb' ? '—' : row.balls}
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums text-paper-muted dark:text-graphite-muted">
                      {row.status === 'dnb' ? '—' : row.fours}
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums text-paper-muted dark:text-graphite-muted">
                      {row.status === 'dnb' ? '—' : row.sixes}
                    </td>
                    <td className="px-2.5 py-1.5 text-right font-mono tabular-nums text-paper-muted dark:text-graphite-muted">
                      {row.status === 'dnb' ? '—' : sr}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr
                data-testid="cricket-scorecard-extras"
                className="border-t border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/80 dark:bg-graphite-surface/80 text-[11px] text-paper-muted dark:text-graphite-muted"
              >
                <td colSpan={2} className="px-2.5 py-1.5 font-medium">
                  Extras
                </td>
                <td colSpan={5} className="px-2.5 py-1.5 text-right font-mono tabular-nums">
                  {extrasTotal} (b {extrasByes}, lb {extrasLegByes}, w {extrasWides}, nb {extrasNoBalls})
                </td>
              </tr>
              <tr
                data-testid="cricket-scorecard-total"
                className="border-t border-paper-border dark:border-graphite-border bg-paper-card/85 dark:bg-graphite-card/85 font-medium text-paper-ink dark:text-graphite-ink"
              >
                <td colSpan={2} className="px-2.5 py-2">
                  Total ({simState?.oversText || '0.0'} / {oversLimit} ov · RR {crr})
                </td>
                <td colSpan={5} className="px-2.5 py-2 text-right font-mono font-semibold tabular-nums">
                  {totalRuns}/{simState?.wickets || 0}
                  {simState?.targetRuns ? ` · Target ${simState.targetRuns}` : ''}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Partnership & Fall of Wickets */}
      <div
        data-testid="cricket-scorecard-fow"
        className="space-y-1.5 rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/60 dark:bg-graphite-surface/60 px-3 py-2 text-[11px]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium text-paper-muted dark:text-graphite-muted">
            Fall of Wickets
          </span>
          <span className="font-mono font-medium tabular-nums text-paper-ink dark:text-graphite-ink">
            Partnership {partnership.runs} ({partnership.balls})
          </span>
        </div>
        {fallOfWickets.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] sm:text-[11px] tabular-nums">
            {fallOfWickets.map((f, fIdx) => (
              <span
                key={fIdx}
                className="rounded-lg border border-paper-border dark:border-graphite-border bg-paper-card/85 dark:bg-graphite-card/85 px-2 py-0.5 text-paper-ink dark:text-graphite-ink"
              >
                {f.wicket}-{f.runs} ({f.batterName}, {f.oversText})
              </span>
            ))}
          </div>
        ) : (
          <span className="block text-[10px] sm:text-[11px] text-paper-muted dark:text-graphite-muted">
            No wickets fallen
          </span>
        )}
      </div>

      {/* Opponent Bowling Figures (O, M, R, W, Econ) */}
      {bowlingCard.length > 0 && (
        <div
          data-testid="cricket-bowling-card"
          className="overflow-hidden rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface/75 dark:bg-graphite-surface/75"
        >
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[11px] sm:text-xs">
              <thead>
                <tr className="border-b border-paper-border dark:border-graphite-border bg-paper-card/70 dark:bg-graphite-card/70 text-[10px] sm:text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                  <th scope="col" className="px-2.5 py-2">
                    {bowlingTeamCode} Bowling
                  </th>
                  <th scope="col" className="px-2 py-2 text-right font-mono">
                    O
                  </th>
                  <th scope="col" className="px-2 py-2 text-right font-mono">
                    M
                  </th>
                  <th scope="col" className="px-2 py-2 text-right font-mono">
                    R
                  </th>
                  <th scope="col" className="px-2 py-2 text-right font-mono">
                    W
                  </th>
                  <th scope="col" className="px-2.5 py-2 text-right font-mono">
                    Econ
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-paper-border/70 dark:divide-graphite-border/70">
                {bowlingCard.map((b, idx) => {
                  const isActive = activeBowlerId && b.playerId === activeBowlerId;
                  return (
                    <tr
                      key={b.playerId || idx}
                      className={
                        isActive
                          ? 'bg-sky-500/10 text-paper-ink dark:text-graphite-ink'
                          : 'text-paper-ink dark:text-graphite-ink'
                      }
                    >
                      <td className="px-2.5 py-1.5 font-medium whitespace-nowrap">
                        {isActive ? '*' : ''}
                        {b.shortName || b.name}
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums text-paper-muted dark:text-graphite-muted">
                        {b.oversText || '0.0'}
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums text-paper-muted dark:text-graphite-muted">
                        {Math.max(0, Number(b.maidens) || 0)}
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums">{b.runs || 0}</td>
                      <td className="px-2 py-1.5 text-right font-mono font-semibold tabular-nums">
                        {b.wickets || 0}
                      </td>
                      <td className="px-2.5 py-1.5 text-right font-mono tabular-nums text-paper-muted dark:text-graphite-muted">
                        {formatEconomyRate(b.runs, b.balls)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function CricketTimingBar({ feedback, compact = false }) {
  const info = formatTimingFeedback(feedback);
  if (!info) return null;
  return (
    <div
      data-testid="cricket-timing-bar"
      data-grade={info.grade}
      data-pos={info.dotPct.toFixed(1)}
      role="status"
      aria-live="polite"
      className={`sb-tile-pop pointer-events-none inline-flex shrink-0 items-center rounded-full border border-white/15 bg-slate-950/55 font-mono text-slate-200 ${
        compact ? 'gap-1.5 px-2 py-0.5 text-[9px] sm:text-[10px]' : 'gap-2 px-3 py-1 text-[10px] shadow-md'
      }`}
    >
      <span className="text-slate-300">Early</span>
      <div className={`relative h-1.5 rounded-full bg-white/15 ${compact ? 'w-14 sm:w-24' : 'w-24 sm:w-32'}`}>
        <span
          className="absolute inset-y-0 left-[38%] w-[24%] rounded-full bg-emerald-400/75"
          aria-hidden="true"
        />
        <span
          className="absolute top-1/2 left-1/2 h-2.5 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-200/90"
          aria-hidden="true"
        />
        <span
          data-testid="cricket-timing-dot"
          className={`absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-[left] duration-150 ${info.dotClass}`}
          style={{ left: `${info.dotPct.toFixed(1)}%` }}
          aria-hidden="true"
        />
      </div>
      <span className="text-slate-300">Late</span>
      <span className={`font-semibold ${info.badgeClass}`}>{info.label}</span>
    </div>
  );
}

function CricketDrsOverlay({ simState, onRequestReview, onDeclineReview, onContinue }) {
  const phase = simState?.phase;
  if (phase !== 'drs_prompt' && phase !== 'drs_review') return null;
  const drs = simState?.drs || {};
  const reviewsLeft = Math.max(0, Number(drs.reviewsLeft) || 0);
  const countdown = Math.max(0, Number(drs.countdownSec) || 0).toFixed(1);
  const review = drs.activeReview || null;
  const isNotOut = Boolean(review?.overturned || review?.verdict === 'NOT OUT');

  return (
    <div
      data-testid="cricket-drs-overlay"
      data-phase={phase}
      data-scrollable="true"
      role="dialog"
      aria-modal="true"
      aria-label="DRS LBW review"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
      className="pointer-events-none absolute inset-0 z-[65] flex items-end sm:items-center justify-center p-3 sm:p-5 pb-6 sm:pb-8 overflow-y-auto overscroll-contain"
    >
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="sb-tile-pop pointer-events-auto my-auto w-full max-w-[380px] rounded-2xl border border-white/20 bg-[#0F172A]/95 text-white backdrop-blur-md p-4 shadow-2xl space-y-3"
      >
        {phase === 'drs_prompt' ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-amber-300">
                  <Shield className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-sm sm:text-base font-semibold text-white truncate">
                    LBW — Review Decision?
                  </h2>
                  <p className="text-[11px] text-slate-300">
                    On-field umpire raised the finger for LBW
                  </p>
                </div>
              </div>
              <span
                data-testid="cricket-drs-countdown"
                className="shrink-0 rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-amber-200"
              >
                {countdown}s
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                data-testid="cricket-drs-review-btn"
                onClick={onRequestReview}
                className="touch-manipulation inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#15803D] dark:bg-[#52B788] px-3 py-2 text-xs font-semibold text-white dark:text-[#0F1411] hover:opacity-90"
              >
                <Shield className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Review ({reviewsLeft} Left)</span>
              </button>
              <button
                type="button"
                data-testid="cricket-drs-decline-btn"
                onClick={onDeclineReview}
                className="touch-manipulation inline-flex min-h-[42px] items-center justify-center rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/20"
              >
                Accept Out
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-2">
              <span className="font-display text-sm font-semibold text-white">
                Hawk-Eye Ball Tracking
              </span>
              <span className="font-mono text-[10px] text-slate-300">
                DRS Review
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-300">Pitching</span>
                <span
                  data-testid="cricket-drs-pitching"
                  className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${getDrsChipClass(review?.pitching, 'pitching')}`}
                >
                  {review?.pitching || 'IN LINE'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-300">Impact</span>
                <span
                  data-testid="cricket-drs-impact"
                  className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${getDrsChipClass(review?.impact, 'impact')}`}
                >
                  {review?.impact || 'IN LINE'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-300">Wickets</span>
                <span
                  data-testid="cricket-drs-wickets"
                  className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${getDrsChipClass(review?.wickets, 'wickets')}`}
                >
                  {review?.wickets || 'HITTING'}
                </span>
              </div>
            </div>

            <div
              data-testid="cricket-drs-verdict"
              className={`rounded-xl border px-3 py-2 text-center font-mono text-xs sm:text-sm font-semibold ${
                isNotOut
                  ? 'border-emerald-400/75 bg-emerald-600/90 text-white'
                  : 'border-rose-400/75 bg-rose-600/90 text-white'
              }`}
            >
              {isNotOut ? 'NOT OUT — OVERTURNED' : 'OUT'}
            </div>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="text-[11px] text-slate-300">
                {review?.retainsReview ? 'Review retained' : 'Review lost'}
              </span>
              <button
                type="button"
                data-testid="cricket-drs-continue-btn"
                onClick={onContinue}
                className="touch-manipulation inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-white/15 border border-white/20 px-4 py-1.5 text-xs font-semibold text-white hover:bg-white/25"
              >
                <span>Continue</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function CricketSuperOverOverlay({ simState, onStartSuperOver, onEndGame }) {
  return (
    <div
      data-testid="cricket-super-over-overlay"
      data-scrollable="true"
      role="dialog"
      aria-modal="true"
      aria-label="Super Over tie-breaker"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
      className="absolute inset-0 z-[65] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto overscroll-contain"
    >
      <div className="sb-tile-pop my-auto w-full max-w-[420px] rounded-2xl border border-amber-400/50 bg-[#0F172A]/95 text-white p-5 text-center shadow-2xl space-y-3.5">
        <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300">
          <Zap className="h-5 w-5" aria-hidden="true" />
        </div>
        <span className="inline-flex rounded-full border border-amber-400/50 bg-amber-500/20 px-3 py-0.5 font-mono text-[11px] font-semibold text-amber-200 tabular-nums">
          {simState?.playerTeam?.code} {simState?.runs || 0}/{simState?.wickets || 0} · Target {simState?.targetRuns}
        </span>
        <div className="space-y-1">
          <h2 className="font-display text-lg sm:text-xl font-semibold text-balance text-white">
            Match Tied — Play Super Over (1 ov · 2W)
          </h2>
          <p className="text-xs text-pretty text-slate-300">
            Scores are level after the regulation chase. Step back in for a six-ball, two-wicket sudden-death decider.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            data-testid="cricket-super-over-btn"
            onClick={onStartSuperOver}
            className="touch-manipulation inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:opacity-90"
          >
            <Zap className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>Start Super Over</span>
          </button>
          <button
            type="button"
            data-testid="cricket-super-over-end-btn"
            onClick={onEndGame}
            className="touch-manipulation inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/20"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>End Game</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function CricketInningsBreakOverlay({ simState, onStartChase, onEndGame }) {
  const targetToChase = simState?.targetSet || (Number(simState?.runs) || 0) + 1;
  return (
    <div
      data-testid="cricket-innings-break-overlay"
      data-scrollable="true"
      role="dialog"
      aria-modal="true"
      aria-label="Innings break"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
      className="absolute inset-0 z-[65] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto overscroll-contain"
    >
      <div className="sb-tile-pop my-auto w-full max-w-[440px] rounded-2xl border border-[#52B788]/50 bg-[#0F172A]/95 text-white p-5 text-center shadow-2xl space-y-3.5">
        <span className="inline-flex rounded-full border border-[#52B788]/50 bg-[#15803D]/30 px-3 py-0.5 font-mono text-[11px] font-semibold text-emerald-200 tabular-nums">
          1st Innings · {simState?.opponentTeam?.code} {simState?.runs || 0}/{simState?.wickets || 0} ({simState?.oversText || '0.0'} ov)
        </span>
        <div className="space-y-1">
          <h2
            data-testid="cricket-innings-break-heading"
            className="font-display text-lg sm:text-xl font-semibold text-balance text-white"
          >
            Innings Break — Target {targetToChase} to Chase
          </h2>
          <p className="text-xs text-pretty text-slate-300">
            Strap on the pads for {simState?.playerTeam?.name || 'your team'} to chase down the exact total you conceded.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            data-testid="cricket-start-chase-btn"
            onClick={onStartChase}
            className="touch-manipulation inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#15803D] dark:bg-[#52B788] px-4 py-2 text-xs font-semibold text-white dark:text-[#0F1411] hover:opacity-90"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>Start Chase</span>
          </button>
          <button
            type="button"
            data-testid="cricket-innings-break-end-btn"
            onClick={onEndGame}
            className="touch-manipulation inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/20"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>End Game</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function CricketBowlingControls({
  simState,
  onSelectDelivery,
  onSelectLengthPreset,
  onSelectBowler,
  onPrimaryAction,
}) {
  const control = simState?.bowlingControl || {};
  const activeBowler = simState?.activeBowler || null;
  const deliveries = getDeliveriesForBowlerStyle(activeBowler?.style);
  const bowlers = Array.isArray(simState?.availableBowlers) ? simState.availableBowlers : [];
  const isAimPhase = simState?.phase === 'bowling_aim';
  const isMeterPhase = simState?.phase === 'bowling_meter';
  const isResultPhase = simState?.phase === 'ball_result';
  const canSwitch = Boolean(simState?.canSwitchBowler && isAimPhase && bowlers.length > 1);
  const sweetCenter = Number(control.sweetSpotCenter) || 0.5;
  const sweetHalf = Number(control.sweetSpotHalfWidth) || 0.12;
  const sweetLeftPct = Math.max(0, (sweetCenter - sweetHalf) * 100);
  const sweetWidthPct = Math.min(100 - sweetLeftPct, sweetHalf * 200);
  const needlePct = Math.max(0, Math.min(100, (Number(control.meterPos) || 0) * 100));
  const actionLabel = isAimPhase
    ? 'Bowl'
    : isMeterPhase
      ? 'Release'
      : isResultPhase
        ? 'Next Ball'
        : 'Bowling';

  return (
    <div
      data-testid="cricket-bowling-hud"
      onPointerDown={(e) => e.stopPropagation()}
      className="pointer-events-auto mb-1.5 w-[calc(100%-1rem)] max-w-[660px] rounded-2xl border border-white/15 bg-[#0F172A]/85 backdrop-blur-md px-2.5 py-2 text-white shadow-lg space-y-1.5"
    >
      {/* Top Row: Delivery Variations + Length Presets + Bowler Selector */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div
          role="radiogroup"
          aria-label="Bowling delivery type"
          className="flex flex-wrap items-center gap-1"
        >
          {deliveries.map((del) => {
            const active = control.deliveryTypeId === del.id;
            return (
              <button
                key={del.id}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={!isAimPhase}
                data-testid={`cricket-delivery-${del.id}`}
                onClick={() => onSelectDelivery(del.id)}
                className={`touch-manipulation h-6 rounded-full border px-2 text-[10px] font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${
                  active
                    ? 'border-[#52B788] bg-[#15803D] text-white'
                    : 'border-white/20 bg-white/10 text-slate-200 hover:bg-white/20'
                }`}
              >
                {del.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          {BOWLING_LENGTH_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={!isAimPhase}
              data-testid={`cricket-bowl-preset-${preset.id}`}
              onClick={() => onSelectLengthPreset(preset.aimZ)}
              className="touch-manipulation h-6 rounded-full border border-white/20 bg-white/10 px-2 font-mono text-[10px] font-medium text-slate-200 hover:bg-white/20 disabled:opacity-50"
            >
              {preset.label}
            </button>
          ))}

          {bowlers.length > 0 && (
            <select
              data-testid="cricket-bowler-select"
              aria-label="Select bowler"
              value={activeBowler?.playerId || ''}
              disabled={!canSwitch}
              onChange={(e) => onSelectBowler(e.target.value)}
              className="h-6 max-w-[132px] rounded-full border border-white/20 bg-slate-900/90 px-2 font-mono text-[10px] font-medium text-slate-100 disabled:opacity-60"
            >
              {bowlers.map((b) => (
                <option key={b.playerId} value={b.playerId}>
                  {b.shortName} (BWL {b.rating})
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Bottom Row: Oscillating Release Timing Meter + Primary Bowl / Release Button */}
      <div className="flex items-center gap-2">
        <div
          data-testid="cricket-bowling-meter"
          data-active={isMeterPhase ? 'true' : 'false'}
          data-quality={control.releaseQuality || ''}
          className="flex-1 min-w-0 space-y-1"
        >
          <div className="flex items-center justify-between font-mono text-[10px] text-slate-300">
            <span>
              {isMeterPhase
                ? 'Tap Release or Space in green zone'
                : isAimPhase
                  ? 'Tap pitch to aim, then Bowl'
                  : control.releaseQuality
                    ? `Release: ${control.releaseQuality}`
                    : 'Delivery in flight'}
            </span>
            <span className="tabular-nums text-slate-200">
              Line {(Number(control.aimX) || 0).toFixed(2)} · Len {(Number(control.aimZ) || 4.8).toFixed(1)}m
            </span>
          </div>
          <div className="relative h-2.5 w-full overflow-hidden rounded-full border border-white/15 bg-white/10">
            <span
              className="absolute inset-y-0 rounded-full bg-emerald-500/75"
              style={{
                left: `${sweetLeftPct.toFixed(1)}%`,
                width: `${sweetWidthPct.toFixed(1)}%`,
              }}
              aria-hidden="true"
            />
            <span
              data-testid="cricket-bowling-meter-needle"
              className={`absolute top-1/2 h-3.5 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                isMeterPhase ? 'bg-amber-400 ring-2 ring-white/80' : 'bg-white/80'
              }`}
              style={{ left: `${needlePct.toFixed(1)}%` }}
              aria-hidden="true"
            />
          </div>
        </div>

        <button
          type="button"
          data-testid="cricket-bowl-action-btn"
          disabled={!isAimPhase && !isMeterPhase && !isResultPhase}
          onClick={onPrimaryAction}
          className={`touch-manipulation shrink-0 inline-flex min-h-[38px] min-w-[92px] items-center justify-center rounded-xl px-4 py-1.5 text-xs font-semibold transition-transform active:scale-95 disabled:opacity-45 ${
            isMeterPhase
              ? 'bg-amber-500 text-slate-950'
              : 'bg-[#15803D] dark:bg-[#52B788] text-white dark:text-[#0F1411]'
          }`}
        >
          {actionLabel}
        </button>
      </div>
    </div>
  );
}

function CricketScorecardModal({
  simState,
  isDark = false,
  inFullscreen = false,
  commentaryEntries = [],
  onClose,
}) {
  const [activeTab, setActiveTab] = useState('scorecard');
  const fallbackMeta = useMemo(() => extractCommentaryMeta(simState), [simState]);
  const resolvedCommentary = useMemo(
    () => buildBallByBallCommentaryLog(simState, commentaryEntries),
    [simState, commentaryEntries]
  );

  return (
    <div
      data-testid="cricket-scorecard-modal"
      data-scrollable="true"
      role="dialog"
      aria-modal="true"
      aria-label="Live match center and scorecard"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
      className={`${inFullscreen ? 'absolute' : 'fixed'} inset-0 z-[70] flex items-center [@media(max-height:520px)]:items-start justify-center bg-slate-950/60 backdrop-blur-sm p-2 sm:p-5 [@media(max-height:520px)]:p-1.5 overflow-y-auto overscroll-contain`}
    >
      <div className="sb-tile-pop my-auto [@media(max-height:520px)]:my-0 w-full max-w-[680px] max-h-[90dvh] [@media(max-height:520px)]:max-h-none flex flex-col rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card shadow-xl overflow-hidden">
        <CricketMatchCenterHeader
          simState={simState}
          variant="modal"
          onClose={onClose}
          closeTestId="cricket-scorecard-close-btn"
          closeLabel="Close live scorecard"
        />

        <CricketMatchCenterTabBar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          variant="modal"
        />

        <div
          data-testid="cricket-scorecard-body"
          data-scrollable="true"
          style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
          className="flex-1 min-h-[160px] overflow-y-auto overscroll-contain p-3 sm:p-4 [@media(max-height:520px)]:p-2.5"
        >
          {activeTab === 'summary' && (
            <CricketLiveOverviewTab
              simState={simState}
              commentaryEntries={resolvedCommentary}
              fallbackMeta={fallbackMeta}
            />
          )}
          {activeTab === 'scorecard' && <CricketScorecardTable simState={simState} />}
          {activeTab === 'commentary' && (
            <CricketCommentaryFeed
              entries={resolvedCommentary}
              fallbackMeta={fallbackMeta}
              showFilters={true}
              simState={simState}
            />
          )}
          {activeTab === 'teams' && <CricketPlayingXIPanel simState={simState} />}
          {activeTab === 'wagon' && (
            <CricketWagonBreakdownPanel simState={simState} isDark={isDark} />
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-paper-border dark:border-graphite-border bg-paper-surface/60 dark:bg-graphite-surface/60 px-3.5 sm:px-4 py-2.5">
          <span className="truncate font-mono text-[10px] sm:text-[11px] text-paper-muted dark:text-graphite-muted">
            Match Center · Live Telemetry
          </span>
          <button
            type="button"
            data-testid="cricket-scorecard-resume-btn"
            onClick={onClose}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-[#15803D] dark:bg-[#52B788] px-4 py-2 text-xs font-semibold text-white dark:text-[#0F1411] hover:opacity-90"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>Back to Match</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function CricketPrematchNudgeModal({
  simState,
  matchRole = 'bat',
  difficulty = 'medium',
  activeChallenge = null,
  onSelectMode,
  onSelectDifficulty,
  onStartMatch,
  onCustomize,
  onOpenTutorial,
  onBack,
}) {
  const modeCfg = getCricketMode(simState?.mode);
  const pitchCfg = simState?.pitchConfig || getCricketPitch(simState?.pitchId);
  const diffCfg = getCricketDifficulty(difficulty);
  const diffMeta = getCricketDifficultyMeta(diffCfg.id);
  const oversLimit =
    simState?.oversLimit || (simState?.maxBalls ? simState.maxBalls / 6 : modeCfg.defaultOvers);
  const maxWickets = simState?.maxWickets || getWicketsForOvers(oversLimit);
  const roleObj =
    CRICKET_MATCH_ROLES.find((r) => r.id === normalizeMatchRole(matchRole)) || CRICKET_MATCH_ROLES[0];
  const playerTeamName = simState?.playerTeam?.name || 'India';
  const opponentTeamName = simState?.opponentTeam?.name || 'Australia';
  const playerTeamHex = simState?.playerTeam?.primaryHex || '#1D4ED8';
  const opponentTeamHex = simState?.opponentTeam?.primaryHex || '#EAB308';
  const challengerName = cleanCricketCopy(activeChallenge?.challengerName || 'Friend');
  const challengeLine = activeChallenge
    ? Number(activeChallenge.challengerRuns) > 0
      ? `Challenge from ${challengerName}: Chase ${activeChallenge.targetRuns} to beat ${activeChallenge.challengerRuns} runs`
      : `Challenge from ${challengerName}: Chase ${activeChallenge.targetRuns} runs`
    : null;

  return (
    <div
      data-testid="cricket-prematch-nudge"
      data-scrollable="true"
      role="dialog"
      aria-modal="true"
      aria-label="Pre-match confirmation"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
      className="absolute inset-0 z-[70] overflow-y-auto overscroll-contain"
    >
      <GameIntroOverlay
        gameId="world-cricket-league"
        testId="cricket-intro-overlay"
        startTestId="cricket-prematch-start-btn"
        backTestId="cricket-intro-back-btn"
        startLabel="Start Match"
        surface="dark"
        onBack={onBack}
        onStart={onStartMatch}
        objective={
          challengeLine ? '' : 'Read the pitch ring and time your swing to chase down the target.'
        }
        controlsHint="Swipe Left, Up, or Right as the ball bounces · Toggle Loft for sixes"
        modeSelector={
          !activeChallenge && onSelectMode ? (
            <div
              role="tablist"
              aria-label="Cricket match formats"
              onClick={(e) => e.stopPropagation()}
              className="mx-auto grid w-full grid-cols-3 gap-1 rounded-2xl border border-[#986BFF]/35 bg-[#0D1638]/90 p-1"
            >
              {CRICKET_LEADERBOARD_TAB_LIST.map((fmt) => {
                const active = modeCfg.id === fmt.mode;
                return (
                  <button
                    key={fmt.mode}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`cricket-intro-mode-${fmt.mode}`}
                    onClick={() => onSelectMode(fmt.mode)}
                    className={`inline-flex min-h-[38px] items-center justify-center rounded-xl px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-gradient-to-b from-[#FFE055] to-[#FFB81C] text-[#080F27] shadow-sm'
                        : 'text-[#D7E0F8] hover:bg-white/10'
                    }`}
                  >
                    {fmt.label}
                  </button>
                );
              })}
            </div>
          ) : null
        }
        detailsSlot={
          <div
            className="w-full rounded-[20px] border border-[#986BFF]/35 bg-[#0D1638]/90 p-3 space-y-2 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex min-w-0 items-center gap-1.5 font-display text-sm font-semibold text-[#F7F9FF]">
                {!activeChallenge && (
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/50"
                    style={{ backgroundColor: playerTeamHex }}
                    aria-hidden="true"
                  />
                )}
                <span className="truncate">
                  {activeChallenge
                    ? `Challenge from ${challengerName}`
                    : `${playerTeamName} vs ${opponentTeamName}`}
                </span>
                {!activeChallenge && (
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/50"
                    style={{ backgroundColor: opponentTeamHex }}
                    aria-hidden="true"
                  />
                )}
              </span>
              <span className="shrink-0 rounded-full border border-[#34D399]/45 bg-[#065F46]/65 px-2.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[#D1FAE5]">
                {simState?.targetRuns !== null && simState?.targetRuns !== undefined
                  ? `Target ${simState.targetRuns}`
                  : '1st Inns'}
              </span>
            </div>

            {!activeChallenge && onSelectDifficulty && (
              <div className="space-y-1">
                <div
                  data-testid="cricket-intro-difficulty-group"
                  role="radiogroup"
                  aria-label="Select match difficulty"
                  className="grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-[#080F27]/75 p-1"
                >
                  {CRICKET_DIFFICULTY_ORDER.map((diffId) => {
                    const d = WCL_DIFFICULTIES[diffId] || getCricketDifficulty(diffId);
                    const meta = getCricketDifficultyMeta(d.id);
                    const active = diffCfg.id === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        data-testid={`cricket-intro-difficulty-${d.id}`}
                        onClick={() => onSelectDifficulty(d.id)}
                        className={`inline-flex min-h-[32px] items-center justify-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-gradient-to-b from-[#FFE055] to-[#FFB81C] text-[#080F27] shadow-sm'
                            : 'text-[#D7E0F8] hover:bg-white/10'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${active ? 'bg-[#080F27]' : meta.dotClass}`}
                          aria-hidden="true"
                        />
                        <span>{d.label}</span>
                      </button>
                    );
                  })}
                </div>
                <p
                  data-testid="cricket-intro-difficulty-desc"
                  className="text-[10px] text-[#A8B3CE] text-center"
                >
                  {diffCfg.label} · {diffMeta.description}
                </p>
              </div>
            )}

            {challengeLine && (
              <p
                data-testid="cricket-prematch-challenge"
                className="rounded-xl border border-[#34D399]/35 bg-[#065F46]/45 px-2.5 py-1.5 text-xs font-medium text-[#F7F9FF]"
              >
                {challengeLine}
              </p>
            )}

            <p
              data-testid="cricket-prematch-summary"
              className="text-[11px] leading-relaxed text-[#A8B3CE]"
            >
              {modeCfg.label} · {oversLimit} ov ({maxWickets}W) · {pitchCfg.label} ·{' '}
              {playerTeamName} vs {opponentTeamName} · {roleObj.label} · {diffCfg.label}
            </p>

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <button
                type="button"
                data-testid="cricket-prematch-customize-btn"
                onClick={onCustomize}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full border border-[#986BFF]/45 bg-[#121A3F]/90 px-3 py-1.5 text-xs font-semibold text-[#F7F9FF] transition-colors hover:border-[#00E5FF]/60 hover:bg-[#1A2454] whitespace-nowrap"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Customize Setup</span>
              </button>
              <button
                type="button"
                data-testid="cricket-intro-tutorial-btn"
                onClick={onOpenTutorial}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full border border-[#986BFF]/45 bg-[#121A3F]/90 px-3 py-1.5 text-xs font-semibold text-[#F7F9FF] transition-colors hover:border-[#00E5FF]/60 hover:bg-[#1A2454] whitespace-nowrap"
              >
                <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Practice &amp; Shots</span>
              </button>
            </div>
          </div>
        }
      />
    </div>
  );
}

function CricketMatchSetupModal({
  inFullscreen = false,
  draftMode,
  draftMatchRole = 'bat',
  draftOvers,
  draftPitchId,
  draftTeamId,
  draftDifficulty,
  draftXIIds,
  draftChallengeTarget = '',
  defaultChallengeTarget = 15,
  firstInningsSummary,
  opponentTeamCode,
  challengeCopied = false,
  onChangeChallengeTarget,
  onCopyChallengeLink,
  onChangeMode,
  onChangeMatchRole,
  onChangeOvers,
  onChangePitch,
  onChangeTeam,
  onChangeDifficulty,
  onToggleSquadPlayer,
  onResetXI,
  onApply,
  onRestart,
  onClose,
}) {
  const [activeTabIndex, setActiveTabIndex] = useState(0);
  const modeCfg = getCricketMode(draftMode);
  const diffCfg = getCricketDifficulty(draftDifficulty);
  const pitchCfg = getCricketPitch(draftPitchId);
  const allowedOvers = getAllowedOversForMode(modeCfg.id);
  const teamObj = WCL_TEAMS.find((t) => t.id === draftTeamId) || WCL_TEAMS[0];
  const roleObj =
    CRICKET_MATCH_ROLES.find((r) => r.id === normalizeMatchRole(draftMatchRole)) ||
    CRICKET_MATCH_ROLES[0];
  const squad = getTeamSquad(teamObj.id);
  const selectedIdSet = useMemo(() => new Set(draftXIIds), [draftXIIds]);
  const selectedPlayers = useMemo(
    () => squad.filter((p) => selectedIdSet.has(p.id)),
    [squad, selectedIdSet]
  );
  const ratings = useMemo(() => computeTeamRatings(selectedPlayers), [selectedPlayers]);
  const selectedCount = selectedPlayers.length;
  const isXIValid = selectedCount === 11;
  const maxWickets = getWicketsForOvers(draftOvers);
  const activeTab = CRICKET_SETUP_TABS[activeTabIndex] || CRICKET_SETUP_TABS[0];
  const parsedChallengeInput =
    String(draftChallengeTarget ?? '').trim() !== ''
      ? Math.round(Number(draftChallengeTarget))
      : NaN;
  const previewChallengeTarget =
    Number.isFinite(parsedChallengeInput) && parsedChallengeInput >= 1
      ? Math.min(5000, parsedChallengeInput)
      : defaultChallengeTarget;

  return (
    <div
      data-testid="cricket-setup-overlay"
      data-scrollable="true"
      role="dialog"
      aria-modal="true"
      aria-label="Match setup"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
      className={`${inFullscreen ? 'absolute' : 'fixed'} inset-0 z-[70] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-2 sm:p-5 overflow-y-auto overscroll-contain`}
    >
      <div className="my-auto w-full max-w-[720px] max-h-[92dvh] flex flex-col rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card shadow-xl overflow-hidden">
        {/* Sticky Header */}
        <div className="flex items-center justify-between gap-2 border-b border-paper-border dark:border-graphite-border px-3.5 sm:px-4 py-2.5 sm:py-3">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-medium text-balance text-paper-ink dark:text-graphite-ink">
              Match Setup
            </h2>
            <p
              data-testid="cricket-setup-summary"
              className="text-xs text-paper-muted dark:text-graphite-muted truncate"
            >
              {modeCfg.label} · {draftOvers} ov ({maxWickets}W) · {pitchCfg.label} · {teamObj.name} ·{' '}
              {diffCfg.label} ({diffCfg.subtitle})
            </p>
          </div>
          <button
            type="button"
            data-testid="cricket-setup-close-btn"
            aria-label="Close match setup"
            onClick={onClose}
            className="inline-flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink hover:opacity-85"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* 4-Tab Stepper Header */}
        <div
          role="tablist"
          aria-label="Match setup steps"
          className="grid grid-cols-[minmax(0,0.88fr)_minmax(0,0.9fr)_minmax(0,0.94fr)_minmax(0,1.28fr)] sm:grid-cols-4 gap-1 border-b border-paper-border dark:border-graphite-border bg-paper-surface/60 dark:bg-graphite-surface/60 px-2 sm:px-4 py-2"
        >
          {CRICKET_SETUP_TABS.map((tab, idx) => {
            const active = activeTabIndex === idx;
            const showXiAlert = tab.id === 'squad' && !isXIValid;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`cricket-setup-tab-${tab.id}`}
                onClick={() => {
                  playClickSound();
                  setActiveTabIndex(idx);
                }}
                className={`inline-flex min-h-[36px] items-center justify-center gap-0.5 sm:gap-1 rounded-xl border px-1 sm:px-2.5 py-1 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#15803D] bg-[#15803D] text-white dark:border-[#52B788] dark:bg-[#52B788] dark:text-[#0F1411] shadow-sm'
                    : 'border-paper-border/80 dark:border-graphite-border/80 bg-paper-card dark:bg-graphite-card text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40'
                }`}
              >
                <span className="font-mono text-[9px] sm:text-[10px] opacity-80">
                  {idx + 1}
                  <span className="hidden sm:inline">.</span>
                </span>
                <span className="sm:hidden">{tab.shortLabel}</span>
                <span className="hidden sm:inline truncate">{tab.label}</span>
                {showXiAlert && (
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Step Panel Body */}
        <div
          data-testid="cricket-setup-body"
          data-scrollable="true"
          data-active-tab={activeTab.id}
          style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 sm:p-4 space-y-3.5"
        >
          {activeTab.id === 'mode' && (
            <>
              {firstInningsSummary?.summaryText && (
                <div
                  data-testid="cricket-setup-first-innings"
                  className="rounded-xl border border-[#15803D]/30 bg-[#15803D]/10 px-3 py-2 text-xs font-medium text-paper-ink dark:text-graphite-ink"
                >
                  {opponentTeamCode && !firstInningsSummary.summaryText.startsWith('Challenge from')
                    ? `${opponentTeamCode} `
                    : ''}
                  {firstInningsSummary.summaryText}
                </div>
              )}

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
                  {CRICKET_MODE_ORDER.map((modeId) => {
                    const m = WCL_MODES[modeId];
                    const active = modeCfg.id === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        data-testid={`cricket-mode-${m.id}`}
                        onClick={() => onChangeMode(m.id)}
                        className={`flex flex-col items-center justify-center min-h-[46px] rounded-xl border px-2 py-1.5 text-xs font-semibold transition-colors ${
                          active
                            ? 'border-[#15803D] bg-[#15803D] text-white dark:border-[#52B788] dark:bg-[#52B788] dark:text-[#0F1411]'
                            : 'border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40'
                        }`}
                      >
                        <span>{m.label}</span>
                        <span
                          className={`text-[10px] font-normal leading-tight mt-0.5 ${
                            active
                              ? 'text-white/85 dark:text-[#0F1411]/80'
                              : 'text-paper-muted dark:text-graphite-muted'
                          }`}
                        >
                          {CRICKET_MODE_SUBTITLES[m.id] || ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Innings Role Selector (Bat Chase / Bowl & Defend / Full Match) */}
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-paper-muted dark:text-graphite-muted">
                  Innings Role
                </div>
                <div
                  role="radiogroup"
                  aria-label="Cricket innings role"
                  className="grid grid-cols-3 gap-1.5"
                >
                  {CRICKET_MATCH_ROLES.map((roleOpt) => {
                    const active = normalizeMatchRole(draftMatchRole) === roleOpt.id;
                    return (
                      <button
                        key={roleOpt.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        data-testid={`cricket-role-${roleOpt.id}`}
                        onClick={() => onChangeMatchRole(roleOpt.id)}
                        className={`min-h-[40px] rounded-xl border px-2 py-1.5 text-xs font-semibold transition-colors ${
                          active
                            ? 'border-[#15803D] bg-[#15803D] text-white dark:border-[#52B788] dark:bg-[#52B788] dark:text-[#0F1411]'
                            : 'border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40'
                        }`}
                      >
                        {roleOpt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Difficulty Selector */}
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-paper-muted dark:text-graphite-muted">
                  Difficulty
                </div>
                <div
                  role="radiogroup"
                  aria-label="Cricket match difficulty"
                  className="grid grid-cols-3 gap-1.5"
                >
                  {CRICKET_DIFFICULTY_ORDER.map((diffId) => {
                    const diff = WCL_DIFFICULTIES[diffId] || getCricketDifficulty(diffId);
                    const meta = getCricketDifficultyMeta(diff.id);
                    const active = diffCfg.id === diff.id;
                    const shortSub = meta.shortSub;
                    return (
                      <button
                        key={diff.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        data-testid={`cricket-difficulty-${diff.id}`}
                        onClick={() => onChangeDifficulty(diff.id)}
                        className={`flex flex-col items-center justify-center gap-0.5 min-h-[54px] rounded-xl border px-2 py-1.5 text-center transition-colors ${
                          active
                            ? 'border-[#15803D] bg-[#15803D] text-white dark:border-[#52B788] dark:bg-[#52B788] dark:text-[#0F1411]'
                            : 'border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1 text-xs font-semibold leading-tight">
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${active ? 'bg-current' : meta.dotClass}`}
                            aria-hidden="true"
                          />
                          <span>
                            {diff.label} · {shortSub}
                          </span>
                        </span>
                        <span
                          className={`text-[10px] leading-snug font-normal ${
                            active
                              ? 'text-white/85 dark:text-[#0F1411]/80'
                              : 'text-paper-muted dark:text-graphite-muted'
                          }`}
                        >
                          {meta.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {activeTab.id === 'pitch' && (
            <>
              {/* Custom Overs & Dynamic Wickets Selector */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-paper-muted dark:text-graphite-muted">
                  <span>Overs & Wickets</span>
                  <span className="font-mono text-[11px] tabular-nums text-paper-ink dark:text-graphite-ink">
                    {draftOvers} overs · {maxWickets} wickets
                  </span>
                </div>
                <div
                  data-testid="cricket-overs-selector"
                  role="radiogroup"
                  aria-label="Overs per innings"
                  className="grid grid-cols-3 sm:grid-cols-6 gap-1.5"
                >
                  {allowedOvers.map((ov) => {
                    const active = draftOvers === ov;
                    const wkts = getWicketsForOvers(ov);
                    return (
                      <button
                        key={ov}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        data-testid={`cricket-overs-${ov}`}
                        onClick={() => onChangeOvers(ov)}
                        className={`min-h-[42px] rounded-xl border px-2 py-1.5 font-mono text-xs font-semibold tabular-nums transition-colors ${
                          active
                            ? 'border-[#15803D] bg-[#15803D] text-white dark:border-[#52B788] dark:bg-[#52B788] dark:text-[#0F1411]'
                            : 'border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40'
                        }`}
                      >
                        {ov} ov · {wkts}W
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Global Pitch Type Selector */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-paper-muted dark:text-graphite-muted">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Pitch Surface</span>
                </div>
                <div
                  data-testid="cricket-pitch-selector"
                  role="radiogroup"
                  aria-label="Cricket pitch type"
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5"
                >
                  {WCL_PITCH_LIST.map((pitch) => {
                    const active = pitchCfg.id === pitch.id;
                    return (
                      <button
                        key={pitch.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        data-testid={`cricket-pitch-${pitch.id}`}
                        onClick={() => onChangePitch(pitch.id)}
                        className={`rounded-xl border px-2.5 py-2 text-left transition-colors ${
                          active
                            ? 'border-[#15803D] bg-[#15803D]/15 text-paper-ink dark:border-[#52B788] dark:bg-[#52B788]/15 dark:text-graphite-ink'
                            : 'border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink hover:border-paper-ink/35'
                        }`}
                      >
                        <div className="text-xs font-semibold leading-tight">{pitch.label}</div>
                        <div className="text-[10px] font-mono text-[#15803D] dark:text-[#52B788] mt-0.5">
                          {pitch.venue}
                        </div>
                        <div className="text-[10px] leading-snug text-paper-muted dark:text-graphite-muted mt-0.5">
                          {pitch.subtitle}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {activeTab.id === 'squad' && (
            <>
              {/* 8 National Teams Grid */}
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-paper-muted dark:text-graphite-muted">
                  National Team (2021 World Cup Squads)
                </div>
                <div
                  role="group"
                  aria-label="Select national team"
                  className="grid grid-cols-2 sm:grid-cols-4 gap-1.5"
                >
                  {WCL_TEAMS.map((team) => {
                    const selected = teamObj.id === team.id;
                    return (
                      <button
                        key={team.id}
                        type="button"
                        aria-pressed={selected}
                        data-testid={`cricket-team-${team.id}`}
                        onClick={() => onChangeTeam(team.id)}
                        className={`flex min-h-[40px] items-center gap-1.5 rounded-xl border px-2 py-1.5 text-left transition-colors ${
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

              {/* 2021 World Cup Playing XI Customizer */}
              <div
                data-testid="cricket-squad-customizer"
                className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface/65 dark:bg-graphite-surface/65 p-3 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-[#15803D] dark:text-[#52B788]" aria-hidden="true" />
                    <span className="text-xs font-semibold text-paper-ink dark:text-graphite-ink">
                      {teamObj.code} Playing XI ({selectedCount}/11)
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      data-testid="cricket-team-bat-rating"
                      className="rounded-lg border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-paper-ink dark:text-graphite-ink"
                    >
                      BAT {ratings.battingRating}
                    </span>
                    <span
                      data-testid="cricket-team-bwl-rating"
                      className="rounded-lg border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-paper-ink dark:text-graphite-ink"
                    >
                      BWL {ratings.bowlingRating}
                    </span>
                    <span className="rounded-lg bg-[#15803D]/15 px-2 py-0.5 text-[10px] font-medium text-[#15803D] dark:bg-[#52B788]/15 dark:text-[#52B788]">
                      {ratings.balanceLabel}
                    </span>
                    <button
                      type="button"
                      data-testid="cricket-reset-xi-btn"
                      onClick={onResetXI}
                      className="inline-flex min-h-[28px] items-center gap-1 rounded-lg border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-2 py-0.5 text-[11px] font-medium text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>Reset XI</span>
                    </button>
                  </div>
                </div>

                {!isXIValid && (
                  <div
                    data-testid="cricket-xi-validation"
                    role="status"
                    className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-medium text-amber-800 dark:text-amber-300"
                  >
                    {selectedCount < 11
                      ? `Select ${11 - selectedCount} more ${11 - selectedCount === 1 ? 'player' : 'players'} to complete your Playing XI.`
                      : `Remove ${selectedCount - 11} ${selectedCount - 11 === 1 ? 'player' : 'players'} to keep 11 in your Playing XI.`}
                  </div>
                )}

                <div
                  data-scrollable="true"
                  style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[240px] overflow-y-auto overscroll-contain pr-0.5"
                >
                  {squad.map((player) => {
                    const isSelected = selectedIdSet.has(player.id);
                    return (
                      <button
                        key={player.id}
                        type="button"
                        aria-pressed={isSelected}
                        data-testid={`cricket-squad-player-${player.id}`}
                        onClick={() => onToggleSquadPlayer(player.id)}
                        className={`flex flex-col gap-1 rounded-xl border p-2 text-left transition-colors ${
                          isSelected
                            ? 'border-[#15803D] bg-[#15803D]/10 dark:border-[#52B788] dark:bg-[#52B788]/15'
                            : 'border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/85 dark:bg-graphite-card/85 opacity-75 hover:opacity-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="inline-flex items-center gap-1.5 min-w-0">
                            <span
                              className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                isSelected
                                  ? 'border-[#15803D] bg-[#15803D] text-white dark:border-[#52B788] dark:bg-[#52B788] dark:text-[#0F1411]'
                                  : 'border-paper-border dark:border-graphite-border'
                              }`}
                              aria-hidden="true"
                            >
                              {isSelected && <Check className="h-2.5 w-2.5" />}
                            </span>
                            <span className="text-xs font-medium text-paper-ink dark:text-graphite-ink truncate">
                              {player.name}
                            </span>
                          </span>
                          <span className="shrink-0 rounded-md bg-paper-surface dark:bg-graphite-surface border border-paper-border/80 dark:border-graphite-border/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-paper-ink dark:text-graphite-ink">
                            {player.role}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] tabular-nums">
                          <span className="text-paper-ink dark:text-graphite-ink">
                            BAT {player.batting?.overall ?? 0}
                          </span>
                          <span className="text-paper-muted dark:text-graphite-muted">·</span>
                          <span className="text-paper-ink dark:text-graphite-ink">
                            BWL {player.bowling?.overall ?? 0}
                          </span>
                          {player.strengths?.[0] && (
                            <span className="rounded bg-emerald-600/15 px-1.5 py-0.5 text-[10px] font-sans text-emerald-800 dark:text-emerald-300">
                              {player.strengths[0]}
                            </span>
                          )}
                          {player.weaknesses?.[0] && (
                            <span className="rounded bg-rose-600/15 px-1.5 py-0.5 text-[10px] font-sans text-rose-800 dark:text-rose-300">
                              {player.weaknesses[0]}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {activeTab.id === 'challenge' && (
            <div className="space-y-3">
              {/* Review Full Configuration */}
              <div
                data-testid="cricket-setup-review"
                className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface/70 dark:bg-graphite-surface/70 p-3 space-y-2"
              >
                <div className="text-xs font-semibold text-paper-ink dark:text-graphite-ink">
                  Match Configuration Review
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-left">
                  <div className="rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card dark:bg-graphite-card px-2.5 py-1.5">
                    <div className="text-[10px] text-paper-muted dark:text-graphite-muted">Format</div>
                    <div className="font-mono text-xs font-medium text-paper-ink dark:text-graphite-ink truncate">
                      {modeCfg.label}
                    </div>
                  </div>
                  <div className="rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card dark:bg-graphite-card px-2.5 py-1.5">
                    <div className="text-[10px] text-paper-muted dark:text-graphite-muted">Innings Role</div>
                    <div className="font-mono text-xs font-medium text-paper-ink dark:text-graphite-ink truncate">
                      {roleObj.label}
                    </div>
                  </div>
                  <div className="rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card dark:bg-graphite-card px-2.5 py-1.5">
                    <div className="text-[10px] text-paper-muted dark:text-graphite-muted">Difficulty</div>
                    <div className="font-mono text-xs font-medium text-paper-ink dark:text-graphite-ink truncate">
                      {diffCfg.label}
                    </div>
                  </div>
                  <div className="rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card dark:bg-graphite-card px-2.5 py-1.5">
                    <div className="text-[10px] text-paper-muted dark:text-graphite-muted">Overs & Wickets</div>
                    <div className="font-mono text-xs font-medium tabular-nums text-paper-ink dark:text-graphite-ink truncate">
                      {draftOvers} ov · {maxWickets}W
                    </div>
                  </div>
                  <div className="rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card dark:bg-graphite-card px-2.5 py-1.5">
                    <div className="text-[10px] text-paper-muted dark:text-graphite-muted">Pitch</div>
                    <div className="font-mono text-xs font-medium text-paper-ink dark:text-graphite-ink truncate">
                      {pitchCfg.label}
                    </div>
                  </div>
                  <div className="rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card dark:bg-graphite-card px-2.5 py-1.5">
                    <div className="text-[10px] text-paper-muted dark:text-graphite-muted">Team & XI</div>
                    <div className="font-mono text-xs font-medium tabular-nums text-paper-ink dark:text-graphite-ink truncate">
                      {teamObj.name} ({selectedCount}/11 · BAT {ratings.battingRating})
                    </div>
                  </div>
                </div>
              </div>

              {/* Challenge a Friend Generator */}
              {onCopyChallengeLink && (
                <div className="rounded-xl border border-[#15803D]/35 bg-[#15803D]/10 p-3 space-y-2.5">
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-paper-ink dark:text-graphite-ink">
                      Challenge a Friend
                    </div>
                    <p className="text-[11px] text-paper-muted dark:text-graphite-muted">
                      Share a direct link with these exact match conditions and target score.
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-end gap-2">
                    <div className="flex-1 min-w-0 space-y-1">
                      <label
                        htmlFor="cricket-challenge-target-input"
                        className="block text-[11px] font-medium text-paper-ink dark:text-graphite-ink"
                      >
                        Custom Target Runs (optional)
                      </label>
                      <input
                        id="cricket-challenge-target-input"
                        data-testid="cricket-challenge-target-input"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={5000}
                        value={draftChallengeTarget}
                        onChange={(e) => onChangeChallengeTarget?.(e.target.value)}
                        placeholder={`Default: ${defaultChallengeTarget} runs`}
                        className="w-full min-h-[38px] rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3 py-1.5 font-mono text-xs tabular-nums text-paper-ink dark:text-graphite-ink placeholder:text-paper-muted/70 dark:placeholder:text-graphite-muted/70"
                      />
                    </div>
                    <button
                      type="button"
                      data-testid="cricket-challenge-btn"
                      onClick={() => onCopyChallengeLink(draftChallengeTarget)}
                      className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#15803D] bg-[#15803D]/15 dark:border-[#52B788] dark:bg-[#52B788]/15 px-3.5 py-2 text-xs font-semibold text-[#15803D] dark:text-[#52B788] hover:opacity-90 whitespace-nowrap"
                    >
                      {challengeCopied ? (
                        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        {challengeCopied
                          ? 'Challenge link copied'
                          : `Challenge Friend (${previewChallengeTarget} runs)`}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Stepper Footer Actions */}
        <div className="flex items-center justify-between gap-1.5 sm:gap-2 border-t border-paper-border dark:border-graphite-border px-3 sm:px-4 py-2.5 sm:py-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="cricket-setup-restart-btn"
              aria-label="Restart innings"
              onClick={onRestart}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Restart</span>
            </button>
            {activeTabIndex > 0 ? (
              <button
                type="button"
                data-testid="cricket-setup-prev-btn"
                onClick={() => {
                  playClickSound();
                  setActiveTabIndex((prev) => Math.max(0, prev - 1));
                }}
                className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 whitespace-nowrap"
              >
                <ChevronLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Back</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="cricket-setup-resume-btn"
                onClick={onClose}
                className="inline-flex min-h-[38px] items-center justify-center rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 whitespace-nowrap"
              >
                Back to Pitch
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {activeTabIndex < CRICKET_SETUP_TABS.length - 1 && (
              <button
                type="button"
                data-testid="cricket-setup-next-btn"
                onClick={() => {
                  playClickSound();
                  setActiveTabIndex((prev) => Math.min(CRICKET_SETUP_TABS.length - 1, prev + 1));
                }}
                className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 whitespace-nowrap"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              data-testid="cricket-setup-apply-btn"
              disabled={!isXIValid}
              onClick={onApply}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#15803D] dark:bg-[#52B788] px-3.5 sm:px-4 py-1.5 text-xs font-semibold text-white dark:text-[#0F1411] hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5 fill-current shrink-0" aria-hidden="true" />
              <span>Start Match</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function GameWorldCricketLeaguePage({
  initialMode = 'blitz',
  initialOvers = null,
  initialPitchId = 'balanced',
  initialTeamId = 'ind',
  initialStageIndex = 0,
  initialDifficulty = 'medium',
  initialMatchRole = 'bat',
  initialState = null,
  initialCameraMode = 'behind',
  force2DFallback = false,
  forceWebGL = false,
  sceneFactory = null,
} = {}) {
  const auth = useAuth();
  const { isDark } = useTheme();
  const [urlChallenge] = useState(() => {
    if (initialState) return initialState.challengeMeta || null;
    try {
      return typeof window !== 'undefined' ? readChallengeFromSearch(window.location.search) : null;
    } catch {
      return null;
    }
  });
  const [activeChallenge, setActiveChallenge] = useState(urlChallenge);
  const [challengeCopied, setChallengeCopied] = useState(false);
  const [lastMatchNewBest, setLastMatchNewBest] = useState(false);
  const bestRunsByModeRef = useRef({});
  const challengeLandingTrackedRef = useRef(false);

  useEffect(() => {
    if (!urlChallenge || initialState || challengeLandingTrackedRef.current) return;
    challengeLandingTrackedRef.current = true;
    trackEvent('challenge_landing', {
      game_id: 'world_cricket_league',
      challenge_score: urlChallenge.targetRuns,
      mode: urlChallenge.mode || 'blitz',
      has_sender: Boolean(urlChallenge.challengerName),
    });
  }, [initialState, urlChallenge]);
  const [initialDirectPlay] = useState(() => !initialState && isDirectPlayLocation());
  const directPlayStartTrackedRef = useRef(false);
  const [hasConfirmedMatchSetup, setHasConfirmedMatchSetup] = useState(() => Boolean(initialState));
  const [prematchOpen, setPrematchOpen] = useState(() => initialDirectPlay);
  const [draftChallengeTarget, setDraftChallengeTarget] = useState('');

  const {
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
    resetExitPreference,
  } = useGameFullscreen(
    Boolean(
      (initialState?.status && initialState.status !== 'playing') || initialDirectPlay
    ),
    {
      allowDirectPlay: !initialState,
      onPopExit: () => {
        silenceCricketCommentarySpeech();
        if (prematchOpenRef.current || simRef.current?.status !== 'playing') {
          prematchOpenRef.current = false;
          setPrematchOpen(false);
          setHasStarted(false);
        } else if (hasStartedRef.current) {
          setIsPaused(true);
        }
      },
    }
  );

  const [webglSupported, setWebglSupported] = useState(() =>
    force2DFallback ? false : forceWebGL ? true : isWebGLAvailable()
  );
  const [difficulty, setDifficulty] = useState(
    () => getCricketDifficulty(initialState?.difficulty || urlChallenge?.difficulty || initialDifficulty).id
  );
  const [matchRole, setMatchRole] = useState(() =>
    initialState?.isUserBowling
      ? initialState.targetRuns !== null && initialState.targetRuns !== undefined
        ? 'bowl'
        : 'full'
      : normalizeMatchRole(initialMatchRole)
  );
  const [simState, setSimState] = useState(() => {
    if (initialState) return initialState;
    if (urlChallenge) {
      return createCricketMatchState({
        mode: urlChallenge.mode,
        overs: urlChallenge.overs,
        pitchId: urlChallenge.pitchId,
        playerTeamId: urlChallenge.playerTeamId,
        opponentTeamId: urlChallenge.opponentTeamId,
        difficulty: urlChallenge.difficulty,
        seed: urlChallenge.seed,
        fixedTargetRuns: urlChallenge.targetRuns,
        challengeMeta: urlChallenge,
      });
    }
    return createCricketMatchState({
      mode: initialMode,
      overs: initialOvers,
      pitchId: initialPitchId,
      playerTeamId: initialTeamId,
      leagueStageIndex: initialStageIndex,
      difficulty: initialDifficulty,
      seed: 2026,
    });
  });
  const [isCoarsePointer] = useState(() => isCoarsePointerDevice());
  const [hasStarted, setHasStarted] = useState(() => initialDirectPlay);
  const [isPaused, setIsPaused] = useState(false);
  const [sessionEndedManually, setSessionEndedManually] = useState(false);
  const [fullScorecardOpen, setFullScorecardOpen] = useState(false);
  const [lastXpEarned, setLastXpEarned] = useState(null);
  const [setupOpen, setSetupOpen] = useState(false);
  const [scorecardOpen, setScorecardOpen] = useState(false);
  const [summaryTab, setSummaryTab] = useState('summary');
  const [commentaryLog, setCommentaryLog] = useState([]);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  const [careerRecord, setCareerRecord] = useState(() => readCricketCareerRecord());
  const [leaderboardMode, setLeaderboardMode] = useState(
    () => getCricketModeLeaderboard(initialState?.mode || urlChallenge?.mode || initialMode).mode
  );
  const [firstInningsBriefVisible, setFirstInningsBriefVisible] = useState(true);
  const [burstTick, setBurstTick] = useState(0);
  const [burstVariant, setBurstVariant] = useState('win');
  const [shotCallout, setShotCallout] = useState(null);
  const [sceneHighlightReplay, setSceneHighlightReplay] = useState(null);
  const lastSceneReplayKeyRef = useRef('');
  const [transientWipe, setTransientWipe] = useState(null);
  const broadcastWipeTimerRef = useRef(null);
  const broadcastWipeSeqRef = useRef(0);
  const prevBroadcastModeRef = useRef(() => resolveBroadcastStatus(simState).mode);
  if (typeof prevBroadcastModeRef.current === 'function') {
    prevBroadcastModeRef.current = prevBroadcastModeRef.current();
  }
  const [visibleTimingFeedback, setVisibleTimingFeedback] = useState(
    () => initialState?.lastTimingFeedback || null
  );
  const [swipeFeedback, setSwipeFeedback] = useState(null);
  const [swipeTrail, setSwipeTrail] = useState(null);
  const [radarOpen, setRadarOpen] = useState(true);
  const [cameraMode, setCameraMode] = useState(() =>
    initialState?.isUserBowling ? 'front' : normalizeCricketCameraMode(initialCameraMode)
  );

  // Match Configurator draft state & custom XI map per team
  const [customXIByTeam, setCustomXIByTeam] = useState(() => {
    const startTeamId = initialState?.playerTeam?.id || urlChallenge?.playerTeamId || initialTeamId;
    const initialXI =
      Array.isArray(initialState?.userXIIds) && initialState.userXIIds.length === 11
        ? initialState.userXIIds
        : getDefaultPlayingXI(startTeamId).map((p) => p.id);
    return { [startTeamId]: initialXI };
  });
  const [draftMode, setDraftMode] = useState(
    () => getCricketMode(initialState?.mode || urlChallenge?.mode || initialMode).id
  );
  const [draftMatchRole, setDraftMatchRole] = useState(() =>
    initialState?.isUserBowling
      ? initialState.targetRuns !== null && initialState.targetRuns !== undefined
        ? 'bowl'
        : 'full'
      : normalizeMatchRole(initialMatchRole)
  );
  const [draftOvers, setDraftOvers] = useState(
    () =>
      initialState?.oversLimit ||
      urlChallenge?.overs ||
      initialOvers ||
      getCricketMode(initialState?.mode || urlChallenge?.mode || initialMode).defaultOvers
  );
  const [draftPitchId, setDraftPitchId] = useState(
    () => getCricketPitch(initialState?.pitchId || urlChallenge?.pitchId || initialPitchId).id
  );
  const [draftTeamId, setDraftTeamId] = useState(
    () => initialState?.playerTeam?.id || urlChallenge?.playerTeamId || initialTeamId
  );
  const [draftDifficulty, setDraftDifficulty] = useState(
    () => getCricketDifficulty(initialState?.difficulty || urlChallenge?.difficulty || initialDifficulty).id
  );
  const [draftXIIds, setDraftXIIds] = useState(() => {
    const startTeamId = initialState?.playerTeam?.id || urlChallenge?.playerTeamId || initialTeamId;
    return Array.isArray(initialState?.userXIIds) && initialState.userXIIds.length === 11
      ? initialState.userXIIds
      : getDefaultPlayingXI(startTeamId).map((p) => p.id);
  });

  const stageRef = useRef(null);
  const webglHostRef = useRef(null);
  const canvas2DRef = useRef(null);
  const sceneRef = useRef(null);
  const simRef = useRef(simState);
  const lastHudKeyRef = useRef(buildHudSyncKey(simState));
  lastHudKeyRef.current = buildHudSyncKey(simState);
  const lastHudSyncTsRef = useRef(0);
  const lastCommentaryKeyRef = useRef('');
  const spokenCommentaryKeysRef = useRef(buildInitialSpokenCommentaryKeys(simState));
  const recordCommentaryFromState = useCallback((state, milestoneHit = null) => {
    if (!state || typeof state !== 'object') return;
    if (Array.isArray(state.commentaryLog) && state.commentaryLog.length > 0) return;
    const isResolvedPhase =
      state.phase === 'ball_result' ||
      state.phase === 'bowled' ||
      state.phase === 'lbw' ||
      state.phase === 'caught' ||
      state.phase === 'wicket_caught';
    if (!isResolvedPhase && !milestoneHit) return;
    const meta = extractCommentaryMeta(state);
    if (!meta.text) return;
    const lastShot = state.lastShot || null;
    const overHistory = Array.isArray(state.overHistory) ? state.overHistory : [];
    const lastTok = overHistory.length > 0 ? overHistory[overHistory.length - 1] : null;
    const token =
      lastTok ||
      (lastShot?.isWicket
        ? 'W'
        : lastShot?.isSix
          ? '6'
          : lastShot?.isBoundary4
            ? '4'
            : Number(lastShot?.runs) > 0
              ? String(lastShot.runs)
              : '•');
    const ballKey = `${state.ballsBowled || 0}|${token}|${meta.text}`;
    if (ballKey === lastCommentaryKeyRef.current) return;
    lastCommentaryKeyRef.current = ballKey;
    const overBall = formatOverBallFromBalls(state.ballsBowled || 0);
    const celebration =
      typeof state.bowlerCelebration === 'string'
        ? state.bowlerCelebration
        : state.bowlerCelebration?.style || '';
    const broadcastFallback = buildCommentaryLogEntry(
      {
        id: `${overBall}-${state.ballsBowled || 0}-${token}`,
        type: lastShot?.isWicket ? 'wicket' : milestoneHit ? 'milestone' : 'shot',
        overBall,
        badge: token,
        runs: Math.max(0, Number(lastShot?.runs) || 0),
        isWicket: Boolean(lastShot?.isWicket || token === 'W'),
        isBoundary4: Boolean(lastShot?.isBoundary4 || token === '4'),
        isSix: Boolean(lastShot?.isSix || token === '6'),
        speakerId: meta.speakerId,
        speakerName: meta.speakerName,
        speakerRole: meta.speakerRole,
        text: meta.text,
        shotName: lastShot?.shotName || '',
        variationLabel: state.delivery?.variationLabel || '',
        bowlerCelebration: celebration,
      },
      state.ballsBowled || 0
    );
    const entry = {
      ...broadcastFallback,
      token,
      isFour: Boolean(lastShot?.isBoundary4 || token === '4'),
      isSix: Boolean(lastShot?.isSix || token === '6'),
      milestone: milestoneHit || null,
    };
    setCommentaryLog((prev) => [entry, ...prev].slice(0, 60));
  }, []);
  const resetCommentaryLog = useCallback((freshState = simRef.current) => {
    lastCommentaryKeyRef.current = '';
    spokenCommentaryKeysRef.current = buildInitialSpokenCommentaryKeys(freshState);
    silenceCricketCommentarySpeech();
    setCommentaryLog([]);
    setSummaryTab('summary');
  }, []);
  const activeChallengeRef = useRef(activeChallenge);
  activeChallengeRef.current = activeChallenge;
  const hasConfirmedMatchSetupRef = useRef(hasConfirmedMatchSetup);
  hasConfirmedMatchSetupRef.current = hasConfirmedMatchSetup;
  const prematchOpenRef = useRef(prematchOpen);
  prematchOpenRef.current = prematchOpen;
  const radarOpenRef = useRef(radarOpen);
  radarOpenRef.current = radarOpen;
  const hasStartedRef = useRef(hasStarted);
  hasStartedRef.current = hasStarted;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const sessionEndedManuallyRef = useRef(sessionEndedManually);
  sessionEndedManuallyRef.current = sessionEndedManually;
  const fullScorecardOpenRef = useRef(fullScorecardOpen);
  fullScorecardOpenRef.current = fullScorecardOpen;
  const pausedBeforeModalRef = useRef(false);
  const setupOpenRef = useRef(setupOpen);
  setupOpenRef.current = setupOpen;
  const scorecardOpenRef = useRef(scorecardOpen);
  scorecardOpenRef.current = scorecardOpen;
  const tutorialOpenRef = useRef(tutorialOpen);
  tutorialOpenRef.current = tutorialOpen;
  const tutorialDoneRef = useRef(hasCompletedCricketTutorial());
  const isFullscreenRef = useRef(isFullscreen);
  isFullscreenRef.current = isFullscreen;
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const cameraModeRef = useRef(cameraMode);
  cameraModeRef.current = cameraMode;
  const difficultyRef = useRef(difficulty);
  difficultyRef.current = difficulty;
  const matchRoleRef = useRef(matchRole);
  matchRoleRef.current = matchRole;
  const savedMatchConfigRef = useRef({
    mode: getCricketMode(initialState?.mode || urlChallenge?.mode || initialMode).id,
    matchRole: initialState?.isUserBowling
      ? initialState.targetRuns !== null && initialState.targetRuns !== undefined
        ? 'bowl'
        : 'full'
      : normalizeMatchRole(initialMatchRole),
    overs:
      initialState?.oversLimit ||
      urlChallenge?.overs ||
      initialOvers ||
      getCricketMode(initialState?.mode || urlChallenge?.mode || initialMode).defaultOvers,
    pitchId: getCricketPitch(initialState?.pitchId || urlChallenge?.pitchId || initialPitchId).id,
    teamId: initialState?.playerTeam?.id || urlChallenge?.playerTeamId || initialTeamId,
    opponentTeamId: urlChallenge?.opponentTeamId || null,
    userXIIds:
      Array.isArray(initialState?.userXIIds) && initialState.userXIIds.length === 11
        ? initialState.userXIIds
        : getDefaultPlayingXI(
            initialState?.playerTeam?.id || urlChallenge?.playerTeamId || initialTeamId
          ).map((p) => p.id),
    stageIndex: initialState?.stageIndex ?? initialStageIndex,
  });
  const careerRecordRef = useRef(careerRecord);
  careerRecordRef.current = careerRecord;
  const customXIByTeamRef = useRef(customXIByTeam);
  customXIByTeamRef.current = customXIByTeam;

  const startedAtRef = useRef(Date.now());
  const runRecordedKeyRef = useRef('');
  const rafRef = useRef(null);
  const lastFrameTsRef = useRef(typeof performance !== 'undefined' ? performance.now() : Date.now());
  const swipeStartRef = useRef(null);
  const activePointerIdRef = useRef(null);
  const swipeVisualRef = useRef(null);
  const swipeFadeTimerRef = useRef(null);
  const timingBarTimerRef = useRef(null);
  const lastTimingKeyRef = useRef('');
  const challengeCopyTimerRef = useRef(null);
  const shiftHeldLoftRef = useRef(null);

  const {
    isCountingDown,
    countdownStep,
    countdownProgress,
    startCountdown,
    cancelCountdown,
  } = useGameResumeCountdown({
    onComplete: () => {
      lastFrameTsRef.current =
        typeof performance !== 'undefined' ? performance.now() : Date.now();
    },
    onTabHidden: () => {
      silenceCricketCommentarySpeech();
      if (
        isFullscreenRef.current &&
        simRef.current.status === 'playing' &&
        !prematchOpenRef.current &&
        !sessionEndedManuallyRef.current
      ) {
        setIsPaused(true);
      }
    },
  });
  const isCountingDownRef = useRef(isCountingDown);
  isCountingDownRef.current = isCountingDown;

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) {
        silenceCricketCommentarySpeech();
      }
      if (
        document.hidden &&
        isFullscreenRef.current &&
        simRef.current.status === 'playing' &&
        !isPausedRef.current &&
        !prematchOpenRef.current &&
        !sessionEndedManuallyRef.current
      ) {
        cancelCountdown();
        setIsPaused(true);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [cancelCountdown]);

  const clearSwipeState = useCallback(() => {
    if (swipeFadeTimerRef.current !== null) {
      clearTimeout(swipeFadeTimerRef.current);
      swipeFadeTimerRef.current = null;
    }
    const capturedId = activePointerIdRef.current;
    activePointerIdRef.current = null;
    if (capturedId !== null && stageRef.current?.hasPointerCapture?.(capturedId)) {
      try {
        stageRef.current.releasePointerCapture?.(capturedId);
      } catch {
        // Ignore synthetic/jsdom pointer capture errors
      }
    }
    swipeStartRef.current = null;
    swipeVisualRef.current = null;
    setSwipeFeedback(null);
    setSwipeTrail(null);
  }, []);

  const clearBroadcastWipe = useCallback(() => {
    if (broadcastWipeTimerRef.current !== null) {
      clearTimeout(broadcastWipeTimerRef.current);
      broadcastWipeTimerRef.current = null;
    }
    setTransientWipe(null);
  }, []);

  const triggerClientBroadcastWipe = useCallback((wipeSpec) => {
    if (!wipeSpec) return;
    if (broadcastWipeTimerRef.current !== null) {
      clearTimeout(broadcastWipeTimerRef.current);
    }
    broadcastWipeSeqRef.current += 1;
    const key = broadcastWipeSeqRef.current;
    setTransientWipe({
      key,
      direction: wipeSpec.direction,
      targetMode: wipeSpec.targetMode,
      headline: wipeSpec.headline,
      subline: wipeSpec.subline || '',
      progress: null,
    });
    broadcastWipeTimerRef.current = setTimeout(() => {
      broadcastWipeTimerRef.current = null;
      setTransientWipe((curr) => (curr && curr.key === key ? null : curr));
    }, BROADCAST_WIPE_DURATION_MS);
  }, []);

  useEffect(
    () => () => {
      if (swipeFadeTimerRef.current !== null) {
        clearTimeout(swipeFadeTimerRef.current);
        swipeFadeTimerRef.current = null;
      }
      if (timingBarTimerRef.current !== null) {
        clearTimeout(timingBarTimerRef.current);
        timingBarTimerRef.current = null;
      }
      if (challengeCopyTimerRef.current !== null) {
        clearTimeout(challengeCopyTimerRef.current);
        challengeCopyTimerRef.current = null;
      }
      if (broadcastWipeTimerRef.current !== null) {
        clearTimeout(broadcastWipeTimerRef.current);
        broadcastWipeTimerRef.current = null;
      }
      silenceCricketCommentarySpeech();
    },
    []
  );

  // Immediately silence spoken broadcast commentary whenever sound is muted via audio controls or storage
  useEffect(() => {
    const onAudioChange = (evt) => {
      if (evt?.detail?.soundMuted === true || isSoundMuted()) {
        silenceCricketCommentarySpeech();
      }
    };
    const onStorage = () => {
      if (isSoundMuted()) {
        silenceCricketCommentarySpeech();
      }
    };
    window.addEventListener(AUDIO_CHANGE_EVENT, onAudioChange);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(AUDIO_CHANGE_EVENT, onAudioChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  // Speak live broadcast commentary during active fullscreen gameplay; silence immediately on pause or exit
  useEffect(() => {
    if (!isFullscreen || isPaused || sessionEndedManually) {
      silenceCricketCommentarySpeech();
      return;
    }
    if (isCountingDown || prematchOpen || setupOpen || tutorialOpen) {
      return;
    }
    const { cue, nextKeys } = resolveSpokenCommentaryCue(
      simState,
      spokenCommentaryKeysRef.current
    );
    spokenCommentaryKeysRef.current = nextKeys;
    if (cue?.text) {
      triggerSpokenCricketCommentary(cue.text, {
        speaker: cue.speaker,
        priority: cue.priority,
        isMuted: isSoundMuted(),
      });
    }
  }, [
    isCountingDown,
    isFullscreen,
    isPaused,
    prematchOpen,
    sessionEndedManually,
    setupOpen,
    simState,
    tutorialOpen,
  ]);

  // Show instant shot timing feedback bar for ~2.2s after every swing
  useEffect(() => {
    const fb = simState.lastTimingFeedback;
    if (!fb || simState.isUserBowling) return;
    const key = `${fb.ballKey || ''}:${fb.deltaMs ?? ''}:${fb.grade || ''}`;
    if (key === lastTimingKeyRef.current) return;
    lastTimingKeyRef.current = key;
    setVisibleTimingFeedback(fb);
    if (timingBarTimerRef.current !== null) {
      clearTimeout(timingBarTimerRef.current);
    }
    timingBarTimerRef.current = setTimeout(() => {
      timingBarTimerRef.current = null;
      setVisibleTimingFeedback(null);
    }, TIMING_BAR_DISPLAY_MS);
  }, [simState.isUserBowling, simState.lastTimingFeedback]);

  // Auto-switch 3D camera to Front behind-bowler view when user is bowling
  useEffect(() => {
    if (simState.isUserBowling) {
      setCameraMode('front');
    }
  }, [simState.isUserBowling]);

  // Mount Three.js 3D stadium scene when WebGL is supported
  useEffect(() => {
    if (!webglSupported || !webglHostRef.current) return undefined;
    try {
      const curr = simRef.current;
      const kitTeams = resolveSceneKitTeams(curr);
      const options = {
        isDark: isDarkRef.current,
        playerTeam: kitTeams.playerTeam,
        opponentTeam: kitTeams.opponentTeam,
        cameraMode: cameraModeRef.current,
      };
      const scene = sceneFactory
        ? sceneFactory(webglHostRef.current, options)
        : new WorldCricketLeague3DScene(webglHostRef.current, options);
      sceneRef.current = scene;
      scene.syncState?.(curr);
      scene.setPaused?.(
        !isFullscreenRef.current ||
          isPausedRef.current ||
          isCountingDownRef.current ||
          sessionEndedManuallyRef.current ||
          setupOpenRef.current ||
          scorecardOpenRef.current ||
          fullScorecardOpenRef.current ||
          tutorialOpenRef.current ||
          prematchOpenRef.current
      );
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

  // Sync teams to 3D scene when player, opponent, or batting/bowling role changes
  useEffect(() => {
    sceneRef.current?.setTeams?.(resolveSceneKitTeams(simState));
  }, [simState.isUserBowling, simState.playerTeam, simState.opponentTeam]);

  // Sync pause & resize when fullscreen / pause / countdown / setup / scorecard / tutorial / prematch overlay changes
  useEffect(() => {
    const pausedScene =
      !isFullscreen ||
      isPaused ||
      isCountingDown ||
      sessionEndedManually ||
      setupOpen ||
      scorecardOpen ||
      fullScorecardOpen ||
      tutorialOpen ||
      prematchOpen;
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
  }, [
    fullScorecardOpen,
    isCountingDown,
    isDark,
    isFullscreen,
    isPaused,
    prematchOpen,
    sessionEndedManually,
    setupOpen,
    scorecardOpen,
    tutorialOpen,
    webglSupported,
  ]);

  const recordOutcomeIfNeeded = useCallback((endedState, outcomeKind) => {
    const key = `${endedState.mode}:${endedState.stageIndex || 0}:${endedState.ballsBowled}:${endedState.runs}:${endedState.wickets}:${outcomeKind}`;
    if (runRecordedKeyRef.current === key) return;
    runRecordedKeyRef.current = key;

    const lbCfg = getCricketModeLeaderboard(endedState.mode);
    const modeKey = lbCfg.mode;
    const isWin =
      outcomeKind === 'victory' ||
      outcomeKind === 'stage_won' ||
      endedState.matchOutcome === 'won' ||
      endedState.status === 'victory' ||
      endedState.status === 'stage_won';
    const finalRuns = Math.max(0, Math.round(Number(endedState.runs) || 0));
    const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));

    // Persist local career Win / Loss per format
    const prevBucket = careerRecordRef.current[modeKey] || { wins: 0, losses: 0 };
    const nextRecord = {
      ...careerRecordRef.current,
      [modeKey]: {
        wins: prevBucket.wins + (isWin ? 1 : 0),
        losses: prevBucket.losses + (isWin ? 0 : 1),
      },
    };
    careerRecordRef.current = nextRecord;
    setCareerRecord(nextRecord);
    persistCricketCareerRecord(nextRecord);

    // Submit Win (1) or Loss (0) to Win-Percentage Standings on EVERY completed match
    const xpEarned = isWin ? 25 : 10;
    setLastXpEarned(xpEarned);
    recordGameResult({
      gameId: lbCfg.gameId,
      score: isWin ? 1 : 0,
      label: isWin ? 'Win' : 'Loss',
      xpEarned,
    });

    const prevBestRuns = bestRunsByModeRef.current[modeKey] || 0;
    const beatBestRuns = finalRuns > 0 && finalRuns > prevBestRuns;
    if (beatBestRuns) {
      bestRunsByModeRef.current[modeKey] = finalRuns;
    }
    setLastMatchNewBest(Boolean(isWin && beatBestRuns));

    if (isWin) {
      setBurstVariant('win');
      setBurstTick((t) => t + 1);
    }

    unlockActionAds({
      trigger: isWin ? 'world_cricket_match_won' : 'world_cricket_innings_over',
    });
    requestInterRunBreak();

    trackGameCompleted({
      gameId: lbCfg.gameId,
      mode: modeKey,
      score: finalRuns,
      durationSec,
      moves: endedState.ballsBowled,
      level: (endedState.stageIndex || 0) + 1,
      won: isWin,
      isNewBest: Boolean(isWin && beatBestRuns),
      extra: {
        runs: finalRuns,
        wickets: endedState.wickets,
        target_runs: endedState.targetRuns,
        overs_limit: endedState.oversLimit,
        pitch: endedState.pitchId,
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
      mode = savedMatchConfigRef.current.mode || simRef.current.mode,
      matchRole: nextRole = savedMatchConfigRef.current.matchRole || matchRoleRef.current || 'bat',
      overs = savedMatchConfigRef.current.overs || simRef.current.oversLimit,
      pitchId = savedMatchConfigRef.current.pitchId || simRef.current.pitchId || 'balanced',
      teamId = savedMatchConfigRef.current.teamId || simRef.current.playerTeam?.id || 'ind',
      opponentTeamId = undefined,
      userXIIds = savedMatchConfigRef.current.userXIIds || simRef.current.userXIIds,
      stageIndex = 0,
      difficulty: nextDifficulty = difficultyRef.current,
      fixedTargetRuns = undefined,
      challengeMeta = undefined,
      restart = false,
      trackStart = false,
    } = {}) => {
      const resolvedChallengeMeta =
        challengeMeta !== undefined ? challengeMeta : activeChallengeRef.current;
      const resolvedFixedTarget =
        fixedTargetRuns !== undefined
          ? fixedTargetRuns
          : resolvedChallengeMeta?.targetRuns ?? null;
      const resolvedOpponentId =
        opponentTeamId !== undefined
          ? opponentTeamId
          : resolvedChallengeMeta?.opponentTeamId ||
            savedMatchConfigRef.current.opponentTeamId ||
            null;
      const resolvedMode = getCricketMode(mode).id;
      const resolvedRole = normalizeMatchRole(nextRole);
      const allowedOvers = getAllowedOversForMode(resolvedMode);
      const resolvedOvers = allowedOvers.includes(Number(overs))
        ? Number(overs)
        : getCricketMode(resolvedMode).defaultOvers;
      const resolvedPitchId = getCricketPitch(pitchId).id;
      const resolvedDiff = getCricketDifficulty(nextDifficulty).id;
      const resolvedXIPlayers = resolvePlayingXI(teamId, userXIIds);
      const resolvedXI = resolvedXIPlayers.map((p) => p.id);
      const seed = resolvedChallengeMeta?.seed || nextMatchSeed();

      savedMatchConfigRef.current = {
        mode: resolvedMode,
        matchRole: resolvedRole,
        overs: resolvedOvers,
        pitchId: resolvedPitchId,
        teamId,
        opponentTeamId: resolvedOpponentId,
        userXIIds: resolvedXI,
        stageIndex,
      };
      matchRoleRef.current = resolvedRole;
      setMatchRole(resolvedRole);

      const batTemplate = createCricketMatchState({
        mode: resolvedMode,
        overs: resolvedOvers,
        pitchId: resolvedPitchId,
        userXIIds: resolvedXI,
        playerTeamId: teamId,
        opponentTeamId: resolvedOpponentId,
        leagueStageIndex: stageIndex,
        difficulty: resolvedDiff,
        fixedTargetRuns: resolvedFixedTarget,
        challengeMeta: resolvedChallengeMeta,
        seed,
      });

      const fresh =
        resolvedRole === 'bowl' || resolvedRole === 'full'
          ? createBowlingInningsState({
              userXI: batTemplate.userXI,
              opponentXI: batTemplate.opponentXI,
              playerTeam: batTemplate.playerTeam,
              opponentTeam: batTemplate.opponentTeam,
              overs: resolvedOvers,
              pitchId: resolvedPitchId,
              mode: resolvedMode,
              difficulty: resolvedDiff,
              targetToDefend: resolvedRole === 'bowl' ? batTemplate.targetRuns : null,
              seed,
            })
          : batTemplate;

      simRef.current = fresh;
      setSimState(fresh);
      if (fresh.isUserBowling) {
        setCameraMode('front');
      } else if (cameraModeRef.current === 'front' && resolvedRole === 'bat') {
        setCameraMode('behind');
      }
      setFirstInningsBriefVisible(true);
      setScorecardOpen(false);
      setFullScorecardOpen(false);
      setSessionEndedManually(false);
      sessionEndedManuallyRef.current = false;
      setLastXpEarned(null);
      setShotCallout(null);
      setVisibleTimingFeedback(null);
      clearBroadcastWipe();
      prevBroadcastModeRef.current = resolveBroadcastStatus(fresh).mode;
      resetCommentaryLog();
      clearSwipeState();
      shiftHeldLoftRef.current = null;
      runRecordedKeyRef.current = '';
      startedAtRef.current = Date.now();
      lastFrameTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
      sceneRef.current?.setTeams?.(resolveSceneKitTeams(fresh));
      sceneRef.current?.syncState?.(fresh);
      if (trackStart) {
        trackGameStarted({
          gameId: getCricketModeLeaderboard(fresh.mode).gameId,
          mode: fresh.mode,
          restart,
        });
      }
      return fresh;
    },
    [clearBroadcastWipe, clearSwipeState]
  );

  const openSetupModal = useCallback(() => {
    const cfg = savedMatchConfigRef.current;
    const currMode = getCricketMode(cfg.mode || simRef.current.mode).id;
    const currRole = normalizeMatchRole(cfg.matchRole || matchRoleRef.current);
    const currTeam = cfg.teamId || simRef.current.playerTeam?.id || 'ind';
    const currOvers = cfg.overs || simRef.current.oversLimit || getCricketMode(currMode).defaultOvers;
    const currPitch = getCricketPitch(cfg.pitchId || simRef.current.pitchId).id;
    const currXI =
      customXIByTeamRef.current[currTeam] ||
      cfg.userXIIds ||
      getDefaultPlayingXI(currTeam).map((p) => p.id);

    setDraftMode(currMode);
    setDraftMatchRole(currRole);
    setDraftOvers(currOvers);
    setDraftPitchId(currPitch);
    setDraftTeamId(currTeam);
    setDraftDifficulty(difficultyRef.current);
    setDraftXIIds(currXI);
    setDraftChallengeTarget('');
    setPrematchOpen(false);
    prematchOpenRef.current = false;
    setTutorialOpen(false);
    setScorecardOpen(false);
    setSetupOpen(true);
  }, []);

  const handleStartFullscreen = useCallback(() => {
    const firstStart = !hasStartedRef.current;
    cancelCountdown();
    pausedBeforeModalRef.current = false;
    playClickSound();
    setHasStarted(true);
    setIsPaused(false);
    setSessionEndedManually(false);
    sessionEndedManuallyRef.current = false;
    setFullScorecardOpen(false);
    setSetupOpen(false);
    setScorecardOpen(false);
    const challenge = activeChallengeRef.current;
    if (
      challenge &&
      simRef.current.ballsBowled === 0 &&
      simRef.current.targetRuns !== challenge.targetRuns
    ) {
      resetMatch({
        mode: challenge.mode,
        matchRole: 'bat',
        overs: challenge.overs,
        pitchId: challenge.pitchId,
        teamId: challenge.playerTeamId,
        opponentTeamId: challenge.opponentTeamId,
        difficulty: challenge.difficulty,
        fixedTargetRuns: challenge.targetRuns,
        challengeMeta: challenge,
        restart: false,
        trackStart: false,
      });
    }
    if (
      simRef.current.status === 'playing' &&
      !hasConfirmedMatchSetupRef.current &&
      simRef.current.ballsBowled === 0
    ) {
      setPrematchOpen(true);
      prematchOpenRef.current = true;
    } else if (
      simRef.current.status === 'playing' &&
      !tutorialDoneRef.current &&
      !hasCompletedCricketTutorial()
    ) {
      setTutorialStep(0);
      setTutorialOpen(true);
      tutorialOpenRef.current = true;
    }
    startedAtRef.current = Date.now();
    lastFrameTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (firstStart) {
      trackGameStarted({
        gameId: getCricketModeLeaderboard(simRef.current.mode).gameId,
        mode: simRef.current.mode,
        restart: false,
      });
    }
    enterFullscreen();
  }, [cancelCountdown, enterFullscreen, resetMatch]);

  const handleConfirmPrematch = useCallback(() => {
    playClickSound();
    hasConfirmedMatchSetupRef.current = true;
    setHasConfirmedMatchSetup(true);
    prematchOpenRef.current = false;
    setPrematchOpen(false);
    if (initialDirectPlay && !directPlayStartTrackedRef.current) {
      directPlayStartTrackedRef.current = true;
      startedAtRef.current = Date.now();
      trackGameStarted({
        gameId: getCricketModeLeaderboard(simRef.current.mode).gameId,
        mode: simRef.current.mode,
        restart: false,
      });
    }
    if (
      simRef.current.status === 'playing' &&
      !tutorialDoneRef.current &&
      !hasCompletedCricketTutorial()
    ) {
      setTutorialStep(0);
      setTutorialOpen(true);
      tutorialOpenRef.current = true;
    }
    lastFrameTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
  }, [initialDirectPlay]);

  const handleIntroSelectMode = useCallback(
    (nextMode) => {
      playClickSound();
      const cfg = getCricketMode(nextMode);
      setLeaderboardMode(getCricketModeLeaderboard(cfg.id).mode);
      resetMatch({
        mode: cfg.id,
        matchRole: savedMatchConfigRef.current.matchRole || matchRoleRef.current,
        overs: cfg.defaultOvers,
        pitchId: savedMatchConfigRef.current.pitchId || simRef.current.pitchId,
        teamId: savedMatchConfigRef.current.teamId || simRef.current.playerTeam?.id || 'ind',
        userXIIds: savedMatchConfigRef.current.userXIIds,
        stageIndex: 0,
        difficulty: difficultyRef.current,
        fixedTargetRuns: null,
        challengeMeta: null,
        restart: false,
        trackStart: false,
      });
    },
    [resetMatch]
  );

  const handleIntroSelectDifficulty = useCallback(
    (nextDifficulty) => {
      playClickSound();
      const resolvedDiff = getCricketDifficulty(nextDifficulty).id;
      difficultyRef.current = resolvedDiff;
      setDifficulty(resolvedDiff);
      setDraftDifficulty(resolvedDiff);
      resetMatch({
        mode: savedMatchConfigRef.current.mode || simRef.current.mode,
        matchRole: savedMatchConfigRef.current.matchRole || matchRoleRef.current,
        overs: savedMatchConfigRef.current.overs || simRef.current.oversLimit,
        pitchId: savedMatchConfigRef.current.pitchId || simRef.current.pitchId,
        teamId: savedMatchConfigRef.current.teamId || simRef.current.playerTeam?.id || 'ind',
        userXIIds: savedMatchConfigRef.current.userXIIds,
        stageIndex: simRef.current.stageIndex || 0,
        difficulty: resolvedDiff,
        fixedTargetRuns: null,
        challengeMeta: null,
        restart: false,
        trackStart: false,
      });
    },
    [resetMatch]
  );

  const handleOpenTutorialFromIntro = useCallback(() => {
    playClickSound();
    hasConfirmedMatchSetupRef.current = true;
    setHasConfirmedMatchSetup(true);
    prematchOpenRef.current = false;
    setPrematchOpen(false);
    pausedBeforeModalRef.current = false;
    setSetupOpen(false);
    setScorecardOpen(false);
    setTutorialStep(0);
    setTutorialOpen(true);
    tutorialOpenRef.current = true;
  }, []);

  const handleCustomizeFromPrematch = useCallback(() => {
    playClickSound();
    pausedBeforeModalRef.current = false;
    prematchOpenRef.current = false;
    setPrematchOpen(false);
    openSetupModal();
  }, [openSetupModal]);

  const handlePauseGame = useCallback(() => {
    if (
      !isFullscreenRef.current ||
      simRef.current.status !== 'playing' ||
      sessionEndedManuallyRef.current
    ) {
      return;
    }
    cancelCountdown();
    clearSwipeState();
    shiftHeldLoftRef.current = null;
    silenceCricketCommentarySpeech();
    playClickSound();
    setIsPaused(true);
  }, [cancelCountdown, clearSwipeState]);

  const handleResumeFromPause = useCallback(() => {
    if (!isPausedRef.current) return;
    playClickSound();
    pausedBeforeModalRef.current = false;
    setIsPaused(false);
    startCountdown();
  }, [startCountdown]);

  const handleEndGame = useCallback(() => {
    cancelCountdown();
    pausedBeforeModalRef.current = false;
    silenceCricketCommentarySpeech();
    playClickSound();
    const challenge = activeChallengeRef.current;
    resetMatch({
      mode: challenge?.mode || savedMatchConfigRef.current.mode || simRef.current.mode,
      overs: challenge?.overs || savedMatchConfigRef.current.overs || simRef.current.oversLimit,
      pitchId: challenge?.pitchId || savedMatchConfigRef.current.pitchId || simRef.current.pitchId,
      teamId:
        challenge?.playerTeamId ||
        savedMatchConfigRef.current.teamId ||
        simRef.current.playerTeam?.id ||
        'ind',
      opponentTeamId: challenge?.opponentTeamId ?? savedMatchConfigRef.current.opponentTeamId ?? null,
      userXIIds: savedMatchConfigRef.current.userXIIds,
      stageIndex: 0,
      difficulty: challenge?.difficulty || difficultyRef.current,
      fixedTargetRuns: challenge?.targetRuns ?? null,
      challengeMeta: challenge ?? null,
      restart: false,
      trackStart: false,
    });
    hasConfirmedMatchSetupRef.current = false;
    setHasConfirmedMatchSetup(false);
    prematchOpenRef.current = false;
    setPrematchOpen(false);
    setHasStarted(false);
    setIsPaused(false);
    setSessionEndedManually(false);
    sessionEndedManuallyRef.current = false;
    setFullScorecardOpen(false);
    setSetupOpen(false);
    setScorecardOpen(false);
    setTutorialOpen(false);
    clearSwipeState();
    shiftHeldLoftRef.current = null;
    exitFullscreen();
  }, [cancelCountdown, clearSwipeState, exitFullscreen, resetMatch]);

  const handlePauseEndGame = useCallback(() => {
    cancelCountdown();
    pausedBeforeModalRef.current = false;
    silenceCricketCommentarySpeech();
    setIsPaused(false);
    const curr = simRef.current;
    const hasProgress =
      !curr.guidedPractice?.active &&
      !curr.guidedPractice?.completed &&
      ((curr.ballsBowled || 0) > 0 || (curr.runs || 0) > 0 || (curr.wickets || 0) > 0);
    if (hasProgress) {
      playClickSound();
      clearSwipeState();
      shiftHeldLoftRef.current = null;
      setFullScorecardOpen(false);
      setLastXpEarned(0);
      setSessionEndedManually(true);
      sessionEndedManuallyRef.current = true;
      return;
    }
    handleEndGame();
  }, [cancelCountdown, clearSwipeState, handleEndGame]);

  const handleExitFullscreen = useCallback(() => {
    cancelCountdown();
    pausedBeforeModalRef.current = false;
    silenceCricketCommentarySpeech();
    if (
      simRef.current.status !== 'playing' ||
      sessionEndedManuallyRef.current ||
      prematchOpenRef.current
    ) {
      handleEndGame();
      return;
    }
    if (hasStartedRef.current) {
      setIsPaused(true);
    }
    setPrematchOpen(false);
    prematchOpenRef.current = false;
    setSetupOpen(false);
    setScorecardOpen(false);
    setTutorialOpen(false);
    clearSwipeState();
    shiftHeldLoftRef.current = null;
    exitFullscreen();
  }, [cancelCountdown, clearSwipeState, exitFullscreen, handleEndGame]);

  const handleResumeFullscreen = useCallback(() => {
    cancelCountdown();
    pausedBeforeModalRef.current = false;
    playClickSound();
    setHasStarted(true);
    setIsPaused(false);
    setPrematchOpen(false);
    prematchOpenRef.current = false;
    setSetupOpen(false);
    setScorecardOpen(false);
    lastFrameTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    enterFullscreen();
    startCountdown();
  }, [cancelCountdown, enterFullscreen, startCountdown]);

  const handleRestartMatch = useCallback(() => {
    cancelCountdown();
    pausedBeforeModalRef.current = false;
    playClickSound();
    resetExitPreference();
    const challenge = activeChallengeRef.current;
    hasConfirmedMatchSetupRef.current = true;
    setHasConfirmedMatchSetup(true);
    prematchOpenRef.current = false;
    setPrematchOpen(false);
    setHasStarted(true);
    setIsPaused(false);
    setSessionEndedManually(false);
    sessionEndedManuallyRef.current = false;
    setFullScorecardOpen(false);
    setSetupOpen(false);
    setScorecardOpen(false);
    resetMatch({
      mode: challenge?.mode || savedMatchConfigRef.current.mode || simRef.current.mode,
      overs: challenge?.overs || savedMatchConfigRef.current.overs || simRef.current.oversLimit,
      pitchId: challenge?.pitchId || savedMatchConfigRef.current.pitchId || simRef.current.pitchId,
      teamId:
        challenge?.playerTeamId ||
        savedMatchConfigRef.current.teamId ||
        simRef.current.playerTeam?.id ||
        'ind',
      opponentTeamId: challenge?.opponentTeamId ?? savedMatchConfigRef.current.opponentTeamId ?? null,
      userXIIds: savedMatchConfigRef.current.userXIIds,
      stageIndex: 0,
      difficulty: challenge?.difficulty || difficultyRef.current,
      fixedTargetRuns: challenge?.targetRuns ?? null,
      challengeMeta: challenge ?? null,
      restart: true,
      trackStart: true,
    });
    enterFullscreen();
  }, [cancelCountdown, enterFullscreen, resetExitPreference, resetMatch]);

  const handleNextLeagueStage = useCallback(() => {
    cancelCountdown();
    pausedBeforeModalRef.current = false;
    playClickSound();
    resetExitPreference();
    const advanced = advanceLeagueStage(simRef.current);
    savedMatchConfigRef.current = {
      mode: advanced.mode,
      overs: advanced.oversLimit,
      pitchId: advanced.pitchId,
      teamId: advanced.playerTeam?.id || 'ind',
      userXIIds: advanced.userXIIds,
      stageIndex: advanced.stageIndex || 0,
    };
    simRef.current = advanced;
    setSimState(advanced);
    setFirstInningsBriefVisible(true);
    setScorecardOpen(false);
    setFullScorecardOpen(false);
    setSessionEndedManually(false);
    sessionEndedManuallyRef.current = false;
    setLastXpEarned(null);
    setShotCallout(null);
    resetCommentaryLog();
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
      gameId: getCricketModeLeaderboard(advanced.mode).gameId,
      mode: advanced.mode,
      restart: false,
    });
  }, [cancelCountdown, enterFullscreen, resetExitPreference]);

  const handleDraftChangeMode = useCallback((nextMode) => {
    playClickSound();
    const cfg = getCricketMode(nextMode);
    setDraftMode(cfg.id);
    setDraftOvers((prev) =>
      getAllowedOversForMode(cfg.id).includes(prev) ? prev : cfg.defaultOvers
    );
  }, []);

  const handleDraftChangeMatchRole = useCallback((nextRole) => {
    playClickSound();
    setDraftMatchRole(normalizeMatchRole(nextRole));
  }, []);

  const handleDraftChangeOvers = useCallback((nextOvers) => {
    playClickSound();
    setDraftOvers(Number(nextOvers));
  }, []);

  const handleDraftChangePitch = useCallback((nextPitchId) => {
    playClickSound();
    setDraftPitchId(getCricketPitch(nextPitchId).id);
  }, []);

  const handleDraftChangeDifficulty = useCallback((nextDifficulty) => {
    playClickSound();
    setDraftDifficulty(getCricketDifficulty(nextDifficulty).id);
  }, []);

  const handleDraftChangeTeam = useCallback((nextTeamId) => {
    playClickSound();
    setDraftTeamId(nextTeamId);
    const saved = customXIByTeamRef.current[nextTeamId];
    setDraftXIIds(
      Array.isArray(saved) && saved.length > 0
        ? saved
        : getDefaultPlayingXI(nextTeamId).map((p) => p.id)
    );
  }, []);

  const handleToggleSquadPlayer = useCallback((playerId) => {
    playClickSound();
    setDraftXIIds((prev) =>
      prev.includes(playerId) ? prev.filter((id) => id !== playerId) : [...prev, playerId]
    );
  }, []);

  const handleResetDraftXI = useCallback(() => {
    playClickSound();
    setDraftXIIds(getDefaultPlayingXI(draftTeamId).map((p) => p.id));
  }, [draftTeamId]);

  const handleApplyMatchSetup = useCallback(() => {
    if (draftXIIds.length !== 11) return;
    cancelCountdown();
    pausedBeforeModalRef.current = false;
    playClickSound();
    const resolvedDiff = getCricketDifficulty(draftDifficulty).id;
    difficultyRef.current = resolvedDiff;
    setDifficulty(resolvedDiff);
    const nextMap = { ...customXIByTeamRef.current, [draftTeamId]: [...draftXIIds] };
    customXIByTeamRef.current = nextMap;
    setCustomXIByTeam(nextMap);
    setLeaderboardMode(getCricketModeLeaderboard(draftMode).mode);
    activeChallengeRef.current = null;
    setActiveChallenge(null);
    hasConfirmedMatchSetupRef.current = true;
    setHasConfirmedMatchSetup(true);
    prematchOpenRef.current = false;
    setPrematchOpen(false);
    setHasStarted(true);
    setIsPaused(false);
    setSessionEndedManually(false);
    sessionEndedManuallyRef.current = false;
    setFullScorecardOpen(false);
    setSetupOpen(false);
    resetMatch({
      mode: draftMode,
      matchRole: draftMatchRole,
      overs: draftOvers,
      pitchId: draftPitchId,
      teamId: draftTeamId,
      opponentTeamId: null,
      userXIIds: draftXIIds,
      stageIndex: 0,
      difficulty: resolvedDiff,
      fixedTargetRuns: null,
      challengeMeta: null,
      restart: true,
      trackStart: true,
    });
    if (
      simRef.current.status === 'playing' &&
      !tutorialDoneRef.current &&
      !hasCompletedCricketTutorial()
    ) {
      setTutorialStep(0);
      setTutorialOpen(true);
      tutorialOpenRef.current = true;
    }
    enterFullscreen();
  }, [
    cancelCountdown,
    draftDifficulty,
    draftMatchRole,
    draftMode,
    draftOvers,
    draftPitchId,
    draftTeamId,
    draftXIIds,
    enterFullscreen,
    resetMatch,
  ]);

  const handleStartPractice = useCallback(() => {
    cancelCountdown();
    pausedBeforeModalRef.current = false;
    playClickSound();
    tutorialDoneRef.current = true;
    persistCricketTutorialDone();
    setTutorialOpen(false);
    tutorialOpenRef.current = false;
    setSetupOpen(false);
    setScorecardOpen(false);
    setFullScorecardOpen(false);
    setSessionEndedManually(false);
    sessionEndedManuallyRef.current = false;
    setHasStarted(true);
    setIsPaused(false);
    const activeTeamId =
      savedMatchConfigRef.current.teamId || simRef.current.playerTeam?.id || 'ind';
    const practiceState = createGuidedPracticeState({
      teamId: activeTeamId,
      playerTeamId: activeTeamId,
      difficulty: difficultyRef.current,
      seed: nextMatchSeed(),
    });
    simRef.current = practiceState;
    setSimState(practiceState);
    setShotCallout(null);
    resetCommentaryLog();
    clearSwipeState();
    shiftHeldLoftRef.current = null;
    lastFrameTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    sceneRef.current?.setTeams?.({
      playerTeam: practiceState.playerTeam,
      opponentTeam: practiceState.opponentTeam,
    });
    sceneRef.current?.syncState?.(practiceState);
  }, [cancelCountdown, clearSwipeState]);

  const handleExitPracticeToMatch = useCallback(() => {
    playClickSound();
    setHasStarted(true);
    setIsPaused(false);
    setSetupOpen(false);
    setScorecardOpen(false);
    setTutorialOpen(false);
    resetMatch({
      mode: savedMatchConfigRef.current.mode || 'blitz',
      overs: savedMatchConfigRef.current.overs,
      pitchId: savedMatchConfigRef.current.pitchId || 'balanced',
      teamId: savedMatchConfigRef.current.teamId || 'ind',
      userXIIds: savedMatchConfigRef.current.userXIIds,
      stageIndex: savedMatchConfigRef.current.stageIndex || 0,
      difficulty: difficultyRef.current,
      restart: false,
      trackStart: true,
    });
  }, [resetMatch]);

  const handleToggleScorecard = useCallback(() => {
    playClickSound();
    setSetupOpen(false);
    setTutorialOpen(false);
    setScorecardOpen((prev) => !prev);
    lastFrameTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
  }, []);

  const handleOpenTutorial = useCallback(() => {
    playClickSound();
    if (isPausedRef.current) {
      pausedBeforeModalRef.current = true;
      setIsPaused(false);
    }
    setSetupOpen(false);
    setScorecardOpen(false);
    setTutorialStep(0);
    setTutorialOpen((prev) => !prev);
    lastFrameTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
  }, []);

  const handleCompleteTutorial = useCallback(() => {
    playClickSound();
    tutorialDoneRef.current = true;
    persistCricketTutorialDone();
    setTutorialOpen(false);
    if (pausedBeforeModalRef.current) {
      pausedBeforeModalRef.current = false;
      setIsPaused(true);
    }
    lastFrameTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
  }, []);

  const handleTutorialNext = useCallback(() => {
    if (tutorialStep >= WCL_TUTORIAL_STEPS.length - 1) {
      handleStartPractice();
      return;
    }
    playClickSound();
    setTutorialStep((prev) => Math.min(WCL_TUTORIAL_STEPS.length - 1, prev + 1));
  }, [handleStartPractice, tutorialStep]);

  const handleTutorialBack = useCallback(() => {
    playClickSound();
    setTutorialStep((prev) => Math.max(0, prev - 1));
  }, []);

  const handleToggleRadar = useCallback(() => {
    playClickSound();
    setRadarOpen((prev) => !prev);
  }, []);

  const handleToggleCamera = useCallback(() => {
    playClickSound();
    setCameraMode((prev) => (prev === 'front' ? 'behind' : 'front'));
  }, []);

  const handleStepCrease = useCallback((screenSide) => {
    if (
      !isFullscreenRef.current ||
      isPausedRef.current ||
      isCountingDownRef.current ||
      sessionEndedManuallyRef.current ||
      setupOpenRef.current ||
      scorecardOpenRef.current ||
      fullScorecardOpenRef.current ||
      tutorialOpenRef.current ||
      prematchOpenRef.current
    ) {
      return;
    }
    const curr = simRef.current;
    if (curr.status !== 'playing') return;
    const deltaX = getScreenCreaseStepDelta(screenSide, cameraModeRef.current);
    const next = moveBatterPosition(curr, deltaX);
    if (next === curr) return;
    simRef.current = next;
    setSimState(next);
    sceneRef.current?.syncState?.(next);
  }, []);

  const handleResetCrease = useCallback(() => {
    if (
      !isFullscreenRef.current ||
      isPausedRef.current ||
      isCountingDownRef.current ||
      sessionEndedManuallyRef.current ||
      setupOpenRef.current ||
      scorecardOpenRef.current ||
      fullScorecardOpenRef.current ||
      tutorialOpenRef.current ||
      prematchOpenRef.current
    ) {
      return;
    }
    const curr = simRef.current;
    if (curr.status !== 'playing') return;
    const next = setBatterPosition(curr, 0);
    if (next === curr) return;
    simRef.current = next;
    setSimState(next);
    sceneRef.current?.syncState?.(next);
  }, []);

  const handleRadarAimSelect = useCallback((directionDeg) => {
    if (
      !isFullscreenRef.current ||
      isPausedRef.current ||
      isCountingDownRef.current ||
      sessionEndedManuallyRef.current ||
      setupOpenRef.current ||
      scorecardOpenRef.current ||
      fullScorecardOpenRef.current ||
      tutorialOpenRef.current ||
      prematchOpenRef.current
    ) {
      return;
    }
    const curr = simRef.current;
    if (curr.status !== 'playing') return;
    const aimed = setAimDirection(curr, directionDeg);
    simRef.current = aimed;
    setSimState(aimed);
    sceneRef.current?.syncState?.(aimed);
  }, []);

  const applyShotSwing = useCallback((directionDeg, loftOverride, shotIntentOverride) => {
    if (
      !isFullscreenRef.current ||
      isPausedRef.current ||
      isCountingDownRef.current ||
      sessionEndedManuallyRef.current ||
      setupOpenRef.current ||
      scorecardOpenRef.current ||
      fullScorecardOpenRef.current ||
      tutorialOpenRef.current ||
      prematchOpenRef.current
    ) {
      return;
    }
    const curr = simRef.current;
    if (curr.status !== 'playing') return;

    const loft = loftOverride !== undefined ? Boolean(loftOverride) : curr.shotLoft;
    const swingParams = {
      directionDeg,
      loft,
      timestamp: Date.now(),
    };
    if (typeof shotIntentOverride === 'string') {
      swingParams.shotIntent = shotIntentOverride;
    }
    const next = triggerBatSwing(curr, swingParams);
    simRef.current = next;
    setSimState(next);
    sceneRef.current?.syncState?.(next);
  }, []);

  const handleToggleLoft = useCallback((forcedValue) => {
    if (
      !isFullscreenRef.current ||
      isPausedRef.current ||
      isCountingDownRef.current ||
      sessionEndedManuallyRef.current ||
      scorecardOpenRef.current ||
      fullScorecardOpenRef.current ||
      tutorialOpenRef.current ||
      prematchOpenRef.current
    ) {
      return;
    }
    const curr = simRef.current;
    const nextLoft = typeof forcedValue === 'boolean' ? forcedValue : !curr.shotLoft;
    const next = setShotMode(curr, nextLoft);
    simRef.current = next;
    setSimState(next);
    sceneRef.current?.syncState?.(next);
  }, []);

  const handleToggleShotIntent = useCallback((targetIntent) => {
    if (
      !isFullscreenRef.current ||
      isPausedRef.current ||
      isCountingDownRef.current ||
      sessionEndedManuallyRef.current ||
      setupOpenRef.current ||
      scorecardOpenRef.current ||
      fullScorecardOpenRef.current ||
      tutorialOpenRef.current ||
      prematchOpenRef.current
    ) {
      return;
    }
    const curr = simRef.current;
    const nextIntent = curr.shotIntent === targetIntent ? 'ground' : targetIntent;
    const next = setShotIntent(curr, nextIntent);
    simRef.current = next;
    setSimState(next);
    sceneRef.current?.syncState?.(next);
  }, []);

  const handleLeaveBall = useCallback(() => {
    if (
      !isFullscreenRef.current ||
      isPausedRef.current ||
      isCountingDownRef.current ||
      sessionEndedManuallyRef.current ||
      setupOpenRef.current ||
      scorecardOpenRef.current ||
      fullScorecardOpenRef.current ||
      tutorialOpenRef.current ||
      prematchOpenRef.current
    ) {
      return;
    }
    const curr = simRef.current;
    if (curr.status !== 'playing' || curr.isUserBowling) return;
    const next = triggerLeaveBall(curr, { timestamp: Date.now() });
    simRef.current = next;
    setSimState(next);
    sceneRef.current?.syncState?.(next);
  }, []);

  const handleRequestDrsReview = useCallback(() => {
    playClickSound();
    const curr = simRef.current;
    const { state: next, events } = requestDrsReview(curr);
    if (!next || next === curr) return;
    simRef.current = next;
    setSimState(next);
    if (events?.length > 0) playCricketEventAudio(events);
    sceneRef.current?.syncState?.(next, events);
  }, []);

  const handleDeclineDrsReview = useCallback(() => {
    playClickSound();
    const curr = simRef.current;
    const { state: next, events } = declineDrsReview(curr);
    if (!next || next === curr) return;
    simRef.current = next;
    setSimState(next);
    if (events?.length > 0) playCricketEventAudio(events);
    if (next.status === 'innings_over' || next.matchOutcome === 'lost') {
      recordOutcomeIfNeeded(next, 'innings_over');
    }
    sceneRef.current?.syncState?.(next, events);
  }, [recordOutcomeIfNeeded]);

  const handleContinueDrsReview = useCallback(() => {
    playClickSound();
    const curr = simRef.current;
    if (curr.phase !== 'drs_review') return;
    const { state: next, events } = skipBallResult(curr);
    if (!next || next === curr) return;
    simRef.current = next;
    setSimState(next);
    setShotCallout(null);
    if (events?.length > 0) playCricketEventAudio(events);
    if (next.status === 'innings_over' || next.matchOutcome === 'lost') {
      recordOutcomeIfNeeded(next, 'innings_over');
    }
    sceneRef.current?.syncState?.(next, events);
  }, [recordOutcomeIfNeeded]);

  const handleBankCricketPot = useCallback(() => {
    const curr = simRef.current;
    const { state: next, events, bankedDelta } = curr.isUserBowling
      ? bankBowlingPot(curr)
      : bankCricketPot(curr);
    if (!next || next === curr) return;
    simRef.current = next;
    setSimState(next);
    if (events?.length > 0) playCricketEventAudio(events);
    if (bankedDelta > 0) {
      setShotCallout({ tone: 'milestone', headline: `Pot Banked · +${bankedDelta}` });
    }
    sceneRef.current?.syncState?.(next, events);
  }, []);

  const handleSpendCricketEnergy = useCallback((mode) => {
    const curr = simRef.current;
    const { state: next, events, spent } = curr.isUserBowling
      ? spendBowlingEnergy(curr, mode)
      : spendCricketEnergy(curr, mode);
    if (!spent || !next || next === curr) return;
    simRef.current = next;
    setSimState(next);
    if (events?.length > 0) {
      playCricketEventAudio(events);
    } else if (!isSoundMuted()) {
      if (mode === 'overdrive') playPowerSpikeSound();
      else playBankPotSound();
    }
    setShotCallout({
      tone: mode === 'overdrive' ? 'six' : 'four',
      headline: mode === 'overdrive' ? 'Power Surge · 2x Runs' : 'Focus Slow-Mo Active',
    });
    sceneRef.current?.syncState?.(next, events);
  }, []);

  const handleSelectCricketPerk = useCallback((perk) => {
    playClickSound();
    const curr = simRef.current;
    const { state: next, events } = curr.isUserBowling
      ? selectBowlingTacticalPerk(curr, perk)
      : selectCricketTacticalPerk(curr, perk);
    if (!next || next === curr) return;
    simRef.current = next;
    setSimState(next);
    if (events?.length > 0) playCricketEventAudio(events);
    if (perk?.name) {
      setShotCallout({ tone: 'milestone', headline: `Drafted · ${perk.name}` });
    }
    sceneRef.current?.syncState?.(next, events);
  }, []);

  const handleActivateComebackFreeHit = useCallback(() => {
    const curr = simRef.current;
    if (curr.isUserBowling) return;
    const { state: next, events, activated } = activateCricketComebackFreeHit(curr);
    if (!activated || !next || next === curr) return;
    simRef.current = next;
    setSimState(next);
    if (events?.length > 0) playCricketEventAudio(events);
    else if (!isSoundMuted()) playPowerSpikeSound();
    setShotCallout({ tone: 'milestone', headline: 'Comeback Free Hit Armed' });
    sceneRef.current?.syncState?.(next, events);
  }, []);

  const handleStartSuperOver = useCallback(() => {
    playClickSound();
    resetExitPreference();
    const superOver = createSuperOverState(simRef.current);
    simRef.current = superOver;
    setSimState(superOver);
    setFirstInningsBriefVisible(true);
    setScorecardOpen(false);
    setShotCallout(null);
    setVisibleTimingFeedback(null);
    resetCommentaryLog();
    setHasStarted(true);
    setIsPaused(false);
    runRecordedKeyRef.current = '';
    startedAtRef.current = Date.now();
    lastFrameTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    sceneRef.current?.setTeams?.({
      playerTeam: superOver.playerTeam,
      opponentTeam: superOver.opponentTeam,
    });
    sceneRef.current?.syncState?.(superOver);
    enterFullscreen();
  }, [enterFullscreen, resetExitPreference]);

  const handleSelectDelivery = useCallback((deliveryTypeId) => {
    playClickSound();
    const curr = simRef.current;
    if (!curr.isUserBowling) return;
    const next = setBowlingDeliveryType(curr, deliveryTypeId);
    if (next === curr) return;
    simRef.current = next;
    setSimState(next);
    sceneRef.current?.syncState?.(next);
  }, []);

  const handleSelectLengthPreset = useCallback((aimZ) => {
    playClickSound();
    const curr = simRef.current;
    if (!curr.isUserBowling) return;
    const next = setBowlingAim(curr, curr.bowlingControl?.aimX ?? 0, aimZ);
    if (next === curr) return;
    simRef.current = next;
    setSimState(next);
    sceneRef.current?.syncState?.(next);
  }, []);

  const handleSelectBowler = useCallback((playerId) => {
    playClickSound();
    const curr = simRef.current;
    if (!curr.isUserBowling) return;
    const next = selectUserBowler(curr, playerId);
    if (next === curr) return;
    simRef.current = next;
    setSimState(next);
    sceneRef.current?.syncState?.(next);
  }, []);

  const handleStartSecondInningsChase = useCallback(() => {
    playClickSound();
    const curr = simRef.current;
    const targetRuns = curr.targetSet || (Number(curr.runs) || 0) + 1;
    const cfg = savedMatchConfigRef.current;
    const chaseState = createCricketMatchState({
      mode: cfg.mode || curr.mode || 'blitz',
      overs: cfg.overs || curr.oversLimit,
      pitchId: cfg.pitchId || curr.pitchId || 'balanced',
      userXIIds: cfg.userXIIds || curr.userXI?.map((p) => p.id),
      playerTeamId: curr.playerTeam?.id || cfg.teamId || 'ind',
      opponentTeamId: curr.opponentTeam?.id || null,
      difficulty: difficultyRef.current,
      fixedTargetRuns: targetRuns,
      seed: nextMatchSeed(),
    });
    simRef.current = chaseState;
    setSimState(chaseState);
    setCameraMode('behind');
    setFirstInningsBriefVisible(true);
    setScorecardOpen(false);
    setShotCallout(null);
    setVisibleTimingFeedback(null);
    resetCommentaryLog();
    runRecordedKeyRef.current = '';
    startedAtRef.current = Date.now();
    lastFrameTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    sceneRef.current?.setTeams?.(resolveSceneKitTeams(chaseState));
    sceneRef.current?.syncState?.(chaseState);
  }, []);

  const handleCopyChallengeLink = useCallback(
    (customTargetOverride) => {
      playClickSound();
      const curr = simRef.current;
      const inSetup = setupOpenRef.current;
      const resolvedOvers = inSetup
        ? draftOvers
        : curr.oversLimit || (curr.maxBalls ? curr.maxBalls / 6 : 2);
      const isPrimitiveOverride =
        typeof customTargetOverride === 'string' || typeof customTargetOverride === 'number';
      const parsedOverride =
        isPrimitiveOverride && String(customTargetOverride).trim() !== ''
          ? Math.round(Number(customTargetOverride))
          : NaN;
      const hasCustomOverride = Number.isFinite(parsedOverride) && parsedOverride >= 1;
      const currRuns = Math.max(0, Math.round(Number(curr.runs) || 0));
      const hasBattingScoreToBeat =
        !curr.isUserBowling && (curr.status !== 'playing' || currRuns > 0);
      const resolvedTarget = hasCustomOverride
        ? Math.min(5000, Math.max(1, parsedOverride))
        : hasBattingScoreToBeat
          ? Math.max(1, currRuns + 1)
          : activeChallengeRef.current?.targetRuns >= 1
            ? activeChallengeRef.current.targetRuns
            : curr.targetRuns !== null && curr.targetRuns !== undefined && Number(curr.targetRuns) >= 1
              ? Math.round(Number(curr.targetRuns))
              : 15;
      const resolvedChallengerRuns = hasCustomOverride
        ? hasBattingScoreToBeat
          ? currRuns
          : Math.max(0, resolvedTarget - 1)
        : hasBattingScoreToBeat
          ? currRuns
          : activeChallengeRef.current?.challengerRuns ?? currRuns;
      const baseUrl =
        typeof window !== 'undefined' && /^https?:/.test(window.location?.origin || '')
          ? `${window.location.origin}${window.location.pathname}`
          : undefined;
      const shareUrl = buildChallengeShareUrl(
        {
          seed: curr.seed || 2026,
          mode: inSetup ? draftMode : curr.mode || 'blitz',
          overs: resolvedOvers,
          pitchId: inSetup ? draftPitchId : curr.pitchId || 'balanced',
          playerTeamId: inSetup ? draftTeamId : curr.playerTeam?.id || 'ind',
          opponentTeamId: curr.opponentTeam?.id || 'aus',
          difficulty: inSetup ? draftDifficulty : difficultyRef.current,
          targetRuns: resolvedTarget,
          challengerName: auth?.user?.name || auth?.user?.displayName || 'Player',
          challengerRuns: resolvedChallengerRuns,
          challengerOutcome:
            curr.matchOutcome === 'won' || curr.status === 'victory' || curr.status === 'stage_won'
              ? 'won'
              : curr.isTied
                ? 'tied'
                : 'lost',
        },
        baseUrl
      );
      try {
        const writeRes = navigator?.clipboard?.writeText?.(shareUrl);
        if (writeRes && typeof writeRes.catch === 'function') {
          writeRes.catch(() => {});
        }
      } catch {
        // Clipboard unavailable in insecure or test contexts
      }
      setChallengeCopied(true);
      trackEvent('score_shared', {
        game_id: 'world_cricket_league',
        method: 'challenge_link',
        score: currRuns,
        target_runs: resolvedTarget,
        source: inSetup ? 'setup_modal' : 'match_summary',
      });
      if (challengeCopyTimerRef.current !== null) {
        clearTimeout(challengeCopyTimerRef.current);
      }
      challengeCopyTimerRef.current = setTimeout(() => {
        challengeCopyTimerRef.current = null;
        setChallengeCopied(false);
      }, CHALLENGE_COPY_FEEDBACK_MS);
    },
    [
      auth?.user?.displayName,
      auth?.user?.name,
      draftDifficulty,
      draftMode,
      draftOvers,
      draftPitchId,
      draftTeamId,
    ]
  );

  const handleSkipBallResult = useCallback(() => {
    if (
      !isFullscreenRef.current ||
      isPausedRef.current ||
      isCountingDownRef.current ||
      sessionEndedManuallyRef.current ||
      setupOpenRef.current ||
      scorecardOpenRef.current ||
      fullScorecardOpenRef.current ||
      tutorialOpenRef.current ||
      prematchOpenRef.current
    ) {
      return false;
    }
    const curr = simRef.current;
    const currWasReplay = resolveBroadcastStatus(curr).isReplay;
    if (curr.isUserBowling) {
      if (curr.phase !== 'ball_result') return false;
      const { state: next, events } = skipBowlingBallResult(curr);
      if (!next || next === curr) return false;
      const nextBroadcast = resolveBroadcastStatus(next);
      if (currWasReplay && !nextBroadcast.isReplay && !nextBroadcast.transition) {
        prevBroadcastModeRef.current = 'live';
        triggerClientBroadcastWipe({
          direction: 'to_live',
          targetMode: 'live',
          headline: 'Live',
          subline: 'Back to Match',
        });
      }
      simRef.current = next;
      setSimState(next);
      setShotCallout(null);
      sceneRef.current?.syncState?.(next, events);
      return true;
    }
    if (!canSkipCricketPhase(curr)) return false;

    const { state: next, events } = skipBallResult(curr);
    if (!next || next === curr) return false;

    const nextBroadcast = resolveBroadcastStatus(next);
    if (currWasReplay && !nextBroadcast.isReplay && !nextBroadcast.transition) {
      prevBroadcastModeRef.current = 'live';
      triggerClientBroadcastWipe({
        direction: 'to_live',
        targetMode: 'live',
        headline: 'Live',
        subline: 'Back to Match',
      });
    }
    simRef.current = next;
    setSimState(next);
    setShotCallout(null);
    if (events?.length > 0) {
      playCricketEventAudio(events);
    }
    const isPractice = Boolean(next.guidedPractice?.active || next.guidedPractice?.completed);
    if (!isPractice && next.status !== 'super_over_ready') {
      if (next.status === 'victory' || next.status === 'stage_won' || next.matchOutcome === 'won') {
        recordOutcomeIfNeeded(next, 'victory');
      } else if (next.status === 'innings_over' || next.matchOutcome === 'lost') {
        recordOutcomeIfNeeded(next, 'innings_over');
      }
    }
    sceneRef.current?.syncState?.(next, events);
    return true;
  }, [recordOutcomeIfNeeded, triggerClientBroadcastWipe]);

  const handleSkipWicketReplay = useCallback(() => {
    if (
      !isFullscreenRef.current ||
      isPausedRef.current ||
      isCountingDownRef.current ||
      sessionEndedManuallyRef.current ||
      setupOpenRef.current ||
      scorecardOpenRef.current ||
      fullScorecardOpenRef.current ||
      tutorialOpenRef.current ||
      prematchOpenRef.current
    ) {
      return false;
    }
    const hadSceneReplay = Boolean(sceneRef.current?.getCameraDirectorState?.()?.replayActive);
    sceneRef.current?.skipReplay?.();
    if (lastSceneReplayKeyRef.current !== '') {
      lastSceneReplayKeyRef.current = '';
      setSceneHighlightReplay(null);
    }
    const curr = simRef.current;
    const currWasReplay = resolveBroadcastStatus(curr).isReplay || hadSceneReplay;
    const { state: next, events } = curr.isUserBowling
      ? skipBowlingBallResult(curr, undefined, { forceReplaySkip: true })
      : skipBallResult(curr, undefined, { forceReplaySkip: true });
    if (!next || next === curr) {
      if (hadSceneReplay) {
        prevBroadcastModeRef.current = 'live';
        triggerClientBroadcastWipe({
          direction: 'to_live',
          targetMode: 'live',
          headline: 'Live',
          subline: 'Back to Match',
        });
      }
      return hadSceneReplay;
    }
    const nextBroadcast = resolveBroadcastStatus(next);
    if (currWasReplay && !nextBroadcast.isReplay && !nextBroadcast.transition) {
      const incoming =
        next.batterWalkIn?.incomingBatter ||
        next.batterWalkIn?.batter ||
        next.wicketSequence?.incomingBatter ||
        null;
      const incomingShort = cleanCricketCopy(incoming?.shortName || incoming?.name || '');
      prevBroadcastModeRef.current = 'live';
      triggerClientBroadcastWipe({
        direction: 'to_live',
        targetMode: 'live',
        headline: 'Live',
        subline: incomingShort ? `Back to Match · ${incomingShort}` : 'Back to Match',
      });
    }
    simRef.current = next;
    setSimState(next);
    setShotCallout(null);
    if (events?.length > 0) {
      playCricketEventAudio(events);
    }
    const isPractice = Boolean(next.guidedPractice?.active || next.guidedPractice?.completed);
    if (!isPractice && next.status !== 'super_over_ready') {
      if (next.status === 'victory' || next.status === 'stage_won' || next.matchOutcome === 'won') {
        recordOutcomeIfNeeded(next, 'victory');
      } else if (next.status === 'innings_over' || next.matchOutcome === 'lost') {
        recordOutcomeIfNeeded(next, 'innings_over');
      }
    }
    sceneRef.current?.syncState?.(next, events);
    return true;
  }, [recordOutcomeIfNeeded, triggerClientBroadcastWipe]);

  const handleBowlingPrimaryAction = useCallback(() => {
    if (
      !isFullscreenRef.current ||
      isPausedRef.current ||
      isCountingDownRef.current ||
      sessionEndedManuallyRef.current ||
      setupOpenRef.current ||
      scorecardOpenRef.current ||
      fullScorecardOpenRef.current ||
      tutorialOpenRef.current ||
      prematchOpenRef.current
    ) {
      return;
    }
    const curr = simRef.current;
    if (!curr.isUserBowling || curr.status !== 'playing') return;
    if (curr.phase === 'bowling_aim') {
      playClickSound();
      const next = startBowlingMeter(curr);
      simRef.current = next;
      setSimState(next);
      sceneRef.current?.syncState?.(next);
    } else if (curr.phase === 'bowling_meter') {
      playClickSound();
      const next = releaseBowlingDelivery(curr);
      simRef.current = next;
      setSimState(next);
      sceneRef.current?.syncState?.(next);
    } else if (curr.phase === 'ball_result') {
      handleSkipBallResult();
    }
  }, [handleSkipBallResult]);

  // Main 60fps simulation loop (runs ONLY while fullscreen; throttles React HUD commits!)
  useEffect(() => {
    if (!isFullscreen) {
      if (!webglSupported && canvas2DRef.current) {
        draw2DCricketBroadcast(
          canvas2DRef.current,
          simRef.current,
          isDark,
          swipeVisualRef.current,
          cameraModeRef.current
        );
      }
      return undefined;
    }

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
        !curr.guidedPractice?.completed &&
        !curr.mechanics?.tacticalDraft?.open &&
        isFullscreenRef.current &&
        !isPausedRef.current &&
        !isCountingDownRef.current &&
        !sessionEndedManuallyRef.current &&
        !setupOpenRef.current &&
        !scorecardOpenRef.current &&
        !fullScorecardOpenRef.current &&
        !tutorialOpenRef.current &&
        !prematchOpenRef.current
      ) {
        const prevPhase = curr.phase;
        const { state: nextState, events } = curr.isUserBowling
          ? stepBowlingSimulation(curr, dt)
          : stepCricketSimulation(curr, dt);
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
                ev.missReason === 'out_of_reach'
                  ? 'Out of reach · Missed'
                  : typeof ev.timingDeltaMs === 'number'
                    ? ev.timingDeltaMs < 0
                      ? 'Early swing · Missed'
                      : 'Late swing · Missed'
                    : 'Play and Miss';
              setShotCallout({ tone: 'dot', headline: missHeadline });
            } else if (ev.type === 'bouncer_duck') {
              setShotCallout({ tone: 'dot', headline: 'Ducked Bouncer' });
            } else if (ev.type === 'boundary_6' || ev.type === 'practice_success') {
              setBurstVariant('combo');
              setBurstTick((t) => t + 1);
            } else if (ev.type === 'milestone') {
              milestoneHit = ev.milestone;
              setBurstVariant('milestone');
              setBurstTick((t) => t + 1);
            } else if ((ev.type === 'milestone_50' || ev.type === 'milestone_100') && !milestoneHit) {
              milestoneHit = ev.type === 'milestone_100' ? 100 : 50;
              setBurstVariant('milestone');
              setBurstTick((t) => t + 1);
            } else if (ev.type === 'hidden_shortcut') {
              setShotCallout({ tone: 'six', headline: `Ramp Gap Shortcut · +${ev.bonusPct || 12}%` });
            } else if (ev.type === 'surprise_reward' && ev.reward?.tier === 'jackpot' && !isSoundMuted()) {
              playJackpotSound();
            }
          }

          if (
            nextState.lastShot &&
            (nextState.phase === 'ball_result' ||
              nextState.phase === 'bowled' ||
              nextState.phase === 'lbw')
          ) {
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
          recordCommentaryFromState(nextState, milestoneHit);
        }

        if (prevPhase !== 'runup' && nextState.phase === 'runup') {
          setShotCallout(null);
        }

        const isPracticeRun = Boolean(
          nextState.guidedPractice?.active || nextState.guidedPractice?.completed
        );
        const isFirstInningsBowlBreak = Boolean(
          nextState.isUserBowling &&
            nextState.inningsComplete &&
            (nextState.targetRuns === null || nextState.targetRuns === undefined)
        );
        if (!isPracticeRun && !isFirstInningsBowlBreak && nextState.status !== 'super_over_ready') {
          if (
            nextState.status === 'victory' ||
            nextState.status === 'stage_won' ||
            nextState.matchOutcome === 'won'
          ) {
            recordOutcomeIfNeeded(nextState, 'victory');
          } else if (nextState.status === 'innings_over' || nextState.matchOutcome === 'lost') {
            recordOutcomeIfNeeded(nextState, 'innings_over');
          }
        }

        sceneRef.current?.syncState?.(nextState, events);
        const dirState = sceneRef.current?.getCameraDirectorState?.();
        const nextSceneReplayKey = dirState?.replayActive
          ? `1:${dirState.replayKind || 'highlight'}`
          : '';
        if (nextSceneReplayKey !== lastSceneReplayKeyRef.current) {
          lastSceneReplayKeyRef.current = nextSceneReplayKey;
          setSceneHighlightReplay(
            dirState?.replayActive
              ? { active: true, kind: dirState.replayKind || 'highlight' }
              : null
          );
        }
        const nextHudKey = buildHudSyncKey(nextState);
        const continuousHudActive = Boolean(
          nextState.bowlingControl?.meterActive ||
            (radarOpenRef.current &&
              (nextState.phase === 'ball_in_play' ||
                nextState.fielding?.phase === 'return_to_keeper' ||
                nextState.fieldReadiness?.waitingForFielders ||
                nextState.teamCelebration?.active)) ||
            nextState.phase === 'drs_prompt' ||
            nextState.wicketSequence?.uiTransition ||
            nextState.wicketReplay?.uiTransition
        );
        if (
          nextHudKey !== lastHudKeyRef.current ||
          (continuousHudActive && now - lastHudSyncTsRef.current >= HUD_CONTINUOUS_SYNC_INTERVAL_MS)
        ) {
          lastHudKeyRef.current = nextHudKey;
          lastHudSyncTsRef.current = now;
          setSimState(nextState);
        }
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
  }, [isDark, isFullscreen, recordCommentaryFromState, recordOutcomeIfNeeded, webglSupported]);

  // Desktop keyboard batting controls (ignored outside fullscreen or when paused/modals open)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.defaultPrevented) return;
      if (
        e.key === 'Escape' &&
        (fullScorecardOpenRef.current ||
          scorecardOpenRef.current ||
          setupOpenRef.current ||
          tutorialOpenRef.current ||
          prematchOpenRef.current ||
          simRef.current.phase === 'drs_prompt' ||
          simRef.current.phase === 'drs_review')
      ) {
        e.preventDefault();
        e.stopImmediatePropagation?.();
        if (fullScorecardOpenRef.current) {
          setFullScorecardOpen(false);
        } else if (prematchOpenRef.current) {
          handleConfirmPrematch();
        } else if (scorecardOpenRef.current || setupOpenRef.current || tutorialOpenRef.current) {
          if (tutorialOpenRef.current) {
            tutorialDoneRef.current = true;
            persistCricketTutorialDone();
          }
          setScorecardOpen(false);
          setSetupOpen(false);
          setTutorialOpen(false);
          if (pausedBeforeModalRef.current) {
            pausedBeforeModalRef.current = false;
            setIsPaused(true);
          }
          lastFrameTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
        }
        return;
      }
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (
        (e.key === 'p' || e.key === 'P') &&
        isFullscreenRef.current &&
        simRef.current.status === 'playing' &&
        !sessionEndedManuallyRef.current &&
        !setupOpenRef.current &&
        !scorecardOpenRef.current &&
        !tutorialOpenRef.current &&
        !prematchOpenRef.current &&
        simRef.current.phase !== 'drs_prompt' &&
        simRef.current.phase !== 'drs_review'
      ) {
        e.preventDefault();
        if (isPausedRef.current) {
          handleResumeFromPause();
        } else {
          handlePauseGame();
        }
        return;
      }
      if (
        !isFullscreenRef.current ||
        isPausedRef.current ||
        isCountingDownRef.current ||
        sessionEndedManuallyRef.current ||
        setupOpenRef.current ||
        scorecardOpenRef.current ||
        fullScorecardOpenRef.current ||
        tutorialOpenRef.current ||
        prematchOpenRef.current
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"], dialog[open]')) return;

      if (simRef.current.isUserBowling) {
        if (e.key === ' ' || e.code === 'Space' || e.key === 'Enter') {
          if (tag === 'BUTTON' || tag === 'A') return;
          e.preventDefault();
          handleBowlingPrimaryAction();
        } else if (e.key === 'r' || e.key === 'R') {
          e.preventDefault();
          handleRestartMatch();
        }
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        applyShotSwing(getScreenDirectionDeg('left', cameraModeRef.current));
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        applyShotSwing(0);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        applyShotSwing(getScreenDirectionDeg('right', cameraModeRef.current));
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        applyShotSwing(0, undefined, 'defend');
      } else if (e.key === 'x' || e.key === 'X') {
        e.preventDefault();
        handleLeaveBall();
      } else if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        handleToggleShotIntent('unorthodox');
      } else if (e.key === 'v' || e.key === 'V') {
        e.preventDefault();
        handleToggleShotIntent('defend');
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
      } else if (e.key === 'q' || e.key === 'Q') {
        e.preventDefault();
        handleStepCrease('left');
      } else if (e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        handleStepCrease('right');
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
  }, [
    applyShotSwing,
    clearSwipeState,
    handleBowlingPrimaryAction,
    handleConfirmPrematch,
    handleLeaveBall,
    handlePauseGame,
    handleRestartMatch,
    handleResumeFromPause,
    handleSkipBallResult,
    handleStepCrease,
    handleToggleLoft,
    handleToggleShotIntent,
  ]);

  // Direct canvas directional swipe (mobile touch & desktop mouse drag)
  const handleStagePointerDown = (e) => {
    if (
      !isFullscreenRef.current ||
      isPausedRef.current ||
      isCountingDownRef.current ||
      sessionEndedManuallyRef.current ||
      setupOpenRef.current ||
      scorecardOpenRef.current ||
      fullScorecardOpenRef.current ||
      tutorialOpenRef.current ||
      prematchOpenRef.current
    ) {
      return;
    }
    if (simRef.current.status !== 'playing') return;
    const pt = getPointerCoords(e);
    if (!pt) return;

    // Playable Bowling Mode: tap/drag on pitch directly sets bowling aim target
    if (simRef.current.isUserBowling) {
      if (simRef.current.phase === 'bowling_aim') {
        const rect = e.currentTarget?.getBoundingClientRect?.();
        const { aimX, aimZ } = mapStagePointToBowlingAim(pt.x, pt.y, rect);
        const aimed = setBowlingAim(simRef.current, aimX, aimZ);
        if (aimed !== simRef.current) {
          simRef.current = aimed;
          setSimState(aimed);
          sceneRef.current?.syncState?.(aimed);
        }
        swipeStartRef.current = { x: pt.x, y: pt.y, bowlingAimDrag: true };
      } else if (simRef.current.phase === 'ball_result') {
        handleSkipBallResult();
      }
      return;
    }
    if (e.pointerId !== undefined) {
      activePointerIdRef.current = e.pointerId;
      try {
        e.currentTarget?.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore synthetic/jsdom pointer capture errors
      }
    }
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
      initialCreaseX: Number(simRef.current.bat?.creaseOffsetX) || 0,
      isLowerCreaseZone: startY >= stageH * CREASE_DRAG_ZONE_MIN_RATIO,
      creaseDragActive: false,
      swung: false,
      dragged: false,
      directionDeg: simRef.current.aimDirectionDeg || 0,
    };
  };

  const handleStagePointerMove = (e) => {
    const start = swipeStartRef.current;
    if (
      !start ||
      !isFullscreenRef.current ||
      isPausedRef.current ||
      isCountingDownRef.current ||
      sessionEndedManuallyRef.current ||
      setupOpenRef.current ||
      scorecardOpenRef.current ||
      fullScorecardOpenRef.current ||
      tutorialOpenRef.current
    ) {
      return;
    }
    const pt = getPointerCoords(e);
    if (!pt) return;
    const curr = simRef.current;

    if (curr.isUserBowling) {
      if (start.bowlingAimDrag && curr.phase === 'bowling_aim') {
        const rect = e.currentTarget?.getBoundingClientRect?.();
        const { aimX, aimZ } = mapStagePointToBowlingAim(pt.x, pt.y, rect);
        const aimed = setBowlingAim(curr, aimX, aimZ);
        if (aimed !== curr) {
          simRef.current = aimed;
          setSimState(aimed);
          sceneRef.current?.syncState?.(aimed);
        }
      }
      return;
    }
    const dx = pt.x - start.x;
    const dy = pt.y - start.y;

    // Pre-release horizontal drag across lower stage smoothly shifts batsman crease guard
    if (
      (curr.phase === 'ready' || curr.phase === 'runup') &&
      start.isLowerCreaseZone &&
      !start.swung &&
      (start.creaseDragActive ||
        (Math.abs(dx) >= CREASE_DRAG_MIN_PX && Math.abs(dx) > Math.abs(dy) * 1.4))
    ) {
      start.creaseDragActive = true;
      start.dragged = false;
      swipeVisualRef.current = null;
      setSwipeFeedback(null);
      setSwipeTrail(null);
      const sign = normalizeCricketCameraMode(cameraModeRef.current) === 'front' ? -1 : 1;
      const dragSpanPx = Math.max(120, start.stageW * 0.36);
      const creaseSpanMeters = BATTER_CREASE_MAX_X - BATTER_CREASE_MIN_X;
      const nextX = start.initialCreaseX + (dx / dragSpanPx) * creaseSpanMeters * sign;
      const next = setBatterPosition(curr, nextX);
      if (next !== curr) {
        simRef.current = next;
        setSimState(next);
        sceneRef.current?.syncState?.(next);
      }
      return;
    }

    // If the ball enters flight while a lower-stage crease drag was active, re-anchor for immediate flicks
    if (curr.phase === 'flight' && start.creaseDragActive) {
      const rect = e.currentTarget?.getBoundingClientRect?.();
      start.x = pt.x;
      start.y = pt.y;
      start.startX = rect?.width > 0 ? pt.x - rect.left : pt.x;
      start.startY = rect?.height > 0 ? pt.y - rect.top : pt.y;
      start.creaseDragActive = false;
      return;
    }

    const dist = Math.hypot(dx, dy);
    if (!Number.isFinite(dist) || dist < 10) return;

    const dirDeg = computeSwipeDirectionDeg(dx, dy, cameraModeRef.current);
    start.directionDeg = dirDeg;
    start.dragged = true;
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

    // Anytime in flight, ANY deliberate flick (>= SWIPE_TRIGGER_PX) swings immediately regardless of startedPhase
    const canFlickSwing =
      !start.swung &&
      ((curr.phase === 'flight' && !curr.bat.hasSwungThisBall && dist >= SWIPE_TRIGGER_PX) ||
        ((curr.phase === 'ready' || curr.phase === 'runup') && dist >= SWIPE_PREAIM_MAX_PX));

    if (canFlickSwing) {
      start.swung = true;
      const gesture = classifySwipeGesture(dx, dy, cameraModeRef.current, curr.shotIntent || 'ground');
      if (gesture.action === 'leave') {
        handleLeaveBall();
      } else {
        applyShotSwing(gesture.directionDeg, undefined, gesture.shotIntent);
      }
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

    if (e.pointerId !== undefined) {
      activePointerIdRef.current = null;
      try {
        if (e.currentTarget?.hasPointerCapture?.(e.pointerId)) {
          e.currentTarget.releasePointerCapture?.(e.pointerId);
        }
      } catch {
        // Ignore synthetic/jsdom pointer capture errors
      }
    }

    if (start?.dragged) {
      setSwipeTrail((prev) => (prev ? { ...prev, fading: true } : null));
      swipeFadeTimerRef.current = setTimeout(() => {
        swipeFadeTimerRef.current = null;
        setSwipeTrail(null);
      }, SWIPE_TRAIL_FADE_MS);
    } else {
      setSwipeTrail(null);
    }

    if (
      !start ||
      !isFullscreenRef.current ||
      isPausedRef.current ||
      isCountingDownRef.current ||
      sessionEndedManuallyRef.current ||
      setupOpenRef.current ||
      scorecardOpenRef.current ||
      fullScorecardOpenRef.current ||
      tutorialOpenRef.current
    ) {
      return;
    }
    const curr = simRef.current;
    if (curr.isUserBowling || start.swung || start.creaseDragActive || curr.status !== 'playing') return;

    const pt = getPointerCoords(e);
    const dx = (pt ? pt.x : start.x) - start.x;
    const dy = (pt ? pt.y : start.y) - start.y;
    const dist = Math.hypot(dx, dy);

    // Tap during ball_result (>= 350ms) or late throw_flight (>= 350ms) advances cleanly
    if (canSkipCricketPhase(curr) && (!Number.isFinite(dist) || dist < SWIPE_RELEASE_MIN_PX)) {
      handleSkipBallResult();
      return;
    }

    // Anytime in flight, ANY deliberate release swipe (>= SWIPE_RELEASE_MIN_PX) or clean flight tap swings immediately
    if (curr.phase === 'flight' && !curr.bat.hasSwungThisBall) {
      if (Number.isFinite(dist) && dist >= SWIPE_RELEASE_MIN_PX) {
        const gesture = classifySwipeGesture(dx, dy, cameraModeRef.current, curr.shotIntent || 'ground');
        if (gesture.action === 'leave') {
          handleLeaveBall();
        } else {
          applyShotSwing(gesture.directionDeg, undefined, gesture.shotIntent);
        }
      } else if (start.startedPhase === 'flight') {
        applyShotSwing(curr.aimDirectionDeg || 0);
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
  const pitchCfg = simState.pitchConfig || getCricketPitch(simState.pitchId);
  const activeDiffCfg = getCricketDifficulty(difficulty);
  const activeDiffMeta = getCricketDifficultyMeta(activeDiffCfg.id);
  const liveRunRates = computeLiveRunRates(simState);
  const oversLimit = simState.oversLimit || (simState.maxBalls ? simState.maxBalls / 6 : modeCfg.defaultOvers);
  const isGuidedPracticeActive = Boolean(simState.guidedPractice?.active);
  const isGuidedPracticeCompleted = Boolean(simState.guidedPractice?.completed);
  const isPracticeNeedsLoft = Boolean(
    isGuidedPracticeActive && simState.guidedPractice?.currentSpec?.loft && !simState.shotLoft
  );
  const dramaBanner = useMemo(
    () => (isGuidedPracticeActive || isGuidedPracticeCompleted ? null : formatDramaBanner(simState.drama)),
    [isGuidedPracticeActive, isGuidedPracticeCompleted, simState.drama]
  );
  const compactBowlerStyle = formatCompactBowlerStyle(simState.delivery?.bowlerLabel);
  const currentOverSlots = useMemo(() => {
    const tokens = Array.isArray(simState.currentOver) ? simState.currentOver.slice(-6) : [];
    return Array.from({ length: 6 }, (_, i) => tokens[i] ?? null);
  }, [simState.currentOver]);

  const isUserBowling = Boolean(simState.isUserBowling);
  const isSuperOverReady = simState.status === 'super_over_ready';
  const isDrsPhase = simState.phase === 'drs_prompt' || simState.phase === 'drs_review';
  const isInningsBreak = Boolean(
    isUserBowling &&
      simState.inningsComplete &&
      (simState.targetRuns === null || simState.targetRuns === undefined)
  );
  const isVictory =
    !isSuperOverReady &&
    !isInningsBreak &&
    (simState.matchOutcome === 'won' ||
      simState.status === 'victory' ||
      simState.status === 'stage_won');
  const isMatchEnded =
    !isSuperOverReady &&
    !isInningsBreak &&
    (isVictory || simState.status === 'innings_over' || simState.matchOutcome === 'lost');
  const isEndedView = isMatchEnded || sessionEndedManually;
  const resolvedXpEarned =
    lastXpEarned ?? (sessionEndedManually && !isMatchEnded ? 0 : isVictory ? 25 : 10);
  const stageTouchLocked =
    isFullscreen &&
    !isEndedView &&
    !isPaused &&
    !isCountingDown &&
    !isSuperOverReady &&
    !isInningsBreak &&
    !isDrsPhase &&
    !prematchOpen &&
    !setupOpen &&
    !scorecardOpen &&
    !fullScorecardOpen &&
    !tutorialOpen;
  const defaultChallengeTarget =
    !isUserBowling && (simState.status !== 'playing' || (Number(simState.runs) || 0) > 0)
      ? Math.max(1, Math.round(Number(simState.runs) || 0) + 1)
      : activeChallenge?.targetRuns >= 1
        ? activeChallenge.targetRuns
        : simState.targetRuns !== null &&
            simState.targetRuns !== undefined &&
            Number(simState.targetRuns) >= 1
          ? Math.round(Number(simState.targetRuns))
          : 15;
  const renderMatchSetupModal = (insideFullscreen) => (
    <CricketMatchSetupModal
      inFullscreen={insideFullscreen}
      draftMode={draftMode}
      draftMatchRole={draftMatchRole}
      draftOvers={draftOvers}
      draftPitchId={draftPitchId}
      draftTeamId={draftTeamId}
      draftDifficulty={draftDifficulty}
      draftXIIds={draftXIIds}
      draftChallengeTarget={draftChallengeTarget}
      defaultChallengeTarget={defaultChallengeTarget}
      firstInningsSummary={simState.firstInningsSummary}
      opponentTeamCode={simState.opponentTeam?.code}
      challengeCopied={challengeCopied}
      onChangeChallengeTarget={setDraftChallengeTarget}
      onCopyChallengeLink={handleCopyChallengeLink}
      onChangeMode={handleDraftChangeMode}
      onChangeMatchRole={handleDraftChangeMatchRole}
      onChangeOvers={handleDraftChangeOvers}
      onChangePitch={handleDraftChangePitch}
      onChangeTeam={handleDraftChangeTeam}
      onChangeDifficulty={handleDraftChangeDifficulty}
      onToggleSquadPlayer={handleToggleSquadPlayer}
      onResetXI={handleResetDraftXI}
      onApply={handleApplyMatchSetup}
      onRestart={handleRestartMatch}
      onClose={() => {
        setSetupOpen(false);
        if (!hasConfirmedMatchSetupRef.current) {
          hasConfirmedMatchSetupRef.current = true;
          setHasConfirmedMatchSetup(true);
        }
        if (pausedBeforeModalRef.current) {
          pausedBeforeModalRef.current = false;
          setIsPaused(true);
        }
      }}
    />
  );
  const isFinalWorldCupStage =
    simState.mode === 'world_cup' && simState.stageIndex >= WCL_LEAGUE_STAGES.length - 1;
  const isFinalTestMatch =
    simState.mode === 'test_series' && simState.stageIndex >= WCL_TEST_STAGES.length - 1;
  const canAdvanceMatch =
    (simState.mode === 'world_cup' && isVictory && !isFinalWorldCupStage) ||
    (simState.mode === 'test_series' && !isFinalTestMatch);

  const fieldPresetDisplay = getFieldPresetDisplay(simState.fieldPreset);

  // Live Batters (holding outgoing dismissed batter until Live wipe completes), Partnership & Active Bowler
  const hudActiveBatters = useMemo(() => resolveHudActiveBatters(simState), [simState]);
  const activeBatterHandedness = hudActiveBatters.handedness;
  const isLeftHandedStriker = hudActiveBatters.isLeftHandedStriker;
  const strikerRow = hudActiveBatters.strikerRow;
  const nonStrikerRow = hudActiveBatters.nonStrikerRow;
  const isDismissedOnHud = hudActiveBatters.isDismissedOnHud;
  const partnership = simState.partnership || { runs: 0, balls: 0 };
  const activeBowler = simState.activeBowler || null;
  const battingTeamDisplay = isUserBowling ? simState.opponentTeam : simState.playerTeam;
  const bowlingTeamDisplay = isUserBowling ? simState.playerTeam : simState.opponentTeam;
  const liveCommentaryMeta = useMemo(() => extractCommentaryMeta(simState), [simState]);
  const liveCommentary = liveCommentaryMeta.text;
  const resolvedCommentaryLog = useMemo(
    () => buildBallByBallCommentaryLog(simState, commentaryLog),
    [simState, commentaryLog]
  );
  const effectiveReplaySimState = useMemo(
    () =>
      sceneHighlightReplay && !simState.wicketReplay && !simState.shotReplay
        ? { ...simState, shotReplay: sceneHighlightReplay }
        : simState,
    [simState, sceneHighlightReplay]
  );
  const wicketReplayBadge = useMemo(
    () => getWicketReplayBadge(effectiveReplaySimState),
    [effectiveReplaySimState]
  );
  const broadcastStatus = useMemo(
    () => resolveBroadcastStatus(effectiveReplaySimState, wicketReplayBadge),
    [effectiveReplaySimState, wicketReplayBadge]
  );
  const batterWalkInBanner = useMemo(
    () =>
      isGuidedPracticeActive || isGuidedPracticeCompleted
        ? null
        : formatBatterWalkInBanner(simState),
    [isGuidedPracticeActive, isGuidedPracticeCompleted, simState]
  );
  const overBreakBanner = useMemo(
    () =>
      isGuidedPracticeActive || isGuidedPracticeCompleted ? null : formatOverBreakBanner(simState),
    [isGuidedPracticeActive, isGuidedPracticeCompleted, simState]
  );
  const teamCelebrationBanner = useMemo(
    () =>
      isGuidedPracticeActive || isGuidedPracticeCompleted
        ? null
        : formatTeamCelebrationBanner(simState),
    [isGuidedPracticeActive, isGuidedPracticeCompleted, simState]
  );
  const fieldReadinessBanner = useMemo(
    () =>
      isGuidedPracticeActive || isGuidedPracticeCompleted
        ? null
        : formatFieldReadinessBanner(simState),
    [isGuidedPracticeActive, isGuidedPracticeCompleted, simState]
  );
  const cricketMechanics = simState.mechanics || null;
  const activeMechanicsEnergy = useMemo(() => {
    const en = cricketMechanics?.energy;
    if (!en || !(en.max > 0)) return null;
    if (en.current <= 0 && (simState.ballsBowled || 0) === 0) return null;
    return en;
  }, [cricketMechanics, simState.ballsBowled]);
  const cricketSoClose = useMemo(() => {
    if (cricketMechanics?.soClose && cricketMechanics.soClose.goal > 0) {
      return cricketMechanics.soClose;
    }
    const targetGoal = Number(simState.targetRuns) || 0;
    if (targetGoal <= 0) return null;
    return computeSoCloseProgress({
      score: Number(simState.runs) || 0,
      targetGoal,
      personalBest: 0,
      unit: 'runs',
    });
  }, [cricketMechanics, simState.runs, simState.targetRuns]);

  useEffect(() => {
    const prevMode = prevBroadcastModeRef.current;
    if (prevMode === broadcastStatus.mode) return;
    prevBroadcastModeRef.current = broadcastStatus.mode;
    if (broadcastStatus.transition) return;
    if (!isFullscreenRef.current || simRef.current.status !== 'playing') return;
    if (broadcastStatus.mode === 'replay') {
      triggerClientBroadcastWipe({
        direction: 'to_replay',
        targetMode: 'replay',
        headline: 'Replay',
        subline: broadcastStatus.detailLabel || 'Wicket Delivery',
      });
    } else {
      triggerClientBroadcastWipe({
        direction: 'to_live',
        targetMode: 'live',
        headline: 'Live',
        subline: 'Back to Match',
      });
    }
  }, [
    broadcastStatus.detailLabel,
    broadcastStatus.mode,
    broadcastStatus.transition,
    triggerClientBroadcastWipe,
  ]);

  const activeBroadcastWipe = broadcastStatus.transition || transientWipe;
  const isCelebrationReplayStage =
    wicketReplayBadge?.stage === 'bowler_celebration' ||
    wicketReplayBadge?.stage === 'live_celebration';

  const calloutClass =
    shotCallout?.tone === 'six'
      ? 'border-amber-400/90 bg-amber-500/90 text-slate-950 px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold'
      : shotCallout?.tone === 'four'
        ? 'border-emerald-400/80 bg-emerald-600/90 text-white px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold'
        : shotCallout?.tone === 'wicket'
          ? 'border-rose-400/80 bg-rose-600/90 text-white px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold'
          : shotCallout?.tone === 'milestone'
            ? 'border-amber-400/75 bg-amber-500/20 text-amber-200 px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold'
            : 'border-white/20 bg-white/10 text-slate-100 px-2 py-0.5 text-[10px] sm:text-[11px] font-medium';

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
        isFinalLeagueStage: isFinalWorldCupStage,
        isNewBest: isVictory,
      }),
    [simState, isFinalWorldCupStage, isVictory]
  );
  const isFrontCam = cameraMode === 'front';
  const activeModeKey = getCricketModeLeaderboard(simState.mode).mode;
  const activeModeCareer = computeWinLossStats(careerRecord[activeModeKey]);
  const activeLeaderboardCfg = getCricketModeLeaderboard(leaderboardMode);
  const selectedLbCareer = computeWinLossStats(careerRecord[activeLeaderboardCfg.mode]);
  const creaseOffsetX = Number(simState.bat?.creaseOffsetX) || 0;
  const creaseSpan = Math.max(0.01, BATTER_CREASE_MAX_X - BATTER_CREASE_MIN_X);
  const screenCreaseX = isFrontCam ? -creaseOffsetX : creaseOffsetX;
  const creaseMarkerPct = Math.max(
    6,
    Math.min(94, ((screenCreaseX - BATTER_CREASE_MIN_X) / creaseSpan) * 100)
  );
  const creaseGuardLabel = formatCreaseGuardLabel(creaseOffsetX);
  const activeBallBanner =
    isFullscreen &&
    !isEndedView &&
    !prematchOpen &&
    !setupOpen &&
    !scorecardOpen &&
    !tutorialOpen &&
    simState.ballBanner &&
    (simState.phase === 'ball_result' ||
      simState.phase === 'bowled' ||
      simState.phase === 'lbw' ||
      simState.phase === 'caught' ||
      simState.phase === 'wicket_caught')
      ? simState.ballBanner
      : null;
  const stripOutcomeCard = useMemo(
    () => (activeBallBanner ? formatBallOutcomeCard(activeBallBanner) : null),
    [activeBallBanner]
  );
  const stripOutcomePillClass = stripOutcomeCard
    ? buildStripOutcomePillClass(stripOutcomeCard.kind)
    : null;
  const showMilestoneAlongOutcome =
    Boolean(stripOutcomeCard) && shotCallout?.tone === 'milestone' && Boolean(shotCallout?.headline);
  const showFirstInningsBrief =
    isFullscreen &&
    !isEndedView &&
    !prematchOpen &&
    !setupOpen &&
    !scorecardOpen &&
    !tutorialOpen &&
    !isGuidedPracticeActive &&
    !isGuidedPracticeCompleted &&
    firstInningsBriefVisible &&
    simState.ballsBowled === 0 &&
    Boolean(simState.firstInningsSummary?.summaryText);
  const firstInningsBriefText = simState.firstInningsSummary?.summaryText
    ? simState.firstInningsSummary.summaryText.startsWith('Challenge from')
      ? simState.firstInningsSummary.summaryText
      : `${simState.opponentTeam?.code ? `${simState.opponentTeam.code} ` : ''}${simState.firstInningsSummary.summaryText}`
    : '';

  const summaryHeading = isUserBowling
    ? isVictory
      ? 'Target Defended'
      : 'Defended Short'
    : simState.isSuperOver
      ? isVictory
        ? 'Super Over Won'
        : 'Super Over Lost'
      : isVictory
        ? isFinalWorldCupStage
          ? 'World Cup Champions'
          : simState.mode === 'test_series'
            ? `${simState.leagueStage?.name || 'Test Match'} Won`
            : simState.leagueStage?.name
              ? `${simState.leagueStage.name} Won`
              : 'Target Chased'
        : simState.mode === 'test_series'
          ? `Chased Short · ${simState.leagueStage?.name || 'Test Series'}`
          : simState.mode === 'world_cup'
            ? `Chased Short · ${simState.leagueStage?.name || 'World Cup'}`
            : 'Chased Short';

  const summaryResultBanner =
    cleanCricketCopy(simState.resultSummary) ||
    (isVictory
      ? `Won by ${Math.max(1, (simState.maxWickets || 3) - (simState.wickets || 0))} wickets`
      : `Lost by ${Math.max(1, (simState.targetRuns || 1) - (simState.runs || 0) - 1)} runs`);

  const leftPad = isFrontCam
    ? { testId: 'cricket-btn-off', label: 'Off', ariaLabel: 'Swing off side', deg: 48 }
    : { testId: 'cricket-btn-leg', label: 'Leg', ariaLabel: 'Swing leg side', deg: -48 };
  const rightPad = isFrontCam
    ? { testId: 'cricket-btn-leg', label: 'Leg', ariaLabel: 'Swing leg side', deg: -48 }
    : { testId: 'cricket-btn-off', label: 'Off', ariaLabel: 'Swing off side', deg: 48 };

  return (
    <AppShell
      routeKey="game-world-cricket-league"
      contentGroup="gaming_hub_world_cricket_league"
      gameId="world-cricket-league"
      auth={auth}
      showVaultRail={false}
      localSessionStats={{
        score: activeModeCareer.winPct,
        streak: simState.bestBoundaryStreak || simState.streakBoundaries,
      }}
    >
      <div
        data-testid="game-page-layout"
        className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] lg:items-start"
      >
        <section className="gh-card relative min-w-0 overflow-hidden p-4 sm:p-6 space-y-4 lg:col-start-1 lg:row-start-1">
          <CelebrationBurst trigger={burstTick} variant={burstVariant} />

          <GamePageHeader
            gameId="world-cricket-league"
            icon={Trophy}
            iconClassName="bg-[#15803D]/15 text-[#15803D] dark:text-[#52B788]"
            title="World Cricket League"
            description="Face express pace, swing, and spin across Target Blitz, 2021 World Cup, and Test Series."
          />

          {activeChallenge && (
            <div
              data-testid="cricket-challenge-banner"
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#15803D]/35 bg-[#15803D]/10 px-3 py-2 text-xs font-medium text-paper-ink dark:text-graphite-ink"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="shrink-0 rounded-md bg-[#15803D] dark:bg-[#52B788] px-2 py-0.5 font-mono text-[10px] font-semibold text-white dark:text-[#0F1411]">
                  Challenge Mode
                </span>
                <span className="truncate">
                  Beat {cleanCricketCopy(activeChallenge.challengerName || 'Friend')}&apos;s chase · Target {activeChallenge.targetRuns}
                </span>
              </div>
              <button
                type="button"
                data-testid="cricket-challenge-dismiss-btn"
                aria-label="Dismiss challenge banner"
                onClick={() => {
                  activeChallengeRef.current = null;
                  setActiveChallenge(null);
                  trackEvent('challenge_dismissed', { game_id: 'world_cricket_league' });
                }}
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-paper-muted dark:text-graphite-muted hover:text-paper-ink dark:hover:text-graphite-ink"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* 100% Edge-to-Edge Chromeless Fullscreen Cricket Arena */}
          <GamePlayArena
            gameId="world-cricket-league"
            active={isFullscreen}
            requireFullscreen={true}
            edgeToEdge={true}
            hideFullscreenHeader={true}
            paused={isPaused && simState.status === 'playing' && !isEndedView}
            ended={isEndedView}
            overlayControls={true}
            musicMood="arcade"
            musicPlaying={
              isFullscreen &&
              !isPaused &&
              !isCountingDown &&
              !isEndedView &&
              !prematchOpen &&
              !setupOpen &&
              !scorecardOpen &&
              !tutorialOpen &&
              simState.status === 'playing'
            }
            title="World Cricket League"
            metrics={[]}
            onStartFullscreen={handleStartFullscreen}
            onPause={
              simState.status === 'playing' &&
              !isEndedView &&
              !isPaused &&
              !prematchOpen &&
              !setupOpen &&
              !scorecardOpen &&
              !tutorialOpen &&
              !isDrsPhase &&
              !isInningsBreak &&
              !isSuperOverReady
                ? handlePauseGame
                : null
            }
            onResume={handleResumeFullscreen}
            onEndGame={handleEndGame}
            onExit={handleExitFullscreen}
            isAuthenticated={auth?.isAuthenticated}
            onSignIn={auth?.signIn}
            stageClassName={isFullscreen ? 'w-full h-full' : ''}
            modals={
              isFullscreen ? (
                <>
                  {prematchOpen &&
                    !setupOpen &&
                    !scorecardOpen &&
                    !isEndedView &&
                    !isInningsBreak &&
                    !isSuperOverReady && (
                      <CricketPrematchNudgeModal
                        simState={simState}
                        matchRole={matchRole}
                        difficulty={difficulty}
                        activeChallenge={activeChallenge}
                        onSelectMode={handleIntroSelectMode}
                        onSelectDifficulty={handleIntroSelectDifficulty}
                        onStartMatch={handleConfirmPrematch}
                        onCustomize={handleCustomizeFromPrematch}
                        onOpenTutorial={handleOpenTutorialFromIntro}
                        onBack={handleEndGame}
                      />
                    )}
                  {isPaused &&
                    simState.status === 'playing' &&
                    !isEndedView &&
                    !prematchOpen &&
                    !setupOpen &&
                    !scorecardOpen &&
                    !tutorialOpen &&
                    !isInningsBreak &&
                    !isSuperOverReady && (
                      <GamePauseOverlay
                        gameId="world-cricket-league"
                        testId="cricket-paused-overlay"
                        resumeTestId="cricket-resume-btn"
                        restartTestId="cricket-pause-restart-btn"
                        changeModeTestId="cricket-setup-btn"
                        changeModeLabel="Match Setup"
                        endGameTestId="cricket-pause-end-btn"
                        exitTestId="cricket-pause-exit-btn"
                        onResume={handleResumeFromPause}
                        onRestart={handleRestartMatch}
                        onChangeMode={() => {
                          pausedBeforeModalRef.current = true;
                          setIsPaused(false);
                          openSetupModal();
                        }}
                        onEndGame={handlePauseEndGame}
                        onExit={handleExitFullscreen}
                        surface="dark"
                        extraControls={
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              data-testid="cricket-tutorial-replay-btn"
                              onClick={handleOpenTutorial}
                              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-[#986BFF]/40 bg-[#121A3F]/90 px-3 py-1.5 text-xs font-semibold text-[#F7F9FF] transition-colors hover:border-[#00E5FF]/60 hover:bg-[#1A2454] whitespace-nowrap"
                            >
                              <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>Practice &amp; Shots</span>
                            </button>
                            <button
                              type="button"
                              data-testid="cricket-pause-scorecard-btn"
                              onClick={() => {
                                playClickSound();
                                pausedBeforeModalRef.current = true;
                                setIsPaused(false);
                                setSetupOpen(false);
                                setTutorialOpen(false);
                                setScorecardOpen(true);
                              }}
                              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-[#986BFF]/40 bg-[#121A3F]/90 px-3 py-1.5 text-xs font-semibold text-[#F7F9FF] transition-colors hover:border-[#00E5FF]/60 hover:bg-[#1A2454] whitespace-nowrap"
                            >
                              <ClipboardList className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>Scorecard</span>
                            </button>
                          </div>
                        }
                      />
                    )}
                  {setupOpen && renderMatchSetupModal(true)}
                  {scorecardOpen && !isEndedView && !isInningsBreak && !isSuperOverReady && (
                    <CricketScorecardModal
                      inFullscreen={true}
                      isDark={isDark}
                      simState={simState}
                      commentaryEntries={resolvedCommentaryLog}
                      onClose={() => {
                        setScorecardOpen(false);
                        if (pausedBeforeModalRef.current) {
                          pausedBeforeModalRef.current = false;
                          setIsPaused(true);
                        }
                      }}
                    />
                  )}
                  {isDrsPhase && !setupOpen && !scorecardOpen && !prematchOpen && (
                    <CricketDrsOverlay
                      simState={simState}
                      onRequestReview={handleRequestDrsReview}
                      onDeclineReview={handleDeclineDrsReview}
                      onContinue={handleContinueDrsReview}
                    />
                  )}
                  {isSuperOverReady && !setupOpen && !scorecardOpen && (
                    <CricketSuperOverOverlay
                      simState={simState}
                      onStartSuperOver={handleStartSuperOver}
                      onEndGame={handleEndGame}
                    />
                  )}
                  {isInningsBreak && !setupOpen && !scorecardOpen && (
                    <CricketInningsBreakOverlay
                      simState={simState}
                      onStartChase={handleStartSecondInningsChase}
                      onEndGame={handleEndGame}
                    />
                  )}
                  {!isEndedView &&
                    !isInningsBreak &&
                    !isSuperOverReady &&
                    !setupOpen &&
                    !scorecardOpen &&
                    !prematchOpen &&
                    !tutorialOpen &&
                    !isGuidedPracticeActive &&
                    cricketMechanics?.tacticalDraft?.open && (
                      <PickOneOfThreeModal
                        open={true}
                        variant="dark"
                        title={cricketMechanics.tacticalDraft.title || 'End-of-Over Tactical Draft'}
                        subtitle={
                          cricketMechanics.tacticalDraft.subtitle ||
                          'Pick one upgrade for the rest of this innings'
                        }
                        options={cricketMechanics.tacticalDraft.options || []}
                        ownedPerks={cricketMechanics.ownedPerks || []}
                        onSelect={handleSelectCricketPerk}
                      />
                    )}
                </>
              ) : null
            }
            controls={
              <div className="flex flex-col items-center w-full">
                {/* Interactive Playable Bowling HUD */}
                {isFullscreen &&
                  isUserBowling &&
                  !isEndedView &&
                  !isCountingDown &&
                  !isInningsBreak &&
                  !prematchOpen &&
                  !setupOpen &&
                  !scorecardOpen &&
                  !tutorialOpen && (
                    <CricketBowlingControls
                      simState={simState}
                      onSelectDelivery={handleSelectDelivery}
                      onSelectLengthPreset={handleSelectLengthPreset}
                      onSelectBowler={handleSelectBowler}
                      onPrimaryAction={handleBowlingPrimaryAction}
                    />
                  )}

                {/* Desktop Quick-Shot Bar + Retro Sticky Action Dock (cleanly above translucent bottom broadcast strip) */}
                {isFullscreen &&
                  !isEndedView &&
                  !isCountingDown &&
                  !isInningsBreak &&
                  !isSuperOverReady &&
                  !prematchOpen && (
                    <div className="w-full max-w-[1440px] mx-auto px-2 sm:px-3 mb-1.5 flex items-center justify-end lg:justify-between gap-2">
                      <div className="hidden xl:block w-[210px] shrink-0" aria-hidden="true" />

                      {!isUserBowling ? (
                        <div
                          data-testid="cricket-desktop-controls-bar"
                          className="pointer-events-auto hidden lg:inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#0F172A]/75 backdrop-blur-md px-2.5 py-1 text-white shadow-md"
                        >
                          <div
                            data-testid="cricket-crease-controls"
                            role="group"
                            aria-label="Batsman crease position controls"
                            className="inline-flex items-center gap-1 pr-2 border-r border-white/15"
                          >
                            <button
                              type="button"
                              data-testid="cricket-step-left"
                              aria-label="Step left across crease"
                              onClick={() => handleStepCrease('left')}
                              className="inline-flex h-7 items-center justify-center gap-0.5 rounded-full border border-white/15 bg-white/10 px-2 text-[11px] font-medium text-white hover:bg-white/20 active:scale-95 transition-transform"
                            >
                              <ChevronLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span className="font-mono text-[10px] text-slate-300">Q</span>
                            </button>

                            <button
                              type="button"
                              data-testid="cricket-crease-guard"
                              data-crease-x={creaseOffsetX.toFixed(2)}
                              aria-label={`Batsman guard ${creaseGuardLabel}, tap to reset to middle stump`}
                              onClick={handleResetCrease}
                              className="flex w-[86px] flex-col items-center gap-0.5 px-1 py-0.5 rounded-lg hover:bg-white/10 transition-colors"
                            >
                              <div className="flex w-full items-center justify-between font-mono text-[9px] font-medium leading-none text-slate-300">
                                <span>{isFrontCam ? 'Off' : 'Leg'}</span>
                                <span className="text-white tabular-nums">{creaseGuardLabel}</span>
                                <span>{isFrontCam ? 'Leg' : 'Off'}</span>
                              </div>
                              <div className="relative h-1.5 w-full rounded-full bg-white/15">
                                <span
                                  className="absolute top-1/2 left-1/2 h-2 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/40"
                                  aria-hidden="true"
                                />
                                <span
                                  key={cameraMode}
                                  data-testid="cricket-crease-marker"
                                  data-pct={creaseMarkerPct.toFixed(1)}
                                  className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#52B788] ring-2 ring-[#0F172A] transition-[left] duration-100"
                                  style={{ left: `${creaseMarkerPct.toFixed(1)}%` }}
                                  aria-hidden="true"
                                />
                              </div>
                            </button>

                            <button
                              type="button"
                              data-testid="cricket-step-right"
                              aria-label="Step right across crease"
                              onClick={() => handleStepCrease('right')}
                              className="inline-flex h-7 items-center justify-center gap-0.5 rounded-full border border-white/15 bg-white/10 px-2 text-[11px] font-medium text-white hover:bg-white/20 active:scale-95 transition-transform"
                            >
                              <span className="font-mono text-[10px] text-slate-300">E</span>
                              <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            </button>
                          </div>

                          <div
                            data-testid="cricket-shot-controls"
                            role="group"
                            aria-label="Batting direction and shot elevation controls"
                            className="inline-flex items-center gap-1"
                          >
                            <button
                              type="button"
                              data-testid={leftPad.testId}
                              data-screen-side="left"
                              aria-label={leftPad.ariaLabel}
                              onClick={() => applyShotSwing(leftPad.deg)}
                              className="inline-flex h-7 items-center justify-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 text-[11px] font-semibold text-white hover:bg-white/20 active:scale-95 transition-transform"
                            >
                              <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span className="whitespace-nowrap">{leftPad.label}</span>
                            </button>

                            <button
                              type="button"
                              data-testid="cricket-btn-straight"
                              data-screen-side="center"
                              aria-label="Swing straight"
                              onClick={() => applyShotSwing(0)}
                              className="inline-flex h-7 items-center justify-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 text-[11px] font-semibold text-white hover:bg-white/20 active:scale-95 transition-transform"
                            >
                              <ArrowUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span className="whitespace-nowrap">Straight</span>
                            </button>

                            <button
                              type="button"
                              data-testid={rightPad.testId}
                              data-screen-side="right"
                              aria-label={rightPad.ariaLabel}
                              onClick={() => applyShotSwing(rightPad.deg)}
                              className="inline-flex h-7 items-center justify-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 text-[11px] font-semibold text-white hover:bg-white/20 active:scale-95 transition-transform"
                            >
                              <span className="whitespace-nowrap">{rightPad.label}</span>
                              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
                              className={`inline-flex h-7 items-center justify-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold active:scale-95 transition-colors ${
                                simState.shotLoft
                                  ? 'border-amber-400 bg-amber-500 text-slate-950'
                                  : isPracticeNeedsLoft
                                    ? 'border-amber-400/90 bg-amber-500/25 text-amber-200 ring-2 ring-amber-400/75 animate-pulse'
                                    : 'border-white/15 bg-white/10 text-white hover:bg-white/20'
                              }`}
                            >
                              {simState.shotLoft ? (
                                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              ) : (
                                <Target className="h-3 w-3 shrink-0" aria-hidden="true" />
                              )}
                              <span className="whitespace-nowrap">
                                {simState.shotLoft ? 'Loft' : 'Ground'}
                              </span>
                            </button>

                            <button
                              type="button"
                              data-testid="cricket-btn-cut"
                              aria-label="Play cut shot to off side"
                              title="Back-foot cut through point"
                              onClick={() => applyShotSwing(58, false, 'ground')}
                              className="hidden xl:inline-flex h-7 items-center justify-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 text-[11px] font-semibold text-white hover:bg-white/20 active:scale-95 transition-transform"
                            >
                              <span className="whitespace-nowrap">Cut</span>
                            </button>

                            <button
                              type="button"
                              data-testid="cricket-btn-pull"
                              aria-label="Play pull shot to leg side"
                              title="Pull shot to leg side"
                              onClick={() => applyShotSwing(-58, false, 'ground')}
                              className="hidden xl:inline-flex h-7 items-center justify-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 text-[11px] font-semibold text-white hover:bg-white/20 active:scale-95 transition-transform"
                            >
                              <span className="whitespace-nowrap">Pull</span>
                            </button>

                            <button
                              type="button"
                              data-testid="cricket-btn-defend"
                              aria-label="Play defensive block"
                              title="Safe defensive block (S / Down)"
                              onClick={() => applyShotSwing(0, undefined, 'defend')}
                              className="inline-flex h-7 items-center justify-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 text-[11px] font-semibold text-white hover:bg-white/20 active:scale-95 transition-transform"
                            >
                              <Shield className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span className="whitespace-nowrap">Defend</span>
                            </button>

                            <button
                              type="button"
                              data-testid="cricket-btn-leave"
                              aria-label="Leave the ball alone"
                              onClick={handleLeaveBall}
                              className="inline-flex h-7 items-center justify-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 text-[11px] font-semibold text-white hover:bg-white/20 active:scale-95 transition-transform"
                            >
                              <span className="whitespace-nowrap">Leave</span>
                            </button>

                            <button
                              type="button"
                              data-testid="cricket-btn-unorthodox"
                              aria-pressed={simState.shotIntent === 'unorthodox'}
                              aria-label={
                                simState.shotIntent === 'unorthodox'
                                  ? '360 unorthodox mode active, switch to normal'
                                  : 'Enable 360 unorthodox shots'
                              }
                              onClick={() => handleToggleShotIntent('unorthodox')}
                              className={`inline-flex h-7 items-center justify-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold active:scale-95 transition-colors ${
                                simState.shotIntent === 'unorthodox'
                                  ? 'border-sky-400 bg-sky-500 text-slate-950'
                                  : 'border-white/15 bg-white/10 text-white hover:bg-white/20'
                              }`}
                            >
                              <Zap className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span className="whitespace-nowrap">360°</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="hidden lg:block flex-1" aria-hidden="true" />
                      )}

                      {/* Retro Sticky Action Dock (Mid, Ground/Loft, Behind/Front, Field, Card) */}
                      <div
                        data-testid="cricket-retro-dock"
                        role="toolbar"
                        aria-label="Match quick action dock"
                        onPointerDown={(e) => e.stopPropagation()}
                        className="pointer-events-auto inline-flex max-w-full items-center gap-0.5 sm:gap-1 rounded-xl border border-white/25 bg-[#0F172A]/75 backdrop-blur-sm px-1 sm:px-1.5 py-1 shadow-md text-white"
                      >
                        {!isUserBowling && (
                          <button
                            type="button"
                            data-testid="cricket-mobile-guard-pill"
                            data-crease-x={creaseOffsetX.toFixed(2)}
                            aria-label={`Batsman guard ${creaseGuardLabel}, tap to reset to middle stump`}
                            onClick={handleResetCrease}
                            className={`touch-manipulation inline-flex lg:hidden h-7 items-center rounded-lg border border-b-2 px-1 sm:px-1.5 font-mono text-[9px] sm:text-[10px] font-medium leading-none tabular-nums active:translate-y-[1px] transition-colors whitespace-nowrap ${
                              creaseGuardLabel !== 'Mid'
                                ? 'border-[#52B788]/70 bg-[#15803D]/40 text-emerald-200'
                                : 'border-white/25 bg-white/10 text-slate-200 hover:bg-white/20'
                            }`}
                          >
                            {creaseGuardLabel}
                          </button>
                        )}
                        {!isUserBowling && (
                          <button
                            type="button"
                            data-testid="cricket-mobile-loft-toggle"
                            aria-pressed={simState.shotLoft}
                            aria-label={
                              simState.shotLoft
                                ? 'Loft shot selected, toggle to ground shot'
                                : 'Ground shot selected, toggle to loft shot'
                            }
                            onClick={() => handleToggleLoft()}
                            className={`touch-manipulation inline-flex lg:hidden h-7 items-center gap-0.5 rounded-lg border border-b-2 px-1 sm:px-1.5 font-mono text-[9px] sm:text-[10px] font-medium active:translate-y-[1px] transition-colors whitespace-nowrap ${
                              simState.shotLoft
                                ? 'border-amber-400 bg-amber-500 text-slate-950'
                                : isPracticeNeedsLoft
                                  ? 'border-amber-400/90 bg-amber-500/25 text-amber-200 ring-2 ring-amber-400/75 animate-pulse'
                                  : 'border-white/25 bg-white/10 text-slate-200 hover:bg-white/20'
                            }`}
                          >
                            {simState.shotLoft ? (
                              <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                            ) : (
                              <Target className="h-3 w-3 shrink-0" aria-hidden="true" />
                            )}
                            <span>{simState.shotLoft ? 'Loft' : 'Ground'}</span>
                          </button>
                        )}
                        {!isUserBowling && (
                          <button
                            type="button"
                            data-testid="cricket-mobile-unorthodox-toggle"
                            aria-pressed={simState.shotIntent === 'unorthodox'}
                            aria-label={
                              simState.shotIntent === 'unorthodox'
                                ? '360 unorthodox shots active, tap for normal'
                                : 'Enable 360 unorthodox shots'
                            }
                            onClick={() => handleToggleShotIntent('unorthodox')}
                            className={`touch-manipulation inline-flex lg:hidden h-7 items-center gap-0.5 rounded-lg border border-b-2 px-1 sm:px-1.5 font-mono text-[9px] sm:text-[10px] font-medium active:translate-y-[1px] transition-colors whitespace-nowrap ${
                              simState.shotIntent === 'unorthodox'
                                ? 'border-sky-400 bg-sky-500 text-slate-950'
                                : 'border-white/25 bg-white/10 text-slate-200 hover:bg-white/20'
                            }`}
                          >
                            <span>360°</span>
                          </button>
                        )}
                        {!isUserBowling && (
                          <button
                            type="button"
                            data-testid="cricket-mobile-defend-btn"
                            aria-label="Play defensive block"
                            onClick={() => applyShotSwing(0, undefined, 'defend')}
                            className="touch-manipulation inline-flex lg:hidden h-7 items-center gap-0.5 rounded-lg border border-b-2 border-white/25 bg-white/10 px-1 sm:px-1.5 font-mono text-[9px] sm:text-[10px] font-medium text-slate-200 hover:bg-white/20 active:translate-y-[1px] transition-colors whitespace-nowrap"
                          >
                            <Shield className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span className="hidden sm:inline">Defend</span>
                          </button>
                        )}
                        {!isUserBowling && (
                          <button
                            type="button"
                            data-testid="cricket-mobile-leave-btn"
                            aria-label="Leave the delivery alone"
                            onClick={handleLeaveBall}
                            className="touch-manipulation inline-flex lg:hidden h-7 items-center rounded-lg border border-b-2 border-white/25 bg-white/10 px-1 sm:px-1.5 font-mono text-[9px] sm:text-[10px] font-medium text-slate-200 hover:bg-white/20 active:translate-y-[1px] transition-colors whitespace-nowrap"
                          >
                            <span>Leave</span>
                          </button>
                        )}
                        <button
                          type="button"
                          data-testid="cricket-camera-toggle"
                          data-camera={cameraMode}
                          aria-pressed={isFrontCam}
                          aria-label={
                            isFrontCam
                              ? 'Front camera active, switch to behind stumps camera'
                              : 'Behind stumps camera active, switch to front camera'
                          }
                          onClick={handleToggleCamera}
                          className={`touch-manipulation inline-flex h-7 items-center gap-0.5 sm:gap-1 rounded-lg border border-b-2 px-1 sm:px-2 font-mono text-[9px] sm:text-[10px] font-medium active:translate-y-[1px] transition-colors whitespace-nowrap ${
                            isFrontCam
                              ? 'border-[#52B788]/70 bg-[#15803D]/40 text-emerald-200'
                              : 'border-white/25 bg-white/10 text-slate-200 hover:bg-white/20'
                          }`}
                        >
                          <Video className="hidden sm:block h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>{isFrontCam ? 'Front' : 'Behind'}</span>
                        </button>
                        <button
                          type="button"
                          data-testid="cricket-radar-toggle"
                          aria-pressed={radarOpen}
                          aria-label={
                            radarOpen ? 'Hide field positioning radar' : 'Show field positioning radar'
                          }
                          onClick={handleToggleRadar}
                          className={`touch-manipulation inline-flex h-7 items-center justify-center gap-1 rounded-lg border border-b-2 px-1 sm:px-2 font-mono text-[9px] sm:text-[10px] font-medium active:translate-y-[1px] transition-colors whitespace-nowrap ${
                            radarOpen
                              ? 'border-[#52B788]/70 bg-[#15803D]/40 text-emerald-200'
                              : 'border-white/25 bg-white/10 text-slate-200 hover:bg-white/20'
                          }`}
                        >
                          <Radar className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span className="hidden sm:inline">Field</span>
                        </button>
                        <button
                          type="button"
                          data-testid="cricket-scorecard-btn"
                          aria-expanded={scorecardOpen}
                          aria-label="Open full live batting scorecard"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleScorecard();
                          }}
                          className={`touch-manipulation relative z-30 inline-flex h-7 items-center gap-0.5 sm:gap-1 rounded-lg border border-b-2 px-1 sm:px-2 font-mono text-[9px] sm:text-[10px] font-medium active:translate-y-[1px] transition-colors whitespace-nowrap ${
                            scorecardOpen
                              ? 'border-amber-400 bg-amber-500 text-slate-950'
                              : 'border-white/25 bg-white/10 text-slate-100 hover:bg-white/20'
                          }`}
                        >
                          <ClipboardList className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>Card</span>
                        </button>
                      </div>
                    </div>
                  )}

                {/* Translucent Dynamic Star-Sports-Style Edge-to-Edge Bottom Broadcast Strip */}
                {isFullscreen && !isEndedView && !isInningsBreak && !isSuperOverReady && (
                  <div
                    data-testid="cricket-broadcast-strip"
                    role="region"
                    aria-label="Live cricket broadcast scorecard"
                    onPointerDown={(e) => e.stopPropagation()}
                    className="pointer-events-auto w-full overflow-hidden bg-[#0F172A]/65 border-t border-white/15 backdrop-blur-sm text-white px-2 sm:px-4 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]"
                  >
                    {/* Dynamic Top Ticker Ribbon (Callouts, Commentary, Timing Bar, Drama Banners) */}
                    {!prematchOpen &&
                      !setupOpen &&
                      !scorecardOpen &&
                      !tutorialOpen &&
                      !isGuidedPracticeActive &&
                      !isGuidedPracticeCompleted && (
                        <div
                          data-testid="cricket-strip-dynamic-slot"
                          className="mx-auto mb-1 flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-white/10 pb-1 text-[10px] sm:text-[11px]"
                        >
                          <div className="flex min-w-0 flex-1 flex-wrap [@media(max-height:460px)]:flex-nowrap items-center gap-1.5 overflow-hidden">
                            {showFirstInningsBrief && (
                              <div
                                data-testid="cricket-first-innings-brief"
                                role="status"
                                className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/55 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-medium text-slate-100"
                              >
                                <span className="truncate">{firstInningsBriefText}</span>
                                <button
                                  type="button"
                                  data-testid="cricket-first-innings-brief-dismiss"
                                  aria-label="Dismiss first innings summary"
                                  onPointerDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setFirstInningsBriefVisible(false);
                                  }}
                                  className="touch-manipulation inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white/10 text-slate-200 hover:bg-white/20"
                                >
                                  <X className="h-2.5 w-2.5" aria-hidden="true" />
                                </button>
                              </div>
                            )}
                            {overBreakBanner && (
                              <div
                                key={`over-break-${overBreakBanner.completedOver}`}
                                data-testid="cricket-over-break-banner"
                                data-over={overBreakBanner.completedOver}
                                role="status"
                                aria-live="polite"
                                className="sb-tile-pop inline-flex min-w-0 max-w-full shrink-0 items-center gap-1.5 rounded-full border border-sky-400/60 bg-sky-500/20 px-2.5 py-0.5 font-mono text-[10px] sm:text-[11px] font-medium tabular-nums text-sky-100"
                              >
                                <span
                                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400"
                                  aria-hidden="true"
                                />
                                <span className="truncate">{overBreakBanner.headline}</span>
                              </div>
                            )}
                            {batterWalkInBanner && (
                              <div
                                key={`walk-in-${batterWalkInBanner.batterName}`}
                                data-testid="cricket-batter-walkin-banner"
                                data-phase={batterWalkInBanner.phase}
                                role="status"
                                aria-live="polite"
                                className="sb-tile-pop inline-flex min-w-0 max-w-full shrink-0 items-center gap-1.5 rounded-full border border-emerald-400/65 bg-[#15803D]/35 px-2.5 py-0.5 font-mono text-[10px] sm:text-[11px] font-medium tabular-nums text-emerald-100"
                              >
                                <span
                                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#52B788]"
                                  aria-hidden="true"
                                />
                                <span className="truncate font-semibold text-white">
                                  {batterWalkInBanner.headline}
                                </span>
                                {batterWalkInBanner.detail && (
                                  <span className="hidden sm:inline whitespace-nowrap text-emerald-200/85">
                                    · {batterWalkInBanner.detail}
                                  </span>
                                )}
                              </div>
                            )}
                            {teamCelebrationBanner && (
                              <div
                                key={`team-celeb-${teamCelebrationBanner.headline}`}
                                data-testid="cricket-team-celebration-banner"
                                data-anchor={teamCelebrationBanner.anchorType}
                                role="status"
                                aria-live="polite"
                                className="sb-tile-pop inline-flex min-w-0 max-w-full shrink-0 items-center gap-1.5 rounded-full border border-amber-400/70 bg-amber-500/20 px-2.5 py-0.5 font-mono text-[10px] sm:text-[11px] font-medium tabular-nums text-amber-100"
                              >
                                <span
                                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400 animate-pulse"
                                  aria-hidden="true"
                                />
                                <span className="truncate font-semibold text-white">
                                  {teamCelebrationBanner.headline}
                                </span>
                                {teamCelebrationBanner.detail && !stripOutcomeCard && (
                                  <span className="hidden sm:inline whitespace-nowrap text-rose-200/90">
                                    · {teamCelebrationBanner.detail}
                                  </span>
                                )}
                              </div>
                            )}
                            {fieldReadinessBanner && (
                              <div
                                key={`field-ready-${fieldReadinessBanner.kind}`}
                                data-testid="cricket-field-readiness-banner"
                                data-kind={fieldReadinessBanner.kind}
                                role="status"
                                aria-live="polite"
                                className="inline-flex min-w-0 max-w-full shrink-0 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 font-mono text-[10px] sm:text-[11px] font-medium tabular-nums text-slate-200"
                              >
                                <span
                                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400"
                                  aria-hidden="true"
                                />
                                <span className="truncate">{fieldReadinessBanner.headline}</span>
                              </div>
                            )}
                            {dramaBanner && (
                              <div
                                key={`drama-${dramaBanner.label}`}
                                data-testid="cricket-drama-banner"
                                data-tone={dramaBanner.tone}
                                role="status"
                                aria-live="polite"
                                className={`sb-tile-pop shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[10px] sm:text-[11px] font-semibold tabular-nums ${dramaBanner.className}`}
                              >
                                {dramaBanner.label}
                              </div>
                            )}
                            {cricketMechanics?.telegraph?.phase === 'windup' &&
                              cricketMechanics.telegraph.cue && (
                                <div
                                  data-testid="cricket-telegraph-pill"
                                  data-cue={cricketMechanics.telegraph.cue}
                                  role="status"
                                  aria-live="polite"
                                  className="sb-tile-pop shrink-0 inline-flex items-center gap-1 rounded-full border border-rose-400/75 bg-rose-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-100"
                                >
                                  <span
                                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400 animate-pulse"
                                    aria-hidden="true"
                                  />
                                  <span>{cricketMechanics.telegraph.label || 'Special Tell'}</span>
                                </div>
                              )}
                            {cricketMechanics?.hiddenShortcut?.glintActive &&
                              (simState.phase === 'ready' ||
                                simState.phase === 'runup' ||
                                simState.phase === 'flight') && (
                                <div
                                  data-testid="cricket-shortcut-pill"
                                  className="hidden sm:inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/70 bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-200"
                                >
                                  <span>Ramp Gap Open</span>
                                </div>
                              )}
                            {cricketMechanics?.comeback?.freeHitReady && !isUserBowling && (
                              <button
                                type="button"
                                data-testid="cricket-comeback-freehit-btn"
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleActivateComebackFreeHit();
                                }}
                                className="touch-manipulation shrink-0 inline-flex items-center gap-1 rounded-full border border-emerald-400/75 bg-emerald-500/25 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-100 hover:bg-emerald-500/35"
                              >
                                <span>Free Hit Ready</span>
                              </button>
                            )}
                            {cricketMechanics?.closingSpace?.warningActive && (
                              <div
                                data-testid="cricket-closing-space-pill"
                                className="hidden md:inline-flex shrink-0 items-center gap-1 rounded-full border border-sky-400/70 bg-sky-500/20 px-2 py-0.5 font-mono text-[10px] font-medium text-sky-100"
                              >
                                <span>{cricketMechanics.closingSpace.stageLabel || 'Death Ring Next Over'}</span>
                              </div>
                            )}
                            {cricketMechanics?.hardCounter?.recommendedShotLabel &&
                              (simState.phase === 'ready' || simState.phase === 'runup') && (
                                <div
                                  data-testid="cricket-counter-hint"
                                  className="hidden xl:inline-flex shrink-0 items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-200"
                                >
                                  <span>Counter · {cricketMechanics.hardCounter.recommendedShotLabel}</span>
                                </div>
                              )}
                            {stripOutcomeCard && stripOutcomePillClass && (
                              <div
                                key={`outcome-${stripOutcomeCard.kind}-${stripOutcomeCard.badge}-${simState.ballsBowled}-${simState.runs}`}
                                data-testid="cricket-strip-outcome"
                                data-kind={stripOutcomeCard.kind}
                                data-token={activeBallBanner?.token}
                                role="status"
                                aria-live="polite"
                                className={`sb-tile-pop inline-flex min-w-0 max-w-full shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] sm:text-[11px] font-medium ${stripOutcomePillClass.wrap}`}
                              >
                                <span
                                  className={`inline-flex shrink-0 items-center justify-center rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none tabular-nums ${stripOutcomePillClass.badge}`}
                                >
                                  {stripOutcomeCard.badge}
                                </span>
                                {stripOutcomeCard.kind !== 'wicket' && stripOutcomeCard.kind !== 'dot' && (
                                  <span className="shrink-0 font-display font-semibold leading-none">
                                    {stripOutcomeCard.title}
                                  </span>
                                )}
                                <span className={`truncate font-mono text-[10px] tabular-nums ${stripOutcomePillClass.detail}`}>
                                  {stripOutcomeCard.subline}
                                </span>
                              </div>
                            )}
                            {showMilestoneAlongOutcome && (
                              <div
                                data-testid="cricket-strip-milestone"
                                role="status"
                                aria-live="polite"
                                className="sb-tile-pop shrink-0 rounded-full border border-amber-400/80 bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] sm:text-[11px] font-semibold tabular-nums text-amber-200"
                              >
                                {shotCallout.headline}
                              </div>
                            )}
                            {!stripOutcomeCard && shotCallout && (
                              <div
                                key={shotCallout.headline}
                                data-testid="cricket-shot-callout"
                                role="status"
                                aria-live="polite"
                                className={`sb-tile-pop shrink-0 rounded-full border font-mono tabular-nums ${calloutClass}`}
                              >
                                {shotCallout.headline}
                              </div>
                            )}
                            {liveCommentary && (
                              <div
                                data-testid="cricket-commentary-ticker"
                                role="status"
                                aria-live="polite"
                                className={`${
                                  overBreakBanner ||
                                  batterWalkInBanner ||
                                  teamCelebrationBanner ||
                                  fieldReadinessBanner
                                    ? 'hidden lg:inline-flex'
                                    : 'inline-flex'
                                } min-w-0 max-w-full items-center gap-1.5 text-[10px] sm:text-[11px] font-medium text-slate-100`}
                              >
                                <span
                                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#52B788]"
                                  aria-hidden="true"
                                />
                                {liveCommentaryMeta.speakerName && (
                                  <span
                                    data-testid="cricket-commentary-speaker"
                                    className="shrink-0 rounded-full border border-white/20 bg-white/10 px-1.5 py-0.5 font-mono text-[9px] sm:text-[10px] font-medium leading-none text-[#52B788] whitespace-nowrap"
                                  >
                                    {liveCommentaryMeta.speakerName}
                                  </span>
                                )}
                                <span className="truncate">{liveCommentary}</span>
                              </div>
                            )}
                            {!showFirstInningsBrief &&
                              !overBreakBanner &&
                              !batterWalkInBanner &&
                              !teamCelebrationBanner &&
                              !fieldReadinessBanner &&
                              !dramaBanner &&
                              !stripOutcomeCard &&
                              !(!stripOutcomeCard && shotCallout) &&
                              !liveCommentary && (
                                <span className="truncate font-mono text-[10px] text-slate-300">
                                  {pitchCfg.label} · {simState.playerTeam.code} vs{' '}
                                  {simState.opponentTeam.code}
                                </span>
                              )}
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {visibleTimingFeedback && !isUserBowling && (
                              <CricketTimingBar feedback={visibleTimingFeedback} compact={true} />
                            )}
                            {canSkipBallResult && (
                              <span
                                data-testid="cricket-skip-hint"
                                className="rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-[10px] font-medium text-slate-200 whitespace-nowrap"
                              >
                                Tap to continue
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                    <div
                      data-testid="cricket-bottom-scorecard"
                      className="mx-auto flex w-full max-w-[1440px] flex-col gap-1 [@media(max-height:460px)]:gap-0.5 lg:flex-row lg:items-center lg:justify-between lg:gap-3"
                    >
                      {/* Mobile/Tablet Row 1: Team Score + Overs | Highlighted Target Pill (dissolves on lg+) */}
                      <div className="flex min-w-0 items-center justify-between gap-1 sm:gap-1.5 lg:contents">
                        {/* Left: Team Accent + Score + Overs */}
                        <div
                          data-testid="cricket-score-block"
                          className="flex min-w-0 items-center gap-1 sm:gap-1.5 shrink-0 lg:order-1"
                        >
                          <span
                            data-testid="cricket-team-accent"
                            className="h-4 lg:h-5 w-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: battingTeamDisplay.primaryHex }}
                            aria-hidden="true"
                          />
                          <span className="font-mono text-xs sm:text-sm font-semibold text-white">
                            {battingTeamDisplay.code}
                          </span>
                          <span
                            data-testid="cricket-live-score"
                            className="font-mono text-sm sm:text-base font-semibold tabular-nums text-white"
                          >
                            {simState.runs}-{simState.wickets}
                          </span>
                          <span
                            data-testid="cricket-live-overs"
                            className="font-mono text-[10px] sm:text-[11px] font-medium tabular-nums text-slate-300 whitespace-nowrap"
                          >
                            {simState.oversText} / {oversLimit} ov
                          </span>
                          {simState.isSuperOver && (
                            <span
                              data-testid="cricket-super-over-badge"
                              className="inline-flex items-center rounded-md border border-amber-400/60 bg-amber-500/20 px-1.5 py-0.5 font-mono text-[9px] font-semibold leading-none text-amber-200 whitespace-nowrap"
                            >
                              Super Over
                            </span>
                          )}
                          {simState.leagueStage && !simState.isSuperOver && (
                            <span
                              data-testid="cricket-stage-chip"
                              className="hidden lg:inline-flex items-center rounded-md border border-white/15 bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none text-slate-200 whitespace-nowrap"
                            >
                              {simState.leagueStage.shortName}
                            </span>
                          )}
                        </div>

                        {/* Center: Highlighted Broadcast Target Pill + Desktop Partnership */}
                        <div className="flex shrink-0 items-center gap-1.5 lg:order-3">
                          {simState.targetRuns !== null && simState.targetRuns !== undefined ? (
                            <span
                              data-testid="cricket-target-badge"
                              className={`inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 sm:px-2 py-0.5 font-mono text-[10px] sm:text-[11px] font-semibold leading-tight tabular-nums text-white whitespace-nowrap ${
                                simState.drama?.closeChase ? 'bg-[#0284C7]' : 'bg-[#15803D]'
                              }`}
                            >
                              <span>
                                {isUserBowling
                                  ? `Defend ${simState.targetRuns}`
                                  : `Target ${simState.targetRuns}`}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>
                                Need {simState.runsNeeded} off {simState.ballsRemaining}
                              </span>
                            </span>
                          ) : isUserBowling ? (
                            <span
                              data-testid="cricket-target-badge"
                              className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#15803D] px-1.5 sm:px-2 py-0.5 font-mono text-[10px] sm:text-[11px] font-semibold leading-tight tabular-nums text-white whitespace-nowrap"
                            >
                              <span>1st Inns · Bowling</span>
                            </span>
                          ) : null}
                          <span
                            data-testid="cricket-partnership-hud"
                            className="hidden 2xl:inline font-mono text-[10px] tabular-nums text-slate-300 whitespace-nowrap"
                          >
                            P&apos;ship {partnership.runs} ({partnership.balls})
                          </span>
                        </div>
                      </div>

                      {/* Mobile/Tablet Row 2: Striker + Partnership | Bowler Figures + Pitch Length (dissolves on lg+) */}
                      <div className="flex min-w-0 items-center justify-between gap-1 sm:gap-2 border-t border-white/10 pt-1 [@media(max-height:460px)]:pt-0.5 lg:contents">
                        {/* Center-Left: Live Batters (Desktop/Tablet) & Compact Striker+P'ship (Mobile) */}
                        <div className="flex min-w-0 shrink items-center lg:order-2">
                          <div
                            data-testid="cricket-live-batters"
                            className="hidden sm:flex items-center gap-2 min-w-0 font-mono text-[11px] tabular-nums"
                          >
                            <span
                              data-testid="cricket-striker-hud"
                              className={`font-semibold whitespace-nowrap ${
                                isDismissedOnHud ? 'text-rose-200' : 'text-amber-300'
                              }`}
                            >
                              *{strikerRow.shortName} {strikerRow.runs} ({strikerRow.balls})
                            </span>
                            {isDismissedOnHud && (
                              <span
                                data-testid="cricket-striker-out-tag"
                                className="rounded border border-rose-400/60 bg-rose-500/25 px-1 py-0.5 font-mono text-[9px] font-semibold leading-none text-rose-200 whitespace-nowrap"
                              >
                                OUT
                              </span>
                            )}
                            {isLeftHandedStriker && (
                              <span
                                data-testid="cricket-batter-hand-badge"
                                className="rounded border border-amber-400/50 bg-amber-500/20 px-1 py-0.5 font-mono text-[9px] font-semibold leading-none text-amber-200 whitespace-nowrap"
                              >
                                LHB
                              </span>
                            )}
                            {nonStrikerRow && (
                              <span
                                data-testid="cricket-nonstriker-hud"
                                className="text-slate-300 whitespace-nowrap"
                              >
                                {nonStrikerRow.shortName} {nonStrikerRow.runs} ({nonStrikerRow.balls})
                              </span>
                            )}
                          </div>

                          <div className="flex sm:hidden items-center gap-1 min-w-0 font-mono text-[10px] tabular-nums">
                            <span
                              data-testid="cricket-striker-mobile"
                              className={`max-w-[98px] font-semibold truncate ${
                                isDismissedOnHud ? 'text-rose-200' : 'text-amber-300'
                              }`}
                            >
                              *{strikerRow.shortName} {strikerRow.runs}({strikerRow.balls})
                            </span>
                            {isDismissedOnHud && (
                              <span
                                data-testid="cricket-striker-out-tag-mobile"
                                className="shrink-0 rounded border border-rose-400/60 bg-rose-500/25 px-1 font-mono text-[8px] font-semibold leading-tight text-rose-200"
                              >
                                OUT
                              </span>
                            )}
                            {isLeftHandedStriker && (
                              <span
                                data-testid="cricket-batter-hand-badge-mobile"
                                className="shrink-0 rounded border border-amber-400/50 bg-amber-500/20 px-1 font-mono text-[8px] font-semibold leading-tight text-amber-200"
                              >
                                LHB
                              </span>
                            )}
                            <span
                              data-testid="cricket-partnership-mobile"
                              className="text-[9px] text-slate-300 shrink-0 whitespace-nowrap"
                            >
                              P&apos;ship {partnership.runs}({partnership.balls})
                            </span>
                          </div>
                        </div>

                        {/* Active Bowler Figures & Pitch Length Badge */}
                        <div
                          data-testid="cricket-bowler-pill"
                          className="flex min-w-0 flex-1 justify-end lg:flex-initial lg:shrink-0 lg:justify-start items-center gap-1 overflow-hidden pr-1 text-[10px] lg:text-[11px] font-medium text-slate-100 lg:order-4"
                        >
                          <span
                            data-testid="cricket-opponent-dot"
                            className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/50"
                            style={{ backgroundColor: bowlingTeamDisplay.primaryHex }}
                            aria-hidden="true"
                          />
                          {activeBowler ? (
                            <span
                              data-testid="cricket-bowler-figures"
                              className="font-mono text-[10px] md:text-[11px] font-semibold tabular-nums text-white whitespace-nowrap truncate lg:overflow-visible"
                            >
                              {activeBowler.shortName} {activeBowler.wickets}-{activeBowler.runs} (
                              {activeBowler.oversText})
                            </span>
                          ) : (
                            <span
                              data-testid="cricket-bowler-figures"
                              className="font-mono text-[10px] md:text-[11px] tabular-nums text-white whitespace-nowrap"
                            >
                              {simState.delivery?.speedKmh || 132} km/h
                            </span>
                          )}
                          <span className="hidden xl:inline font-mono text-[10px] tabular-nums text-slate-300 whitespace-nowrap">
                            {simState.delivery?.speedKmh || 132} km/h
                          </span>
                          {!pitchLengthBadge && (
                            <span
                              data-testid="cricket-bowler-style-mobile"
                              className="hidden sm:inline lg:hidden font-mono text-[10px] text-slate-300 truncate"
                            >
                              {compactBowlerStyle}
                            </span>
                          )}
                          {pitchLengthBadge && (
                            <span
                              data-testid="cricket-pitch-length-badge"
                              className={`inline-flex shrink-0 items-center rounded-full border px-1 sm:px-1.5 py-0.5 font-mono text-[9px] sm:text-[10px] font-medium leading-none whitespace-nowrap ${pitchLengthBadge.className}`}
                            >
                              {pitchLengthBadge.label}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Pure Broadcast Over Strip, Run Rates & Field Preset (dissolves on lg+) */}
                      <div className="flex min-w-0 items-center justify-between gap-1.5 sm:gap-2 border-t border-white/10 pt-1 [@media(max-height:460px)]:pt-0.5 lg:contents">
                        <div
                          data-testid="cricket-over-strip"
                          aria-label="Current over ball outcomes"
                          className="inline-flex shrink-0 items-center gap-0.5 lg:order-5"
                        >
                          {currentOverSlots.map((tok, idx) => (
                            <span
                              key={idx}
                              data-testid={`cricket-over-ball-${idx}`}
                              aria-hidden={tok === null ? 'true' : undefined}
                              className={`inline-flex h-3.5 w-3.5 sm:h-4 sm:w-4 md:h-[18px] md:w-[18px] items-center justify-center rounded-full border font-mono text-[8px] sm:text-[9px] md:text-[10px] font-medium tabular-nums ${
                                tok !== null
                                  ? getTokenBadgeClass(tok)
                                  : 'border-white/30 bg-white/10'
                              }`}
                            >
                              {tok ?? ''}
                            </span>
                          ))}
                        </div>

                        <span
                          data-testid="cricket-run-rates"
                          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[9px] sm:text-[10px] font-semibold leading-tight tabular-nums text-amber-200 whitespace-nowrap lg:order-3"
                        >
                          <span>RR {liveRunRates.crrText}</span>
                          {liveRunRates.rrrText !== null && (
                            <>
                              <span className="opacity-60" aria-hidden="true">
                                |
                              </span>
                              <span>RRR {liveRunRates.rrrText}</span>
                            </>
                          )}
                        </span>

                        <span
                          data-testid="cricket-field-preset"
                          className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-1.5 py-0.5 font-mono text-[9px] sm:text-[10px] font-medium leading-none text-slate-300 whitespace-nowrap lg:order-6"
                        >
                          {fieldPresetDisplay.shortLabel}
                        </span>
                        <span
                          data-testid="cricket-difficulty-badge"
                          className={`hidden sm:inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 font-mono text-[9px] sm:text-[10px] font-medium leading-none whitespace-nowrap lg:order-7 ${activeDiffMeta.badgeClass}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${activeDiffMeta.dotClass}`}
                            aria-hidden="true"
                          />
                          <span>{activeDiffCfg.label}</span>
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            }
          >
            <div
              ref={stageRef}
              data-testid="world-cricket-stage"
              data-phase={simState.phase}
              data-status={simState.status}
              data-mode={simState.mode}
              data-overs={oversLimit}
              data-pitch={pitchCfg.id}
              data-team={simState.playerTeam.id}
              data-difficulty={difficulty}
              data-practice={
                isGuidedPracticeActive
                  ? 'active'
                  : isGuidedPracticeCompleted
                    ? 'completed'
                    : 'off'
              }
              data-loft={simState.shotLoft ? 'true' : 'false'}
              data-aim={simState.aimDirectionDeg ?? 0}
              data-crease-x={creaseOffsetX.toFixed(2)}
              data-camera={cameraMode}
              data-handedness={activeBatterHandedness}
              data-bowling={isUserBowling ? 'true' : 'false'}
              data-renderer={webglSupported ? 'webgl' : 'canvas2d'}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerCancel={handleStagePointerCancel}
              style={{ touchAction: stageTouchLocked ? 'none' : 'pan-y' }}
              className={`sb-play-surface ${
                stageTouchLocked ? 'touch-none overscroll-none' : 'touch-pan-y'
              } relative mx-auto overflow-hidden bg-paper-surface dark:bg-graphite-surface select-none ${
                isFullscreen
                  ? 'w-full h-full rounded-none border-0'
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
              {isFullscreen &&
                swipeTrailGeo &&
                !prematchOpen &&
                !setupOpen &&
                !scorecardOpen &&
                !tutorialOpen && (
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

              {/* Chromeless Top-Right Tactile Circular Yellow Pause Trigger (0.0px overlap above Field Radar) */}
              {isFullscreen &&
                simState.status === 'playing' &&
                !isEndedView &&
                !isPaused &&
                !isCountingDown &&
                !prematchOpen &&
                !setupOpen &&
                !scorecardOpen &&
                !tutorialOpen &&
                !isInningsBreak &&
                !isSuperOverReady &&
                !isDrsPhase && (
                  <div className="pointer-events-auto absolute right-2.5 md:right-3 top-[max(0.5rem,env(safe-area-inset-top))] z-30">
                    <ArcadePauseButton
                      placement="inline"
                      testId="cricket-pause-btn"
                      ariaLabel="Pause match"
                      onClick={handlePauseGame}
                    />
                  </div>
                )}

              {/* 3 -> 2 -> 1 -> GO! Resume Countdown Overlay */}
              {isFullscreen && isCountingDown && !isEndedView && (
                <GameCountdownOverlay
                  step={countdownStep}
                  progressFraction={countdownProgress}
                  testId="cricket-countdown-overlay"
                  valueTestId="cricket-countdown-value"
                />
              )}

              {/* Moving Broadcast Stinger / Wipe Transition (Replay <-> Live) */}
              {isFullscreen &&
                activeBroadcastWipe &&
                !isEndedView &&
                !prematchOpen &&
                !setupOpen &&
                !scorecardOpen &&
                !tutorialOpen && <CricketBroadcastTransition wipe={activeBroadcastWipe} />}

              {/* Top-Left TV Broadcast Feed Status Pill (Live vs Replay, 0.0px overlap above Replay Skip Pill) */}
              {isFullscreen &&
                simState.status === 'playing' &&
                !isEndedView &&
                !isPaused &&
                !isCountingDown &&
                !prematchOpen &&
                !setupOpen &&
                !scorecardOpen &&
                !tutorialOpen &&
                !isGuidedPracticeActive &&
                !isGuidedPracticeCompleted &&
                !isInningsBreak &&
                !isSuperOverReady &&
                !isDrsPhase &&
                (broadcastStatus.isReplay ? (
                  <div
                    data-testid="cricket-replay-status-pill"
                    data-mode="replay"
                    role="status"
                    aria-live="polite"
                    className="pointer-events-none absolute left-2.5 md:left-3 top-[max(0.5rem,env(safe-area-inset-top))] z-20 inline-flex h-7 items-center gap-1.5 rounded-full border border-rose-400/75 bg-[#0F172A]/85 px-2.5 py-1 font-mono text-[10px] sm:text-[11px] font-semibold leading-none text-rose-100 shadow-md backdrop-blur-sm"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full bg-rose-500 animate-pulse"
                      aria-hidden="true"
                    />
                    <span className="whitespace-nowrap">Replay</span>
                  </div>
                ) : (
                  <div
                    data-testid="cricket-live-status-pill"
                    data-mode="live"
                    role="status"
                    aria-live="polite"
                    className="pointer-events-none absolute left-2.5 md:left-3 top-[max(0.5rem,env(safe-area-inset-top))] z-20 inline-flex h-7 items-center gap-1.5 rounded-full border border-emerald-400/65 bg-[#0F172A]/80 px-2.5 py-1 font-mono text-[10px] sm:text-[11px] font-semibold leading-none text-emerald-100 shadow-md backdrop-blur-sm"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full bg-[#52B788]"
                      aria-hidden="true"
                    />
                    <span className="whitespace-nowrap">Live</span>
                  </div>
                ))}

              {/* Compact Top-Center Game-Feel Mechanics Strip (Combo, Press Your Luck Pot, Dual-Use Energy, Ghost Split, Power Surge) */}
              {isFullscreen &&
                !isEndedView &&
                !isInningsBreak &&
                !isSuperOverReady &&
                !prematchOpen &&
                !setupOpen &&
                !scorecardOpen &&
                !tutorialOpen &&
                !isGuidedPracticeActive &&
                !isGuidedPracticeCompleted &&
                cricketMechanics && (
                  <div
                    onPointerDown={(e) => e.stopPropagation()}
                    className="pointer-events-none absolute top-[max(0.5rem,env(safe-area-inset-top))] left-[84px] right-[60px] md:left-[92px] md:right-[68px] z-20 flex justify-center"
                  >
                    <MechanicsHudStrip
                      variant="dark"
                      combo={cricketMechanics.combo}
                      pot={cricketMechanics.pot}
                      onBankPot={handleBankCricketPot}
                      energy={activeMechanicsEnergy}
                      onSpendEnergy={handleSpendCricketEnergy}
                      ghostSplit={cricketMechanics.ghostSplit}
                      powerSpike={cricketMechanics.powerSpike}
                      pacing={cricketMechanics.pacing}
                    />
                  </div>
                )}

              {/* Compact Non-Blocking Wicket Replay Corner Pill (Tap to Skip) */}
              {isFullscreen &&
                wicketReplayBadge &&
                !isEndedView &&
                !prematchOpen &&
                !setupOpen &&
                !scorecardOpen &&
                !tutorialOpen && (
                  <button
                    type="button"
                    data-testid="cricket-wicket-replay-pill"
                    data-dismissal={wicketReplayBadge.dismissalType}
                    data-stage={wicketReplayBadge.stage}
                    aria-label={`Skip ${wicketReplayBadge.label}`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSkipWicketReplay();
                    }}
                    className={`sb-tile-pop touch-manipulation pointer-events-auto absolute top-[calc(max(0.5rem,env(safe-area-inset-top))+52px)] left-2.5 md:left-3 z-20 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] sm:text-[11px] font-medium text-white shadow-md backdrop-blur-sm hover:bg-[#0F172A]/95 ${
                      isCelebrationReplayStage
                        ? 'border-amber-400/75 bg-[#0F172A]/90'
                        : 'border-rose-400/70 bg-[#0F172A]/85'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full animate-pulse ${
                        isCelebrationReplayStage
                          ? 'bg-amber-400'
                          : 'bg-rose-500'
                      }`}
                      aria-hidden="true"
                    />
                    <Video
                      className={`h-3 w-3 shrink-0 ${
                        isCelebrationReplayStage
                          ? 'text-amber-300'
                          : 'text-rose-300'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="whitespace-nowrap">{wicketReplayBadge.label}</span>
                    {!isCelebrationReplayStage && wicketReplayBadge.celebrationLabel && (
                      <span className="hidden sm:inline whitespace-nowrap text-rose-200/90">
                        · {wicketReplayBadge.celebrationLabel}
                      </span>
                    )}
                    <span className="ml-0.5 inline-flex items-center gap-0.5 rounded-full border border-white/20 bg-white/10 px-1.5 py-0.5 font-mono text-[9px] leading-none text-slate-200">
                      <span>Skip</span>
                      <X className="h-2.5 w-2.5" aria-hidden="true" />
                    </span>
                  </button>
                )}

              {/* Live 3-Ball Interactive Guided Coaching Net Overlay */}
              {isFullscreen &&
                !isEndedView &&
                !prematchOpen &&
                !setupOpen &&
                !scorecardOpen &&
                !tutorialOpen &&
                (isGuidedPracticeActive || isGuidedPracticeCompleted) && (
                  <CricketCoachingCueOverlay
                    guidedPractice={simState.guidedPractice}
                    phase={simState.phase}
                    shotLoft={simState.shotLoft}
                    cameraMode={cameraMode}
                    isCoarsePointer={isCoarsePointer}
                    onSkipPractice={handleExitPracticeToMatch}
                    onStartMatch={handleExitPracticeToMatch}
                    onPracticeAgain={handleStartPractice}
                  />
                )}

              {/* Interactive Live Field Positioning Radar (upper-right sky TV field inset; zero bottom overlap) */}
              {isFullscreen &&
                radarOpen &&
                !isEndedView &&
                !prematchOpen &&
                !setupOpen &&
                !scorecardOpen &&
                !tutorialOpen && (
                  <div
                    data-testid="cricket-field-radar-wrap"
                    onPointerDown={(e) => e.stopPropagation()}
                    onPointerMove={(e) => e.stopPropagation()}
                    onPointerUp={(e) => e.stopPropagation()}
                    className="pointer-events-auto absolute top-[calc(max(0.5rem,env(safe-area-inset-top))+52px)] right-2.5 md:right-3 z-20 flex flex-col items-center gap-0.5 rounded-2xl border border-paper-border/85 dark:border-graphite-border/85 bg-paper-card/85 dark:bg-graphite-card/85 backdrop-blur-sm p-1.5 shadow-md select-none"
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
              {isFullscreen &&
                swipeFeedback?.active &&
                !prematchOpen &&
                !setupOpen &&
                !scorecardOpen &&
                !tutorialOpen && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-[156px] md:bottom-[140px] z-10 flex justify-center px-3">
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

              {/* Interactive 3-Step First-Time In-Game Tutorial Overlay */}
              {isFullscreen &&
                tutorialOpen &&
                !prematchOpen &&
                !setupOpen &&
                !scorecardOpen &&
                !isEndedView && (
                <CricketTutorialOverlay
                  step={tutorialStep}
                  onBack={handleTutorialBack}
                  onNext={handleTutorialNext}
                  onSkip={handleCompleteTutorial}
                  onStartPractice={handleStartPractice}
                />
              )}

              {/* Unified Arcade Post-Match Result Card + Optional 5-Tab Cricbuzz Match Center Modal */}
              {isFullscreen && isEndedView && !setupOpen && (
                <div
                  data-testid="cricket-summary-backdrop"
                  data-scrollable="true"
                  onPointerDown={(e) => e.stopPropagation()}
                  onTouchMove={(e) => e.stopPropagation()}
                  style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
                  className="absolute inset-0 z-20 flex items-center [@media(max-height:520px)]:items-start justify-center bg-[#060C22]/70 backdrop-blur-md p-2.5 sm:p-4 [@media(max-height:520px)]:p-1.5 overflow-y-auto overscroll-contain"
                >
                  {!fullScorecardOpen ? (
                    <PostGameResultCard
                      variant="dark"
                      testId="cricket-result-card"
                      role="dialog"
                      gameId="world-cricket-league"
                      gameTitle={`World Cricket League · ${modeCfg.label}`}
                      headline={
                        sessionEndedManually && !isMatchEnded ? 'Session Complete' : summaryHeading
                      }
                      headlineTestId="cricket-summary-heading"
                      subheadline={
                        sessionEndedManually && !isMatchEnded
                          ? `${battingTeamDisplay.code} ${simState.runs}/${simState.wickets} in ${simState.oversText}/${oversLimit} ov`
                          : summaryResultBanner
                      }
                      subheadlineTestId="cricket-result-banner"
                      scoreLabel={isUserBowling ? 'Conceded' : 'Match Score'}
                      score={`${simState.runs}/${simState.wickets}`}
                      scoreValueTestId="cricket-summary-runs"
                      scoreUnit={`${simState.oversText} ov`}
                      personalBest={
                        activeModeCareer.played > 0 ? `${activeModeCareer.winPct}%` : '—'
                      }
                      bestLabel="Win Rate"
                      bestUnit={
                        activeModeCareer.played > 0
                          ? `${activeModeCareer.wins}W-${activeModeCareer.losses}L`
                          : '0W-0L'
                      }
                      isNewBest={Boolean(!sessionEndedManually && lastMatchNewBest)}
                      newBestTestId="cricket-new-best-badge"
                      newBestLabel="Best chase"
                      xpEarned={resolvedXpEarned}
                      highlights={[
                        {
                          label: 'Target',
                          value: simState.targetRuns ?? '—',
                          testId: 'cricket-result-target',
                        },
                        {
                          label: isUserBowling ? 'Economy' : 'Strike Rate',
                          value: isUserBowling
                            ? formatEconomyRate(simState.runs, simState.ballsBowled)
                            : (Number(simState.strikeRate) || 0).toFixed(1),
                          testId: 'cricket-result-rate',
                        },
                        {
                          label: '4s / 6s',
                          value: `${simState.fours || 0} / ${simState.sixes || 0}`,
                          testId: 'cricket-result-boundaries',
                        },
                        {
                          label: longestLabel,
                          labelTestId: 'cricket-summary-longest-label',
                          value: longestValueM > 0 ? `${longestValueM}m` : '—',
                          valueTestId: 'cricket-summary-longest',
                        },
                      ]}
                      primaryAction={
                        canAdvanceMatch && !sessionEndedManually ? (
                          <button
                            type="button"
                            data-testid="cricket-next-stage-btn"
                            onClick={handleNextLeagueStage}
                            className="gh-btn-primary min-h-[44px] w-full px-6 py-2 text-sm sm:text-base"
                          >
                            <span>Next Match</span>
                            <ChevronRight className="h-4 w-4" aria-hidden="true" />
                          </button>
                        ) : null
                      }
                      onPlayAgain={handleRestartMatch}
                      playAgainTestId="cricket-play-again-btn"
                      playAgainLabel="Play Again"
                      extraActions={
                        <>
                          <ShareScoreButton
                            gameId="world-cricket-league"
                            score={simState.runs}
                            unit="runs"
                            isNewBest={lastMatchNewBest}
                            headline={cricketShareMoment.headline}
                            highlight={cricketShareMoment.highlight}
                            stats={cricketShareMoment.stats}
                            playerName={auth?.user?.name || auth?.user?.displayName || ''}
                            testId="cricket-share-btn"
                          />
                          <button
                            type="button"
                            data-testid="cricket-challenge-btn"
                            onClick={handleCopyChallengeLink}
                            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-[#34D399]/50 bg-[#065F46]/55 px-3.5 py-1.5 text-xs font-semibold text-[#D1FAE5] transition-colors hover:bg-[#065F46]/80"
                          >
                            {challengeCopied ? (
                              <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            ) : (
                              <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            )}
                            <span>
                              {challengeCopied ? 'Challenge link copied' : 'Challenge Friend'}
                            </span>
                          </button>
                          <button
                            type="button"
                            data-testid="cricket-summary-setup-btn"
                            onClick={() => {
                              playClickSound();
                              openSetupModal();
                            }}
                            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-[#986BFF]/40 bg-[#121A3D]/90 px-3.5 py-1.5 text-xs font-semibold text-[#F7F9FF] transition-colors hover:border-[#00E5FF]/55 hover:bg-[#1A2554]"
                          >
                            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Match Setup</span>
                          </button>
                        </>
                      }
                      onExitFullscreen={handleEndGame}
                      exitFullscreenLabel="Game Page"
                      exitFullscreenTestId="cricket-summary-end-btn"
                      showBackToGames={true}
                      surpriseReward={cricketMechanics?.surpriseReward || null}
                      enableInstantRetryKey={!fullScorecardOpen && !setupOpen}
                    >
                      {cricketSoClose && (
                        <SoCloseProgressBar
                          progress={cricketSoClose}
                          variant="dark"
                          className="mb-2"
                        />
                      )}
                      <div
                        data-testid="cricket-result-meta-strip"
                        className="mb-2 flex flex-wrap items-center justify-center gap-1.5 font-mono text-[10px] tabular-nums text-[#D7E0F8]"
                      >
                        <span className="rounded-full border border-white/15 bg-white/10 px-2 py-0.5">
                          Wickets {simState.wickets}/{simState.maxWickets || getWicketsForOvers(oversLimit)}
                        </span>
                        <span className="rounded-full border border-white/15 bg-white/10 px-2 py-0.5">
                          Overs {simState.oversText}/{oversLimit}
                        </span>
                        <span className="rounded-full border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-amber-200">
                          RR {liveRunRates.crrText}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 ${activeDiffMeta.badgeClass}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${activeDiffMeta.dotClass}`}
                            aria-hidden="true"
                          />
                          <span>{activeDiffCfg.label}</span>
                        </span>
                      </div>
                      <button
                        type="button"
                        data-testid="cricket-open-scorecard-btn"
                        onClick={() => {
                          playClickSound();
                          setFullScorecardOpen(true);
                        }}
                        className="inline-flex min-h-[40px] w-full items-center justify-between gap-2 rounded-2xl border border-[#00E5FF]/45 bg-[#111B3D]/90 px-3.5 py-2 text-xs font-semibold text-[#F7F9FF] transition-colors hover:border-[#00E5FF]/75 hover:bg-[#182554]"
                      >
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <ClipboardList
                            className="h-4 w-4 shrink-0 text-[#00E5FF]"
                            aria-hidden="true"
                          />
                          <span className="truncate">Full Scorecard &amp; Match Center</span>
                        </span>
                        <span className="shrink-0 rounded-full border border-white/15 bg-white/10 px-2 py-0.5 font-mono text-[10px] text-[#A8B3CE]">
                          5 Tabs
                        </span>
                      </button>
                    </PostGameResultCard>
                  ) : (
                    <div
                      data-testid="cricket-summary-overlay"
                      data-scrollable="true"
                      role="dialog"
                      aria-modal="true"
                      aria-label="Match summary and scorecard"
                      onPointerDown={(e) => e.stopPropagation()}
                      onTouchMove={(e) => e.stopPropagation()}
                      style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
                      className="sb-tile-pop relative my-auto [@media(max-height:520px)]:my-0 w-full max-w-[680px] max-h-full [@media(max-height:520px)]:max-h-none overflow-hidden mx-auto flex flex-col rounded-2xl border border-[#15803D]/35 bg-paper-card/95 dark:bg-graphite-card/95 backdrop-blur-md shadow-xl"
                    >
                      <CricketMatchCenterHeader
                        simState={simState}
                        variant="summary"
                        resultBanner={
                          sessionEndedManually && !isMatchEnded
                            ? 'Session Complete'
                            : summaryResultBanner
                        }
                        summaryHeading={
                          sessionEndedManually && !isMatchEnded ? 'Session Complete' : summaryHeading
                        }
                        isVictory={isVictory}
                        onClose={() => {
                          playClickSound();
                          setFullScorecardOpen(false);
                        }}
                        closeTestId="cricket-summary-close-btn"
                        closeLabel="Back to match result"
                      />

                      {/* Cricbuzz-style Zero-Scrollbar Multi-Tab Match Center */}
                      <CricketMatchCenterTabBar
                        activeTab={summaryTab}
                        onTabChange={setSummaryTab}
                        variant="summary"
                      />

                      <div
                        data-scrollable="true"
                        style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
                        className="flex-1 min-h-[170px] overflow-y-auto overscroll-contain p-3 sm:p-4 [@media(max-height:520px)]:p-2.5 space-y-3"
                      >
                        {summaryTab === 'summary' && (
                          <div className="w-full space-y-3">
                            {/* Match Telemetry Summary Grid */}
                            <div className="grid w-full grid-cols-3 gap-1.5 sm:gap-2 text-center">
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
                                  {simState.oversText} / {oversLimit}
                                </div>
                              </div>

                              <div className="rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/85 dark:bg-graphite-surface/85 px-2.5 py-1.5">
                                <div className="text-[11px] text-paper-muted dark:text-graphite-muted">
                                  Strike Rate
                                </div>
                                <div className="font-mono text-sm font-medium tabular-nums text-paper-ink dark:text-graphite-ink">
                                  {(Number(simState.strikeRate) || 0).toFixed(1)}
                                </div>
                              </div>

                              <div className="rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/85 dark:bg-graphite-surface/85 px-2.5 py-1.5">
                                <div className="text-[11px] text-paper-muted dark:text-graphite-muted">
                                  4s / 6s
                                </div>
                                <div className="font-mono text-sm font-medium tabular-nums text-paper-ink dark:text-graphite-ink">
                                  {simState.fours || 0} / {simState.sixes || 0}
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
                                  Target
                                </div>
                                <div className="font-mono text-sm font-medium tabular-nums text-[#15803D] dark:text-[#52B788]">
                                  {simState.targetRuns ?? '—'}
                                </div>
                              </div>
                            </div>

                            {/* Wagon Wheel + Over-by-Over Strip */}
                            <div className="grid w-full grid-cols-1 sm:grid-cols-[140px_1fr] items-center gap-3 rounded-xl border border-paper-border/80 dark:border-graphite-border/80 bg-paper-surface/75 dark:bg-graphite-surface/75 p-2.5">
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

                            {/* Full Batting & Bowling Scorecard */}
                            <CricketScorecardTable simState={simState} />
                          </div>
                        )}

                        {summaryTab === 'scorecard' && (
                          <div className="w-full">
                            <CricketScorecardTable simState={simState} />
                          </div>
                        )}

                        {summaryTab === 'commentary' && (
                          <div className="w-full">
                            <CricketCommentaryFeed
                              entries={resolvedCommentaryLog}
                              fallbackMeta={liveCommentaryMeta}
                              showFilters={true}
                              simState={simState}
                            />
                          </div>
                        )}

                        {summaryTab === 'teams' && (
                          <div className="w-full">
                            <CricketPlayingXIPanel simState={simState} />
                          </div>
                        )}

                        {summaryTab === 'wagon' && (
                          <div className="w-full">
                            <CricketWagonBreakdownPanel simState={simState} isDark={isDark} />
                          </div>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center justify-center gap-1.5 sm:gap-2 border-t border-paper-border dark:border-graphite-border bg-paper-surface/60 dark:bg-graphite-surface/60 px-2.5 sm:px-4 py-2 sm:py-2.5 [@media(max-height:520px)]:py-1.5">
                        <button
                          type="button"
                          data-testid="cricket-summary-back-btn"
                          onClick={() => {
                            playClickSound();
                            setFullScorecardOpen(false);
                          }}
                          className="inline-flex min-h-[38px] sm:min-h-[42px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-4 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Back to Result</span>
                        </button>

                        {canAdvanceMatch && !sessionEndedManually && (
                          <button
                            type="button"
                            data-testid="cricket-next-stage-btn"
                            onClick={handleNextLeagueStage}
                            className="inline-flex min-h-[38px] sm:min-h-[42px] items-center gap-1.5 rounded-xl bg-[#15803D] dark:bg-[#52B788] px-4 py-2 text-xs font-semibold text-white dark:text-[#0F1411] hover:opacity-90"
                          >
                            <span>Next Match</span>
                            <ChevronRight className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}

                        <button
                          type="button"
                          data-testid="cricket-play-again-btn"
                          onClick={handleRestartMatch}
                          className="inline-flex min-h-[38px] sm:min-h-[42px] items-center gap-1.5 rounded-xl bg-paper-ink dark:bg-graphite-ink px-4 py-2 text-xs font-semibold text-paper-card dark:text-graphite-bg hover:opacity-90"
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Play Again</span>
                        </button>

                        <button
                          type="button"
                          data-testid="cricket-summary-end-btn"
                          onClick={handleEndGame}
                          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-transparent px-3.5 py-2 text-xs font-semibold text-paper-muted dark:text-graphite-muted hover:text-paper-ink dark:hover:text-graphite-ink hover:border-paper-ink/40"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>End Game</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </GamePlayArena>
        </section>

        {/* Win % Standings Tabs & Board */}
        <div className="min-w-0 space-y-3 lg:col-start-2 lg:row-start-1 lg:row-span-2">
          <div
            data-testid="cricket-leaderboard-tabs"
            role="tablist"
            aria-label="Cricket win percentage standings formats"
            className="gh-card grid grid-cols-3 gap-1.5 p-1.5"
          >
            {CRICKET_LEADERBOARD_TAB_LIST.map((tab) => {
              const active = leaderboardMode === tab.mode;
              return (
                <button
                  key={tab.mode}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`cricket-lb-tab-${tab.mode}`}
                  onClick={() => {
                    playClickSound();
                    setLeaderboardMode(tab.mode);
                  }}
                  className={`min-h-[38px] rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[var(--gh-pill-active-bg)] text-[var(--gh-pill-active-ink)] shadow-sm'
                      : 'text-paper-muted dark:text-graphite-muted hover:text-paper-ink dark:hover:text-graphite-ink'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <GameLeaderboard
            gameId={activeLeaderboardCfg.gameId}
            gameName={activeLeaderboardCfg.gameName}
            title="Win % Standings"
            auth={auth}
            localBest={selectedLbCareer.played > 0 ? selectedLbCareer.winPct : null}
          />
        </div>

        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <HowToPlayCard
            storageKey="world-cricket-league"
            defaultOpen={true}
            goal="Read each delivery off the pitch, pick your 2021 World Cup Playing XI and pitch surface, and chase down realistic targets across Target Blitz, 2021 World Cup, and Test Series for Win % Standings."
            controls={[
              {
                label: 'Mobile swipes',
                value: 'Swipe Left (Leg), Up (Straight), or Right (Off) as the ball bounces; tap Ground / Loft in the retro action dock for sixes',
              },
              {
                label: 'Crease guard',
                value: 'Drag left or right across the lower pitch before release on mobile, or use Q / E and the desktop floating bar; tap Mid in the retro dock to reset',
              },
              {
                label: 'Desktop controls',
                value: 'Use the floating quick-shot bar, swipe the 100% canvas, or press A / W / D, Arrow keys, or Enter to swing; Space or hold Shift for Loft',
              },
              {
                label: 'Scorecard, radar & camera',
                value: 'Use the retro action dock above the broadcast strip for Card scorecard, Field radar toggle, and Behind or Front camera',
              },
              {
                label: 'Overs, pitch & 2021 XI',
                value: 'Use Customize Setup on the Start screen or Match Setup in the Pause menu to pick overs, global pitch surfaces, 8 national teams, and your 11-player Playing XI',
              },
            ]}
            tips={[
              'Choose bowlers with high bowling and flat-track control in your Playing XI to restrict opponent 1st-innings targets on Flat Highway pitches.',
              'Watch the color-coded pitch marker and shrinking timing ring to nail yorkers, full drives, and short pull shots, and toggle Loft to clear the 68m rope for six.',
            ]}
          />
        </div>
      </div>
    </AppShell>
  );
}
