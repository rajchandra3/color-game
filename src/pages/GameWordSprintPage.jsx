import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  Delete,
  Film,
  Flame,
  RotateCcw,
  Share2,
  Trophy,
  Type,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
import { GameLeaderboard } from '../components/GameLeaderboard.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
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
  buildWordShareText,
  computeWordScore,
  evaluateWordGuess,
  getDailyWord,
  getDayNumber,
  getIstDateKey,
  isValidGuess,
  mergeKeyboardStates,
  pickHintIndex,
  pickRandomWord,
} from '../services/games/wordSprintEngine.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import { playClickSound, playKeyTapSound, playLossSound, playWinSound, triggerHaptic } from '../services/sound.js';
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
    return 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500';
  }
  if (status === 'present') {
    return 'border-amber-500 bg-amber-500 text-white dark:border-amber-400 dark:bg-amber-500';
  }
  if (status === 'absent') {
    return 'border-slate-500 bg-slate-500 text-white dark:border-slate-600 dark:bg-slate-700';
  }
  if (hasLetter) {
    return 'border-paper-ink/60 bg-paper-card text-paper-ink dark:border-graphite-ink/60 dark:bg-graphite-card dark:text-graphite-ink sb-tile-pop';
  }
  if (isHinted) {
    return 'border-dashed border-emerald-500/70 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
  }
  return 'border-paper-border bg-paper-surface text-paper-ink dark:border-graphite-border dark:bg-graphite-surface dark:text-graphite-ink';
}

