import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  Delete,
  Film,
  RotateCcw,
  Share2,
  Type,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import {
  ArcadeGameplayHud,
  ArcadePauseButton,
  GameIntroOverlay,
  GamePauseOverlay,
} from '../components/GameArcadeLifecycle.jsx';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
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
import { useGameFullscreen } from '../hooks/useGameFullscreen.js';
import { useRewardedShowcase } from '../hooks/useRewardedShowcase.js';
import { unlockActionAds } from '../services/adsManager.js';
import { trackGameCompleted, trackGameStarted, trackUsageAction } from '../services/analytics.js';
import {
  MAX_ATTEMPTS,
  WORD_LENGTH,
  applyWordPerk,
  bankWordPot,
  buildWordShareText,
  bustWordPot,
  computeWordScore,
  createWordMechanicsState,
  evaluateWordGuess,
  evaluateWordGuessMechanics,
  getDailyWord,
  getDayNumber,
  getIstDateKey,
  isValidGuess,
  mergeKeyboardStates,
  pickHintIndex,
  pickRandomWord,
  spendWordEnergy,
} from '../services/games/wordSprintEngine.js';
import {
  createGhostRecorder,
  loadBestGhost,
  recordGhostSample,
  sampleGhostDelta,
  saveGhostIfBest,
} from '../services/gameFeelMechanics.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import {
  playBankPotSound,
  playClickSound,
  playComboStepSound,
  playKeyTapSound,
  playLossSound,
  playPerfectTimingSound,
  playPowerSpikeSound,
  playWinSound,
  triggerHaptic,
} from '../services/sound.js';
import { readStudyBreakProfile, recordGameResult } from '../services/studyBreakProfile.js';

const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACKSPACE'],
];

const DAILY_STORAGE_PREFIX = 'sb_word_sprint_daily_';
const BEST_SCORE_STORAGE_KEY = 'sb_word_sprint_best';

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
    const raw = profile?.bestScores?.['word-sprint'];
    profileBest = typeof raw === 'number' ? raw : Number(raw?.score || 0) || 0;
  } catch {
    profileBest = 0;
  }
  return Math.max(localBest, profileBest);
}

function persistBestScore(score) {
  try {
    window.localStorage?.setItem(BEST_SCORE_STORAGE_KEY, String(score));
  } catch {
    // Ignore storage failures
  }
}

