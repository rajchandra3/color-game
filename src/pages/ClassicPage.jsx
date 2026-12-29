import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Eye,
  Film,
  Gift,
  HelpCircle,
  Layers,
  Palette,
  RotateCcw,
  Sparkles,
  Zap,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { Board2DLite } from '../components/Board2DLite.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import { FocusArenaOverlay, FocusInlineGate } from '../components/FocusArenaOverlay.jsx';
import { isDirectPlayLocation, useFocusPlayUrlSync } from '../hooks/useGameFullscreen.js';
import {
  ArcadeGameplayHud,
  ArcadePauseButton,
  GameIntroOverlay,
  GamePauseOverlay,
} from '../components/GameArcadeLifecycle.jsx';
import { GameLeaderboard } from '../components/GameLeaderboard.jsx';
import {
  MechanicsHudStrip,
  PickOneOfThreeModal,
} from '../components/GameMechanicsOverlays.jsx';
import { GamePageHeader } from '../components/GamePageHeader.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
import { LumiCoach } from '../components/LumiCoach.jsx';
import { PostGameResultCard } from '../components/PostGameResultCard.jsx';
import { RewardedVideoModal } from '../components/RewardedVideoModal.jsx';
import { ShareScoreButton } from '../components/ShareScoreButton.jsx';
import { StudioStageSkeleton } from '../components/Skeletons.jsx';
import { StudioCanvas3D } from '../components/StudioCanvas3D.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useAutoNext } from '../hooks/useAutoNext.js';
import { useRewardedShowcase } from '../hooks/useRewardedShowcase.js';
import { useSwipeNextRound } from '../hooks/useSwipeNextRound.js';
import { useTilePress } from '../hooks/useTilePress.js';
import { useTheme } from '../hooks/useTheme.js';
import { isWebGLAvailable } from '../scene/ColorStudioScene.js';
import { unlockActionAds } from '../services/adsManager.js';
import {
  trackEvent,
  trackGameCompleted,
  trackGameStarted,
} from '../services/analytics.js';
import {
  claimColorTileReward,
  isForbiddenRoundError,
  requestColorTileHint,
  startColorTileRound,
  submitColorTileGuess,
} from '../services/api.js';
import { isSoftBlockApiError } from '../services/softBlock.js';
import {
  DIFFICULTIES,
  applyColorPerk,
  bankColorPot,
  claimLocalReward,
  computeColorProximity,
  createColorMechanicsState,
  evaluateColorMatchMechanics,
  generateLocalRound,
  getFriendlyColorName,
  requestLocalHint,
  spendColorEnergy,
  submitLocalGuess,
} from '../services/colorEngine.js';
import {
  createGhostRecorder,
  loadBestGhost,
  recordGhostSample,
  sampleGhostDelta,
  saveGhostIfBest,
} from '../services/gameFeelMechanics.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import { hasSeenOnboarding, markOnboardingSeen } from '../services/onboarding.js';
import { readStudyBreakProfile, recordGameResult } from '../services/studyBreakProfile.js';
import {
  isSoundMuted,
  playBankPotSound,
  playClickSound,
  playComboStepSound,
  playHintSound,
  playLossSound,
  playMissSound,
  playPerfectTimingSound,
  playPowerSpikeSound,
  playWinSound,
  setSoundMuted,
} from '../services/sound.js';
import {
  readLocalVault,
  recordLocalBestStreak,
  spendVaultPowerUp,
} from '../services/rewardsVault.js';

const STREAK_MILESTONES = new Set([3, 5, 10, 20]);

export function getFlowDifficulty(streak = 0) {
  if (streak >= 5) return 'hard';
  if (streak >= 2) return 'medium';
  return 'easy';
}

function resolveRoundDifficulty(mode, streak = 0) {
  if (mode === 'flow') return getFlowDifficulty(streak);
  return DIFFICULTIES[mode] ? mode : 'easy';
}

export function buildClassicShareMoment({
  score = 0,
  streak = 0,
  bestStreak = 0,
  difficulty = 'easy',
  roundDifficulty = '',
  roundsWon = 0,
  roundsCompleted = 0,
  isNewBest = false,
} = {}) {
  const streakToShow = Math.max(streak || 0, bestStreak || 0);
  const accuracy = roundsCompleted > 0 ? Math.round((roundsWon / roundsCompleted) * 100) : 100;
  const effectiveDiffKey = roundDifficulty || difficulty || 'easy';
  const effectiveDifficulty =
    difficulty === 'flow'
      ? 'Flow'
      : DIFFICULTIES[effectiveDiffKey]?.label || 'Easy';
  const isHard = effectiveDiffKey === 'hard';

  let headline = 'Sharp color eye';
  if (isNewBest) {
    headline = 'New Color Tile best';
  } else if (streakToShow >= 7) {
    headline = `${streakToShow} colors in a row`;
  } else if (streakToShow >= 3) {
    headline = `${streakToShow}-round color streak`;
  }

  let highlight = `Scored ${score} pts on ${effectiveDifficulty} (${accuracy}% accuracy)`;
  if (isHard && streakToShow >= 3) {
    highlight = `${streakToShow} colors in a row reading raw 0-255 RGB values`;
  } else if (isHard) {
    highlight = `Matched raw 0-255 RGB values with ${accuracy}% accuracy`;
  } else if (streakToShow >= 3) {
    highlight = `${streakToShow} colors in a row on ${effectiveDifficulty} (${accuracy}% accuracy)`;
  }

  return {
    headline,
    highlight,
    stats: [
      { label: 'Streak', value: streakToShow },
      { label: 'Difficulty', value: effectiveDifficulty },
      { label: 'Accuracy', value: `${accuracy}%` },
    ],
  };
}

function getInitialViewMode() {
  if (typeof window === 'undefined') return '2d';
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  if (reducedMotion || !isWebGLAvailable()) return '2d';
  return '3d';
}

function getInitialFocusMode() {
  return isDirectPlayLocation();
}

function getInitialDifficulty() {
  if (typeof window === 'undefined') return 'easy';
  try {
    const d = new URLSearchParams(window.location.search).get('difficulty');
    return d === 'flow' || DIFFICULTIES[d] ? d : 'easy';
  } catch {
    return 'easy';
  }
}

