import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, Film, Maximize2, Play, RotateCcw, Sparkles, Zap } from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
import { GameLeaderboard } from '../components/GameLeaderboard.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
import { RewardedVideoModal } from '../components/RewardedVideoModal.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useGameFullscreen } from '../hooks/useGameFullscreen.js';
import { useRewardedShowcase } from '../hooks/useRewardedShowcase.js';
import { unlockActionAds } from '../services/adsManager.js';
import { trackEvent, trackGameCompleted, trackGameStarted, trackUsageAction } from '../services/analytics.js';
import {
  PAD_COLORS,
  PULSE_MODES,
  computeCompletedLevels,
  computePulseScore,
  createSequence,
  evaluateTap,
  extendSequence,
} from '../services/games/memoryPulseEngine.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import { playClickSound, playLossSound, playNoteSound, playWinSound, triggerHaptic } from '../services/sound.js';
import { readStudyBreakProfile, recordGameResult } from '../services/studyBreakProfile.js';

const BEST_LEVEL_STORAGE_KEY = 'sb_memory_pulse_best';

const CROSS_GAMES = [
  { id: 'hub', label: 'All Games', href: '/' },
  { id: 'color-tile', label: 'Color Tile 3D', href: '/color-tile/' },
  { id: '2048', label: '2048 Chill', href: '/games/2048/' },
  { id: 'block-fit', label: 'Block Fit', href: '/games/block-fit/' },
  { id: 'word-sprint', label: 'Word Sprint', href: '/games/word-sprint/' },
  { id: 'tile-match', label: 'Tile Match', href: '/games/tile-match/' },
  { id: 'reaction-tap', label: 'Reaction Tap', href: '/games/reaction-tap/' },
  { id: 'snake-zen', label: 'Snake Zen', href: '/games/snake-zen/' },
];

function readInitialBestLevel() {
  let localBest = 0;
  try {
    localBest = Number(window.localStorage?.getItem(BEST_LEVEL_STORAGE_KEY) || 0) || 0;
  } catch {
    localBest = 0;
  }
  let profileBest = 0;
  try {
    const profile = readStudyBreakProfile?.();
    const raw = profile?.bestScores?.['memory-pulse'];
    profileBest = typeof raw === 'number' ? raw : Number(raw?.score || 0) || 0;
  } catch {
    profileBest = 0;
  }
  return Math.max(localBest, profileBest);
}

function persistBestLevel(level) {
  try {
    window.localStorage?.setItem(BEST_LEVEL_STORAGE_KEY, String(level));
  } catch {
    // Ignore storage errors
  }
}