function readDailySavedState(dateKey) {
  try {
    const raw = window.localStorage?.getItem(`${DAILY_STORAGE_PREFIX}${dateKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.rows)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeDailySavedState(dateKey, state) {
  try {
    window.localStorage?.setItem(`${DAILY_STORAGE_PREFIX}${dateKey}`, JSON.stringify(state));
  } catch {
    // Ignore storage failures
  }
}

function getTileClasses(status, hasLetter, isHinted) {
  if (status === 'correct') {
    return 'border-[#059669] bg-gradient-to-b from-[#10B981] to-[#059669] text-white shadow-[inset_0_1.5px_0_rgba(255,255,255,0.35),0_3px_0_#047857] dark:border-[#34D399] dark:from-[#10B981] dark:to-[#047857]';
  }
  if (status === 'present') {
    return 'border-[#D99B16] bg-gradient-to-b from-[#FFE680] to-[#FFC943] text-[#182B49] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.75),0_3px_0_#C48200] dark:border-[#F5B82E] dark:from-[#FFE066] dark:to-[#FFC943] dark:text-[#182B49]';
  }
  if (status === 'absent') {
    return 'border-[#475569] bg-gradient-to-b from-[#64748B] to-[#475569] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_2px_0_#334155] dark:border-[#334155] dark:from-[#334155] dark:to-[#1E293B] dark:text-[#CBD5E1]';
  }
  if (hasLetter) {
    return 'border-[#182B49]/75 dark:border-[#72C9EC]/80 bg-paper-card dark:bg-[#182246] text-paper-ink dark:text-[#F7F9FF] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.85),0_3px_0_rgba(24,43,73,0.18)] dark:shadow-[inset_0_1.5px_0_rgba(255,255,255,0.15),0_3px_0_rgba(4,8,22,0.75)] sb-tile-pop';
  }
  if (isHinted) {
    return 'border-dashed border-[#0284C7] dark:border-[#38BDF8] bg-[#38BDF8]/15 dark:bg-[#38BDF8]/20 text-[#0369A1] dark:text-[#7DD3FC] shadow-[inset_0_0_10px_rgba(56,189,248,0.22)] ring-1 ring-[#38BDF8]/35';
  }
  return 'border-[#D4CBB9] dark:border-[#2A3558] bg-paper-surface/90 dark:bg-[#121931]/90 text-paper-ink dark:text-graphite-ink shadow-[inset_0_1.5px_3px_rgba(24,43,73,0.06)] dark:shadow-[inset_0_1.5px_4px_rgba(0,0,0,0.42)]';
}

function getKeyClasses(keyState, key = '') {
  if (key === 'ENTER') {
    return 'bg-gradient-to-b from-[#FFE680] to-[#FFC943] border-[#D99B16] text-[#182B49] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.8),0_3px_0_#C48200] hover:brightness-105';
  }
  if (key === 'BACKSPACE') {
    return 'bg-gradient-to-b from-[#F8F5EE] to-[#EAE2D3] dark:from-[#28335C] dark:to-[#1D2647] border-[#C9BFA9] dark:border-[#3D4B7A] text-[#182B49] dark:text-[#F7F9FF] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.8),0_3px_0_#BBAE96] dark:shadow-[inset_0_1.5px_0_rgba(255,255,255,0.14),0_3px_0_#0D1226] hover:brightness-105';
  }
  if (keyState === 'correct') {
    return 'bg-gradient-to-b from-[#10B981] to-[#059669] text-white border-[#047857] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.35),0_3px_0_#065F46]';
  }
  if (keyState === 'present') {
    return 'bg-gradient-to-b from-[#FFE680] to-[#FFC943] text-[#182B49] border-[#D99B16] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.75),0_3px_0_#C48200]';
  }
  if (keyState === 'absent') {
    return 'bg-[#CBD5E1]/70 dark:bg-[#1A2138]/85 text-[#475569] dark:text-[#64748B] border-[#94A3B8]/65 dark:border-[#26304F]/80 shadow-none opacity-80';
  }
  return 'bg-gradient-to-b from-[#FFFFFF] to-[#F2EDE2] dark:from-[#232D52] dark:to-[#1A2240] border-[#CFC6B4] dark:border-[#364370] text-[#182B49] dark:text-[#F7F9FF] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.85),0_3px_0_#C4B9A5] dark:shadow-[inset_0_1.5px_0_rgba(255,255,255,0.14),0_3px_0_#0D1226] hover:brightness-105';
}

export function buildWordSprintShareMoment({
  status,
  attempts,
  maxAttempts = MAX_ATTEMPTS,
  mode,
  dayNumber,
  streak = 0,
}) {
  const modeLabel = mode === 'daily' ? `Daily #${dayNumber}` : 'Endless';
  const safeAttempts = Math.max(1, Number(attempts) || 1);

  if (status !== 'won') {
    return {
      headline: `${maxAttempts}/${maxAttempts} tough word`,
      highlight: `Took all ${maxAttempts} guesses on ${modeLabel}`,
      stats: [
        { label: 'Guesses', value: `X/${maxAttempts}` },
        { label: 'Mode', value: modeLabel },
        { label: 'Streak', value: streak },
      ],
    };
  }

  let headline;
  if (safeAttempts === 1) {
    headline = 'Solved in 1 guess';
  } else if (safeAttempts <= 2) {
    headline = `Solved in ${safeAttempts} guesses`;
  } else {
    headline = `Solved in ${safeAttempts}/${maxAttempts}`;
  }

  let highlight;
  if (safeAttempts === 1) {
    highlight = `Found the ${modeLabel} word on the very first guess`;
  } else if (safeAttempts === 2) {
    highlight = `Cracked ${modeLabel} in just 2 guesses`;
  } else if (streak >= 3) {
    highlight = `${streak}-win streak rolling on ${modeLabel}`;
  } else {
    highlight = `Solved ${modeLabel} in ${safeAttempts}/${maxAttempts} guesses`;
  }

  return {
    headline,
    highlight,
    stats: [
      { label: 'Guesses', value: `${safeAttempts}/${maxAttempts}` },
      { label: 'Mode', value: modeLabel },
      { label: 'Streak', value: streak },
    ],
  };
}

export function GameWordSprintPage({
  initialMode = 'daily',
  initialTargetWord = '',
  dateKeyOverride = '',
}) {
  const auth = useAuth();
  const rewarded = useRewardedShowcase();
  const {
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
    resetExitPreference,
  } = useGameFullscreen(false);

  const dateKey = dateKeyOverride || getIstDateKey();
  const dayNumber = useMemo(() => getDayNumber(dateKey), [dateKey]);
  const dailyTarget = useMemo(
    () => (initialTargetWord ? initialTargetWord.trim().toUpperCase() : getDailyWord(dateKey)),
    [dateKey, initialTargetWord]
  );

  const initialDaily = useMemo(() => {
    if (initialMode !== 'daily') return null;
    return readDailySavedState(dateKey);
  }, [dateKey, initialMode]);

  const [mode, setMode] = useState(initialMode === 'endless' ? 'endless' : 'daily');
  const [targetWord, setTargetWord] = useState(() =>
    initialMode === 'endless'
      ? initialTargetWord
        ? initialTargetWord.trim().toUpperCase()
        : pickRandomWord()
      : dailyTarget
  );
  const [rows, setRows] = useState(() => initialDaily?.rows || []);
  const [currentGuess, setCurrentGuess] = useState('');
  const [keyStates, setKeyStates] = useState(() => initialDaily?.keyStates || {});
  const [status, setStatus] = useState(() => initialDaily?.status || 'playing'); // 'playing' | 'won' | 'lost'
  const [hasStarted, setHasStarted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [manualEnded, setManualEnded] = useState(false);
  const [streak, setStreak] = useState(0);
  const [lastScore, setLastScore] = useState(() => initialDaily?.score || 0);
  const [bestScore, setBestScore] = useState(() => readInitialBestScore());
  const [isNewBest, setIsNewBest] = useState(false);
  const [hintedLetters, setHintedLetters] = useState(() => initialDaily?.hintedLetters || {});
  const [hintUsed, setHintUsed] = useState(() => Boolean(initialDaily?.hintUsed));
  const [shakeRow, setShakeRow] = useState(-1);
  const [statusNotice, setStatusNotice] = useState('');
  const [copiedShare, setCopiedShare] = useState(false);
  const [burstTick, setBurstTick] = useState(0);

  const startedAtRef = useRef(Date.now());
  const completionTrackedRef = useRef(false);
  const xpAwardedRef = useRef(false);
  const streakBeforeLossRef = useRef(0);
  const shakeTimerRef = useRef(null);
  const copyTimerRef = useRef(null);
  const submitGuessRef = useRef(null);
  const typeLetterRef = useRef(null);
  const backspaceRef = useRef(null);
  const isFullscreenRef = useRef(isFullscreen);
  isFullscreenRef.current = isFullscreen;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const hasStartedRef = useRef(hasStarted);
  hasStartedRef.current = hasStarted;
  const manualEndedRef = useRef(manualEnded);
  manualEndedRef.current = manualEnded;
  const [mechanics, setMechanics] = useState(() => createWordMechanicsState(dailyTarget, 0));
  const mechanicsRef = useRef(mechanics);
  mechanicsRef.current = mechanics;
  const ghostRecorderRef = useRef(createGhostRecorder('word-sprint'));
  const bestGhostRef = useRef(loadBestGhost('word-sprint'));
  const [ghostSplit, setGhostSplit] = useState(null);
  const lastGuessAtRef = useRef(0);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const triggerShake = useCallback((rowIdx) => {
    setShakeRow(rowIdx);
    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    shakeTimerRef.current = window.setTimeout(() => {
      setShakeRow(-1);
      shakeTimerRef.current = null;
    }, 450);
  }, []);

  const persistDailyIfNeeded = useCallback(
    (nextMode, payload) => {
      if (nextMode === 'daily') {
        writeDailySavedState(dateKey, payload);
      }
    },
    [dateKey]
  );

  const startEndlessWord = useCallback(
    (nextMode = 'endless', exclude = targetWord, trackRestart = false) => {
      const nextWord = initialTargetWord && nextMode === 'daily'
        ? initialTargetWord.trim().toUpperCase()
        : nextMode === 'daily'
          ? dailyTarget
          : pickRandomWord(Math.random, exclude);

      setMode(nextMode);
      setTargetWord(nextWord);
      setRows([]);
      setCurrentGuess('');
      setKeyStates({});
      setStatus('playing');
      setManualEnded(false);
      manualEndedRef.current = false;
      setLastScore(0);
      setIsNewBest(false);
      setHintedLetters({});
      setHintUsed(false);
      setShakeRow(-1);
      setStatusNotice('');
      setCopiedShare(false);
      resetExitPreference();
      startedAtRef.current = Date.now();
      completionTrackedRef.current = false;
      xpAwardedRef.current = false;
      streakBeforeLossRef.current = 0;
      const freshMech = createWordMechanicsState(nextWord, 0);
      mechanicsRef.current = freshMech;
      setMechanics(freshMech);
      ghostRecorderRef.current = createGhostRecorder('word-sprint');
      bestGhostRef.current = loadBestGhost('word-sprint');
      setGhostSplit(null);
      lastGuessAtRef.current = 0;
      if (trackRestart) {
        trackGameStarted({ gameId: 'word-sprint', mode: nextMode, restart: true });
      }
    },
    [dailyTarget, initialTargetWord, resetExitPreference, targetWord]
  );

  const handleModeSwitch = useCallback(
    (nextMode) => {
      if (nextMode === mode) return;
      playClickSound();
      if (nextMode === 'daily') {
        const saved = readDailySavedState(dateKey);
        setMode('daily');
        setTargetWord(dailyTarget);
        setRows(saved?.rows || []);
        setCurrentGuess('');
        setKeyStates(saved?.keyStates || {});
        setStatus(saved?.status || 'playing');
        setManualEnded(false);
        manualEndedRef.current = false;
        setLastScore(saved?.score || 0);
        setIsNewBest(false);
        setHintedLetters(saved?.hintedLetters || {});
        setHintUsed(Boolean(saved?.hintUsed));
        setShakeRow(-1);
        setStatusNotice('');
        setCopiedShare(false);
        startedAtRef.current = Date.now();
        completionTrackedRef.current = Boolean(saved?.status && saved.status !== 'playing');
        xpAwardedRef.current = Boolean(saved?.status && saved.status !== 'playing');
        if (hasStartedRef.current) {
          trackGameStarted({ gameId: 'word-sprint', mode: 'daily', restart: false });
        }
      } else {
        startEndlessWord('endless', targetWord, hasStartedRef.current);
      }
    },
    [dailyTarget, dateKey, mode, startEndlessWord, targetWord]
  );

  const handleStartFullscreen = useCallback(() => {
    playClickSound();
    setManualEnded(false);
    manualEndedRef.current = false;
    setHasStarted(false);
    hasStartedRef.current = false;
    setIsPaused(false);
    isPausedRef.current = false;
    enterFullscreen();
    isFullscreenRef.current = true;
  }, [enterFullscreen]);

  const handleBeginFromIntro = useCallback(() => {
    setManualEnded(false);
    manualEndedRef.current = false;
    setHasStarted(true);
    hasStartedRef.current = true;
    setIsPaused(false);
    isPausedRef.current = false;
    startedAtRef.current = Date.now();
    completionTrackedRef.current = status !== 'playing';
    xpAwardedRef.current = status !== 'playing';
    trackGameStarted({ gameId: 'word-sprint', mode, restart: false });
  }, [mode, status]);

  const handleEndGame = useCallback(() => {
    playClickSound();
    setHasStarted(false);
    hasStartedRef.current = false;
    setIsPaused(false);
    isPausedRef.current = false;
    setManualEnded(false);
    manualEndedRef.current = false;
    setCurrentGuess('');
    setStatusNotice('');
    if (mode === 'endless') {
      startEndlessWord('endless', targetWord, false);
    }
    exitFullscreen();
    isFullscreenRef.current = false;
  }, [exitFullscreen, mode, startEndlessWord, targetWord]);

  const handlePauseEndGame = useCallback(() => {
    if (rows.length === 0) {
      handleEndGame();
      return;
    }
    setIsPaused(false);
    isPausedRef.current = false;
    setManualEnded(true);
    manualEndedRef.current = true;
    setCurrentGuess('');
    setStatusNotice('');

    if (lastScore > 0 && !xpAwardedRef.current) {
      xpAwardedRef.current = true;
      recordGameResult({
        gameId: 'word-sprint',
        score: lastScore,
        label: `${lastScore} pts`,
        xpEarned: 5,
        incrementSession: true,
      });
    }

    if (!completionTrackedRef.current) {
      completionTrackedRef.current = true;
      const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      trackGameCompleted({
        gameId: 'word-sprint',
        mode,
        score: lastScore,
        durationSec,
        moves: rows.length,
        won: false,
        isNewBest: false,
        extra: { day_number: dayNumber, streak, ended_manually: true },
      });
    }
  }, [dayNumber, handleEndGame, lastScore, mode, rows.length, streak]);

  const handleExitFullscreen = useCallback(() => {
    if ((status !== 'playing' || manualEndedRef.current) && mode === 'endless') {
      handleEndGame();
      return;
    }
    if (manualEndedRef.current) {
      setManualEnded(false);
      manualEndedRef.current = false;
      setHasStarted(false);
      hasStartedRef.current = false;
      setIsPaused(false);
      isPausedRef.current = false;
      exitFullscreen();
      isFullscreenRef.current = false;
      return;
    }
    if (hasStartedRef.current && status === 'playing') {
      setIsPaused(true);
      isPausedRef.current = true;
    }
    exitFullscreen();
    isFullscreenRef.current = false;
  }, [exitFullscreen, handleEndGame, mode, status]);

  const handleResumeFullscreen = useCallback(() => {
    playClickSound();
    setHasStarted(true);
    hasStartedRef.current = true;
    setIsPaused(false);
    isPausedRef.current = false;
    enterFullscreen();
    isFullscreenRef.current = true;
  }, [enterFullscreen]);

  const handleNewEndless = useCallback(() => {
    playClickSound();
    startEndlessWord('endless', targetWord, true);
    setHasStarted(true);
    hasStartedRef.current = true;
    setIsPaused(false);
    isPausedRef.current = false;
    enterFullscreen();
    isFullscreenRef.current = true;
  }, [enterFullscreen, startEndlessWord, targetWord]);

  const handleTypeLetter = useCallback(
    (letter) => {
      if (
        !isFullscreenRef.current ||
        !hasStartedRef.current ||
        isPausedRef.current ||
        manualEndedRef.current
      ) {
        return;
      }
      if (status !== 'playing') return;
      if (currentGuess.length >= WORD_LENGTH) return;
      const upper = String(letter || '').toUpperCase();
      if (!/^[A-Z]$/.test(upper)) return;
      playKeyTapSound();
      setCurrentGuess((prev) => (prev.length < WORD_LENGTH ? `${prev}${upper}` : prev));
      setStatusNotice('');
    },
    [currentGuess.length, status]
  );

  const handleBackspace = useCallback(() => {
    if (
      !isFullscreenRef.current ||
      !hasStartedRef.current ||
      isPausedRef.current ||
      manualEndedRef.current
    ) {
      return;
    }
    if (status !== 'playing') return;
    if (currentGuess.length === 0) return;
    playKeyTapSound();
    setCurrentGuess((prev) => prev.slice(0, -1));
    setStatusNotice('');
  }, [currentGuess.length, status]);

  const handleSubmitGuess = useCallback(() => {
    if (
      !isFullscreenRef.current ||
      !hasStartedRef.current ||
      isPausedRef.current ||
      manualEndedRef.current
    ) {
      return;
    }
    if (status !== 'playing') return;
    if (currentGuess.length < WORD_LENGTH) {
      playLossSound();
      triggerShake(rows.length);
      setStatusNotice('Enter all 5 letters first.');
      return;
    }

    if (!isValidGuess(currentGuess)) {
      playLossSound();
      triggerShake(rows.length);
      setStatusNotice(`${currentGuess} is not in the word list.`);
      return;
    }

    const { statuses, isWin } = evaluateWordGuess(currentGuess, targetWord);
    const nextRows = [...rows, { guess: currentGuess, statuses }];
    const nextKeyStates = mergeKeyboardStates(keyStates, currentGuess, statuses);
    const isLoss = !isWin && nextRows.length >= MAX_ATTEMPTS;
    const nextStatus = isWin ? 'won' : isLoss ? 'lost' : 'playing';

    const nowGuess = Date.now();
    const elapsedSec = Math.max(0, (nowGuess - startedAtRef.current) / 1000);
    const timingOffsetMs = lastGuessAtRef.current > 0 ? Math.abs(((nowGuess - lastGuessAtRef.current) % 1000) - 500) : 150;
    lastGuessAtRef.current = nowGuess;
    const nextStreakForMech = isWin ? streak + 1 : 0;

    const mechEval = evaluateWordGuessMechanics(mechanicsRef.current, {
      guess: currentGuess,
      targetWord,
      statuses,
      isWin,
      attemptIndex: rows.length,
      elapsedSec,
      timingOffsetMs,
      bestScore,
      score: lastScore,
      streak: nextStreakForMech,
      mode,
    });
    const updatedMech = isLoss ? bustWordPot(mechEval.mechanics) : mechEval.mechanics;
    mechanicsRef.current = updatedMech;
    setMechanics(updatedMech);

    if (mechEval.timing.tier === 'perfect') {
      playPerfectTimingSound();
    } else if (updatedMech.combo?.count > 1) {
      playComboStepSound(updatedMech.combo.pitchStep);
    }

    setRows(nextRows);
    setCurrentGuess('');
    setKeyStates(nextKeyStates);
    setStatus(nextStatus);
    setStatusNotice(
      mechEval.anagram?.isAnagramShortcut && !isWin
        ? 'Hidden Anagram Glint bonus triggered.'
        : mechEval.riskEval?.risky && !isWin
          ? `Bonus letter ${updatedMech.bonusLetter} 3x pot boost.`
          : ''
    );

    if (!isWin && !isLoss) {
      triggerHaptic('confirm');
    }

    if (isWin || isLoss) {
      if (isLoss) {
        streakBeforeLossRef.current = streak;
      }
      const nextStreak = isWin ? streak + 1 : 0;
      setStreak(nextStreak);
      const earnedScore = isWin
        ? computeWordScore({ attempts: nextRows.length, mode, streak: nextStreak, won: true })
        : 0;
      setLastScore(earnedScore);

      if (isWin) {
        playWinSound(Math.min(nextStreak, 6));
        setBurstTick((t) => t + 1);
      } else {
        playLossSound();
      }

      const firstCompletion = !completionTrackedRef.current;
      const shouldAwardXp = !xpAwardedRef.current;
      xpAwardedRef.current = true;
      const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      recordGhostSample(ghostRecorderRef.current, durationSec, earnedScore);
      saveGhostIfBest(ghostRecorderRef.current, earnedScore);
      bestGhostRef.current = loadBestGhost('word-sprint');
      if (bestGhostRef.current) {
        setGhostSplit(sampleGhostDelta(bestGhostRef.current, durationSec, earnedScore, { unit: ' pts' }));
      }
      const rec = recordGameResult({
        gameId: 'word-sprint',
        score: earnedScore,
        label: earnedScore > 0 ? `${earnedScore} pts` : `${bestScore} pts`,
        xpEarned: shouldAwardXp ? (isWin ? 15 : 5) : 0,
        incrementSession: shouldAwardXp,
      });

      const wonNewBest = Boolean(rec?.isNewBest) || (earnedScore > 0 && earnedScore > bestScore);
      if (wonNewBest) {
        const updatedBest = Math.max(bestScore, earnedScore);
        setBestScore(updatedBest);
        persistBestScore(updatedBest);
        setIsNewBest(true);
      }

      persistDailyIfNeeded(mode, {
        rows: nextRows,
        keyStates: nextKeyStates,
        status: nextStatus,
        score: earnedScore,
        hintedLetters,
        hintUsed,
      });

      unlockActionAds({ trigger: 'word_sprint_over' });
      requestInterRunBreak();
      if (firstCompletion) {
        completionTrackedRef.current = true;
        trackGameCompleted({
          gameId: 'word-sprint',
          mode,
          score: earnedScore,
          durationSec,
          moves: nextRows.length,
          won: isWin,
          isNewBest: wonNewBest,
          extra: { day_number: dayNumber, streak: nextStreak },
        });
      }
    } else {
      playKeyTapSound();
      persistDailyIfNeeded(mode, {
        rows: nextRows,
        keyStates: nextKeyStates,
        status: nextStatus,
        score: 0,
        hintedLetters,
        hintUsed,
      });
    }
  }, [
    bestScore,
    currentGuess,
    dayNumber,
    hintUsed,
    hintedLetters,
    keyStates,
    mode,
    persistDailyIfNeeded,
    rows,
    status,
    streak,
    targetWord,
    triggerShake,
  ]);

  submitGuessRef.current = handleSubmitGuess;
  typeLetterRef.current = handleTypeLetter;
  backspaceRef.current = handleBackspace;

  useEffect(() => {
    const onKeyDown = (e) => {
      if (
        !isFullscreenRef.current ||
        !hasStartedRef.current ||
        isPausedRef.current ||
        manualEndedRef.current
      ) {
        return;
      }
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('[role="dialog"], dialog[open]')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'Enter') {
        if (tag === 'BUTTON' || tag === 'A') return;
        e.preventDefault();
        submitGuessRef.current?.();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        backspaceRef.current?.();
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        typeLetterRef.current?.(e.key.toUpperCase());
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleRevealHint = useCallback(async () => {
    if (status !== 'playing' || manualEndedRef.current) return;
    const candidate = pickHintIndex(rows, targetWord, Object.keys(hintedLetters).map(Number));
    if (!candidate) {
      setStatusNotice('All letter positions are already revealed.');
      return;
    }

    playClickSound();
    const res = await rewarded.runRewardedVideo({
      placement: 'word_hint',
      streak,
    });
    if (!res?.granted) return;

    const nextHints = { ...hintedLetters, [candidate.index]: candidate.letter };
    setHintedLetters(nextHints);
    setHintUsed(true);
    setStatusNotice(`Hint unlocked: Letter #${candidate.index + 1} is "${candidate.letter}".`);
    trackUsageAction('word_sprint_hint_used', { mode, position: candidate.index + 1 });
    persistDailyIfNeeded(mode, {
      rows,
      keyStates,
      status,
      score: lastScore,
      hintedLetters: nextHints,
      hintUsed: true,
    });
  }, [
    hintedLetters,
    keyStates,
    lastScore,
    mode,
    persistDailyIfNeeded,
    rewarded,
    rows,
    status,
    streak,
    targetWord,
  ]);

  const handleExtraTryRevive = useCallback(async () => {
    if (status !== 'lost' || rows.length === 0) return;
    playClickSound();
    const res = await rewarded.runRewardedVideo({
      placement: 'word_extra_guess',
      streak: streakBeforeLossRef.current,
    });
    if (!res?.granted) return;

    const trimmedRows = rows.slice(0, Math.max(0, MAX_ATTEMPTS - 1));
    const candidate = pickHintIndex(
      trimmedRows,
      targetWord,
      Object.keys(hintedLetters).map(Number)
    );
    const nextHints = candidate
      ? { ...hintedLetters, [candidate.index]: candidate.letter }
      : hintedLetters;

    setRows(trimmedRows);
    setCurrentGuess('');
    setHintedLetters(nextHints);
    setStatus('playing');
    setManualEnded(false);
    manualEndedRef.current = false;
    setStreak(streakBeforeLossRef.current);
    setStatusNotice(
      candidate
        ? `Extra try unlocked. Letter #${candidate.index + 1} is "${candidate.letter}".`
        : 'Extra try unlocked — give it one more shot.'
    );
    persistDailyIfNeeded(mode, {
      rows: trimmedRows,
      keyStates,
      status: 'playing',
      score: 0,
      hintedLetters: nextHints,
      hintUsed: hintUsed || Boolean(candidate),
    });
    trackUsageAction('word_sprint_extra_try', { mode });
  }, [hintUsed, hintedLetters, keyStates, mode, persistDailyIfNeeded, rewarded, rows, status, targetWord]);

  const handleShareGrid = useCallback(async () => {
    playClickSound();
    const shareText = buildWordShareText({
      dayNumber,
      rows,
      won: status === 'won',
      mode,
    });

    try {
      await navigator.clipboard?.writeText?.(shareText);
    } catch {
      // Clipboard may be unavailable in headless browsers
    }
    setCopiedShare(true);
    setStatusNotice('Result grid copied to clipboard.');
    trackUsageAction('word_sprint_shared', {
      mode,
      won: status === 'won',
      attempts: rows.length,
    });
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedShare(false);
      copyTimerRef.current = null;
    }, 2200);
  }, [dayNumber, mode, rows, status]);

  const handleBankWordPot = useCallback(() => {
    const res = bankWordPot(mechanicsRef.current);
    if (res.bankedDelta > 0) {
      playBankPotSound();
      mechanicsRef.current = res.mechanics;
      setMechanics(res.mechanics);
      setLastScore((prev) => prev + res.bankedDelta);
      setStatusNotice(`Banked +${res.bankedDelta} pot points.`);
    }
  }, []);

  const handleSpendWordEnergy = useCallback(
    (energyMode) => {
      const res = spendWordEnergy(mechanicsRef.current, energyMode);
      if (!res.spent) return;
      mechanicsRef.current = res.mechanics;
      setMechanics(res.mechanics);
      if (energyMode === 'survive') {
        const candidate = pickHintIndex(rows, targetWord, Object.keys(hintedLetters).map(Number));
        if (candidate) {
          playClickSound();
          const nextHints = { ...hintedLetters, [candidate.index]: candidate.letter };
          setHintedLetters(nextHints);
          setHintUsed(true);
          setStatusNotice(`Energy clue: Letter #${candidate.index + 1} is "${candidate.letter}".`);
        }
      } else {
        playPowerSpikeSound();
        setStatusNotice('Fever Blitz active for 10s.');
      }
    },
    [hintedLetters, rows, targetWord]
  );

  const handleSelectWordPerk = useCallback((perk) => {
    playClickSound();
    const next = applyWordPerk(mechanicsRef.current, perk);
    mechanicsRef.current = next;
    setMechanics(next);
  }, []);

  const activeRowIndex = rows.length;
  const isRunEnded = status !== 'playing' || manualEnded;

  return (
    <AppShell
      routeKey="game-word-sprint"
      contentGroup="gaming_hub_word_sprint"
      gameId="word-sprint"
      auth={auth}
      showVaultRail={false}
      localSessionStats={{ score: lastScore || bestScore, streak }}
    >
      <div
        data-testid="game-page-layout"
        className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] lg:items-start"
      >
        <section className="gh-card relative min-w-0 overflow-hidden p-4 sm:p-6 space-y-4 lg:col-start-1 lg:row-start-1">
          <CelebrationBurst trigger={burstTick} variant="win" />

          <GamePageHeader
            gameId="word-sprint"
            icon={Type}
            iconClassName="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
            title="Word Sprint"
            description="Guess the hidden 5-letter word in 6 tries in Daily Word or Endless Chill mode."
          />

          <GamePlayArena
            gameId="word-sprint"
            active={isFullscreen}
            requireFullscreen={true}
            edgeToEdge={true}
            hideFullscreenHeader={true}
            paused={isPaused && !isRunEnded}
            ended={isRunEnded}
            title={mode === 'daily' ? `Word Sprint · Daily #${dayNumber}` : 'Word Sprint · Endless Chill'}
            musicMood="focus"
            musicPlaying={isFullscreen && hasStarted && !isPaused && !isRunEnded}
            controls={null}
            onStartFullscreen={handleStartFullscreen}
            onPause={
              isFullscreen && hasStarted && !isPaused && !isRunEnded
                ? () => {
                    setIsPaused(true);
                    isPausedRef.current = true;
                  }
                : null
            }
            onResume={handleResumeFullscreen}
            onEndGame={handleEndGame}
            onExit={handleExitFullscreen}
            isAuthenticated={auth?.isAuthenticated}
            onSignIn={auth?.signIn}
            stageClassName={
              isFullscreen
                ? 'relative w-full h-full flex-col'
                : ''
            }
          >
            {/* Screen 2: Chromeless Gameplay HUD + Inline Top-Right Pause & Hint */}
            {isFullscreen && hasStarted && status === 'playing' && !manualEnded && (
              <>
                <ArcadeGameplayHud
                  testId="word-sprint-hud"
                  dimmed={isPaused}
                  surface="adaptive"
                  leftMetric={{ label: 'Streak', value: streak, testId: 'word-hud-streak' }}
                  centerMetric={{
                    label: 'Tries',
                    value: `${rows.length}/${MAX_ATTEMPTS}`,
                    testId: 'word-hud-tries',
                  }}
                  rightSlot={
                    <>
                      <button
                        type="button"
                        data-testid="word-hint-btn"
                        disabled={status !== 'playing' || Object.keys(hintedLetters).length >= WORD_LENGTH}
                        onClick={handleRevealHint}
                        aria-label="Reveal letter hint"
                        className="inline-flex h-11 min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-500/45 bg-paper-card/95 dark:bg-[#091330]/90 px-2.5 sm:px-3 text-xs font-bold text-amber-800 dark:text-amber-300 backdrop-blur-md shadow-sm disabled:opacity-45 disabled:cursor-not-allowed hover:bg-amber-500/15 transition-colors"
                      >
                        <Film className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="hidden min-[400px]:inline">{hintUsed ? 'Hint+' : 'Hint'}</span>
                      </button>
                      <ArcadePauseButton
                        testId="word-sprint-pause-btn"
                        placement="inline"
                        onClick={() => {
                          setIsPaused(true);
                          isPausedRef.current = true;
                        }}
                      />
                    </>
                  }
                />
                <div className="pointer-events-none absolute inset-x-3 top-[max(4.4rem,calc(env(safe-area-inset-top)+3.9rem))] z-10 flex flex-col items-center gap-1">
                  <MechanicsHudStrip
                    variant="adaptive"
                    combo={mechanics.combo}
                    pot={mechanics.pot}
                    onBankPot={handleBankWordPot}
                    energy={mechanics.energy}
                    onSpendEnergy={handleSpendWordEnergy}
                    ghostSplit={ghostSplit}
                    powerSpike={mechanics.powerSpike}
                    pacing={mechanics.pacing}
                  />
                  <div
                    data-testid="word-mechanics-meta"
                    className="pointer-events-none inline-flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-mono font-bold text-paper-muted dark:text-[#A8B3CE]"
                  >
                    <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-amber-800 dark:text-amber-300">
                      3x Letter: {mechanics.bonusLetter}
                    </span>
                    <span className="rounded-full border border-[#986BFF]/35 bg-[#986BFF]/10 px-2 py-0.5 text-[#6D28D9] dark:text-[#C4B5FD]">
                      {mechanics.categoryCounter?.label || 'Balanced'}
                    </span>
                  </div>
                </div>
              </>
            )}

            <PickOneOfThreeModal
              open={Boolean(isFullscreen && mechanics.pendingPerks?.length)}
              options={mechanics.pendingPerks || []}
              ownedPerks={mechanics.ownedPerks || []}
              onSelect={handleSelectWordPerk}
              title="Choose One Word Upgrade"
              subtitle="The other two vanish for this run"
              variant="adaptive"
            />

            {/* Fullscreen Flex Column: 6x5 Word Grid + Status + Essential 3-Row QWERTY Board */}
            <div
              className={
                isFullscreen
                  ? 'flex h-full w-full flex-col items-center justify-between px-2 sm:px-4 pt-[max(5.25rem,calc(env(safe-area-inset-top)+4.75rem))] pb-[max(0.625rem,env(safe-area-inset-bottom))]'
                  : 'w-full'
              }
            >
              <div className={isFullscreen ? 'my-auto flex w-full flex-col items-center justify-center' : 'w-full'}>
                <div
                  data-testid="word-sprint-board"
                  role="grid"
                  aria-label="Word Sprint 6 by 5 letter board"
                  className={`mx-auto rounded-2xl border-2 border-[#D4CBB9]/85 dark:border-[#2A3558] bg-[#EFE9DC]/85 dark:bg-[#0E1428]/90 p-2 sm:p-2.5 shadow-[inset_0_2px_6px_rgba(24,43,73,0.06),0_10px_24px_rgba(24,43,73,0.08)] dark:shadow-[inset_0_2px_8px_rgba(0,0,0,0.45),0_12px_28px_rgba(0,0,0,0.45)] select-none ${
                    isFullscreen
                      ? 'w-full max-w-[min(92vw,46dvh)] sm:max-w-[360px] space-y-1.5 sm:space-y-2'
                      : 'w-full max-w-[330px] space-y-2'
                  }`}
                >
                  {Array.from({ length: MAX_ATTEMPTS }, (_, r) => {
                    const submitted = rows[r];
                    const isActive = status === 'playing' && !manualEnded && r === activeRowIndex;
                    const isShaking = shakeRow === r;

                    return (
                      <div
                        key={r}
                        role="row"
                        data-testid={`word-row-${r}`}
                        className={`grid grid-cols-5 gap-1.5 sm:gap-2 ${isShaking ? 'ct-loss-shake' : ''}`}
                      >
                        {Array.from({ length: WORD_LENGTH }, (_, c) => {
                          const letter = submitted
                            ? submitted.guess[c] || ''
                            : isActive
                              ? currentGuess[c] || ''
                              : '';
                          const tileStatus = submitted ? submitted.statuses[c] : '';
                          const hintChar = isActive && !letter ? hintedLetters[c] || '' : '';
                          const displayChar = letter || hintChar;

                          return (
                            <div
                              key={c}
                              role="gridcell"
                              data-testid={`word-tile-${r}-${c}`}
                              data-status={tileStatus || (letter ? 'tbd' : hintChar ? 'hint' : 'empty')}
                              style={
                                submitted
                                  ? { animationDelay: `${c * 110}ms` }
                                  : undefined
                              }
                              className={`relative aspect-square flex items-center justify-center rounded-xl border-2 font-display text-xl sm:text-2xl font-bold tracking-wide tabular-nums transition-colors ${
                                submitted ? 'sb-word-flip' : ''
                              } ${getTileClasses(tileStatus, Boolean(letter), Boolean(hintChar))}`}
                            >
                              {Boolean(hintChar) && !submitted && (
                                <span
                                  aria-hidden="true"
                                  className="pointer-events-none absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#0284C7] dark:bg-[#38BDF8]"
                                />
                              )}
                              {displayChar}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>

                {/* Status / Hint Pill */}
                {statusNotice && (
                  <div
                    data-testid="word-sprint-status"
                    role="status"
                    className="mt-2 text-center text-xs font-semibold text-amber-700 dark:text-amber-300"
                  >
                    {statusNotice}
                  </div>
                )}
              </div>

              {/* Essential 3-Row QWERTY Letter Board */}
              {isFullscreen && hasStarted && !isPaused && status === 'playing' && !manualEnded && (
                <div
                  data-testid="word-sprint-keyboard"
                  aria-label="On-screen QWERTY keyboard"
                  className="sb-play-surface shrink-0 mx-auto px-0.5 sm:px-2 w-full max-w-[500px] space-y-1.5 pt-1 pb-0.5 select-none"
                >
                  {KEYBOARD_ROWS.map((rowKeys, rowIdx) => (
                    <div key={rowIdx} className="flex items-center justify-center gap-1 sm:gap-1.5">
                      {rowKeys.map((key) => {
                        const isWide = key === 'ENTER' || key === 'BACKSPACE';
                        const state = keyStates[key] || 'unused';
                        return (
                          <button
                            key={key}
                            type="button"
                            data-testid={`word-key-${key}`}
                            data-state={isWide ? 'action' : state}
                            aria-label={key === 'BACKSPACE' ? 'Backspace' : key === 'ENTER' ? 'Submit guess' : key}
                            onClick={() => {
                              if (key === 'ENTER') handleSubmitGuess();
                              else if (key === 'BACKSPACE') handleBackspace();
                              else handleTypeLetter(key);
                            }}
                            className={`inline-flex h-11 sm:h-12 items-center justify-center rounded-xl border font-display text-xs sm:text-sm font-bold tracking-wide transition-all active:translate-y-[2px] active:scale-95 ${
                              isWide ? 'px-2.5 sm:px-3.5 min-w-[56px] sm:min-w-[68px]' : 'flex-1 max-w-[44px]'
                            } ${getKeyClasses(state, isWide ? key : '')}`}
                          >
                            {key === 'BACKSPACE' ? (
                              <Delete className="h-4 w-4" aria-hidden="true" />
                            ) : key === 'ENTER' ? (
                              'ENTER'
                            ) : (
                              key
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Screen 1: Full-Screen Start / Mode Selection Overlay */}
            {isFullscreen && status === 'playing' && !manualEnded && !hasStarted && (
              <GameIntroOverlay
                gameId="word-sprint"
                testId="word-sprint-intro-overlay"
                startTestId="word-sprint-start-btn"
                startLabel={mode === 'daily' ? `Start Daily #${dayNumber}` : 'Start Endless Word'}
                objective="Deduce the hidden 5-letter word in 6 tries using green, amber, and slate tile clues."
                controlsHint="Tap the letter board on mobile or type A–Z on your keyboard"
                surface="adaptive"
                onBack={handleEndGame}
                onStart={handleBeginFromIntro}
                modeSelector={
                  <div
                    role="tablist"
                    aria-label="Word Sprint modes"
                    className="mx-auto grid w-full max-w-[300px] grid-cols-2 gap-1.5 rounded-full border border-paper-border dark:border-[#986BFF]/40 bg-paper-card/90 dark:bg-[#111B3D]/90 p-1 shadow-sm"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === 'daily'}
                      data-testid="word-mode-daily"
                      onClick={() => handleModeSwitch('daily')}
                      className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-bold transition-all ${
                        mode === 'daily'
                          ? 'bg-[#FFC943] text-[#182B49] shadow-sm'
                          : 'text-paper-muted hover:text-paper-ink dark:text-[#C8D0EA] dark:hover:text-white'
                      }`}
                    >
                      <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Daily</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === 'endless'}
                      data-testid="word-mode-endless"
                      onClick={() => handleModeSwitch('endless')}
                      className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-bold transition-all ${
                        mode === 'endless'
                          ? 'bg-[#FFC943] text-[#182B49] shadow-sm'
                          : 'text-paper-muted hover:text-paper-ink dark:text-[#C8D0EA] dark:hover:text-white'
                      }`}
                    >
                      <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Endless</span>
                    </button>
                  </div>
                }
              />
            )}

            {/* Screen 3: In-Fullscreen Pause Overlay */}
            {isFullscreen && isPaused && status === 'playing' && !manualEnded && (
              <GamePauseOverlay
                gameId="word-sprint"
                testId="word-sprint-paused-overlay"
                resumeTestId="word-sprint-resume-btn"
                restartTestId="game-pause-restart-btn"
                changeModeTestId="word-pause-mode-btn"
                endGameTestId="word-pause-end-btn"
                surface="adaptive"
                onResume={() => {
                  setIsPaused(false);
                  isPausedRef.current = false;
                }}
                onRestart={mode === 'endless' ? handleNewEndless : null}
                onChangeMode={() => {
                  setIsPaused(false);
                  isPausedRef.current = false;
                  setHasStarted(false);
                  hasStartedRef.current = false;
                }}
                onEndGame={handlePauseEndGame}
              />
            )}

            {/* Screen 4: Post-Game Result Card */}
            {isFullscreen && isRunEnded && (() => {
              const shareMoment = buildWordSprintShareMoment({
                status,
                attempts: rows.length,
                maxAttempts: MAX_ATTEMPTS,
                mode,
                dayNumber,
                streak,
              });
              return (
                <div className="absolute inset-0 z-20 flex items-center justify-center bg-paper-bg/85 dark:bg-[#080F27]/85 backdrop-blur-sm px-3.5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6">
                  <PostGameResultCard
                    testId="word-sprint-result"
                    role="status"
                    variant="adaptive"
                    gameId="word-sprint"
                    gameTitle="Word Sprint"
                    headline={
                      manualEnded
                        ? 'Session Complete'
                        : status === 'won'
                          ? `Solved in ${rows.length}/${MAX_ATTEMPTS}`
                          : 'Out of tries (6/6)'
                    }
                    subheadline={
                      manualEnded
                        ? `${rows.length}/${MAX_ATTEMPTS} guesses played on ${mode === 'daily' ? `Daily #${dayNumber}` : 'Endless Chill'}`
                        : status === 'won'
                          ? `${mode === 'daily' ? `Daily #${dayNumber}` : 'Endless Chill'} · +${lastScore} pts`
                          : 'Unlock +1 Extra Try with a letter clue, or start a fresh word'
                    }
                    score={lastScore}
                    scoreUnit="pts"
                    personalBest={Math.max(bestScore, lastScore)}
                    targetGoal={Math.max(500, bestScore)}
                    isNewBest={isNewBest}
                    newBestTestId="word-sprint-new-best"
                    newBestLabel="New best"
                    xpEarned={manualEnded ? (lastScore > 0 ? 5 : 0) : status === 'won' ? 15 : 5}
                    highlights={[
                      { label: 'Attempts', value: `${rows.length}/${MAX_ATTEMPTS}` },
                      { label: 'Streak', value: String(streak) },
                      { label: 'Mode', value: mode === 'daily' ? 'Daily' : 'Endless' },
                    ]}
                    onRevive={!manualEnded && status === 'lost' ? handleExtraTryRevive : null}
                    reviveTestId="word-sprint-revive-btn"
                    reviveLabel="Extra Try (+1 Guess)"
                    onExitFullscreen={handleEndGame}
                    primaryAction={
                      mode === 'daily' ? (
                        <button
                          type="button"
                          data-testid="word-play-endless-cta"
                          onClick={handleNewEndless}
                          className="gh-btn-primary min-h-[44px] w-full px-6 py-2 text-sm sm:text-base"
                        >
                          <RotateCcw className="h-4 w-4" aria-hidden="true" />
                          <span>Play Endless</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-testid="word-next-endless-btn"
                          onClick={handleNewEndless}
                          className="gh-btn-primary min-h-[44px] w-full px-6 py-2 text-sm sm:text-base"
                        >
                          <RotateCcw className="h-4 w-4" aria-hidden="true" />
                          <span>Next Word</span>
                        </button>
                      )
                    }
                    extraActions={
                      <>
                        {(status === 'won' || lastScore > 0) && (
                          <ShareScoreButton
                            gameId="word-sprint"
                            score={lastScore}
                            unit="points"
                            isNewBest={isNewBest}
                            headline={shareMoment.headline}
                            highlight={shareMoment.highlight}
                            stats={shareMoment.stats}
                            playerName={auth?.user?.name || auth?.user?.displayName || ''}
                            testId="word-sprint-share-btn"
                          />
                        )}
                        {!manualEnded && (
                          <button
                            type="button"
                            data-testid="word-share-btn"
                            onClick={handleShareGrid}
                            className="gh-btn-secondary min-h-[40px] px-3.5 py-1.5 text-xs font-bold"
                          >
                            {copiedShare ? (
                              <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                            ) : (
                              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>{copiedShare ? 'Copied' : 'Share Grid'}</span>
                          </button>
                        )}
                      </>
                    }
                  />
                </div>
              );
            })()}
          </GamePlayArena>
        </section>

        <div className="min-w-0 space-y-4 lg:col-start-2 lg:row-start-1 lg:row-span-2">
          <GameLeaderboard gameId="word-sprint" gameName="Word Sprint" auth={auth} localBest={bestScore} />
        </div>

        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <HowToPlayCard
            storageKey="word-sprint"
            title="How to play"
            goal="Find the hidden 5-letter word within 6 guesses using tile colors after each submitted word."
            controls={[
              { label: 'Enter letters', value: 'Type A-Z on your keyboard or tap the on-screen QWERTY keys' },
              { label: 'Submit or delete', value: 'Enter to check your guess, Backspace to erase a letter' },
              { label: 'Modes and hint', value: 'Toggle Daily Word vs Endless Chill, or reveal 1 unguessed letter' },
            ]}
            tips={[
              'Green marks the exact spot, amber marks another spot in the word, and slate means absent.',
              'Try common vowels and consonants early to rule out letters quickly.',
            ]}
          />
        </div>
      </div>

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
