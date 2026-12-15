import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Eye,
  Film,
  Flame,
  Layers,
  RotateCcw,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { Board2DLite } from '../components/Board2DLite.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import { FocusArenaOverlay, FocusInlineGate } from '../components/FocusArenaOverlay.jsx';
import { GameLeaderboard } from '../components/GameLeaderboard.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
import { LumiCoach } from '../components/LumiCoach.jsx';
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
  trackCgpaFunnelEngaged,
  trackCgpaFunnelFirstRound,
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
import {
  DIFFICULTIES,
  claimLocalReward,
  computeColorProximity,
  generateLocalRound,
  getFriendlyColorName,
  requestLocalHint,
  submitLocalGuess,
} from '../services/colorEngine.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import { hasSeenOnboarding, markOnboardingSeen } from '../services/onboarding.js';
import { readStudyBreakProfile, recordGameResult } from '../services/studyBreakProfile.js';
import {
  isSoundMuted,
  playClickSound,
  playHintSound,
  playLossSound,
  playMissSound,
  playWinSound,
  setSoundMuted,
} from '../services/sound.js';
import {
  readLocalVault,
  recordLocalBestStreak,
  spendVaultPowerUp,
} from '../services/rewardsVault.js';

const STREAK_MILESTONES = new Set([3, 5, 10, 20]);
const CLASSIC_DIFFICULTY_ORDER = ['easy', 'medium', 'hard', 'flow'];
const DIFFICULTY_PILLS = [
  { key: 'easy', label: 'Easy (2)' },
  { key: 'medium', label: 'Med (4)' },
  { key: 'hard', label: 'Hard (6)' },
  { key: 'flow', label: 'Flow' },
];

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
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('focus') === '1';
  } catch {
    return false;
  }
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
  const [sessionStarted, setSessionStarted] = useState(() => getInitialFocusMode());
  const [isPaused, setIsPaused] = useState(false);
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
  const roundsSinceBreakRef = useRef(0);
  const userExitedFocusRef = useRef(false);
  const [coachVisible, setCoachVisible] = useState(() => !hasSeenOnboarding());
  const [coachRound, setCoachRound] = useState(1);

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
      } catch {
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
      startRound(nextDiff, streakRef.current);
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
    const firstStart = !sessionStartedRef.current;
    playClickSound();
    userExitedFocusRef.current = false;
    setSessionStarted(true);
    setIsPaused(false);
    setFocusMode(true);
    if (firstStart) {
      const activeDiff = round?.difficulty || difficultyRef.current;
      roundStartedAtRef.current = Date.now();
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
    trackCgpaFunnelEngaged({ trigger: 'focus_mode' });
  }, [round]);

  const handleExitFocus = useCallback(() => {
    userExitedFocusRef.current = true;
    if (sessionStartedRef.current) {
      setIsPaused(true);
    }
    setFocusMode(false);
  }, []);

  const handleEndGame = useCallback(() => {
    playClickSound();
    userExitedFocusRef.current = true;
    prefetchedRef.current = null;
    if (autoNextTimerRef.current) {
      window.clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
    setAutoNextPending(false);
    setSessionStarted(false);
    setIsPaused(false);
    setFocusMode(false);
    setScore(0);
    setStreak(0);
    setRoundsCompleted(0);
    setRoundsWon(0);
    setBestStreak(0);
    startRound(difficultyRef.current, 0, { trackStart: false });
  }, [startRound]);

  const handleToggleFocus = useCallback(() => {
    setFocusMode((prev) => {
      const next = !prev;
      userExitedFocusRef.current = !next;
      if (next) {
        const firstStart = !sessionStartedRef.current;
        setSessionStarted(true);
        setIsPaused(false);
        if (firstStart) {
          roundStartedAtRef.current = Date.now();
          trackGameStarted({
            gameId: 'color-tile',
            mode: 'classic',
            difficulty: difficultyRef.current,
            restart: false,
          });
        }
        trackCgpaFunnelEngaged({ trigger: 'focus_mode' });
      } else if (sessionStartedRef.current) {
        setIsPaused(true);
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
    if (!autoNext || !result?.correct || coachVisible || loading || !focusMode || isPaused) {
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
  }, [autoNext, result, coachVisible, loading, focusMode, isPaused, handleNextRound]);

  const swipeNextHandlers = useSwipeNextRound({
    enabled: Boolean(result),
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
      if (!focusModeRef.current || isPausedRef.current) return;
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
        if (nextCount === 1) trackCgpaFunnelFirstRound({ mode: 'classic' });
        if (nextCount >= 2) trackCgpaFunnelEngaged({ trigger: 'classic_rounds' });

        window.dispatchEvent(new CustomEvent('ct-round-completed', { detail: { mode: 'classic' } }));

        if (res.correct) {
          const nextStreak = res.streak ?? streak + 1;
          const pts = res.pointsAwarded || 0;
          const elapsedMs = Math.max(0, Date.now() - roundStartedAtRef.current);
          const speedTag = elapsedMs < 2500 ? 'Blazing' : elapsedMs < 4500 ? 'Snap' : '';
          const speedCallout = speedTag ? `${speedTag} +${pts}` : '';
          setLastSpeedCallout(speedCallout);

          playWinSound(nextStreak);
          recordLocalBestStreak(nextStreak);
          const nextScore = scoreRef.current + pts;
          setScore(nextScore);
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
          window.setTimeout(() => setPopupBanner(null), 1100);

          if (STREAK_MILESTONES.has(nextStreak)) {
            setMilestoneToast(`Milestone: ${nextStreak}-round win streak`);
            trackEvent('streak_milestone', { streak: nextStreak, mode: 'classic' });
            window.setTimeout(() => setMilestoneToast(''), 2600);
            setBurstVariant('milestone');
            setBurstTick((t) => t + 1);
          } else if (profileRes?.isNewBest) {
            setBurstVariant('win');
            setBurstTick((t) => t + 1);
          }

          trackEvent('round_won', {
            mode: 'classic',
            difficulty: round.difficulty,
            attempts_used: res.attemptsUsed,
            points_awarded: res.pointsAwarded,
          });
          trackGameCompleted({
            gameId: 'color-tile',
            mode: 'classic',
            score: nextScore,
            durationSec: Math.max(1, Math.round(elapsedMs / 1000)),
            moves: res.attemptsUsed || 1,
            won: true,
            isNewBest: Boolean(profileRes?.isNewBest),
            extra: { difficulty: round.difficulty, streak: nextStreak },
          });
        } else {
          playLossSound();
          const shieldSaved = streak > 0 && (vault.shields || 0) > 0 && !reviveUsedForRound && spendVaultPowerUp('shield');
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
            setReviveUsedForRound(true);
            setStatusNotice(
              `Streak Shield activated. Streak (${streak}) preserved.${warmthTip ? ` · ${warmthTip}` : ''}`
            );
            trackEvent('powerup_used', { type: 'shield', mode: 'classic', preserved_streak: streak });
          } else {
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
        if (isForbiddenRoundError(err)) {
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
    [round, result, submitting, loading, eliminatedIds, revealedMisses, streak, bestScore, roundsCompleted, vault.shields, reviveUsedForRound, prefetchNextRound, startRound, coachVisible, focusMode]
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
          const adRes = await rewarded.runRewardedVideo({ placement: 'rewarded_hint', streak });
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
        if (isForbiddenRoundError(err)) {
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
      const adRes = await rewarded.runRewardedVideo({ placement: 'double_points', streak });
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
    if (!result || result.correct || reviveUsedForRound || streak < 3) return;
    const adRes = await rewarded.runRewardedVideo({ placement: 'streak_revive', streak });
    if (adRes.granted) {
      if (!round?.isLocal && round?.roundId) {
        await claimColorTileReward(round.roundId, {
          rewardType: 'streak_revive',
          provider: adRes.provider,
        }).catch(() => {});
      }
      setReviveUsedForRound(true);
      setStreak((prev) => Math.max(prev, 3));
      setStatusNotice('Streak revived. Play the next round to keep climbing.');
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

      if (!focusModeRef.current || isPausedRef.current) return;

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

  const multiplier = Math.min(2.0, 1 + Math.max(0, streak) * 0.1).toFixed(1);
  const attemptsUsed = Object.keys(revealedMisses).length;
  const attemptsRemaining = round ? Math.max(0, round.maxAttempts - attemptsUsed) : 0;
  const outcome = result
    ? result.correct
      ? 'win'
      : 'loss'
    : attemptsUsed > 0
      ? 'miss'
      : 'idle';

  const renderStageContent = (isFocus) => (
    <div
      className={
        isFocus
          ? 'relative flex flex-1 flex-col min-h-full gap-3 sb-play-surface touch-none overscroll-none'
          : 'relative space-y-4 sb-play-surface touch-none overscroll-none'
      }
    >
      <CelebrationBurst trigger={burstTick} variant={burstVariant} />
      {isFocus && statusNotice && (
        <div
          role="status"
          className="relative z-20 mx-2.5 mt-[max(3.5rem,calc(env(safe-area-inset-top)+3rem))] sm:m-0 rounded-xl border border-amber-500/35 bg-amber-500/15 backdrop-blur-md sm:backdrop-blur-none px-3 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-300"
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
          disabled={loading || submitting || Boolean(result)}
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
          disabled={loading || submitting || Boolean(result)}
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
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink disabled:opacity-45 disabled:cursor-not-allowed hover:border-paper-ink/40 dark:hover:border-graphite-ink/40 transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {hintUsed ? (
                '50/50 Used'
              ) : (
                <>
                  50/50 Hint <span className="hidden sm:inline">(H)</span>
                </>
              )}
            </span>
          </button>

          {!hintUsed && (vault.hints || 0) > 0 && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleHint('vault')}
              data-testid="use-vault-hint-btn"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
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
              className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300"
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
              className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-blue-500/40 bg-blue-500/15 px-3 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300"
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
              className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-blue-500/40 bg-blue-500/10 px-3 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300"
            >
              <Zap className="h-3.5 w-3.5" aria-hidden="true" />
              <span>2x Points</span>
            </button>
          )}

          {doublePointsActive && (
            <span className="rounded-full bg-blue-500/15 px-2.5 py-1 font-mono text-xs font-semibold text-blue-700 dark:text-blue-300">
              2x Active
            </span>
          )}
        </div>
      )}

      {result ? (
        <div className="w-full flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div
              data-testid="round-result-banner"
              className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                result.correct
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-pigment-red/15 text-pigment-red'
              }`}
            >
              {result.revealedAnswer?.rgb && (
                <span
                  className="h-3.5 w-3.5 rounded-full border border-black/15 shrink-0"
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
                className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-300"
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

          <div className="flex w-full sm:w-auto flex-wrap items-center gap-2 sm:gap-3">
            {!result.correct && streak >= 3 && !reviveUsedForRound && (
              <button
                type="button"
                onClick={handleRewardedRevive}
                data-testid="rewarded-revive-btn"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Revive Streak</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleNextRound}
              data-testid="next-round-btn"
              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-paper-ink dark:bg-graphite-ink px-4 py-2 text-xs font-semibold text-paper-card dark:text-graphite-bg hover:opacity-90 transition-opacity"
            >
              <span>Next Round</span>
              <kbd className="hidden sm:inline-block rounded border border-current/25 px-1.5 py-0.5 font-mono text-[10px] leading-none">
                N
              </kbd>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            {(isNewBest || streak >= 3) && (() => {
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
      ) : (
        <span className="hidden sm:inline text-xs text-paper-muted dark:text-graphite-muted">
          Keys <kbd className="font-mono">1-{round?.tiles?.length || 2}</kbd> · <kbd className="font-mono">H</kbd> hint · <kbd className="font-mono">F</kbd> focus · <kbd className="font-mono">N</kbd>/<kbd className="font-mono">Space</kbd> next
        </span>
      )}
    </div>
  );

  return (
    <AppShell
      routeKey="classic"
      contentGroup="color_tile_classic"
      gameId="color-tile"
      auth={auth}
      suppressShellRailAds={focusMode}
      localSessionStats={{ score, streak }}
    >
      <section className="space-y-3">
        {/* Compact Above-the-Fold Studio Header & Controls */}
        <div className="hidden sm:flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <h1 className="font-display text-base sm:text-lg font-medium tracking-tight text-paper-ink dark:text-graphite-ink whitespace-nowrap">
              Color Tile Studio
            </h1>

            <div className="flex items-center gap-1.5 font-mono text-xs tabular-nums">
              <span className="rounded-lg border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2 py-1 font-semibold">
                Score <span data-testid="classic-score">{score}</span>
              </span>
              <span className="rounded-lg border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2 py-1 font-semibold">
                Combo <span data-testid="classic-streak">{streak}</span> ({multiplier}x)
              </span>
              <span
                data-testid="classic-best"
                className="inline-flex items-center gap-1 rounded-lg border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2 py-1 font-medium text-paper-muted dark:text-graphite-muted"
              >
                <Trophy className="h-3 w-3 text-amber-500" aria-hidden="true" />
                <span>Best {bestScore}</span>
              </span>
              {isNewBest && (
                <span
                  data-testid="new-best-pill"
                  className="rounded-full bg-amber-500/15 border border-amber-500/40 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300"
                >
                  New best
                </span>
              )}
              {streak >= 3 && (
                <span
                  data-testid="fever-meter"
                  className="inline-flex items-center gap-1 rounded-full border border-amber-500/50 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300"
                >
                  <Flame className="h-3 w-3 text-amber-500" aria-hidden="true" />
                  <span>Fever x{multiplier}</span>
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex items-center gap-0.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-0.5"
              role="group"
              aria-label="Difficulty level"
            >
              {DIFFICULTY_PILLS.map((d) => {
                const active = difficulty === d.key;
                return (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => handleDifficultyChange(d.key)}
                    data-testid={`difficulty-${d.key}`}
                    aria-pressed={active}
                    className={`min-h-[32px] whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg'
                        : 'text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleAutoNext}
                data-testid="desktop-auto-next-toggle"
                aria-pressed={autoNext}
                className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  autoNext
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-muted dark:text-graphite-muted hover:text-paper-ink dark:hover:text-graphite-ink'
                }`}
              >
                <span>Auto-Next: {autoNext ? 'On' : 'Off'}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleViewMode}
                data-testid="view-mode-toggle"
                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2.5 py-1 text-xs font-medium text-paper-ink dark:text-graphite-ink whitespace-nowrap"
              >
                {viewMode === '3d' ? (
                  <>
                    <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>2D Lite</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>3D Studio</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Live In-Game Lumi Coaching (new users only, non-blocking) */}
        {coachVisible && !focusMode && (
          <LumiCoach
            roundNumber={coachRound}
            result={result}
            onSkip={handleCoachSkip}
            onComplete={handleCoachDone}
          />
        )}

        {/* Stage */}
        {!round ? (
          <StudioStageSkeleton
            tileCount={DIFFICULTIES[resolveRoundDifficulty(difficulty, streak)]?.tileCount || 4}
          />
        ) : !focusMode ? (
          <div
            {...swipeNextHandlers}
            data-testid="classic-stage-card"
            className={`rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-3 sm:p-5 space-y-3 ${
              streak >= 3 ? 'sb-fever-glow' : ''
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-paper-border dark:border-graphite-border">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs font-medium text-paper-muted dark:text-graphite-muted">
                <button
                  type="button"
                  onClick={() => {
                    const nextDiff =
                      CLASSIC_DIFFICULTY_ORDER[
                        (CLASSIC_DIFFICULTY_ORDER.indexOf(difficulty) + 1) %
                          CLASSIC_DIFFICULTY_ORDER.length
                      ];
                    handleDifficultyChange(nextDiff);
                  }}
                  data-testid="mobile-stage-difficulty-btn"
                  aria-label={`Difficulty ${
                    difficulty === 'flow' ? 'Flow' : DIFFICULTIES[difficulty]?.label || difficulty
                  }. Tap to cycle difficulty`}
                  className="sm:hidden inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2.5 py-1 text-xs font-semibold text-paper-ink dark:text-graphite-ink"
                >
                  <span>
                    {difficulty === 'flow' ? 'Flow' : DIFFICULTIES[difficulty]?.label || 'Easy'} (
                    {round?.tiles?.length || 2}) ↻
                  </span>
                </button>
                <span className="hidden sm:inline capitalize font-semibold text-paper-ink dark:text-graphite-ink">
                  {difficulty === 'flow' ? `Flow (${round.difficulty})` : `${round.difficulty} Mode`}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {result ? 'Round complete' : `${attemptsRemaining} attempt${attemptsRemaining === 1 ? '' : 's'} remaining`}
                </span>
                {streak >= 3 && (
                  <span className="sm:hidden inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                    <Flame className="h-3 w-3 text-amber-500" aria-hidden="true" />
                    Fever
                  </span>
                )}
                {loading && (
                  <span
                    data-testid="stage-loading-pill"
                    className="rounded-full border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2 py-0.5 text-[11px] font-medium"
                  >
                    Loading…
                  </span>
                )}
              </div>
              <div className="sm:hidden flex items-center gap-1.5 ml-auto">
                <button
                  type="button"
                  onClick={handleToggleViewMode}
                  data-testid="mobile-view-mode-toggle"
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2 py-1 text-xs font-medium text-paper-ink dark:text-graphite-ink"
                >
                  {viewMode === '3d' ? <Layers className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span>{viewMode === '3d' ? '2D' : '3D'}</span>
                </button>
              </div>
              {statusNotice && (
                <span className="text-xs font-medium text-amber-600 dark:text-amber-400" role="status">
                  {statusNotice}
                </span>
              )}
            </div>

            <div className="relative">
              <div aria-hidden="true" className="pointer-events-none select-none opacity-45 space-y-3">
                {renderStageContent(false)}

                <div className="pt-2 border-t border-paper-border dark:border-graphite-border">
                  {renderActionFooter()}
                </div>
              </div>
              <FocusInlineGate
                paused={isPaused}
                title="Color Tile Studio"
                onStart={handleStartFocus}
                onResume={handleStartFocus}
                onEndGame={handleEndGame}
              />
            </div>
          </div>
        ) : null}

        {/* Per-Game Leaderboard & How to Play Guide */}
        {!focusMode && (
          <GameLeaderboard gameId="color-tile" gameName="Color Tile" auth={auth} localBest={bestScore} />
        )}
        {!focusMode && (
          <HowToPlayCard
            storageKey="color-tile"
            goal="Read the Red, Green, and Blue channel levels and pick the tile that matches the blended target color."
            controls={[
              { label: 'Pick a tile', value: 'Click, tap, or press keys 1–6' },
              { label: '50/50 hint', value: 'Press H or tap 50/50 Hint' },
              { label: 'Next round', value: 'Auto-advances on win, or press N, Space, or Enter' },
              { label: 'Focus view', value: 'Press F to toggle Focus view' },
            ]}
            tips={[
              'Stronger Red, Green, or Blue bars mean higher pigment in that channel.',
              'Switch to Flow mode to let difficulty ramp smoothly as your streak grows.',
              'Misses show how close your pick was and which channel needed more or less.',
            ]}
          />
        )}
      </section>

      <FocusArenaOverlay
        open={focusMode && !loading && Boolean(round)}
        activeMode="classic"
        difficulty={difficulty}
        onDifficultyChange={handleDifficultyChange}
        score={score}
        streak={streak}
        multiplier={multiplier}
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
        onEndGame={handleEndGame}
        onExit={handleExitFocus}
        bottomBar={renderActionFooter()}
      >
        <div
          {...swipeNextHandlers}
          data-testid="classic-focus-stage"
          className="flex-1 min-h-0 flex flex-col gap-3 touch-none overscroll-none"
        >
          {coachVisible && (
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