function getKeyClasses(keyState) {
  if (keyState === 'correct') {
    return 'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500 dark:border-emerald-500';
  }
  if (keyState === 'present') {
    return 'bg-amber-500 text-white border-amber-500';
  }
  if (keyState === 'absent') {
    return 'bg-slate-500/85 text-white border-slate-500/85 dark:bg-slate-700 dark:border-slate-700 opacity-85';
  }
  return 'bg-paper-surface dark:bg-graphite-surface border-paper-border dark:border-graphite-border text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40 dark:hover:border-graphite-ink/40';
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
    requestAutoFullscreen,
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
    (nextMode = 'endless', exclude = targetWord) => {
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
      setLastScore(0);
      setIsNewBest(false);
      setHintedLetters({});
      setHintUsed(false);
      setShakeRow(-1);
      setStatusNotice('');
      setCopiedShare(false);
      resetExitPreference();
      startedAtRef.current = Date.now();
      if (hasStartedRef.current || isFullscreenRef.current) {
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
        setLastScore(saved?.score || 0);
        setIsNewBest(false);
        setHintedLetters(saved?.hintedLetters || {});
        setHintUsed(Boolean(saved?.hintUsed));
        setShakeRow(-1);
        setStatusNotice('');
        setCopiedShare(false);
        startedAtRef.current = Date.now();
        if (hasStartedRef.current || isFullscreenRef.current) {
          trackGameStarted({ gameId: 'word-sprint', mode: 'daily', restart: false });
        }
      } else {
        startEndlessWord('endless', targetWord);
      }
    },
    [dailyTarget, dateKey, mode, startEndlessWord, targetWord]
  );

  const handleStartFullscreen = useCallback(() => {
    const firstStart = !hasStartedRef.current;
    playClickSound();
    setHasStarted(true);
    setIsPaused(false);
    if (firstStart) {
      startedAtRef.current = Date.now();
      trackGameStarted({ gameId: 'word-sprint', mode, restart: false });
    }
    enterFullscreen();
  }, [enterFullscreen, mode]);

  const handleExitFullscreen = useCallback(() => {
    if (hasStartedRef.current && status === 'playing') {
      setIsPaused(true);
    }
    exitFullscreen();
  }, [exitFullscreen, status]);

  const handleResumeFullscreen = useCallback(() => {
    playClickSound();
    setHasStarted(true);
    setIsPaused(false);
    enterFullscreen();
  }, [enterFullscreen]);

  const handleEndGame = useCallback(() => {
    playClickSound();
    setHasStarted(false);
    setIsPaused(false);
    setCurrentGuess('');
    setStatusNotice('');
    if (mode === 'endless') {
      startEndlessWord('endless', targetWord);
    }
    exitFullscreen();
  }, [exitFullscreen, mode, startEndlessWord, targetWord]);

  const handleTypeLetter = useCallback(
    (letter) => {
      if (!isFullscreenRef.current || isPausedRef.current) return;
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
    if (!isFullscreenRef.current || isPausedRef.current) return;
    if (status !== 'playing') return;
    if (currentGuess.length === 0) return;
    playKeyTapSound();
    setCurrentGuess((prev) => prev.slice(0, -1));
    setStatusNotice('');
  }, [currentGuess.length, status]);

  const handleSubmitGuess = useCallback(() => {
    if (!isFullscreenRef.current || isPausedRef.current) return;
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

    setRows(nextRows);
    setCurrentGuess('');
    setKeyStates(nextKeyStates);
    setStatus(nextStatus);
    setStatusNotice('');

    if (!isWin && !isLoss) {
      triggerHaptic('confirm');
    }

    if (isWin || isLoss) {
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

      const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      const rec = recordGameResult({
        gameId: 'word-sprint',
        score: earnedScore,
        label: earnedScore > 0 ? `${earnedScore} pts` : `${bestScore} pts`,
        xpEarned: isWin ? 15 : 5,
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
      if (!isFullscreenRef.current || isPausedRef.current) return;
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
    if (status !== 'playing' || hintUsed) return;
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
    hintUsed,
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

  const activeRowIndex = rows.length;

  return (
    <AppShell
      routeKey="game-word-sprint"
      contentGroup="study_break_word_sprint"
      gameId="word-sprint"
      auth={auth}
      showVaultRail={false}
      localSessionStats={{ score: lastScore || bestScore, streak }}
    >
      <div className="space-y-4">
        <section className="relative rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-3 sm:p-6 space-y-4">
          <CelebrationBurst trigger={burstTick} variant="win" />

          {/* Header & HUD */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-paper-border dark:border-graphite-border">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <Type className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h1 className="font-display text-lg sm:text-xl font-medium tracking-tight text-paper-ink dark:text-graphite-ink">
                  Word Sprint
                </h1>
                <p className="text-xs text-paper-muted dark:text-graphite-muted">
                  Guess the 5-letter word in 6 tries · {mode === 'daily' ? `Daily #${dayNumber}` : 'Endless Chill'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                data-testid="word-sprint-streak"
                className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-center"
              >
                <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                  <Flame className="h-3 w-3 text-amber-500" aria-hidden="true" />
                  <span>Streak</span>
                </div>
                <div className="font-mono text-sm font-medium tabular-nums">{streak}</div>
              </div>

              <div
                data-testid="word-sprint-best"
                className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-center"
              >
                <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                  <Trophy className="h-3 w-3" aria-hidden="true" />
                  <span>Best</span>
                </div>
                <div className="font-mono text-sm font-medium tabular-nums text-emerald-800 dark:text-emerald-300">
                  {bestScore > 0 ? `${bestScore} pts` : '—'}
                </div>
              </div>
            </div>
          </div>

          {/* Mode Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="inline-flex items-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-1"
              role="tablist"
              aria-label="Word Sprint modes"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'daily'}
                data-testid="word-mode-daily"
                onClick={() => handleModeSwitch('daily')}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                  mode === 'daily'
                    ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg'
                    : 'text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink'
                }`}
              >
                <Calendar className="h-3 w-3" aria-hidden="true" />
                <span>Daily Word</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'endless'}
                data-testid="word-mode-endless"
                onClick={() => handleModeSwitch('endless')}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                  mode === 'endless'
                    ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg'
                    : 'text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink'
                }`}
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Endless Chill</span>
              </button>
            </div>
          </div>

          <GamePlayArena
            active={isFullscreen}
            requireFullscreen={true}
            paused={isPaused && status === 'playing'}
            ended={status !== 'playing'}
            title={mode === 'daily' ? `Word Sprint · Daily #${dayNumber}` : 'Word Sprint · Endless Chill'}
            musicMood="focus"
            musicPlaying={isFullscreen && !isPaused && status === 'playing'}
            metrics={[
              { label: 'Tries', value: `${rows.length}/${MAX_ATTEMPTS}`, accent: true },
              { label: 'Streak', value: streak },
            ]}
            headerActions={
              isFullscreen ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="word-hint-btn"
                    disabled={status !== 'playing' || hintUsed}
                    onClick={handleRevealHint}
                    aria-label={hintUsed ? 'Hint used' : 'Reveal letter hint'}
                    className="sb-touch-hit inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-full md:rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 text-xs font-semibold text-amber-800 dark:text-amber-300 backdrop-blur-md shadow-sm md:backdrop-blur-none md:shadow-none disabled:opacity-45 disabled:cursor-not-allowed hover:bg-amber-500/20 transition-colors"
                  >
                    <Film className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{hintUsed ? 'Used' : 'Hint'}</span>
                  </button>
                  {mode === 'endless' && (
                    <button
                      type="button"
                      data-testid="word-new-endless-btn"
                      onClick={() => {
                        playClickSound();
                        startEndlessWord('endless', targetWord);
                        setHasStarted(true);
                        setIsPaused(false);
                        enterFullscreen();
                      }}
                      aria-label="New endless word"
                      className="sb-touch-hit inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-full md:rounded-lg border border-paper-border/80 dark:border-graphite-border/80 bg-paper-card/80 dark:bg-graphite-card/80 px-2.5 text-xs font-semibold text-paper-ink dark:text-graphite-ink backdrop-blur-md shadow-sm md:backdrop-blur-none md:shadow-none hover:border-paper-ink/40 transition-colors"
                    >
                      <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="hidden sm:inline">New</span>
                    </button>
                  )}
                </div>
              ) : null
            }
            onStartFullscreen={handleStartFullscreen}
            onResume={handleResumeFullscreen}
            onEndGame={handleEndGame}
            onExit={handleExitFullscreen}
            stageClassName={isFullscreen ? 'px-2 pt-[max(3.25rem,calc(env(safe-area-inset-top)+2.75rem))] pb-1 md:p-4 flex-col' : ''}
            controls={
              <div
                data-testid="word-sprint-keyboard"
                aria-label="On-screen QWERTY keyboard"
                className="sb-play-surface -mx-1.5 px-0.5 sm:mx-auto sm:px-0 w-[calc(100%+0.75rem)] sm:w-full max-w-[490px] space-y-1.5 pt-1 select-none"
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
                          className={`inline-flex h-11 sm:h-12 items-center justify-center rounded-xl border font-display text-xs sm:text-sm font-medium transition-colors active:scale-95 ${
                            isWide ? 'px-2.5 sm:px-3.5 min-w-[54px] sm:min-w-[64px]' : 'flex-1 max-w-[44px]'
                          } ${isWide ? 'bg-paper-surface dark:bg-graphite-surface border-paper-border dark:border-graphite-border text-paper-ink dark:text-graphite-ink hover:border-paper-ink/40' : getKeyClasses(state)}`}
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
            }
          >
          {/* 6x5 Word Grid */}
          <div
            data-testid="word-sprint-board"
            role="grid"
            aria-label="Word Sprint 6 by 5 letter board"
            className={`mx-auto select-none ${
              isFullscreen
                ? 'w-full max-w-[min(92vw,48dvh)] sm:max-w-[360px] space-y-1.5 sm:space-y-2'
                : 'w-full max-w-[330px] space-y-2'
            }`}
          >
            {Array.from({ length: MAX_ATTEMPTS }, (_, r) => {
              const submitted = rows[r];
              const isActive = status === 'playing' && r === activeRowIndex;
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
                        className={`aspect-square flex items-center justify-center rounded-xl border-2 font-display text-xl sm:text-2xl font-medium tabular-nums transition-colors ${
                          submitted ? 'sb-word-flip' : ''
                        } ${getTileClasses(tileStatus, Boolean(letter), Boolean(hintChar))}`}
                      >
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
              className="text-center text-xs font-semibold text-amber-700 dark:text-amber-300"
            >
              {statusNotice}
            </div>
          )}

          {/* Post-Game Result Card */}
          {status !== 'playing' && (() => {
            const shareMoment = buildWordSprintShareMoment({
              status,
              attempts: rows.length,
              maxAttempts: MAX_ATTEMPTS,
              mode,
              dayNumber,
              streak,
            });
            return (
            <div
              data-testid="word-sprint-result"
              role="status"
              className={`sb-tile-pop rounded-2xl border p-3 sm:p-4 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 ${
                status === 'won'
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : 'border-pigment-red/40 bg-pigment-red/10'
              }`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-base font-medium text-paper-ink dark:text-graphite-ink">
                    {status === 'won'
                      ? `Solved in ${rows.length}/${MAX_ATTEMPTS}`
                      : `Word was ${targetWord}`}
                  </span>
                  {isNewBest && (
                    <span
                      data-testid="word-sprint-new-best"
                      className="rounded-full bg-amber-600 px-2 py-0.5 font-mono text-[10px] font-medium text-white"
                    >
                      New best
                    </span>
                  )}
                </div>
                <p className="font-mono text-xs text-paper-muted dark:text-graphite-muted tabular-nums">
                  {status === 'won'
                    ? `+${lastScore} pts · +15 XP`
                    : 'Nice try · +5 XP · Play Endless Chill for another word'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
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
                <button
                  type="button"
                  data-testid="word-share-btn"
                  onClick={handleShareGrid}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3.5 py-1.5 text-xs font-semibold hover:border-paper-ink/40 transition-colors"
                >
                  {copiedShare ? (
                    <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                  ) : (
                    <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedShare ? 'Copied' : 'Share Grid'}</span>
                </button>

                {mode === 'daily' ? (
                  <button
                    type="button"
                    data-testid="word-play-endless-cta"
                    onClick={() => {
                      playClickSound();
                      startEndlessWord('endless', targetWord);
                      setHasStarted(true);
                      setIsPaused(false);
                      enterFullscreen();
                    }}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 transition-colors"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Play Endless</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="word-next-endless-btn"
                    onClick={() => {
                      playClickSound();
                      startEndlessWord('endless', targetWord);
                      setHasStarted(true);
                      setIsPaused(false);
                      enterFullscreen();
                    }}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 transition-colors"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Next Word</span>
                  </button>
                )}
              </div>
            </div>
            );
          })()}
          </GamePlayArena>
        </section>

        <GameLeaderboard gameId="word-sprint" gameName="Word Sprint" auth={auth} localBest={bestScore} />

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