export function GameMemoryPulsePage() {
  const auth = useAuth();
  const rewarded = useRewardedShowcase();
  const {
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
    requestAutoFullscreen,
    resetExitPreference,
  } = useGameFullscreen(false);

  const [mode, setMode] = useState('zen'); // 'zen' | 'speed'
  const [phase, setPhase] = useState('idle'); // 'idle' | 'showing' | 'input' | 'gameover'
  const [isPaused, setIsPaused] = useState(false);
  const [sequence, setSequence] = useState([]);
  const [inputIndex, setInputIndex] = useState(0);
  const [level, setLevel] = useState(0);
  const [score, setScore] = useState(0);
  const [bestLevel, setBestLevel] = useState(() => readInitialBestLevel());
  const [activePad, setActivePad] = useState(null);
  const [pulseTick, setPulseTick] = useState(0);
  const [missedPad, setMissedPad] = useState(null);
  const [expectedPad, setExpectedPad] = useState(null);
  const [secondChanceUsed, setSecondChanceUsed] = useState(false);
  const [isNewBest, setIsNewBest] = useState(false);
  const [levelUpBurst, setLevelUpBurst] = useState({ tick: 0, points: 0 });
  const [boardHalo, setBoardHalo] = useState(false);
  const [boardShake, setBoardShake] = useState(false);
  const [burstTick, setBurstTick] = useState(0);
  const [burstVariant, setBurstVariant] = useState('milestone');
  const [statusMessage, setStatusMessage] = useState('Tap Start Pulse to hear the first studio tone.');

  const timersRef = useRef([]);
  const tapGlowTimerRef = useRef(null);
  const runStartRef = useRef(Date.now());
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const isFullscreenRef = useRef(isFullscreen);
  isFullscreenRef.current = isFullscreen;
  const pausedFromPhaseRef = useRef('idle');
  const tapHandlerRef = useRef(null);

  const clearScheduledTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
    if (tapGlowTimerRef.current) {
      window.clearTimeout(tapGlowTimerRef.current);
      tapGlowTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearScheduledTimers();
    };
  }, [clearScheduledTimers]);

  const scheduleTimer = useCallback((fn, delayMs) => {
    const id = window.setTimeout(fn, delayMs);
    timersRef.current.push(id);
    return id;
  }, []);

  const flashTapPad = useCallback((padId) => {
    if (tapGlowTimerRef.current) {
      window.clearTimeout(tapGlowTimerRef.current);
      tapGlowTimerRef.current = null;
    }
    setActivePad(padId);
    setPulseTick((t) => t + 1);
    tapGlowTimerRef.current = window.setTimeout(() => {
      setActivePad((curr) => (curr === padId ? null : curr));
      tapGlowTimerRef.current = null;
    }, 200);
  }, []);

  const playSequence = useCallback(
    (seq, targetMode = mode) => {
      clearScheduledTimers();
      const cfg = PULSE_MODES[targetMode] || PULSE_MODES.zen;
      setPhase('showing');
      phaseRef.current = 'showing';
      setInputIndex(0);
      setMissedPad(null);
      setExpectedPad(null);
      setBoardShake(false);
      setStatusMessage(`Listen & watch (${seq.length} ${seq.length === 1 ? 'note' : 'notes'})…`);

      seq.forEach((padId, stepIdx) => {
        const startAt = 260 + stepIdx * cfg.stepIntervalMs;
        scheduleTimer(() => {
          setActivePad(padId);
          setPulseTick((t) => t + 1);
          playNoteSound(padId);
        }, startAt);

        scheduleTimer(() => {
          setActivePad((curr) => (curr === padId ? null : curr));
        }, startAt + cfg.glowDurationMs);
      });

      const finishAt = 260 + seq.length * cfg.stepIntervalMs + 120;
      scheduleTimer(() => {
        setActivePad(null);
        setPhase('input');
        phaseRef.current = 'input';
        setStatusMessage('Your turn — repeat the sequence.');
      }, finishAt);
    },
    [clearScheduledTimers, mode, scheduleTimer]
  );

  const startNewRun = useCallback(
    (targetMode = mode) => {
      clearScheduledTimers();
      playClickSound();
      const initialSeq = createSequence(1);
      const isRestart = phase !== 'idle';
      setIsPaused(false);
      isPausedRef.current = false;
      setSequence(initialSeq);
      setInputIndex(0);
      setLevel(1);
      setScore(0);
      setSecondChanceUsed(false);
      setIsNewBest(false);
      setMissedPad(null);
      setExpectedPad(null);
      setBoardHalo(false);
      setBoardShake(false);
      setLevelUpBurst({ tick: 0, points: 0 });
      runStartRef.current = Date.now();
      resetExitPreference();
      enterFullscreen();
      trackGameStarted({ gameId: 'memory-pulse', mode: targetMode, restart: isRestart });
      playSequence(initialSeq, targetMode);
    },
    [clearScheduledTimers, enterFullscreen, mode, phase, playSequence, resetExitPreference]
  );

  const handleExitFullscreen = useCallback(() => {
    if (phaseRef.current === 'showing' || phaseRef.current === 'input') {
      pausedFromPhaseRef.current = phaseRef.current;
      clearScheduledTimers();
      setActivePad(null);
      setIsPaused(true);
    }
    exitFullscreen();
  }, [clearScheduledTimers, exitFullscreen]);

  const handleResumeFullscreen = useCallback(() => {
    playClickSound();
    if (phaseRef.current === 'idle' || phaseRef.current === 'gameover') {
      startNewRun(mode);
      return;
    }
    setIsPaused(false);
    isPausedRef.current = false;
    enterFullscreen();
    if (pausedFromPhaseRef.current === 'showing' && sequence.length > 0) {
      playSequence(sequence, mode);
    }
  }, [enterFullscreen, mode, playSequence, sequence, startNewRun]);

  const handleEndGame = useCallback(() => {
    clearScheduledTimers();
    playClickSound();
    setPhase('idle');
    phaseRef.current = 'idle';
    setIsPaused(false);
    isPausedRef.current = false;
    setSequence([]);
    setInputIndex(0);
    setLevel(0);
    setScore(0);
    setActivePad(null);
    setMissedPad(null);
    setExpectedPad(null);
    setSecondChanceUsed(false);
    setIsNewBest(false);
    setBoardHalo(false);
    setBoardShake(false);
    setLevelUpBurst({ tick: 0, points: 0 });
    setStatusMessage('Tap Start Pulse to hear the first studio tone.');
    exitFullscreen();
  }, [clearScheduledTimers, exitFullscreen]);

  const handleModeSwitch = useCallback(
    (nextMode) => {
      if (nextMode === mode && phase === 'idle') return;
      clearScheduledTimers();
      playClickSound();
      setMode(nextMode);
      setPhase('idle');
      phaseRef.current = 'idle';
      setSequence([]);
      setInputIndex(0);
      setLevel(0);
      setScore(0);
      setActivePad(null);
      setMissedPad(null);
      setExpectedPad(null);
      setSecondChanceUsed(false);
      setIsNewBest(false);
      setBoardHalo(false);
      setBoardShake(false);
      setLevelUpBurst({ tick: 0, points: 0 });
      setStatusMessage(`${PULSE_MODES[nextMode].description}. Tap Start Pulse when ready.`);
    },
    [clearScheduledTimers, mode, phase]
  );

  const handlePadTap = useCallback(
    (padId) => {
      if (!isFullscreenRef.current || isPausedRef.current) return;
      if (phase === 'showing' || phase === 'gameover') return;

      playNoteSound(padId);
      triggerHaptic('tap');
      flashTapPad(padId);

      if (phase === 'idle') {
        setStatusMessage(
          `Previewing ${PAD_COLORS[padId]?.name} (${PAD_COLORS[padId]?.note}) — tap Start Pulse to play.`
        );
        return;
      }

      const evalRes = evaluateTap(sequence, inputIndex, padId);
      if (!evalRes.correct) {
        clearScheduledTimers();
        playLossSound();
        setMissedPad(padId);
        setExpectedPad(evalRes.expectedPad);
        setBoardShake(true);
        setPhase('gameover');
        phaseRef.current = 'gameover';

        const completedLevels = computeCompletedLevels(level);
        setStatusMessage(
          completedLevels > 0
            ? `Missed on Level ${level} (${completedLevels} cleared) — expected ${PAD_COLORS[evalRes.expectedPad]?.name || 'pad'}.`
            : `Missed on Level 1 (0 completed) — expected ${PAD_COLORS[evalRes.expectedPad]?.name || 'pad'}.`
        );

        unlockActionAds({ trigger: 'memory_pulse_over' });
        requestInterRunBreak();

        let finalNewBest = isNewBest;
        if (completedLevels > 0) {
          const rec = recordGameResult({
            gameId: 'memory-pulse',
            score: completedLevels,
            label: `Lvl ${completedLevels}`,
            xpEarned: 15,
            incrementSession: true,
          });
          if (completedLevels > bestLevel || rec?.isNewBest) {
            const nextBest = Math.max(bestLevel, completedLevels);
            setBestLevel(nextBest);
            persistBestLevel(nextBest);
            setIsNewBest(true);
            finalNewBest = true;
            setBurstVariant('milestone');
            setBurstTick((t) => t + 1);
          }
        }

        const durationSec = Math.max(1, Math.round((Date.now() - runStartRef.current) / 1000));
        trackGameCompleted({
          gameId: 'memory-pulse',
          mode,
          score,
          durationSec,
          level: completedLevels,
          won: completedLevels > 0,
          isNewBest: Boolean(finalNewBest && completedLevels > 0),
        });
        return;
      }

      if (evalRes.completed) {
        const clearedLevel = level;
        const nextScore = computePulseScore(clearedLevel, mode);
        const pointsDelta = Math.max(0, nextScore - score);
        const nextLevel = clearedLevel + 1;

        setScore(nextScore);
        setLevelUpBurst((prev) => ({ tick: prev.tick + 1, points: pointsDelta }));
        setBoardHalo(true);
        scheduleTimer(() => setBoardHalo(false), 620);

        if (clearedLevel > bestLevel) {
          const hadPriorBest = bestLevel > 0;
          setBestLevel(clearedLevel);
          persistBestLevel(clearedLevel);
          setIsNewBest(true);
          recordGameResult({
            gameId: 'memory-pulse',
            score: clearedLevel,
            label: `Lvl ${clearedLevel}`,
            xpEarned: 0,
            incrementSession: false,
          });
          if (hadPriorBest) {
            setBurstVariant('combo');
            setBurstTick((t) => t + 1);
          }
        }

        if (clearedLevel > 0 && clearedLevel % 3 === 0) {
          setBurstVariant('milestone');
          setBurstTick((t) => t + 1);
        }

        const nextSeq = extendSequence(sequence);
        setSequence(nextSeq);
        setLevel(nextLevel);
        setInputIndex(0);
        setPhase('showing');
        phaseRef.current = 'showing';
        setStatusMessage(`Level ${clearedLevel} cleared. Next sequence…`);
        playWinSound(Math.min(clearedLevel, 6));

        scheduleTimer(() => {
          playSequence(nextSeq, mode);
        }, 650);
      } else {
        setInputIndex(evalRes.nextIndex);
      }
    },
    [
      bestLevel,
      clearScheduledTimers,
      flashTapPad,
      inputIndex,
      isNewBest,
      level,
      mode,
      phase,
      playSequence,
      scheduleTimer,
      score,
      sequence,
    ]
  );

  tapHandlerRef.current = handlePadTap;

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!isFullscreenRef.current || isPausedRef.current) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('[role="dialog"], dialog[open]')) return;
      if (e.repeat) return;

      if (e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < PAD_COLORS.length) {
          e.preventDefault();
          tapHandlerRef.current?.(idx);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handlePeekReplay = useCallback(async () => {
    if (phase !== 'input' || sequence.length === 0) return;
    playClickSound();
    const res = await rewarded.runRewardedVideo({
      placement: 'peek_replay',
      streak: level,
    });
    if (res?.granted) {
      trackEvent('memory_pulse_peek_replay', { level, mode });
      playSequence(sequence, mode);
    }
  }, [level, mode, phase, playSequence, rewarded, sequence]);

  const handleSecondChance = useCallback(async () => {
    if (phase !== 'gameover' || secondChanceUsed || sequence.length === 0) return;
    playClickSound();
    const res = await rewarded.runRewardedVideo({
      placement: 'second_chance',
      streak: level,
    });
    if (res?.granted) {
      setSecondChanceUsed(true);
      setMissedPad(null);
      setExpectedPad(null);
      setBoardShake(false);
      trackEvent('memory_pulse_second_chance', { level, mode });
      playSequence(sequence, mode);
    }
  }, [level, mode, phase, playSequence, rewarded, secondChanceUsed, sequence]);

  const completedLevels = computeCompletedLevels(level);

  return (
    <AppShell
      routeKey="game-memory-pulse"
      contentGroup="study_break_memory_pulse"
      gameId="memory-pulse"
      auth={auth}
      showVaultRail={false}
      localSessionStats={{ score, streak: level }}
    >
      <section className="relative rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-3 sm:p-6 space-y-4">
        {/* Header + HUD */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-paper-border dark:border-graphite-border">
          <div>
            <h1 className="font-display text-lg sm:text-xl font-medium tracking-tight text-paper-ink dark:text-graphite-ink">
              Memory Pulse
            </h1>
            <p className="text-xs text-paper-muted dark:text-graphite-muted">
              Listen to the pentatonic studio pads and echo back the sequence.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              data-testid="pulse-level-badge"
              className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-center"
            >
              <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                Level
              </div>
              <div className="font-mono text-sm font-semibold tabular-nums">{level}</div>
            </div>

            <div className="relative">
              <div
                key={`pulse-score-${levelUpBurst.tick}`}
                data-testid="pulse-score-badge"
                className={`rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-center ${
                  levelUpBurst.tick > 0 ? 'sb-score-bump' : ''
                }`}
              >
                <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                  Score
                </div>
                <div className="font-mono text-sm font-semibold tabular-nums">{score}</div>
              </div>
              {levelUpBurst.tick > 0 && (
                <span
                  key={`lvl-up-${levelUpBurst.tick}`}
                  data-testid="pulse-levelup-burst"
                  className="pointer-events-none absolute -top-3.5 right-0 whitespace-nowrap rounded-full bg-emerald-600 px-2 py-0.5 font-mono text-[10px] font-medium text-white shadow-sm sb-float-delta"
                >
                  Level up +{levelUpBurst.points}
                </span>
              )}
            </div>

            <div
              data-testid="pulse-best-badge"
              className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-center"
            >
              <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                Best lvl
              </div>
              <div className="font-mono text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                {bestLevel}
              </div>
            </div>
          </div>
        </div>

        {/* Mode Pills + Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-1">
            {Object.values(PULSE_MODES).map((m) => {
              const active = mode === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  data-testid={`pulse-mode-${m.key}`}
                  onClick={() => handleModeSwitch(m.key)}
                  className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-paper-ink text-paper-card dark:bg-graphite-ink dark:text-graphite-bg'
                      : 'text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink'
                  }`}
                >
                  {m.key === 'speed' ? (
                    <Zap className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {phase === 'input' && (
              <button
                type="button"
                onClick={handlePeekReplay}
                data-testid="pulse-peek-btn"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/15 transition-colors"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Peek Replay</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleResumeFullscreen}
              data-testid="memory-fullscreen-btn"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-xs font-semibold hover:border-paper-ink/40 transition-colors"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Full Screen</span>
            </button>

            <button
              type="button"
              onClick={() => startNewRun(mode)}
              data-testid="pulse-start-btn"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-paper-ink dark:bg-graphite-ink px-3.5 py-1.5 text-xs font-semibold text-paper-card dark:text-graphite-bg hover:opacity-90 transition-opacity"
            >
              {phase === 'idle' ? (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{phase === 'idle' ? 'Start Pulse' : 'Restart'}</span>
            </button>
          </div>
        </div>

        {/* Status & Sequence Progress Dots */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2">
          <span
            data-testid="pulse-status-text"
            role="status"
            className="text-xs font-medium text-paper-ink dark:text-graphite-ink"
          >
            {statusMessage}
          </span>

          <div
            data-testid="pulse-progress-dots"
            aria-label="Sequence progress"
            className="flex flex-wrap items-center gap-1.5"
          >
            {sequence.length === 0 ? (
              <span className="font-mono text-[11px] text-paper-muted dark:text-graphite-muted">
                Ready
              </span>
            ) : (
              sequence.map((_, idx) => {
                const done = phase === 'input' && idx < inputIndex;
                const current = phase === 'input' && idx === inputIndex;
                return (
                  <span
                    key={idx}
                    className={`h-2.5 w-2.5 rounded-full transition-all ${
                      done
                        ? 'bg-emerald-500 scale-100'
                        : current
                          ? 'bg-amber-500 scale-125 ring-2 ring-amber-500/35'
                          : 'bg-paper-border dark:bg-graphite-border'
                    }`}
                  />
                );
              })
            )}
          </div>
        </div>

        {/* 3x3 Musical Studio Pad Grid inside Fullscreen Gameplay Arena */}
        <GamePlayArena
          active={isFullscreen}
          requireFullscreen={true}
          paused={isPaused && (phase === 'showing' || phase === 'input')}
          ended={phase === 'gameover'}
          title="Memory Pulse"
          musicMood="focus"
          musicPlaying={false}
          metrics={[
            { label: 'Level', value: level },
            { label: 'Best', value: bestLevel, accent: true },
          ]}
          headerActions={null}
          onStartFullscreen={handleResumeFullscreen}
          onResume={handleResumeFullscreen}
          onEndGame={handleEndGame}
          onExit={handleExitFullscreen}
          controls={
            phase === 'gameover' ? (
              <div className="w-full max-w-[480px] mx-auto">
                {/* Game Over Card */}
                <div
                  data-testid="pulse-gameover-card"
                  className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-base font-medium text-paper-ink dark:text-graphite-ink">
                        {completedLevels > 0
                          ? `Cleared ${completedLevels} ${completedLevels === 1 ? 'Level' : 'Levels'} (Missed Lvl ${level})`
                          : 'Missed at Level 1 (0 completed)'}
                      </span>
                      {isNewBest && completedLevels > 0 && (
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                          New best
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-xs text-paper-muted dark:text-graphite-muted tabular-nums">
                      Score {score} · {PULSE_MODES[mode].label}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!secondChanceUsed && (
                      <button
                        type="button"
                        onClick={handleSecondChance}
                        data-testid="pulse-second-chance-btn"
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/15 transition-colors"
                      >
                        <Film className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Second Chance</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => startNewRun(mode)}
                      data-testid="pulse-play-again-btn"
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-paper-ink dark:bg-graphite-ink px-4 py-2 text-xs font-semibold text-paper-card dark:text-graphite-bg hover:opacity-90 transition-opacity"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Play Again</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : null
          }
        >
          <div
            className={`relative sb-play-surface touch-none overscroll-none mx-auto ${
              isFullscreen
                ? 'w-[min(94vw,64dvh)] max-w-[500px] pt-[max(3.25rem,calc(env(safe-area-inset-top)+2.5rem))] md:pt-0'
                : 'w-full max-w-[360px]'
            }`}
          >
            <CelebrationBurst trigger={burstTick} variant={burstVariant} />
            {isFullscreen && phase !== 'gameover' && (
              <div className="mb-3 flex justify-center">
                <span
                  data-testid="memory-turn-pill"
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-medium ${
                    phase === 'input'
                      ? 'border-emerald-600/40 bg-emerald-600/10 text-emerald-800 dark:border-emerald-400/40 dark:text-emerald-300'
                      : 'border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface text-paper-ink dark:text-graphite-ink'
                  }`}
                >
                  {phase === 'showing'
                    ? level > 1
                      ? `Nice — Level ${level} · Watch ${sequence.length} notes`
                      : `Listen closely · ${sequence.length} ${sequence.length === 1 ? 'note' : 'notes'}`
                    : phase === 'input'
                      ? `Your turn · ${inputIndex} / ${sequence.length}`
                      : 'Tap Start Pulse to begin'}
                </span>
              </div>
            )}
            <div
              data-testid="pulse-pad-grid"
              className={`grid grid-cols-3 gap-2.5 sm:gap-3 rounded-2xl p-1.5 transition-shadow ${
                boardHalo ? 'ct-win-stage-glow ring-2 ring-emerald-500/45' : ''
              } ${boardShake ? 'ct-loss-shake' : ''}`}
            >
              {PAD_COLORS.map((pad) => {
                const isLit = activePad === pad.id;
                const isMiss = missedPad === pad.id;
                const isExpected = phase === 'gameover' && expectedPad === pad.id;
                return (
                  <button
                    key={pad.id}
                    type="button"
                    disabled={phase === 'showing' || phase === 'gameover'}
                    onClick={() => handlePadTap(pad.id)}
                    data-testid={`pulse-pad-${pad.id}`}
                    aria-label={`${pad.name} pad ${pad.note}, key ${pad.keyHint}`}
                    className={`relative overflow-hidden aspect-square rounded-2xl border-2 p-2.5 flex flex-col justify-between items-start text-left transition-all duration-150 disabled:cursor-default ${
                      isLit
                        ? `${pad.activeBg} border-white text-white scale-[0.97] shadow-lg`
                        : isMiss
                          ? 'bg-pigment-red/25 border-pigment-red text-paper-ink dark:text-graphite-ink'
                          : isExpected
                            ? `${pad.softBg} border-emerald-500 ring-2 ring-emerald-500/50 text-paper-ink dark:text-graphite-ink`
                            : `${pad.softBg} ${pad.border} text-paper-ink dark:text-graphite-ink hover:brightness-105 active:scale-[0.97]`
                    }`}
                  >
                    {isLit && (
                      <span
                        key={`pulse-${pad.id}-${pulseTick}`}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-white/80 sb-pad-pulse sb-ripple-ring"
                      />
                    )}
                    <div className="relative z-10 w-full flex items-center justify-between">
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${isLit ? 'bg-white' : ''}`}
                        style={isLit ? undefined : { backgroundColor: pad.hex }}
                        aria-hidden="true"
                      />
                      <kbd className="hidden sm:inline-flex rounded border border-current/20 px-1.5 py-0.5 font-mono text-[10px] opacity-75">
                        {pad.keyHint}
                      </kbd>
                    </div>
                    <div className="relative z-10">
                      <div className="font-display text-xs sm:text-sm font-medium leading-tight">
                        {pad.name}
                      </div>
                      <div className="font-mono text-[10px] opacity-75">{pad.note}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </GamePlayArena>

        <p className="text-[11px] text-paper-muted dark:text-graphite-muted text-center">
          Click pads or press keys <kbd className="font-mono">1–9</kbd> to echo the studio notes.
        </p>

        <GameLeaderboard gameId="memory-pulse" gameName="Memory Pulse" auth={auth} localBest={bestLevel} />

        <HowToPlayCard
          storageKey="memory"
          goal="Watch the lit 3x3 pad sequence and repeat it in order. Each cleared round extends the sequence by one note."
          controls={[
            { label: 'Click or tap', value: 'Press each colored pad in the same order' },
            { label: 'Number keys', value: 'Press 1 through 9 to trigger pads from the keyboard' },
            { label: 'Mode toggle', value: 'Choose Zen tempo or Speed 1.5x score multiplier' },
          ]}
          tips={[
            'Tap any pad before starting a run to preview its pitch and color.',
            'Group longer patterns into short two- or three-note phrases.',
          ]}
        />

        {/* Cross-Game Quick Switch */}
        <div className="pt-3 border-t border-paper-border dark:border-graphite-border flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-paper-muted dark:text-graphite-muted">
            Switch game:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {CROSS_GAMES.map((g) => (
              <a
                key={g.id}
                href={g.href}
                onClick={() =>
                  trackUsageAction('cross_game_clicked', {
                    from_game: 'memory_pulse',
                    to_game: g.id,
                  })
                }
                className="rounded-lg border border-paper-border dark:border-graphite-border px-2.5 py-1 font-medium hover:border-paper-ink/40"
              >
                {g.label}
              </a>
            ))}
          </div>
        </div>
      </section>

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