export function ClassicPage() {
  const auth = useAuth();
  const { isDark } = useTheme();
  const rewarded = useRewardedShowcase();
  const [difficulty, setDifficulty] = useState(getInitialDifficulty);
  const [viewMode, setViewMode] = useState(getInitialViewMode);
  const [focusMode, setFocusMode] = useState(getInitialFocusMode);
  const [sessionStarted, setSessionStarted] = useState(false);
  const [introOpen, setIntroOpen] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [isPausedInFullscreen, setIsPausedInFullscreen] = useState(false);
  const [sessionSummaryOpen, setSessionSummaryOpen] = useState(false);
  const [muted, setMuted] = useState(() => isSoundMuted());
  const [round, setRound] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [eliminatedIds, setEliminatedIds] = useState([]);
  const [revealedMisses, setRevealedMisses] = useState({});
  const [hintUsed, setHintUsed] = useState(false);
  const [doublePointsActive, setDoublePointsActive] = useState(false);
  const [result, setResult] = useState(null);
  const [selectedTileId, setSelectedTileId] = useState(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestScore, setBestScore] = useState(
    () => readStudyBreakProfile()?.bestScores?.['color-tile']?.score || 0
  );
  const [isNewBest, setIsNewBest] = useState(false);
  const [lastSpeedCallout, setLastSpeedCallout] = useState('');
  const [lossWarmthTip, setLossWarmthTip] = useState('');
  const [roundsCompleted, setRoundsCompleted] = useState(0);
  const [roundsWon, setRoundsWon] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [lostStreakBeforeMiss, setLostStreakBeforeMiss] = useState(0);
  const [reviveUsedForRound, setReviveUsedForRound] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');
  const [popupBanner, setPopupBanner] = useState(null);
  const [milestoneToast, setMilestoneToast] = useState('');
  const [burstTick, setBurstTick] = useState(0);
  const [burstVariant, setBurstVariant] = useState('win');
  const [vault, setVault] = useState(() => readLocalVault());
  const { autoNext, toggleAutoNext } = useAutoNext();
  const [autoNextPending, setAutoNextPending] = useState(false);
  const autoNextTimerRef = useRef(null);
  const roundStartedAtRef = useRef(Date.now());
  const pausedAtRef = useRef(null);
  const roundsSinceBreakRef = useRef(0);
  const newBestEmittedInSessionRef = useRef(false);
  const sessionCompletionTrackedRef = useRef(false);
  const userExitedFocusRef = useRef(false);
  const [coachVisible, setCoachVisible] = useState(() => !hasSeenOnboarding());
  const [coachRound, setCoachRound] = useState(1);
  const [mechanics, setMechanics] = useState(() =>
    createColorMechanicsState({ mode: 'classic', bestScore })
  );
  const [perkModalOpen, setPerkModalOpen] = useState(false);
  const [ghostSplit, setGhostSplit] = useState(null);
  const mechanicsRef = useRef(mechanics);
  mechanicsRef.current = mechanics;
  const sessionStartedMsRef = useRef(Date.now());
  const ghostRecorderRef = useRef(createGhostRecorder('color-tile-classic'));
  const bestGhostRef = useRef(loadBestGhost('color-tile-classic'));

  useEffect(() => {
    const onVaultChange = (e) => {
      if (e?.detail) setVault(e.detail);
    };
    const onProfileChange = (e) => {
      const nextBest = e?.detail?.bestScores?.['color-tile']?.score;
      if (typeof nextBest === 'number') {
        setBestScore(nextBest);
      }
    };
    window.addEventListener('ct-vault-change', onVaultChange);
    window.addEventListener('sb-profile-change', onProfileChange);
    return () => {
      window.removeEventListener('ct-vault-change', onVaultChange);
      window.removeEventListener('sb-profile-change', onProfileChange);
    };
  }, []);

  useEffect(() => {
    if (isPausedInFullscreen) {
      pausedAtRef.current = Date.now();
    } else if (pausedAtRef.current) {
      const pausedMs = Math.max(0, Date.now() - pausedAtRef.current);
      roundStartedAtRef.current = Math.min(Date.now(), roundStartedAtRef.current + pausedMs);
      pausedAtRef.current = null;
    }
  }, [isPausedInFullscreen]);

  const difficultyRef = useRef(difficulty);
  difficultyRef.current = difficulty;
  const streakRef = useRef(streak);
  streakRef.current = streak;
  const scoreRef = useRef(score);
  scoreRef.current = score;
  const focusModeRef = useRef(focusMode);
  focusModeRef.current = focusMode;
  const sessionStartedRef = useRef(sessionStarted);
  sessionStartedRef.current = sessionStarted;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;

  useFocusPlayUrlSync(focusMode, setFocusMode, {
    onPopExit: () => {
      userExitedFocusRef.current = true;
      setIsPausedInFullscreen(false);
      if (sessionStartedRef.current) {
        setIsPaused(true);
      }
    },
  });
  const introOpenRef = useRef(introOpen);
  introOpenRef.current = introOpen;
  const isPausedInFullscreenRef = useRef(isPausedInFullscreen);
  isPausedInFullscreenRef.current = isPausedInFullscreen;
  const sessionSummaryOpenRef = useRef(sessionSummaryOpen);
  sessionSummaryOpenRef.current = sessionSummaryOpen;
  const prefetchedRef = useRef(null);

  const prefetchNextRound = useCallback((targetDiff) => {
    prefetchedRef.current = {
      difficulty: targetDiff,
      promise: startColorTileRound({ mode: 'classic', difficulty: targetDiff }).catch(() =>
        generateLocalRound({ mode: 'classic', difficulty: targetDiff })
      ),
    };
  }, []);

  const resetRoundBoardState = useCallback(() => {
    setEliminatedIds([]);
    setRevealedMisses({});
    setHintUsed(false);
    setDoublePointsActive(false);
    setResult(null);
    setSelectedTileId(null);
    setLostStreakBeforeMiss(0);
    setReviveUsedForRound(false);
    setStatusNotice('');
    setLastSpeedCallout('');
    setLossWarmthTip('');
  }, []);

  const startRound = useCallback(
    async (
      nextDifficulty = difficultyRef.current,
      targetStreak = streakRef.current,
      { trackStart = true } = {}
    ) => {
      const effectiveDiff = resolveRoundDifficulty(nextDifficulty, targetStreak);
      const cached = prefetchedRef.current;
      if (cached && cached.difficulty === effectiveDiff) {
        prefetchedRef.current = null;
        const nextRound = await cached.promise;
        resetRoundBoardState();
        roundStartedAtRef.current = Date.now();
        setRound(nextRound);
        setLoading(false);
        if (trackStart) {
          trackEvent('round_started', {
            mode: 'classic',
            difficulty: effectiveDiff,
            source: nextRound.isLocal ? 'local' : 'api',
          });
          trackGameStarted({
            gameId: 'color-tile',
            mode: 'classic',
            difficulty: effectiveDiff,
          });
        }
        return;
      }

      setLoading(true);
      let nextRound;
      try {
        nextRound = await startColorTileRound({ mode: 'classic', difficulty: effectiveDiff });
      } catch (err) {
        if (isSoftBlockApiError(err)) {
          setLoading(false);
          return;
        }
        nextRound = generateLocalRound({ mode: 'classic', difficulty: effectiveDiff });
      }
      resetRoundBoardState();
      roundStartedAtRef.current = Date.now();
      setRound(nextRound);
      setLoading(false);
      if (trackStart) {
        trackEvent('round_started', {
          mode: 'classic',
          difficulty: effectiveDiff,
          source: nextRound.isLocal ? 'local' : 'api',
        });
        trackGameStarted({
          gameId: 'color-tile',
          mode: 'classic',
          difficulty: effectiveDiff,
        });
      }
    },
    [resetRoundBoardState]
  );

  useEffect(() => {
    startRound(difficultyRef.current, 0, { trackStart: false });
  }, [startRound]);

  useEffect(() => {
    prefetchedRef.current = null;
  }, [auth.isAuthenticated]);

  const handleDifficultyChange = useCallback(
    (nextDiff) => {
      if ((nextDiff !== 'flow' && !DIFFICULTIES[nextDiff]) || nextDiff === difficultyRef.current) return;
      playClickSound();
      prefetchedRef.current = null;
      setDifficulty(nextDiff);
      startRound(nextDiff, streakRef.current, { trackStart: sessionStartedRef.current });
    },
    [startRound]
  );

  const handleToggleViewMode = useCallback(() => {
    setViewMode((prev) => {
      const next = prev === '3d' ? '2d' : '3d';
      trackEvent('view_mode_toggled', { mode: 'classic', view_mode: next });
      return next;
    });
  }, []);

  const handleStartFocus = useCallback(() => {
    playClickSound();
    userExitedFocusRef.current = false;
    setIsPaused(false);
    setIsPausedInFullscreen(false);
    setSessionSummaryOpen(false);
    if (sessionStartedRef.current) {
      setIntroOpen(false);
    } else {
      setIntroOpen(true);
    }
    setFocusMode(true);
  }, []);

  const handleBeginClassicFromIntro = useCallback(() => {
    const firstStart = !sessionStartedRef.current;
    setIntroOpen(false);
    setIsPaused(false);
    setIsPausedInFullscreen(false);
    setSessionSummaryOpen(false);
    setSessionStarted(true);
    pausedAtRef.current = null;
    roundStartedAtRef.current = Date.now();
    if (firstStart) {
      sessionCompletionTrackedRef.current = false;
      const activeDiff = round?.difficulty || difficultyRef.current;
      trackEvent('round_started', {
        mode: 'classic',
        difficulty: activeDiff,
        source: round?.isLocal ? 'local' : 'api',
      });
      trackGameStarted({
        gameId: 'color-tile',
        mode: 'classic',
        difficulty: activeDiff,
        restart: false,
      });
    }
  }, [round]);

  const handleExitFocus = useCallback(() => {
    userExitedFocusRef.current = true;
    setIsPausedInFullscreen(false);
    if (sessionStartedRef.current && !sessionSummaryOpenRef.current) {
      setIsPaused(true);
    }
    setFocusMode(false);
  }, []);

  const handleResetAndExit = useCallback(() => {
    playClickSound();
    userExitedFocusRef.current = true;
    prefetchedRef.current = null;
    pausedAtRef.current = null;
    if (autoNextTimerRef.current) {
      window.clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
    setAutoNextPending(false);
    setSessionStarted(false);
    setIntroOpen(true);
    setIsPaused(false);
    setIsPausedInFullscreen(false);
    setSessionSummaryOpen(false);
    setFocusMode(false);
    setScore(0);
    setStreak(0);
    setIsNewBest(false);
    setRoundsCompleted(0);
    setRoundsWon(0);
    setBestStreak(0);
    setMechanics(createColorMechanicsState({ mode: 'classic', bestScore }));
    setGhostSplit(null);
    sessionStartedMsRef.current = Date.now();
    ghostRecorderRef.current = createGhostRecorder('color-tile-classic');
    bestGhostRef.current = loadBestGhost('color-tile-classic');
    newBestEmittedInSessionRef.current = false;
    sessionCompletionTrackedRef.current = false;
    startRound(difficultyRef.current, 0, { trackStart: false });
  }, [bestScore, startRound]);

  const handleRestartClassicInFullscreen = useCallback(() => {
    prefetchedRef.current = null;
    pausedAtRef.current = null;
    if (autoNextTimerRef.current) {
      window.clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
    setAutoNextPending(false);
    setIsPaused(false);
    setIsPausedInFullscreen(false);
    setIntroOpen(false);
    setSessionSummaryOpen(false);
    setSessionStarted(true);
    setScore(0);
    setStreak(0);
    setIsNewBest(false);
    setRoundsCompleted(0);
    setRoundsWon(0);
    setBestStreak(0);
    setMechanics(createColorMechanicsState({ mode: 'classic', bestScore }));
    setGhostSplit(null);
    sessionStartedMsRef.current = Date.now();
    ghostRecorderRef.current = createGhostRecorder('color-tile-classic');
    bestGhostRef.current = loadBestGhost('color-tile-classic');
    newBestEmittedInSessionRef.current = false;
    sessionCompletionTrackedRef.current = false;
    startRound(difficultyRef.current, 0, { trackStart: true });
  }, [bestScore, startRound]);

  const handlePauseEndGame = useCallback(() => {
    if (autoNextTimerRef.current) {
      window.clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
    setAutoNextPending(false);
    pausedAtRef.current = null;
    if (roundsCompleted > 0 || score > 0) {
      setIsPausedInFullscreen(false);
      setSessionSummaryOpen(true);
      if (!sessionCompletionTrackedRef.current) {
        sessionCompletionTrackedRef.current = true;
        trackGameCompleted({
          gameId: 'color-tile',
          mode: 'classic',
          score,
          durationSec: Math.max(1, Math.round((Date.now() - roundStartedAtRef.current) / 1000)),
          moves: roundsCompleted,
          won: roundsWon > 0,
          isNewBest,
          extra: { difficulty, streak: bestStreak },
        });
      }
      return;
    }
    handleResetAndExit();
  }, [bestStreak, difficulty, handleResetAndExit, isNewBest, roundsCompleted, roundsWon, score]);

  const handleToggleFocus = useCallback(() => {
    setFocusMode((prev) => {
      const next = !prev;
      userExitedFocusRef.current = !next;
      if (next) {
        setIsPaused(false);
        setIsPausedInFullscreen(false);
        if (!sessionStartedRef.current) {
          setIntroOpen(true);
        }
      } else {
        setIsPausedInFullscreen(false);
        if (sessionStartedRef.current) {
          setIsPaused(true);
        }
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const onSetDifficulty = (e) => handleDifficultyChange(e?.detail?.difficulty);
    const onToggleFocus = () => handleToggleFocus();
    const onToggleView = () => handleToggleViewMode();
    window.addEventListener('ct-set-difficulty', onSetDifficulty);
    window.addEventListener('ct-toggle-focus', onToggleFocus);
    window.addEventListener('ct-toggle-view-mode', onToggleView);
    return () => {
      window.removeEventListener('ct-set-difficulty', onSetDifficulty);
      window.removeEventListener('ct-toggle-focus', onToggleFocus);
      window.removeEventListener('ct-toggle-view-mode', onToggleView);
    };
  }, [handleDifficultyChange, handleToggleFocus, handleToggleViewMode]);

  const handleNextRound = useCallback(() => {
    if (autoNextTimerRef.current) {
      window.clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
    setAutoNextPending(false);
    if (coachVisible && result) {
      if (coachRound >= 2) {
        markOnboardingSeen();
        trackEvent('onboarding_completed', { source: 'live_coach' });
        setCoachVisible(false);
      } else {
        setCoachRound(2);
      }
    }
    startRound(difficultyRef.current, streakRef.current);
  }, [coachVisible, coachRound, result, startRound]);

  useEffect(() => {
    if (
      !autoNext ||
      !result?.correct ||
      coachVisible ||
      loading ||
      !focusMode ||
      isPaused ||
      isPausedInFullscreen ||
      introOpen ||
      sessionSummaryOpen
    ) {
      if (autoNextTimerRef.current) {
        window.clearTimeout(autoNextTimerRef.current);
        autoNextTimerRef.current = null;
      }
      setAutoNextPending(false);
      return undefined;
    }

    setAutoNextPending(true);
    autoNextTimerRef.current = window.setTimeout(() => {
      autoNextTimerRef.current = null;
      setAutoNextPending(false);
      if (typeof document !== 'undefined' && document.querySelector('[role="dialog"], dialog[open]')) {
        return;
      }
      handleNextRound();
    }, 950);

    return () => {
      if (autoNextTimerRef.current) {
        window.clearTimeout(autoNextTimerRef.current);
        autoNextTimerRef.current = null;
      }
      setAutoNextPending(false);
    };
  }, [
    autoNext,
    result,
    coachVisible,
    loading,
    focusMode,
    isPaused,
    isPausedInFullscreen,
    introOpen,
    sessionSummaryOpen,
    handleNextRound,
  ]);

  const swipeNextHandlers = useSwipeNextRound({
    enabled: Boolean(result) && !introOpen && !isPausedInFullscreen && !sessionSummaryOpen,
    onNextRound: handleNextRound,
    mode: 'classic',
  });

  const handleCoachSkip = () => {
    markOnboardingSeen();
    trackEvent('onboarding_skipped', { step_index: coachRound, source: 'live_coach' });
    setCoachVisible(false);
  };

  const handleCoachDone = () => {
    markOnboardingSeen();
    trackEvent('onboarding_completed', { source: 'live_coach' });
    setCoachVisible(false);
  };

  const { pressedTileId, triggerTilePress } = useTilePress();

  const handleSelectTile = useCallback(
    async (tileId) => {
      if (
        !focusModeRef.current ||
        isPausedRef.current ||
        isPausedInFullscreenRef.current ||
        introOpenRef.current ||
        sessionSummaryOpenRef.current
      ) {
        return;
      }
      if (!round || result || submitting || loading) return;
      if (eliminatedIds.includes(tileId) || revealedMisses[tileId]) return;

      const tileIdx = (round.tiles || []).findIndex((t) => t.id === tileId);
      setSessionStarted(true);
      setSubmitting(true);
      setSelectedTileId(tileId);
      triggerTilePress(tileId, Math.max(0, tileIdx));
      try {
        const res = round.isLocal
          ? submitLocalGuess(round.roundId, tileId, { streak })
          : await submitColorTileGuess(round.roundId, { tileId });

        if (!res.gameOver) {
          playMissSound();
          setEliminatedIds((prev) => [...prev, tileId]);
          if (res.guessedTile) {
            setRevealedMisses((prev) => ({ ...prev, [tileId]: res.guessedTile }));
          }
          setStatusNotice(`Close — ${res.attemptsRemaining} attempt left.`);
          return;
        }

        setResult(res);
        if (typeof document !== 'undefined' && document.activeElement?.tagName === 'BUTTON') {
          document.activeElement.blur();
        }
        const nextCount = roundsCompleted + 1;
        setRoundsCompleted(nextCount);
        roundsSinceBreakRef.current += 1;

        window.dispatchEvent(new CustomEvent('ct-round-completed', { detail: { mode: 'classic' } }));

      if (res.correct) {
          const nextStreak = res.streak ?? streak + 1;
          const elapsedMs = Math.max(0, Date.now() - roundStartedAtRef.current);
          const mechEval = evaluateColorMatchMechanics(mechanicsRef.current, {
            correct: true,
            elapsedMs,
            difficulty: round.difficulty,
            streak: nextStreak,
            volatile: Boolean(mechanicsRef.current?.volatileActive),
            scoreAfter: scoreRef.current + (res.pointsAwarded || 0),
            bestScore,
          });
          setMechanics(mechEval.state);
          const extraFromActiveModifiers =
            mechanicsRef.current?.volatileActive ||
            mechanicsRef.current?.powerSpike?.active ||
            (mechanicsRef.current?.synergy?.multiplier || 1) > 1
              ? mechEval.bonusPoints || 0
              : 0;
          const pts = (res.pointsAwarded || 0) + extraFromActiveModifiers;
          const speedTag =
            elapsedMs < 2500
              ? 'Blazing'
              : elapsedMs < 4500
                ? 'Snap'
                : '';
          const speedCallout = speedTag ? `${speedTag} +${pts}` : '';
          setLastSpeedCallout(speedCallout);

          playWinSound(nextStreak);
          if (mechEval.timing?.tier === 'perfect') {
            playPerfectTimingSound();
          } else if ((mechEval.state.combo?.pitchStep || 0) >= 2) {
            playComboStepSound(mechEval.state.combo.pitchStep);
          }
          recordLocalBestStreak(nextStreak);
          const nextScore = scoreRef.current + pts;
          setScore(nextScore);
          const elapsedSessionSec = Math.max(0.25, (Date.now() - sessionStartedMsRef.current) / 1000);
          recordGhostSample(ghostRecorderRef.current, elapsedSessionSec, nextScore);
          if (bestGhostRef.current) {
            const split = sampleGhostDelta(bestGhostRef.current, elapsedSessionSec, nextScore, {
              unit: 'pts',
            });
            if (split?.hasGhost) setGhostSplit(split);
          }
          saveGhostIfBest(ghostRecorderRef.current, nextScore);
          bestGhostRef.current = loadBestGhost('color-tile-classic');
          setStreak(nextStreak);
          setRoundsWon((prev) => prev + 1);
          setBestStreak((prev) => Math.max(prev, nextStreak));
          const profileRes = recordGameResult({
            gameId: 'color-tile',
            score: nextScore,
            label: `${nextScore} pts`,
            xpEarned: 12,
          });
          setBestScore(
            profileRes?.profile?.bestScores?.['color-tile']?.score ?? Math.max(bestScore, nextScore)
          );
          if (profileRes?.isNewBest) {
            setIsNewBest(true);
          }

          prefetchNextRound(resolveRoundDifficulty(difficultyRef.current, nextStreak));
          setPopupBanner({
            id: Date.now(),
            variant: 'win',
            text: `${speedTag ? `${speedTag} ` : ''}+${pts} pts${nextStreak > 1 ? ` · STREAK x${nextStreak}` : ''}`,
          });
          window.setTimeout(() => {
            if (typeof window !== 'undefined') setPopupBanner(null);
          }, 1100);

          if (STREAK_MILESTONES.has(nextStreak)) {
            setMilestoneToast(`Milestone: ${nextStreak}-round win streak`);
            trackEvent('streak_milestone', { streak: nextStreak, mode: 'classic' });
            window.setTimeout(() => {
              if (typeof window !== 'undefined') setMilestoneToast('');
            }, 2600);
            setBurstVariant('milestone');
            setBurstTick((t) => t + 1);
          } else if (profileRes?.isNewBest) {
            setBurstVariant('win');
            setBurstTick((t) => t + 1);
          }

          const shouldEmitHighScore = Boolean(
            profileRes?.isNewBest && !newBestEmittedInSessionRef.current
          );
          if (shouldEmitHighScore) {
            newBestEmittedInSessionRef.current = true;
          }
          trackEvent('round_won', {
            mode: 'classic',
            difficulty: round.difficulty,
            attempts_used: res.attemptsUsed,
            points_awarded: res.pointsAwarded,
          });
          sessionCompletionTrackedRef.current = true;
          trackGameCompleted({
            gameId: 'color-tile',
            mode: 'classic',
            score: nextScore,
            durationSec: Math.max(1, Math.round(elapsedMs / 1000)),
            moves: res.attemptsUsed || 1,
            won: true,
            isNewBest: shouldEmitHighScore,
            extra: { difficulty: round.difficulty, streak: nextStreak },
          });
        } else {
          playLossSound();
          const mechLoss = evaluateColorMatchMechanics(mechanicsRef.current, {
            correct: false,
            scoreAfter: scoreRef.current,
            bestScore,
          });
          setMechanics(mechLoss.state);
          const shieldSaved =
            mechLoss.shieldConsumed ||
            (streak > 0 &&
              (vault.shields || 0) > 0 &&
              !reviveUsedForRound &&
              spendVaultPowerUp('shield'));
          if (res.guessedTile) {
            setRevealedMisses((prev) => ({ ...prev, [tileId]: res.guessedTile }));
          }
          const guessedRgb = res.guessedTile?.rgb || round.tiles?.find((t) => t.id === tileId)?.rgb;
          const proximity =
            guessedRgb && res.revealedAnswer?.rgb
              ? computeColorProximity(guessedRgb, res.revealedAnswer.rgb)
              : null;
          const warmthTip = proximity?.tip || '';
          setLossWarmthTip(warmthTip);

          const nextStreakAfterLoss = shieldSaved ? streak : res.streak ?? 0;
          if (shieldSaved) {
            setStreak(streak);
            setLostStreakBeforeMiss(0);
            setReviveUsedForRound(true);
            setStatusNotice(
              `Streak Shield activated. Streak (${streak}) preserved.${warmthTip ? ` · ${warmthTip}` : ''}`
            );
            trackEvent('powerup_used', { type: 'shield', mode: 'classic', preserved_streak: streak });
          } else {
            setLostStreakBeforeMiss(streak);
            setStreak(nextStreakAfterLoss);
            if (warmthTip) {
              setStatusNotice(warmthTip);
            }
          }

          prefetchNextRound(resolveRoundDifficulty(difficultyRef.current, nextStreakAfterLoss));

          if (!shieldSaved && roundsSinceBreakRef.current >= 8) {
            roundsSinceBreakRef.current = 0;
            requestInterRunBreak();
          }

          setPopupBanner({
            id: Date.now(),
            variant: 'loss',
            text: shieldSaved ? 'Shield saved streak' : streak > 0 ? 'Missed — streak broken' : 'Missed',
          });
          window.setTimeout(() => setPopupBanner(null), 1100);
          trackEvent('round_lost', {
            mode: 'classic',
            difficulty: round.difficulty,
            attempts_used: res.attemptsUsed,
          });
          sessionCompletionTrackedRef.current = true;
          trackGameCompleted({
            gameId: 'color-tile',
            mode: 'classic',
            score: scoreRef.current,
            durationSec: Math.max(1, Math.round((Date.now() - roundStartedAtRef.current) / 1000)),
            moves: res.attemptsUsed || 1,
            won: false,
            isNewBest: false,
            extra: { difficulty: round.difficulty },
          });
        }
        unlockActionAds({ trigger: 'round_completed' });
      } catch (err) {
        if (isSoftBlockApiError(err)) {
          setStatusNotice(err.message);
        } else if (isForbiddenRoundError(err)) {
          prefetchedRef.current = null;
          await startRound(difficultyRef.current, streakRef.current);
          setStatusNotice('Session refreshed — starting a fresh round.');
        } else {
          setStatusNotice(err?.message || 'Unable to submit guess');
        }
      } finally {
        setSubmitting(false);
      }
    },
    [
      round,
      result,
      submitting,
      loading,
      eliminatedIds,
      revealedMisses,
      streak,
      bestScore,
      roundsCompleted,
      vault.shields,
      reviveUsedForRound,
      prefetchNextRound,
      startRound,
      triggerTilePress,
    ]
  );

  const handleHint = useCallback(
    async (source = 'free') => {
      if (!round || result || hintUsed || submitting) return;
      setSubmitting(true);
      try {
        let effectiveSource = source;
        if (source === 'vault') {
          if (!spendVaultPowerUp('hint')) {
            setSubmitting(false);
            return;
          }
          effectiveSource = 'vault_hint';
          trackEvent('powerup_used', { type: 'hint', mode: 'classic' });
        } else if (source === 'rewarded_video') {
          const adStartedAt = Date.now();
          const adRes = await rewarded.runRewardedVideo({ placement: 'rewarded_hint', streak });
          const adBreakMs = Math.max(0, Date.now() - adStartedAt);
          roundStartedAtRef.current = Math.min(Date.now(), roundStartedAtRef.current + adBreakMs);
          if (!adRes.granted) {
            setSubmitting(false);
            return;
          }
        }
        const hintRes = round.isLocal
          ? requestLocalHint(round.roundId, { source: effectiveSource })
          : await requestColorTileHint(round.roundId, { source: effectiveSource });

        playHintSound();
        setHintUsed(true);
        if (Array.isArray(hintRes.eliminatedTileIds) && hintRes.eliminatedTileIds.length > 0) {
          setEliminatedIds((prev) => Array.from(new Set([...prev, ...hintRes.eliminatedTileIds])));
        }
        if (hintRes.revealedChannel) {
          setRound((prev) =>
            prev
              ? {
                  ...prev,
                  clue: {
                    ...prev.clue,
                    channels: prev.clue.channels.map((c) =>
                      c.channel === hintRes.revealedChannel.channel
                        ? { ...c, showPercentage: true, percentage: hintRes.revealedChannel.percentage }
                        : c
                    ),
                  },
                }
              : prev
          );
        }
        trackEvent('hint_used', { mode: 'classic', difficulty: round.difficulty, source });
      } catch (err) {
        if (isSoftBlockApiError(err)) {
          setStatusNotice(err.message);
        } else if (isForbiddenRoundError(err)) {
          prefetchedRef.current = null;
          await startRound(difficultyRef.current);
          setStatusNotice('Session refreshed — starting a fresh round.');
        } else {
          setStatusNotice(err?.message || 'Hint unavailable');
        }
      } finally {
        setSubmitting(false);
      }
    },
    [round, result, hintUsed, submitting, rewarded, streak, startRound]
  );

  const handleUseVaultBooster = async () => {
    if (!round || result || doublePointsActive || submitting) return;
    if (!spendVaultPowerUp('booster')) return;
    setSubmitting(true);
    try {
      if (round.isLocal) {
        claimLocalReward(round.roundId, { rewardType: 'double_points' });
      } else {
        await claimColorTileReward(round.roundId, {
          rewardType: 'double_points',
          provider: 'vault',
        });
      }
      setDoublePointsActive(true);
      setStatusNotice('Vault 2x Surge active for this round.');
      trackEvent('powerup_used', { type: 'booster', mode: 'classic' });
    } catch (err) {
      setStatusNotice(err?.message || 'Unable to activate 2x Surge');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRewardedDoublePoints = async () => {
    if (!round || result || doublePointsActive || submitting) return;
    setSubmitting(true);
    try {
      const adStartedAt = Date.now();
      const adRes = await rewarded.runRewardedVideo({ placement: 'double_points', streak });
      const adBreakMs = Math.max(0, Date.now() - adStartedAt);
      roundStartedAtRef.current = Math.min(Date.now(), roundStartedAtRef.current + adBreakMs);
      if (!adRes.granted) return;
      if (round.isLocal) {
        claimLocalReward(round.roundId, { rewardType: 'double_points' });
      } else {
        await claimColorTileReward(round.roundId, {
          rewardType: 'double_points',
          provider: adRes.provider,
        });
      }
      setDoublePointsActive(true);
      setStatusNotice('2x Points active for this round.');
    } catch (err) {
      if (isForbiddenRoundError(err)) {
        prefetchedRef.current = null;
        await startRound(difficultyRef.current);
        setStatusNotice('Session refreshed — starting a fresh round.');
      } else {
        setStatusNotice(err?.message || 'Unable to activate 2x points');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRewardedRevive = async () => {
    const streakToRestore = Math.max(streak, lostStreakBeforeMiss);
    if (!result || result.correct || reviveUsedForRound || streakToRestore < 1) return;
    const adRes = await rewarded.runRewardedVideo({
      placement: 'streak_revive',
      streak: streakToRestore,
    });
    if (adRes.granted) {
      if (!round?.isLocal && round?.roundId) {
        await claimColorTileReward(round.roundId, {
          rewardType: 'streak_revive',
          provider: adRes.provider,
        }).catch(() => {});
      }
      setReviveUsedForRound(true);
      setStreak(streakToRestore);
      setLostStreakBeforeMiss(0);
      prefetchNextRound(resolveRoundDifficulty(difficultyRef.current, streakToRestore));
      setStatusNotice(`Streak (${streakToRestore}) revived! Play the next round to keep climbing.`);
    }
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('[role="dialog"], dialog[open]')) return;

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        handleToggleFocus();
        return;
      }

      if (
        !focusModeRef.current ||
        isPausedRef.current ||
        isPausedInFullscreenRef.current ||
        introOpenRef.current ||
        sessionSummaryOpenRef.current
      ) {
        return;
      }

      if (e.key >= '1' && e.key <= '6') {
        if (e.repeat) return;
        const idx = Number(e.key) - 1;
        const tile = round?.tiles?.[idx];
        if (tile) {
          e.preventDefault();
          handleSelectTile(tile.id);
        }
      } else if (e.key === 'h' || e.key === 'H') {
        handleHint('free');
      } else if ((e.key === 'n' || e.key === 'N') && result) {
        e.preventDefault();
        handleNextRound();
      } else if ((e.key === 'Enter' || e.key === ' ') && result) {
        const isEnabledInteractive = (tag === 'BUTTON' && !e.target?.disabled) || tag === 'A';
        if (isEnabledInteractive) return;
        e.preventDefault();
        handleNextRound();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [round, result, handleSelectTile, handleHint, handleNextRound, handleToggleFocus]);

  const handleBankPot = useCallback(() => {
    const { state: nextMech, banked } = bankColorPot(mechanicsRef.current);
    if (banked <= 0) return;
    playBankPotSound();
    setMechanics(nextMech);
    setScore((prev) => prev + banked);
    setStatusNotice(`Banked streak pot (+${banked} pts)`);
  }, []);

  const handleSpendEnergy = useCallback((mode) => {
    const res = spendColorEnergy(mechanicsRef.current, mode);
    if (!res.spent) return;
    setMechanics(res.state);
    if (mode === 'overdrive') {
      playPowerSpikeSound();
      setStatusNotice('Overdrive Surge active — 2x bonus points');
    } else {
      playClickSound();
      setStatusNotice('Energy Shield armed — protects your next miss');
    }
  }, []);

  const handleSelectPerk = useCallback((perk) => {
    const nextMech = applyColorPerk(mechanicsRef.current, perk);
    playPerfectTimingSound();
    setMechanics(nextMech);
    setPerkModalOpen(false);
    setStatusNotice(`Upgrade active: ${perk.name}`);
  }, []);

  const handleToggleVolatile = useCallback(() => {
    playClickSound();
    setMechanics((prev) => ({
      ...prev,
      volatileActive: !prev.volatileActive,
    }));
  }, []);

  const multiplier = Math.min(2.0, 1 + Math.max(0, streak) * 0.1).toFixed(1);
  const attemptsUsed = Object.keys(revealedMisses).length;
  const outcome = result
    ? result.correct
      ? 'win'
      : 'loss'
    : attemptsUsed > 0
      ? 'miss'
      : 'idle';

  const totalVaultItems = (vault.hints || 0) + (vault.shields || 0) + (vault.boosters || 0);
  const studioToolsControls = (
    <div className="w-full space-y-2 text-left">
      <div
        role="group"
        aria-label="Difficulty"
        className="grid grid-cols-4 gap-1.5 rounded-2xl border border-paper-border dark:border-[#333333] bg-white/90 dark:bg-[#202020]/90 p-1"
      >
        {[
          { key: 'easy', label: 'Easy' },
          { key: 'medium', label: 'Medium' },
          { key: 'hard', label: 'Hard' },
          { key: 'flow', label: 'Flow' },
        ].map((d) => {
          const active = difficulty === d.key;
          return (
            <button
              key={d.key}
              type="button"
              data-testid={`classic-diff-${d.key}`}
              aria-pressed={active}
              onClick={() => handleDifficultyChange(d.key)}
              className={`min-h-[36px] rounded-xl px-2 py-1 text-xs font-bold transition-colors ${
                active
                  ? 'bg-paper-ink text-paper-card dark:bg-[#F7F9FF] dark:text-[#161616] shadow-sm'
                  : 'text-paper-muted hover:text-paper-ink dark:text-[#A8B3CE] dark:hover:text-[#F7F9FF]'
              }`}
            >
              {d.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          data-testid="classic-view-toggle"
          onClick={() => {
            playClickSound();
            handleToggleViewMode();
          }}
          className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border border-paper-border dark:border-[#333333] bg-white/90 dark:bg-[#202020]/90 px-2.5 py-1.5 text-xs font-semibold text-paper-ink dark:text-[#F7F9FF] transition-colors hover:border-paper-ink/40"
        >
          {viewMode === '3d' ? (
            <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{viewMode === '3d' ? '2D Lite' : '3D Studio'}</span>
        </button>

        <button
          type="button"
          data-testid="focus-auto-next-toggle"
          aria-pressed={autoNext}
          onClick={() => {
            playClickSound();
            toggleAutoNext();
          }}
          className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            autoNext
              ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
              : 'border-paper-border dark:border-[#333333] bg-white/90 dark:bg-[#202020]/90 text-paper-muted dark:text-[#A8B3CE]'
          }`}
        >
          <span>Auto-Next</span>
          <span className="font-mono text-[11px] font-bold">{autoNext ? 'On' : 'Off'}</span>
        </button>

        <button
          type="button"
          data-testid="focus-guide-btn"
          onClick={() => {
            playClickSound();
            setIsPausedInFullscreen(false);
            window.dispatchEvent(new CustomEvent('ct-open-onboarding'));
          }}
          className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border border-paper-border dark:border-[#333333] bg-white/90 dark:bg-[#202020]/90 px-2.5 py-1.5 text-xs font-semibold text-paper-ink dark:text-[#F7F9FF] transition-colors hover:border-paper-ink/40"
        >
          <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Guide</span>
        </button>

        <button
          type="button"
          data-testid="focus-vault-btn"
          onClick={() => {
            playClickSound();
            setIsPausedInFullscreen(false);
            window.dispatchEvent(new CustomEvent('ct-open-vault'));
          }}
          className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border border-amber-500/45 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 transition-colors hover:bg-amber-500/20"
        >
          <Gift className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Vault</span>
          <span className="font-mono text-[11px] font-bold tabular-nums">{totalVaultItems}</span>
        </button>
      </div>
    </div>
  );

  const renderStageContent = (isFocus) => (
    <div
      className={
        isFocus
          ? 'relative flex flex-1 flex-col min-h-full gap-3 sb-play-surface touch-none overscroll-none'
          : 'relative space-y-4 sb-play-surface touch-none overscroll-none'
      }
    >
      <CelebrationBurst trigger={burstTick} variant={burstVariant} />
      {isFocus && !introOpen && !sessionSummaryOpen && (
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <MechanicsHudStrip
            variant="adaptive"
            combo={mechanics.combo}
            pot={mechanics.pot}
            onBankPot={handleBankPot}
            energy={mechanics.energy}
            onSpendEnergy={handleSpendEnergy}
            ghostSplit={ghostSplit}
            powerSpike={mechanics.powerSpike}
            pacing={mechanics.pacing}
          />
          {mechanics.pendingPerkChoices && !perkModalOpen && (
            <button
              type="button"
              data-testid="classic-open-upgrade-btn"
              onClick={() => {
                playClickSound();
                setPerkModalOpen(true);
              }}
              className="rounded-full border border-[#FFC943] bg-[#FFC943]/20 px-2.5 py-1 text-[11px] font-semibold text-[#975A16] dark:text-[#FFE066] transition-colors"
            >
              Pick Upgrade (3)
            </button>
          )}
          {!result && (
            <button
              type="button"
              data-testid="classic-volatile-btn"
              onClick={handleToggleVolatile}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                mechanics.volatileActive
                  ? 'border-[#F97316] bg-[#F97316]/20 text-[#C2410C] dark:text-[#FDBA74]'
                  : 'border-paper-border dark:border-[#333333] bg-white/80 dark:bg-[#202020]/80 text-paper-muted dark:text-[#A8B3CE]'
              }`}
            >
              {mechanics.volatileActive ? 'Volatile 3x Armed' : 'Risk 3x Swatch'}
            </button>
          )}
        </div>
      )}
      {isFocus && statusNotice && (
        <div
          role="status"
          className="relative z-20 rounded-xl border border-amber-500/35 bg-amber-500/15 backdrop-blur-md sm:backdrop-blur-none px-3 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-300"
        >
          {statusNotice}
        </div>
      )}
      {popupBanner && (
        <div
          key={popupBanner.id}
          data-testid="score-popup"
          className={`${
            popupBanner.variant === 'loss'
              ? 'ct-drop-down bg-pigment-red'
              : 'ct-float-pop bg-emerald-600'
          } pointer-events-none absolute right-4 top-2 z-20 rounded-full px-3 py-1 font-mono text-xs font-semibold text-white shadow-lg`}
        >
          {popupBanner.text}
        </div>
      )}

      {milestoneToast && (
        <div
          role="status"
          data-testid="streak-milestone-toast"
          className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300"
        >
          {milestoneToast}
        </div>
      )}

      {viewMode === '3d' ? (
        <StudioCanvas3D
          round={round}
          isDark={isDark}
          eliminatedIds={eliminatedIds}
          revealedMisses={revealedMisses}
          winnerTileId={result?.revealedAnswer?.tileId || null}
          outcome={outcome}
          selectedTileId={selectedTileId}
          pressedTileId={pressedTileId}
          streak={streak}
          disabled={
            loading ||
            submitting ||
            Boolean(result) ||
            introOpen ||
            isPausedInFullscreen ||
            sessionSummaryOpen
          }
          focusMode={isFocus}
          onSelectTile={handleSelectTile}
          onFallback2D={() => setViewMode('2d')}
        />
      ) : (
        <Board2DLite
          round={round}
          eliminatedIds={eliminatedIds}
          revealedMisses={revealedMisses}
          winnerTileId={result?.revealedAnswer?.tileId || null}
          outcome={outcome}
          selectedTileId={selectedTileId}
          pressedTileId={pressedTileId}
          streak={streak}
          disabled={
            loading ||
            submitting ||
            Boolean(result) ||
            introOpen ||
            isPausedInFullscreen ||
            sessionSummaryOpen
          }
          focusMode={isFocus}
          onSelectTile={handleSelectTile}
        />
      )}
    </div>
  );

  const renderActionFooter = () => (
    <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
      {!result && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={hintUsed || submitting}
            onClick={() => handleHint('free')}
            data-testid="hint-btn"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3.5 py-2 text-xs font-bold text-paper-ink dark:text-graphite-ink shadow-sm disabled:opacity-45 disabled:cursor-not-allowed hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#E5A91A] dark:text-[#FFC943]" aria-hidden="true" />
            <span>{hintUsed ? '50/50 Used' : '50/50 Hint'}</span>
          </button>

          {!hintUsed && (vault.hints || 0) > 0 && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleHint('vault')}
              data-testid="use-vault-hint-btn"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-emerald-500/45 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 shadow-sm hover:bg-emerald-500/20 transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Vault Hint ({vault.hints})</span>
            </button>
          )}

          {!hintUsed && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleHint('rewarded_video')}
              data-testid="rewarded-hint-btn"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-amber-500/45 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-800 dark:text-amber-300 shadow-sm hover:bg-amber-500/20 transition-colors"
            >
              <Film className="h-3.5 w-3.5" aria-hidden="true" />
              <span>0%-Penalty Hint</span>
            </button>
          )}

          {!doublePointsActive && (vault.boosters || 0) > 0 && (
            <button
              type="button"
              disabled={submitting}
              onClick={handleUseVaultBooster}
              data-testid="use-vault-2x-btn"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-sky-500/45 bg-sky-500/15 px-3.5 py-2 text-xs font-bold text-sky-700 dark:text-sky-300 shadow-sm hover:bg-sky-500/20 transition-colors"
            >
              <Zap className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Vault 2x ({vault.boosters})</span>
            </button>
          )}

          {!doublePointsActive && (
            <button
              type="button"
              disabled={submitting}
              onClick={handleRewardedDoublePoints}
              data-testid="rewarded-2x-btn"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-sky-500/40 bg-sky-500/10 px-3.5 py-2 text-xs font-bold text-sky-700 dark:text-sky-300 shadow-sm hover:bg-sky-500/15 transition-colors"
            >
              <Zap className="h-3.5 w-3.5" aria-hidden="true" />
              <span>2x Points</span>
            </button>
          )}

          {doublePointsActive && (
            <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/45 bg-sky-500/15 px-3 py-1 font-mono text-xs font-bold text-sky-700 dark:text-sky-300">
              <Zap className="h-3 w-3 fill-current" aria-hidden="true" />
              <span>2x Active</span>
            </span>
          )}
        </div>
      )}

      {result ? (
        <div className="w-full flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div
              data-testid="round-result-banner"
              className={`inline-flex items-center gap-2.5 rounded-full border px-3.5 py-1.5 text-xs font-bold shadow-sm ${
                result.correct
                  ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                  : 'border-pigment-red/40 bg-pigment-red/15 text-pigment-red'
              }`}
            >
              {result.revealedAnswer?.rgb && (
                <span
                  className="h-4 w-4 rounded-full border border-black/20 ring-2 ring-white/75 dark:ring-black/35 shrink-0"
                  style={{
                    backgroundColor: `rgb(${result.revealedAnswer.rgb.r}, ${result.revealedAnswer.rgb.g}, ${result.revealedAnswer.rgb.b})`,
                  }}
                  aria-hidden="true"
                />
              )}
              <span>
                {result.correct
                  ? `Spot on — ${getFriendlyColorName(result.revealedAnswer?.rgb)} (+${result.pointsAwarded} pts)`
                  : `Missed — target was ${getFriendlyColorName(result.revealedAnswer?.rgb)}${lossWarmthTip ? ` · ${lossWarmthTip}` : ''}`}
              </span>
            </div>

            {lastSpeedCallout && result.correct && (
              <span
                data-testid="speed-callout"
                className="rounded-full border border-[#E5A91A]/55 bg-[#FFF6D6] dark:bg-[#2A2416] px-3 py-1 font-mono text-[11px] font-bold text-[#975A16] dark:text-[#FFE066]"
              >
                {lastSpeedCallout}
              </span>
            )}

            {autoNextPending && (
              <span
                data-testid="auto-next-indicator"
                className="inline-flex flex-col gap-1 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
              >
                <span>Auto-next…</span>
                <span className="h-1 w-14 overflow-hidden rounded-full bg-emerald-500/20" aria-hidden="true">
                  <span className="sb-autonext-bar block h-full w-full rounded-full bg-emerald-500" />
                </span>
              </span>
            )}
          </div>

          <div className="flex w-full sm:w-auto flex-wrap items-center gap-2 sm:gap-2.5">
            {!result.correct && Math.max(streak, lostStreakBeforeMiss) >= 1 && !reviveUsedForRound && (
              <button
                type="button"
                onClick={handleRewardedRevive}
                data-testid="rewarded-revive-btn"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-amber-500/45 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-500/20 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Revive Streak ({Math.max(streak, lostStreakBeforeMiss)})</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleNextRound}
              data-testid="next-round-btn"
              className="gh-btn-primary min-h-[44px] w-full sm:w-auto px-5 py-2 text-xs sm:text-sm"
            >
              <span>Next Round</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            {(isNewBest || streak >= 3) &&
              (() => {
                const classicMoment = buildClassicShareMoment({
                  score,
                  streak,
                  bestStreak,
                  difficulty,
                  roundDifficulty: round?.difficulty,
                  roundsWon,
                  roundsCompleted,
                  isNewBest,
                });
                return (
                  <ShareScoreButton
                    gameId="color-tile"
                    score={score}
                    unit="points"
                    isNewBest={isNewBest}
                    emphasize={isNewBest || streak >= 5}
                    headline={classicMoment.headline}
                    highlight={classicMoment.highlight}
                    stats={classicMoment.stats}
                    playerName={auth?.user?.displayName || auth?.user?.name || ''}
                    testId="classic-share-btn"
                  />
                );
              })()}

            <span
              data-testid="mobile-swipe-next-hint"
              className="sm:hidden w-full text-center text-[11px] font-medium text-paper-muted dark:text-graphite-muted"
            >
              Swipe ← or ↑ for next round
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );

  const summaryMoment = buildClassicShareMoment({
    score,
    streak,
    bestStreak,
    difficulty,
    roundDifficulty: round?.difficulty,
    roundsWon,
    roundsCompleted,
    isNewBest,
  });

  return (
    <AppShell
      routeKey="classic"
      contentGroup="color_tile_classic"
      gameId="color-tile"
      auth={auth}
      suppressShellRailAds={focusMode}
      localSessionStats={{ score, streak }}
    >
      <div
        data-testid="game-page-layout"
        className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] lg:items-start"
      >
        {/* Stage */}
        {!round && !focusMode ? (
          <div className="min-w-0 lg:col-start-1 lg:row-start-1">
            <StudioStageSkeleton />
          </div>
        ) : !focusMode ? (
          <section
            {...swipeNextHandlers}
            data-testid="classic-stage-card"
            className={`gh-card relative min-w-0 p-4 sm:p-6 space-y-4 lg:col-start-1 lg:row-start-1 ${
              streak >= 3 ? 'sb-fever-glow' : ''
            }`}
          >
            <GamePageHeader
              gameId="color-tile"
              icon={Palette}
              iconClassName="bg-rose-500/15 text-rose-600 dark:text-rose-400"
              title="Color Tile Studio"
              description="Read the Red, Green, and Blue pigment levels and pick the tile that matches the target color."
            />

            <div className="relative">
              <div aria-hidden="true" className="pointer-events-none select-none opacity-45 space-y-3">
                {renderStageContent(false)}
              </div>
              <FocusInlineGate
                gameId="color-tile"
                paused={isPaused}
                title="Color Tile Studio"
                onStart={handleStartFocus}
                onResume={handleStartFocus}
                onEndGame={handleResetAndExit}
              />
            </div>
          </section>
        ) : null}

        {/* Per-Game Leaderboard & How to Play Guide */}
        {!focusMode && (
          <div className="min-w-0 space-y-4 lg:col-start-2 lg:row-start-1 lg:row-span-2">
            <GameLeaderboard gameId="color-tile" gameName="Color Tile" auth={auth} localBest={bestScore} />
          </div>
        )}
        {!focusMode && (
          <div className="min-w-0 lg:col-start-1 lg:row-start-2">
            <HowToPlayCard
              storageKey="color-tile"
              goal="Read the Red, Green, and Blue channel levels and pick the tile that matches the blended target color."
              controls={[
                { label: 'Pick a tile', value: 'Click, tap, or press keys 1–6' },
                { label: '50/50 hint', value: 'Tap 50/50 Hint or use a 0%-Penalty Hint' },
                { label: 'Next round', value: 'Auto-advances on win, or tap Next Round' },
                {
                  label: 'Difficulty & studio tools',
                  value: 'Switch Easy, Medium, Hard, Flow, 2D/3D, Auto-Next, Guide, and Vault from Start or Pause',
                },
              ]}
              tips={[
                'Stronger Red, Green, or Blue bars mean higher pigment in that channel.',
                'Switch to Flow mode to let difficulty ramp smoothly as your streak grows.',
                'Misses show how close your pick was and which channel needed more or less.',
              ]}
            />
          </div>
        )}
      </div>

      <FocusArenaOverlay
        open={focusMode && (Boolean(round) || introOpen || sessionSummaryOpen)}
        chromeless={true}
        activeMode="classic"
        difficulty={difficulty}
        onDifficultyChange={handleDifficultyChange}
        score={score}
        streak={streak}
        multiplier={multiplier}
        isNewBest={isNewBest}
        autoNext={autoNext}
        onToggleAutoNext={toggleAutoNext}
        viewMode={viewMode}
        onToggleViewMode={handleToggleViewMode}
        muted={muted}
        onToggleMute={() => {
          const next = !muted;
          setSoundMuted(next);
          setMuted(next);
        }}
        hintUsed={hintUsed}
        canHint={!result}
        onHint={() => handleHint('free')}
        onPause={() => {
          if (introOpen || sessionSummaryOpen) {
            handleResetAndExit();
            return;
          }
          setIsPausedInFullscreen(true);
        }}
        onEndGame={handleResetAndExit}
        onExit={handleExitFocus}
        hudOverlay={
          !introOpen && !sessionSummaryOpen ? (
            <ArcadeGameplayHud
              testId="classic-playing-hud"
              dimmed={isPausedInFullscreen}
              surface="neutral"
              leftMetric={{
                label: 'Streak',
                value: `${streak} · ${multiplier}x`,
                testId: 'classic-hud-streak',
              }}
              centerMetric={{
                label: 'Score',
                value: `${score} pts`,
                testId: 'classic-hud-score',
              }}
              rightSlot={
                <>
                  {isNewBest ? (
                    <span
                      data-testid="new-best-pill"
                      className="whitespace-nowrap shrink-0 rounded-full bg-amber-500/15 border border-amber-500/40 px-2.5 py-1 text-[10px] font-bold text-amber-800 dark:text-amber-300 backdrop-blur-md"
                    >
                      New best
                    </span>
                  ) : null}
                  {streak >= 3 ? (
                    <span
                      data-testid="fever-meter"
                      className="hidden sm:inline-flex whitespace-nowrap shrink-0 rounded-full border border-amber-500/50 bg-amber-500/15 px-2.5 py-1 text-[10px] font-bold text-amber-800 dark:text-amber-300 backdrop-blur-md"
                    >
                      Fever x{multiplier}
                    </span>
                  ) : null}
                  <ArcadePauseButton
                    testId="classic-pause-btn"
                    placement="inline"
                    onClick={() => setIsPausedInFullscreen(true)}
                  />
                </>
              }
            />
          ) : null
        }
        bottomBar={!introOpen && !sessionSummaryOpen ? renderActionFooter() : null}
        lifecycleOverlay={
          introOpen ? (
            <GameIntroOverlay
              gameId="color-tile"
              testId="classic-intro-overlay"
              startTestId="classic-start-btn"
              startLabel="Start Studio"
              surface="neutral"
              objective="Read the Red, Green, and Blue channel levels and tap the matching color tile."
              controlsHint="Tap any 3D or 2D tile directly (or keys 1–6 on desktop)"
              onBack={handleResetAndExit}
              onStart={handleBeginClassicFromIntro}
              modeSelector={studioToolsControls}
            />
          ) : isPausedInFullscreen ? (
            <GamePauseOverlay
              gameId="color-tile"
              testId="classic-paused-overlay"
              resumeTestId="classic-resume-btn"
              restartTestId="classic-pause-restart-btn"
              changeModeTestId="classic-pause-mode-btn"
              changeModeLabel="Change Difficulty"
              endGameTestId="classic-pause-end-btn"
              surface="neutral"
              extraControls={studioToolsControls}
              onResume={() => setIsPausedInFullscreen(false)}
              onRestart={handleRestartClassicInFullscreen}
              onChangeMode={() => {
                setIsPausedInFullscreen(false);
                setIntroOpen(true);
              }}
              onEndGame={handlePauseEndGame}
            />
          ) : sessionSummaryOpen ? (
            <div
              data-testid="classic-summary-overlay"
              className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto px-4 py-4 bg-[#f7f7f7]/95 dark:bg-[#161616]/95 backdrop-blur-md"
            >
              <PostGameResultCard
                testId="classic-summary-card"
                variant="adaptive"
                gameId="color-tile"
                gameTitle="Color Tile Studio"
                headline="Session Complete"
                score={score}
                scoreUnit="pts"
                personalBest={Math.max(bestScore, score)}
                isNewBest={isNewBest}
                xpEarned={roundsWon > 0 ? 15 : 5}
                highlights={[
                  { label: 'Rounds Won', value: `${roundsWon}/${roundsCompleted}` },
                  { label: 'Best Streak', value: `${bestStreak}x` },
                  { label: 'Difficulty', value: difficulty.toUpperCase() },
                ]}
                playAgainTestId="classic-play-again-btn"
                playAgainLabel="Play Again"
                onPlayAgain={handleRestartClassicInFullscreen}
                onExitFullscreen={handleResetAndExit}
                extraActions={
                  <ShareScoreButton
                    gameId="color-tile"
                    score={score}
                    unit="points"
                    isNewBest={isNewBest}
                    emphasize={isNewBest || bestStreak >= 5}
                    headline={summaryMoment.headline}
                    highlight={summaryMoment.highlight}
                    stats={summaryMoment.stats}
                    playerName={auth?.user?.displayName || auth?.user?.name || ''}
                    testId="classic-summary-share-btn"
                  />
                }
              />
            </div>
          ) : null
        }
      >
        <div
          {...swipeNextHandlers}
          data-testid="classic-focus-stage"
          className="flex-1 min-h-0 flex flex-col gap-3 touch-none overscroll-none"
        >
          {coachVisible && !introOpen && !sessionSummaryOpen && (
            <LumiCoach
              roundNumber={coachRound}
              result={result}
              onSkip={handleCoachSkip}
              onComplete={handleCoachDone}
            />
          )}
          {round && renderStageContent(true)}
        </div>
      </FocusArenaOverlay>

      <PickOneOfThreeModal
        open={Boolean(
          focusMode &&
            !introOpen &&
            !sessionSummaryOpen &&
            !isPausedInFullscreen &&
            perkModalOpen &&
            mechanics.pendingPerkChoices
        )}
        options={mechanics.pendingPerkChoices || []}
        ownedPerks={mechanics.ownedPerks || []}
        onSelect={handleSelectPerk}
        title="Color Studio Upgrade"
        subtitle="Pick one run perk — the other two vanish"
        variant="adaptive"
      />

      <RewardedVideoModal
        open={rewarded.modalState.open}
        placement={rewarded.modalState.placement}
        videoUrl={rewarded.modalState.videoUrl}
        mode={rewarded.modalState.mode}
        onComplete={rewarded.handleComplete}
        onDismiss={rewarded.handleDismiss}
      />
    </AppShell>
  );
}
