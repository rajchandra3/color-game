import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Timer } from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { Board2DLite } from '../components/Board2DLite.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import { FocusArenaOverlay, FocusInlineGate } from '../components/FocusArenaOverlay.jsx';
import { isDirectPlayLocation, useFocusPlayUrlSync } from '../hooks/useGameFullscreen.js';
import {
  ArcadeGameplayHud,
  ArcadePauseButton,
  GameCountdownOverlay,
  GameIntroOverlay,
  GamePauseOverlay,
  useGameResumeCountdown,
} from '../components/GameArcadeLifecycle.jsx';
import { GameLeaderboard } from '../components/GameLeaderboard.jsx';
import {
  MechanicsHudStrip,
  PickOneOfThreeModal,
} from '../components/GameMechanicsOverlays.jsx';
import { GamePageHeader } from '../components/GamePageHeader.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
import { PostGameResultCard } from '../components/PostGameResultCard.jsx';
import { RewardedVideoModal } from '../components/RewardedVideoModal.jsx';
import { ShareScoreButton } from '../components/ShareScoreButton.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useRewardedShowcase } from '../hooks/useRewardedShowcase.js';
import { useSwipeNextRound } from '../hooks/useSwipeNextRound.js';
import { useTilePress } from '../hooks/useTilePress.js';
import { unlockActionAds } from '../services/adsManager.js';
import {
  trackEvent,
  trackGameCompleted,
  trackGameStarted,
  trackUsageAction,
} from '../services/analytics.js';
import { isForbiddenRoundError, startColorTileRound, submitColorTileGuess } from '../services/api.js';
import { isSoftBlockApiError } from '../services/softBlock.js';
import {
  applyColorPerk,
  bankColorPot,
  createColorMechanicsState,
  evaluateColorMatchMechanics,
  generateLocalRound,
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
import { readLocalVault, recordLocalBestStreak, spendVaultPowerUp } from '../services/rewardsVault.js';
import {
  isSoundMuted,
  playBankPotSound,
  playClickSound,
  playComboStepSound,
  playLossSound,
  playMissSound,
  playPerfectTimingSound,
  playPowerSpikeSound,
  playWinSound,
  setSoundMuted,
} from '../services/sound.js';
import { readStudyBreakProfile, recordGameResult } from '../services/studyBreakProfile.js';

const BLITZ_DURATION_SEC = 60;

const BLITZ_PREVIEW_ROUND = {
  roundId: 'blitz-preview',
  mode: 'blitz',
  difficulty: 'easy',
  maxAttempts: 1,
  clue: {
    channels: [
      { channel: 'red', value: 196, percentage: 77, showPercentage: true },
      { channel: 'green', value: 92, percentage: 36, showPercentage: true },
      { channel: 'blue', value: 138, percentage: 54, showPercentage: true },
    ],
  },
  tiles: [
    { id: 'preview-1', rgb: { r: 196, g: 92, b: 138 } },
    { id: 'preview-2', rgb: { r: 84, g: 178, b: 156 } },
  ],
};

function getInitialFocusQuery() {
  return isDirectPlayLocation();
}

export function buildBlitzShareMoment({
  score = 0,
  roundsWon = 0,
  roundsPlayed = 0,
  bestStreak = 0,
  isNewBest = false,
  durationSec = BLITZ_DURATION_SEC,
} = {}) {
  const safeDuration = durationSec > 0 ? durationSec : BLITZ_DURATION_SEC;
  const picksPerSec = (roundsWon / safeDuration).toFixed(2);

  let headline = '60-second color sprint';
  if (isNewBest) {
    headline = 'New Blitz 60s best';
  } else if (roundsWon >= 20) {
    headline = `${roundsWon} colors in 60 seconds`;
  } else if (bestStreak >= 5) {
    headline = `${bestStreak}-color Blitz combo`;
  }

  let highlight = `Completed a 60s Color Tile Blitz run (${roundsPlayed} picks)`;
  if (roundsWon >= 20) {
    highlight = `${roundsWon} correct picks in 60s (${picksPerSec}/s) · ${bestStreak} best combo`;
  } else if (roundsWon > 0) {
    highlight = `${roundsWon} correct picks in 60s at ${picksPerSec}/s with a ${bestStreak} combo`;
  }

  return {
    headline,
    highlight,
    picksPerSec,
    stats: [
      { label: 'Correct', value: roundsWon },
      { label: 'Best combo', value: bestStreak },
      { label: 'Picks/sec', value: `${picksPerSec}/s` },
    ],
  };
}

export function BlitzPage() {
  const auth = useAuth();
  const rewarded = useRewardedShowcase();
  const [focusMode, setFocusMode] = useState(getInitialFocusQuery);
  const [phase, setPhase] = useState(() => (getInitialFocusQuery() ? 'intro' : 'idle')); // 'idle' | 'intro' | 'playing' | 'summary'
  const [isPaused, setIsPaused] = useState(false);
  const [isPausedInFullscreen, setIsPausedInFullscreen] = useState(false);
  const [endedManually, setEndedManually] = useState(false);
  const [muted, setMuted] = useState(() => isSoundMuted());
  const [timeLeft, setTimeLeft] = useState(BLITZ_DURATION_SEC);
  const [round, setRound] = useState(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [roundsPlayed, setRoundsPlayed] = useState(0);
  const [roundsWon, setRoundsWon] = useState(0);
  const [bonusFlash, setBonusFlash] = useState('');
  const [bonusFlashVariant, setBonusFlashVariant] = useState('win');
  const [starting, setStarting] = useState(false);
  const [outcome, setOutcome] = useState('idle');
  const [selectedTileId, setSelectedTileId] = useState(null);
  const [vault, setVault] = useState(() => readLocalVault());
  const [busy, setBusy] = useState(false);
  const [bestScore, setBestScore] = useState(
    () => readStudyBreakProfile()?.bestScores?.['color-tile']?.score || 0
  );
  const [isNewBest, setIsNewBest] = useState(false);
  const [burstTick, setBurstTick] = useState(0);
  const [burstVariant, setBurstVariant] = useState('win');
  const [mechanics, setMechanics] = useState(() =>
    createColorMechanicsState({ mode: 'blitz', bestScore })
  );
  const [ghostSplit, setGhostSplit] = useState(null);
  const mechanicsRef = useRef(mechanics);
  mechanicsRef.current = mechanics;
  const roundDealtAtRef = useRef(Date.now());
  const blitzStartedAtRef = useRef(Date.now());
  const ghostRecorderRef = useRef(createGhostRecorder('color-tile-blitz'));
  const bestGhostRef = useRef(loadBestGhost('color-tile-blitz'));
  const summaryRecordedRef = useRef(false);
  const completionTrackedRef = useRef(false);
  const xpAwardedRef = useRef(false);
  const userExitedFocusRef = useRef(false);

  const { pressedTileId, triggerTilePress } = useTilePress();

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const roundRef = useRef(round);
  roundRef.current = round;
  const handleSelectTileRef = useRef(null);
  const focusModeRef = useRef(focusMode);
  focusModeRef.current = focusMode;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const isPausedInFullscreenRef = useRef(isPausedInFullscreen);
  isPausedInFullscreenRef.current = isPausedInFullscreen;
  const prefetchedRef = useRef(null);
  const outcomeTimerRef = useRef(null);

  const {
    isCountingDown,
    countdownStep,
    countdownProgress,
    startCountdown,
    cancelCountdown,
  } = useGameResumeCountdown({
    onTabHidden: () => {
      if (phaseRef.current === 'playing') {
        setIsPausedInFullscreen(true);
      }
    },
  });

  const isCountingDownRef = useRef(isCountingDown);
  isCountingDownRef.current = isCountingDown;
  const rewardedOpenRef = useRef(rewarded.modalState.open);
  rewardedOpenRef.current = rewarded.modalState.open;

  useFocusPlayUrlSync(focusMode, setFocusMode, {
    onPopExit: () => {
      userExitedFocusRef.current = true;
      cancelCountdown();
      setIsPausedInFullscreen(false);
      if (phaseRef.current === 'playing') {
        setIsPaused(true);
      } else if (phaseRef.current === 'intro' || phaseRef.current === 'summary') {
        setPhase('idle');
        phaseRef.current = 'idle';
      }
    },
  });

  useEffect(() => {
    const onVaultChange = (e) => {
      if (e?.detail) setVault(e.detail);
    };
    window.addEventListener('ct-vault-change', onVaultChange);
    return () => {
      window.removeEventListener('ct-vault-change', onVaultChange);
      if (outcomeTimerRef.current) clearTimeout(outcomeTimerRef.current);
    };
  }, []);

  const queueNextBlitzPrefetch = useCallback((nextStreak) => {
    const difficulty = nextStreak >= 6 ? 'hard' : nextStreak >= 2 ? 'medium' : 'easy';
    prefetchedRef.current = {
      difficulty,
      promise: startColorTileRound({ mode: 'blitz', difficulty }).catch(() =>
        generateLocalRound({ mode: 'blitz', difficulty })
      ),
    };
  }, []);

  const dealNextRound = useCallback(
    async (currentStreak) => {
      const difficulty = currentStreak >= 6 ? 'hard' : currentStreak >= 2 ? 'medium' : 'easy';
      const cached = prefetchedRef.current;
      if (cached && cached.difficulty === difficulty) {
        prefetchedRef.current = null;
        const prefetched = await cached.promise;
        if (phaseRef.current === 'playing') {
          roundDealtAtRef.current = Date.now();
          setRound(prefetched);
          queueNextBlitzPrefetch(currentStreak);
        }
        return;
      }
      try {
        const apiRound = await startColorTileRound({ mode: 'blitz', difficulty });
        if (phaseRef.current === 'playing') {
          roundDealtAtRef.current = Date.now();
          setRound(apiRound);
          queueNextBlitzPrefetch(currentStreak);
        }
      } catch (err) {
        if (isSoftBlockApiError(err)) {
          return;
        }
        const local = generateLocalRound({ mode: 'blitz', difficulty });
        if (phaseRef.current === 'playing') {
          roundDealtAtRef.current = Date.now();
          setRound(local);
          queueNextBlitzPrefetch(currentStreak);
        }
      }
    },
    [queueNextBlitzPrefetch]
  );

  const handleOpenBlitzIntro = () => {
    playClickSound();
    cancelCountdown();
    userExitedFocusRef.current = false;
    setEndedManually(false);
    setIsPaused(false);
    setIsPausedInFullscreen(false);
    setTimeLeft(BLITZ_DURATION_SEC);
    setPhase('intro');
    phaseRef.current = 'intro';
    setFocusMode(true);
  };

  const startBlitz = async () => {
    if (starting) return;
    playClickSound();
    cancelCountdown();
    prefetchedRef.current = null;
    summaryRecordedRef.current = false;
    completionTrackedRef.current = false;
    xpAwardedRef.current = false;
    userExitedFocusRef.current = false;
    setEndedManually(false);
    setStarting(true);
    setRound(null);
    setIsNewBest(false);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setRoundsPlayed(0);
    setRoundsWon(0);
    setBonusFlash('');
    setBonusFlashVariant('win');
    setTimeLeft(BLITZ_DURATION_SEC);
    setIsPaused(false);
    setIsPausedInFullscreen(false);
    setMechanics(createColorMechanicsState({ mode: 'blitz', bestScore }));
    setGhostSplit(null);
    blitzStartedAtRef.current = Date.now();
    ghostRecorderRef.current = createGhostRecorder('color-tile-blitz');
    bestGhostRef.current = loadBestGhost('color-tile-blitz');
    setPhase('playing');
    phaseRef.current = 'playing';
    setFocusMode(true);
    trackGameStarted({ gameId: 'color-tile', mode: 'blitz', restart: roundsPlayed > 0 });
    try {
      await dealNextRound(0);
    } finally {
      setStarting(false);
    }
  };

  const swipeNextHandlers = useSwipeNextRound({
    enabled: phase === 'summary',
    onNextRound: startBlitz,
    mode: 'blitz',
  });

  useEffect(() => {
    prefetchedRef.current = null;
  }, [auth.isAuthenticated]);

  const hasRound = Boolean(round);

  useEffect(() => {
    if (
      phase !== 'playing' ||
      !hasRound ||
      isPaused ||
      isPausedInFullscreen ||
      isCountingDown ||
      rewarded.modalState.open ||
      Boolean(mechanics.pendingPerkChoices) ||
      !focusMode
    ) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setEndedManually(false);
          setPhase('summary');
          phaseRef.current = 'summary';
          unlockActionAds({ trigger: 'blitz_completed' });
          requestInterRunBreak();
          window.dispatchEvent(new CustomEvent('ct-round-completed', { detail: { mode: 'blitz' } }));
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [
    focusMode,
    hasRound,
    isCountingDown,
    isPaused,
    isPausedInFullscreen,
    mechanics.pendingPerkChoices,
    phase,
    rewarded.modalState.open,
  ]);

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('[role="dialog"], dialog[open]')) return;

      if (phaseRef.current === 'playing' && e.key >= '1' && e.key <= '6') {
        if (
          !focusModeRef.current ||
          isPausedRef.current ||
          isPausedInFullscreenRef.current ||
          isCountingDownRef.current ||
          rewardedOpenRef.current
        ) {
          return;
        }
        if (e.repeat) return;
        const idx = Number(e.key) - 1;
        const tile = roundRef.current?.tiles?.[idx];
        if (tile) {
          e.preventDefault();
          handleSelectTileRef.current?.(tile.id);
        }
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        setFocusMode((p) => {
          const next = !p;
          userExitedFocusRef.current = !next;
          if (next) {
            if (phaseRef.current === 'idle') {
              setPhase('intro');
              phaseRef.current = 'intro';
            }
            setIsPaused(false);
            setIsPausedInFullscreen(false);
          } else if (phaseRef.current === 'playing') {
            cancelCountdown();
            setIsPausedInFullscreen(false);
            setIsPaused(true);
          }
          return next;
        });
      } else if (phaseRef.current === 'idle' && (e.key === 'n' || e.key === 'N')) {
        e.preventDefault();
        handleOpenBlitzIntro();
      } else if (phaseRef.current === 'summary' && (e.key === 'n' || e.key === 'N')) {
        e.preventDefault();
        startBlitz();
      } else if (phaseRef.current === 'summary' && (e.key === 'Enter' || e.key === ' ')) {
        const isEnabledInteractive = (tag === 'BUTTON' && !e.target?.disabled) || tag === 'A';
        if (isEnabledInteractive) return;
        e.preventDefault();
        startBlitz();
      }
    };
    const onToggleFocus = () =>
      setFocusMode((p) => {
        const next = !p;
        userExitedFocusRef.current = !next;
        if (next) {
          if (phaseRef.current === 'idle') {
            setPhase('intro');
            phaseRef.current = 'intro';
          }
          setIsPaused(false);
          setIsPausedInFullscreen(false);
        } else if (phaseRef.current === 'playing') {
          cancelCountdown();
          setIsPausedInFullscreen(false);
          setIsPaused(true);
        }
        return next;
      });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('ct-toggle-focus', onToggleFocus);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('ct-toggle-focus', onToggleFocus);
    };
  }, [cancelCountdown]);

  useEffect(() => {
    if (phase === 'summary') {
      if (!summaryRecordedRef.current) {
        summaryRecordedRef.current = true;
        saveGhostIfBest(ghostRecorderRef.current, score);
        bestGhostRef.current = loadBestGhost('color-tile-blitz');
        const firstCompletion = !completionTrackedRef.current;
        const shouldAwardXp = !xpAwardedRef.current;
        xpAwardedRef.current = true;
        const res = recordGameResult({
          gameId: 'color-tile',
          leaderboardGameId: 'color-tile-blitz',
          score,
          label: `${score} pts`,
          xpEarned: shouldAwardXp ? 18 : 0,
          incrementSession: shouldAwardXp,
        });
        const nextBest = res?.profile?.bestScores?.['color-tile']?.score;
        if (typeof nextBest === 'number') {
          setBestScore(nextBest);
        }
        if (res?.isNewBest && score > 0) {
          setIsNewBest(true);
          setBurstVariant('win');
          setBurstTick((t) => t + 1);
        }
        if (firstCompletion) {
          completionTrackedRef.current = true;
          trackGameCompleted({
            gameId: 'color-tile',
            mode: 'blitz',
            score,
            durationSec: BLITZ_DURATION_SEC,
            moves: roundsPlayed,
            won: roundsWon > 0,
            isNewBest: Boolean(res?.isNewBest && score > 0),
            extra: { rounds_won: roundsWon, best_streak: bestStreak },
          });
        }
      }
    }
  }, [phase, score, roundsPlayed, roundsWon, bestStreak]);

  const handleExtendBlitzTime = async () => {
    if (phaseRef.current !== 'summary') return;
    playClickSound();
    const adRes = await rewarded.runRewardedVideo({
      placement: 'blitz_extra_time',
      streak: bestStreak,
    });
    if (!adRes?.granted) return;

    summaryRecordedRef.current = false;
    setEndedManually(false);
    setTimeLeft(15);
    setBonusFlash('+15s Bonus Time!');
    setBonusFlashVariant('win');
    setIsPaused(false);
    setIsPausedInFullscreen(false);
    setFocusMode(true);
    setPhase('playing');
    phaseRef.current = 'playing';
    startCountdown();
    if (!roundRef.current) {
      await dealNextRound(streak);
    }
    trackUsageAction('blitz_extra_time_revived', { score, rounds_won: roundsWon });
  };

  const handleEndGame = () => {
    playClickSound();
    cancelCountdown();
    prefetchedRef.current = null;
    setEndedManually(false);
    setPhase('idle');
    phaseRef.current = 'idle';
    setRound(null);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setRoundsPlayed(0);
    setRoundsWon(0);
    setBonusFlash('');
    setTimeLeft(BLITZ_DURATION_SEC);
    setIsPaused(false);
    setIsPausedInFullscreen(false);
    setFocusMode(false);
  };

  const handlePauseEndGame = () => {
    cancelCountdown();
    setIsPausedInFullscreen(false);
    if (roundsPlayed > 0 || score > 0) {
      setEndedManually(true);
      setPhase('summary');
      phaseRef.current = 'summary';
      return;
    }
    handleEndGame();
  };

  const handleExitFocus = () => {
    userExitedFocusRef.current = true;
    cancelCountdown();
    setIsPausedInFullscreen(false);
    if (phaseRef.current === 'summary' || phaseRef.current === 'intro') {
      handleEndGame();
      return;
    }
    if (phaseRef.current === 'playing') {
      setIsPaused(true);
    }
    setFocusMode(false);
  };

  const handleResumeFocus = () => {
    userExitedFocusRef.current = false;
    setIsPaused(false);
    setIsPausedInFullscreen(false);
    setFocusMode(true);
    if (phaseRef.current === 'playing' && roundRef.current) {
      startCountdown();
    }
  };

  const handleSelectTile = async (tileId) => {
    if (
      !focusModeRef.current ||
      isPausedRef.current ||
      isPausedInFullscreenRef.current ||
      isCountingDownRef.current ||
      rewardedOpenRef.current
    ) {
      return;
    }
    if (phase !== 'playing' || !round || busy) return;
    const tileIdx = (round.tiles || []).findIndex((t) => t.id === tileId);
    triggerTilePress(tileId, Math.max(0, tileIdx));
    setBusy(true);
    try {
      const res = round.isLocal
        ? submitLocalGuess(round.roundId, tileId, { streak })
        : await submitColorTileGuess(round.roundId, { tileId });

      const nextCount = roundsPlayed + 1;
      setRoundsPlayed(nextCount);

      if (!res.gameOver) {
        playMissSound();
        setStreak(0);
        setBonusFlashVariant('loss');
        setBonusFlash('Miss — next round…');
        await dealNextRound(0);
        return;
      }

      if (res.correct) {
        const nextStreak = streak + 1;
        const elapsedMs = Math.max(0, Date.now() - roundDealtAtRef.current);
        const mechEval = evaluateColorMatchMechanics(mechanicsRef.current, {
          correct: true,
          elapsedMs,
          difficulty: round.difficulty,
          streak: nextStreak,
          scoreAfter: score + (res.pointsAwarded || 0),
          bestScore,
        });
        setMechanics(mechEval.state);
        const extraFromActiveModifiers =
          mechanicsRef.current?.powerSpike?.active ||
          (mechanicsRef.current?.synergy?.multiplier || 1) > 1
            ? mechEval.bonusPoints || 0
            : 0;
        const totalAwarded = (res.pointsAwarded || 0) + extraFromActiveModifiers;
        playWinSound(nextStreak);
        if (mechEval.timing?.tier === 'perfect') {
          playPerfectTimingSound();
        } else if ((mechEval.state.combo?.pitchStep || 0) >= 2) {
          playComboStepSound(mechEval.state.combo.pitchStep);
        }
        recordLocalBestStreak(nextStreak);
        if (nextStreak === 3 || nextStreak === 5 || nextStreak === 10) {
          setBurstVariant('combo');
          setBurstTick((t) => t + 1);
        }
        if (outcomeTimerRef.current) clearTimeout(outcomeTimerRef.current);
        setSelectedTileId(tileId);
        setOutcome('win');
        outcomeTimerRef.current = setTimeout(() => {
          setOutcome('idle');
          setSelectedTileId(null);
        }, 450);
        const nextTotalScore = score + totalAwarded;
        setScore(nextTotalScore);
        const elapsedBlitzSec = Math.max(0.25, (Date.now() - blitzStartedAtRef.current) / 1000);
        recordGhostSample(ghostRecorderRef.current, elapsedBlitzSec, nextTotalScore);
        if (bestGhostRef.current) {
          const split = sampleGhostDelta(bestGhostRef.current, elapsedBlitzSec, nextTotalScore, {
            unit: 'pts',
          });
          if (split?.hasGhost) setGhostSplit(split);
        }
        setStreak(nextStreak);
        setBestStreak((b) => Math.max(b, nextStreak));
        setRoundsWon((w) => w + 1);
        setBonusFlashVariant('win');
        if (nextStreak >= 2) {
          setTimeLeft((t) => t + 2);
          setBonusFlash(`+${totalAwarded} pts · +2s streak bonus`);
        } else {
          setBonusFlash(`+${totalAwarded} pts`);
        }
        await dealNextRound(nextStreak);
      } else {
        playLossSound();
        const mechLoss = evaluateColorMatchMechanics(mechanicsRef.current, {
          correct: false,
          scoreAfter: score,
          bestScore,
        });
        setMechanics(mechLoss.state);
        const shieldSaved =
          mechLoss.shieldConsumed ||
          (streak > 0 && (vault.shields || 0) > 0 && spendVaultPowerUp('shield'));
        if (outcomeTimerRef.current) clearTimeout(outcomeTimerRef.current);
        setSelectedTileId(tileId);
        setOutcome('loss');
        outcomeTimerRef.current = setTimeout(() => {
          setOutcome('idle');
          setSelectedTileId(null);
        }, 450);
        const nextStreak = shieldSaved ? streak : 0;
        setStreak(nextStreak);
        if (shieldSaved) {
          trackEvent('powerup_used', { type: 'shield', mode: 'blitz', preserved_streak: streak });
          setBonusFlashVariant('win');
          setBonusFlash('Shield saved streak — keep moving…');
        } else {
          setBonusFlashVariant('loss');
          setBonusFlash('Missed — keep moving…');
        }
        await dealNextRound(nextStreak);
      }
    } catch (err) {
      if (isSoftBlockApiError(err)) {
        setBonusFlashVariant('loss');
        setBonusFlash(err.message);
      } else if (isForbiddenRoundError(err)) {
        prefetchedRef.current = null;
        setBonusFlashVariant('loss');
        setBonusFlash('Session refreshed — starting a fresh round.');
        await dealNextRound(streak);
      } else if (err?.code === 'TOO_FAST' || err?.status === 422) {
        setBonusFlashVariant('loss');
        setBonusFlash('Hold on — too fast. Try again.');
      } else {
        setBonusFlashVariant('loss');
        setBonusFlash(err?.message || 'Unable to submit guess.');
      }
    } finally {
      setBusy(false);
    }
  };
  handleSelectTileRef.current = handleSelectTile;

  const handleBankPot = useCallback(() => {
    const { state: nextMech, banked } = bankColorPot(mechanicsRef.current);
    if (banked <= 0) return;
    playBankPotSound();
    setMechanics(nextMech);
    setScore((p) => p + banked);
    setBonusFlashVariant('win');
    setBonusFlash(`Banked +${banked} pts`);
  }, []);

  const handleSpendEnergy = useCallback((mode) => {
    const res = spendColorEnergy(mechanicsRef.current, mode);
    if (!res.spent) return;
    setMechanics(res.state);
    if (mode === 'overdrive') {
      playPowerSpikeSound();
      setBonusFlashVariant('win');
      setBonusFlash('Power Surge active — 2x bonus points');
    } else {
      playClickSound();
      setBonusFlashVariant('win');
      setBonusFlash('Energy Shield armed');
    }
  }, []);

  const handleSelectPerk = useCallback((perk) => {
    const nextMech = applyColorPerk(mechanicsRef.current, perk);
    playPerfectTimingSound();
    setMechanics(nextMech);
  }, []);

  const accuracy = roundsPlayed > 0 ? Math.round((roundsWon / roundsPlayed) * 100) : 0;
  const multiplier = Math.min(2.0, 1 + Math.max(0, streak) * 0.1).toFixed(1);
  const blitzMoment = buildBlitzShareMoment({
    score,
    roundsWon,
    roundsPlayed,
    bestStreak,
    isNewBest,
  });

  return (
    <AppShell
      routeKey="blitz"
      contentGroup="color_tile_blitz"
      gameId="color-tile"
      auth={auth}
      suppressShellRailAds={focusMode}
      localSessionStats={{ score, streak: bestStreak }}
    >
      <div
        data-testid="game-page-layout"
        className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] lg:items-start"
      >
        {!focusMode && (
          <section className="gh-card relative min-w-0 p-4 sm:p-6 space-y-4 lg:col-start-1 lg:row-start-1">
            <CelebrationBurst trigger={burstTick} variant={burstVariant} />
            <GamePageHeader
              gameId="color-tile"
              icon={Timer}
              iconClassName="bg-amber-500/15 text-amber-700 dark:text-amber-300"
              title="60s Blitz Time Attack"
              description="Match as many colors as you can in 60 seconds with +2s streak bonuses."
            />

            <div className="relative">
              <div
                aria-hidden="true"
                className="pointer-events-none select-none opacity-45 sb-play-surface touch-none overscroll-none"
              >
                <Board2DLite
                  round={round || BLITZ_PREVIEW_ROUND}
                  outcome={phase === 'playing' ? outcome : 'idle'}
                  selectedTileId={selectedTileId}
                  pressedTileId={pressedTileId}
                  streak={streak}
                  disabled={true}
                />
              </div>
              <FocusInlineGate
                gameId="color-tile"
                paused={phase === 'playing' && isPaused}
                title="60s Blitz Time Attack"
                onStart={phase === 'playing' ? handleResumeFocus : handleOpenBlitzIntro}
                onResume={handleResumeFocus}
                onEndGame={phase === 'playing' ? handleEndGame : undefined}
              />
            </div>
          </section>
        )}

        {!focusMode && (
          <div className="min-w-0 space-y-4 lg:col-start-2 lg:row-start-1 lg:row-span-2">
            <GameLeaderboard
              gameId="color-tile-blitz"
              gameName="Color Tile Blitz 60s"
              auth={auth}
              localBest={bestScore}
            />
          </div>
        )}
        {!focusMode && (
          <div className="min-w-0 lg:col-start-1 lg:row-start-2">
            <HowToPlayCard
              storageKey="blitz"
              goal="Match as many colors as you can in 60 seconds; streaks of 2 or more add +2 seconds to the clock."
              controls={[
                { label: 'Pick a tile', value: 'Click, tap, or press keys 1–6' },
                { label: 'Start or pause', value: 'Tap Start 60s Blitz, or tap Pause anytime during a run' },
              ]}
              tips={[
                'Accuracy builds your streak multiplier and adds +2s per consecutive match.',
                'Difficulty scales from 2 tiles up to 6 tiles as your streak grows.',
              ]}
            />
          </div>
        )}
      </div>

      <FocusArenaOverlay
        open={focusMode && (phase === 'intro' || phase === 'playing' || phase === 'summary')}
        chromeless={true}
        activeMode="blitz"
        score={score}
        streak={streak}
        multiplier={multiplier}
        isNewBest={isNewBest}
        timeLeft={timeLeft}
        muted={muted}
        onToggleMute={() => {
          const next = !muted;
          setSoundMuted(next);
          setMuted(next);
        }}
        canHint={false}
        onPause={() => {
          if (phase === 'intro' || phase === 'summary') {
            handleEndGame();
            return;
          }
          if (phase === 'playing' && !isPausedInFullscreen) {
            cancelCountdown();
            setIsPausedInFullscreen(true);
          }
        }}
        onEndGame={handleEndGame}
        onExit={handleExitFocus}
        hudOverlay={
          phase === 'playing' ? (
            <ArcadeGameplayHud
              testId="blitz-playing-hud"
              dimmed={isPausedInFullscreen || isCountingDown}
              surface="neutral"
              leftMetric={{
                label: 'Time',
                value: `${timeLeft}s`,
                testId: 'blitz-hud-time',
              }}
              centerMetric={{
                label: 'Score',
                value: `${score} pts`,
                testId: 'blitz-hud-score',
              }}
            />
          ) : null
        }
        bottomBar={
          bonusFlash && phase === 'playing' ? (
            <div
              data-testid="blitz-bonus-flash"
              className={`px-14 sm:px-4 text-center font-mono text-xs font-semibold ${
                bonusFlashVariant === 'loss' ? 'ct-drop-down text-pigment-red' : 'text-pigment-green'
              }`}
              role="status"
            >
              {bonusFlash}
            </div>
          ) : null
        }
        lifecycleOverlay={
          phase === 'intro' ? (
            <GameIntroOverlay
              gameId="color-tile-blitz"
              testId="blitz-intro-overlay"
              startTestId="blitz-start-btn"
              startLabel="Start 60s Blitz"
              surface="neutral"
              objective="Match as many RGB color tiles as possible in 60 seconds. Consecutive streaks add +2s bonus time."
              controlsHint="Tap the matching color tile fast (or keys 1–6 on desktop)"
              onBack={handleEndGame}
              onStart={startBlitz}
            />
          ) : phase === 'playing' && isPausedInFullscreen ? (
            <GamePauseOverlay
              gameId="color-tile-blitz"
              testId="blitz-paused-overlay"
              resumeTestId="blitz-resume-btn"
              restartTestId="blitz-pause-restart-btn"
              endGameTestId="blitz-pause-end-btn"
              surface="neutral"
              onResume={() => {
                setIsPausedInFullscreen(false);
                startCountdown();
              }}
              onRestart={() => {
                cancelCountdown();
                setIsPausedInFullscreen(false);
                startBlitz();
              }}
              onEndGame={handlePauseEndGame}
            />
          ) : phase === 'playing' && isCountingDown ? (
            <GameCountdownOverlay step={countdownStep} progressFraction={countdownProgress} />
          ) : phase === 'playing' && !isPausedInFullscreen && !isCountingDown ? (
            <ArcadePauseButton
              testId="blitz-pause-btn"
              onClick={() => setIsPausedInFullscreen(true)}
            />
          ) : phase === 'summary' ? (
            <div
              {...swipeNextHandlers}
              data-testid="blitz-summary-overlay"
              className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto px-4 py-4 bg-[#f7f7f7]/95 dark:bg-[#161616]/95 backdrop-blur-md"
            >
              <PostGameResultCard
                testId="blitz-summary-card"
                variant="adaptive"
                gameId="color-tile-blitz"
                gameTitle="Color Tile Blitz 60s"
                headline={
                  endedManually ? 'Session Complete — Blitz Summary' : "Time's Up — Blitz Summary"
                }
                subheadline="60-second instant-transition speed run"
                scoreLabel="Final Score"
                score={score}
                scoreUnit="pts"
                personalBest={Math.max(bestScore, score)}
                isNewBest={isNewBest}
                newBestTestId="blitz-new-best-pill"
                newBestLabel="New best"
                xpEarned={18}
                highlights={[
                  { label: 'Rounds Won', value: `${roundsWon}/${roundsPlayed}` },
                  { label: 'Accuracy', value: `${accuracy}%` },
                  { label: 'Best Streak', value: String(bestStreak) },
                ]}
                onRevive={endedManually ? null : handleExtendBlitzTime}
                reviveTestId="blitz-revive-btn"
                reviveLabel="+15s Extra Time"
                playAgainLabel="Play Blitz Again"
                playAgainTestId="blitz-play-again-btn"
                onPlayAgain={startBlitz}
                onExitFullscreen={handleEndGame}
                extraActions={
                  <ShareScoreButton
                    gameId="color-tile-blitz"
                    score={score}
                    unit="points"
                    isNewBest={isNewBest}
                    emphasize={isNewBest || roundsWon >= 15}
                    headline={blitzMoment.headline}
                    highlight={blitzMoment.highlight}
                    stats={blitzMoment.stats}
                    playerName={auth?.user?.displayName || auth?.user?.name || ''}
                    testId="blitz-share-btn"
                  />
                }
              >
                <span
                  data-testid="mobile-swipe-next-hint"
                  className="sm:hidden block text-center text-[11px] font-medium text-paper-muted dark:text-graphite-muted"
                >
                  Swipe ← or ↑ to play again
                </span>
              </PostGameResultCard>
            </div>
          ) : null
        }
      >
        <CelebrationBurst trigger={burstTick} variant={burstVariant} />
        {phase === 'playing' && round ? (
          <div className="sb-play-surface touch-none overscroll-none w-full flex-1 flex flex-col">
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
              className="mb-1.5"
            />
            <Board2DLite
              round={round}
              outcome={outcome}
              selectedTileId={selectedTileId}
              pressedTileId={pressedTileId}
              streak={streak}
              disabled={busy || isPausedInFullscreen || isCountingDown || Boolean(mechanics.pendingPerkChoices)}
              focusMode={true}
              onSelectTile={handleSelectTile}
            />
          </div>
        ) : (
          <div className="sb-play-surface touch-none overscroll-none w-full flex-1 flex flex-col">
            {phase === 'playing' && !round && (
              <span
                data-testid="blitz-loading-pill"
                className="mx-auto mb-2 rounded-full border border-paper-border dark:border-[#333333] bg-white/90 dark:bg-[#202020]/90 px-3 py-1 text-xs font-semibold text-paper-muted dark:text-[#A8B3CE]"
              >
                Starting Blitz…
              </span>
            )}
            <Board2DLite
              round={round || BLITZ_PREVIEW_ROUND}
              outcome="idle"
              disabled={true}
              focusMode={true}
            />
          </div>
        )}
      </FocusArenaOverlay>

      <PickOneOfThreeModal
        open={Boolean(
          focusMode &&
            phase === 'playing' &&
            !isPausedInFullscreen &&
            !isCountingDown &&
            mechanics.pendingPerkChoices
        )}
        options={mechanics.pendingPerkChoices || []}
        ownedPerks={mechanics.ownedPerks || []}
        onSelect={handleSelectPerk}
        title="Blitz Upgrade"
        subtitle="Pick one run perk — timer pauses while choosing"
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
