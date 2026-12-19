import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, Play, Sparkles, Zap } from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import { GamePauseOverlay } from '../components/GameArcadeLifecycle.jsx';
import { GameIdentityMark } from '../components/GameIdentityMark.jsx';
import { GamePlayArena } from '../components/GamePlayArena.jsx';
import { GameLeaderboard } from '../components/GameLeaderboard.jsx';
import { GamePageHeader } from '../components/GamePageHeader.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
import { PostGameResultCard } from '../components/PostGameResultCard.jsx';
import { RewardedVideoModal } from '../components/RewardedVideoModal.jsx';
import { ShareScoreButton } from '../components/ShareScoreButton.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useGameFullscreen } from '../hooks/useGameFullscreen.js';
import { useRewardedShowcase } from '../hooks/useRewardedShowcase.js';
import { unlockActionAds } from '../services/adsManager.js';
import { trackEvent, trackGameCompleted, trackGameStarted } from '../services/analytics.js';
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

export function buildMemoryPulseShareMoment({
  completedLevels = 0,
  modeLabel = 'Zen',
  isNewBest = false,
  score = 0,
}) {
  const cleared = Math.max(0, Number(completedLevels) || 0);

  let headline;
  if (cleared >= 10) {
    headline = 'Master-tier recall';
  } else if (cleared >= 6) {
    headline = 'Sharp studio recall';
  } else if (isNewBest && cleared > 0) {
    headline = 'New personal best';
  } else if (cleared > 0) {
    headline = `${cleared}-note streak`;
  } else {
    headline = 'Warm-up round';
  }

  let highlight;
  if (cleared >= 10) {
    highlight = `Remembered a ${cleared}-note sequence in ${modeLabel}`;
  } else if (cleared >= 6) {
    highlight = `Held a ${cleared}-note pattern without a slip`;
  } else if (cleared > 0) {
    highlight = `Locked in ${cleared} ${cleared === 1 ? 'level' : 'levels'} on ${modeLabel}`;
  } else {
    highlight = `Missed the opening note on ${modeLabel}`;
  }

  return {
    headline,
    highlight,
    stats: [
      { label: 'Sequence', value: `${cleared} notes` },
      { label: 'Mode', value: modeLabel },
      { label: 'Points', value: score },
    ],
  };
}

export function GameMemoryPulsePage() {
  const auth = useAuth();
  const rewarded = useRewardedShowcase();
  const {
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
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
  const [statusMessage, setStatusMessage] = useState('Tap Play to hear the first studio tone.');

  const timersRef = useRef([]);
  const tapGlowTimerRef = useRef(null);
  const runStartRef = useRef(Date.now());
  const completionTrackedRef = useRef(false);
  const xpAwardedRef = useRef(false);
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
    (targetMode = mode, forceRestart = false) => {
      clearScheduledTimers();
      playClickSound();
      const initialSeq = createSequence(1);
      const isRestart = Boolean(forceRestart) || phase !== 'idle';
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
      completionTrackedRef.current = false;
      xpAwardedRef.current = false;
      resetExitPreference();
      enterFullscreen();
      trackGameStarted({ gameId: 'memory-pulse', mode: targetMode, restart: isRestart });
      playSequence(initialSeq, targetMode);
    },
    [clearScheduledTimers, enterFullscreen, mode, phase, playSequence, resetExitPreference]
  );

  const handleEndGame = useCallback(() => {
    clearScheduledTimers();
    playClickSound();
    setPhase('idle');
    phaseRef.current = 'idle';
    setIsPaused(false);
    isPausedRef.current = false;
    completionTrackedRef.current = false;
    xpAwardedRef.current = false;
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
    setStatusMessage('Tap Play to hear the first studio tone.');
    exitFullscreen();
  }, [clearScheduledTimers, exitFullscreen]);

  const handlePauseFullscreen = useCallback(() => {
    if (phaseRef.current !== 'showing' && phaseRef.current !== 'input') return;
    playClickSound();
    pausedFromPhaseRef.current = phaseRef.current;
    clearScheduledTimers();
    setActivePad(null);
    setIsPaused(true);
    isPausedRef.current = true;
  }, [clearScheduledTimers]);

  const handleExitFullscreen = useCallback(() => {
    if (phaseRef.current === 'gameover') {
      handleEndGame();
      return;
    }
    if (phaseRef.current === 'showing' || phaseRef.current === 'input') {
      pausedFromPhaseRef.current = phaseRef.current;
      clearScheduledTimers();
      setActivePad(null);
      setIsPaused(true);
    }
    exitFullscreen();
  }, [clearScheduledTimers, exitFullscreen, handleEndGame]);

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
      setStatusMessage(`${PULSE_MODES[nextMode].description}. Tap Play when ready.`);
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
          `Previewing ${PAD_COLORS[padId]?.name} (${PAD_COLORS[padId]?.note}) — tap Play to start.`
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

        let finalNewBest = false;
        const firstCompletion = !completionTrackedRef.current;
        if (completedLevels > 0) {
          const shouldAwardXp = !xpAwardedRef.current;
          xpAwardedRef.current = true;
          const rec = recordGameResult({
            gameId: 'memory-pulse',
            score: completedLevels,
            label: `Lvl ${completedLevels}`,
            xpEarned: shouldAwardXp ? 15 : 0,
            incrementSession: shouldAwardXp,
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

        if (firstCompletion) {
          completionTrackedRef.current = true;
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
        }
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
      contentGroup="gaming_hub_memory_pulse"
      gameId="memory-pulse"
      auth={auth}
      showVaultRail={false}
      localSessionStats={{ score, streak: level }}
    >
    <div
      data-testid="game-page-layout"
      className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] lg:items-start"
    >
      <section className="gh-card relative min-w-0 p-4 sm:p-6 space-y-4 lg:col-start-1 lg:row-start-1">
        <GamePageHeader
          gameId="memory-pulse"
          icon={Sparkles}
          iconClassName="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
          title="Memory Pulse"
          description="Watch and listen to the pentatonic 3×3 studio pads and echo back each sequence."
        />

        {/* 3x3 Musical Studio Pad Grid inside Fullscreen Gameplay Arena */}
        <GamePlayArena
          gameId="memory-pulse"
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
          headerActions={
            isFullscreen ? (
              <div className="flex items-center gap-1.5">
                <div
                  className="inline-flex items-center gap-1 rounded-full border border-[#986BFF]/40 bg-[#141030]/85 backdrop-blur-md shadow-sm p-0.5"
                  role="tablist"
                  aria-label="Memory Pulse modes"
                >
                  {Object.values(PULSE_MODES).map((m) => {
                    const active = mode === m.key;
                    return (
                      <button
                        key={m.key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        data-testid={`pulse-mode-${m.key}`}
                        onClick={() => handleModeSwitch(m.key)}
                        className={`inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-bold transition-all whitespace-nowrap ${
                          active
                            ? 'bg-[#FFC943] text-[#182B49] shadow-sm'
                            : 'text-[#C8D0EA] hover:text-white'
                        }`}
                      >
                        {m.key === 'speed' ? (
                          <Zap className="h-3 w-3 shrink-0" aria-hidden="true" />
                        ) : (
                          <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                        )}
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
                {phase === 'input' && (
                  <button
                    type="button"
                    onClick={handlePeekReplay}
                    data-testid="pulse-peek-btn"
                    aria-label="Peek Replay"
                    className="sb-touch-hit inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-full border border-[#FFC943]/50 bg-[#FFC943]/15 px-2.5 text-xs font-bold text-[#FFE066] backdrop-blur-md shadow-sm hover:bg-[#FFC943]/25 transition-colors"
                  >
                    <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="hidden sm:inline">Peek</span>
                  </button>
                )}
              </div>
            ) : null
          }
          onStartFullscreen={handleResumeFullscreen}
          onPause={phase === 'showing' || phase === 'input' ? handlePauseFullscreen : null}
          onResume={handleResumeFullscreen}
          onEndGame={handleEndGame}
          onExit={handleExitFullscreen}
          isAuthenticated={auth?.isAuthenticated}
          onSignIn={auth?.signIn}
          stageClassName={
            isFullscreen ? 'bg-gradient-to-b from-[#0F0A26] via-[#150E36] to-[#080618]' : ''
          }
          controls={
            phase === 'gameover' ? (() => {
              const shareMoment = buildMemoryPulseShareMoment({
                completedLevels,
                modeLabel: PULSE_MODES[mode].label,
                isNewBest,
                score,
              });
              return (
                <div className="w-full flex justify-center px-2 pb-1">
                  <PostGameResultCard
                    testId="pulse-gameover-card"
                    variant="dark"
                    gameId="memory-pulse"
                    gameTitle="Memory Pulse"
                    headline={
                      completedLevels > 0
                        ? `Cleared ${completedLevels} Level${completedLevels === 1 ? '' : 's'} (Missed Lvl ${level})`
                        : 'Missed at Level 1 (0 completed)'
                    }
                    subheadline={`Score ${score} · ${PULSE_MODES[mode].label}`}
                    scoreLabel="Levels Cleared"
                    score={completedLevels}
                    scoreUnit="lvls"
                    personalBest={Math.max(bestLevel, completedLevels)}
                    isNewBest={Boolean(isNewBest && completedLevels > 0)}
                    newBestLabel="New best"
                    xpEarned={completedLevels > 0 ? 15 : 0}
                    highlights={[
                      { label: 'Score', value: `${score} pts` },
                      { label: 'Reached', value: `Level ${level}` },
                      { label: 'Tempo', value: PULSE_MODES[mode].label },
                    ]}
                    onRevive={!secondChanceUsed ? handleSecondChance : null}
                    reviveTestId="pulse-second-chance-btn"
                    reviveLabel="Second Chance"
                    playAgainTestId="pulse-play-again-btn"
                    playAgainLabel="Play Again"
                    onPlayAgain={() => startNewRun(mode, true)}
                    extraActions={
                      <ShareScoreButton
                        gameId="memory-pulse"
                        score={completedLevels}
                        unit="levels"
                        isNewBest={Boolean(isNewBest && completedLevels > 0)}
                        headline={shareMoment.headline}
                        highlight={shareMoment.highlight}
                        stats={shareMoment.stats}
                        playerName={auth?.user?.name || auth?.user?.displayName || ''}
                        testId="pulse-share-btn"
                      />
                    }
                  />
                </div>
              );
            })() : null
          }
        >
          <div
            className={`relative sb-play-surface touch-none overscroll-none mx-auto ${
              isFullscreen
                ? phase === 'gameover'
                  ? 'hidden sm:block sm:w-[168px] opacity-85 pt-2'
                  : 'w-[min(92vw,62dvh)] max-w-[480px] pt-[max(5.25rem,calc(env(safe-area-inset-top)+4.5rem))] md:pt-0'
                : 'w-full max-w-[360px]'
            }`}
          >
            <CelebrationBurst trigger={burstTick} variant={burstVariant} />
            {isFullscreen && phase !== 'gameover' && (
              <div className="mb-3.5 flex flex-wrap items-center justify-center gap-2">
                {phase === 'idle' && (
                  <GameIdentityMark gameId="memory-pulse" variant="mark" size={26} />
                )}
                <span
                  data-testid="memory-turn-pill"
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold backdrop-blur-sm ${
                    phase === 'input'
                      ? 'border-[#00E5FF]/55 bg-[#00E5FF]/15 text-[#A5F3FC] shadow-[0_0_18px_rgba(0,229,255,0.2)]'
                      : phase === 'showing'
                        ? 'border-[#A78BFA]/55 bg-[#A78BFA]/20 text-[#EDE9FE]'
                        : 'border-[#986BFF]/40 bg-[#1B133F]/90 text-[#F7F9FF]'
                  }`}
                >
                  {phase === 'showing'
                    ? level > 1
                      ? `Nice — Level ${level} · Watch ${sequence.length} notes`
                      : `Listen closely · ${sequence.length} ${sequence.length === 1 ? 'note' : 'notes'}`
                    : phase === 'input'
                      ? `Your turn · ${inputIndex} / ${sequence.length}`
                      : statusMessage}
                </span>
                {phase === 'idle' && (
                  <button
                    type="button"
                    data-testid="pulse-start-btn"
                    onClick={() => startNewRun(mode)}
                    className="gh-btn-primary min-h-[34px] px-4 py-1 text-xs"
                  >
                    <Play className="h-3 w-3 shrink-0 fill-current" aria-hidden="true" />
                    <span>Start {PULSE_MODES[mode].label}</span>
                  </button>
                )}
                {sequence.length > 0 && (
                  <div
                    data-testid="pulse-progress-dots"
                    aria-label="Sequence progress"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#986BFF]/35 bg-[#161036]/90 px-3 py-1.5"
                  >
                    {sequence.map((_, idx) => {
                      const done = phase === 'input' && idx < inputIndex;
                      const current = phase === 'input' && idx === inputIndex;
                      return (
                        <span
                          key={idx}
                          className={`h-2 w-2 rounded-full transition-all ${
                            done
                              ? 'bg-[#34D399] scale-100 shadow-[0_0_8px_rgba(52,211,153,0.7)]'
                              : current
                                ? 'bg-[#FFC943] scale-125 ring-2 ring-[#FFC943]/40'
                                : 'bg-[#43367A]'
                          }`}
                        />
                      );
                    })}
                  </div>
                )}
                {levelUpBurst.tick > 0 && (
                  <span
                    key={`lvl-up-${levelUpBurst.tick}`}
                    data-testid="pulse-levelup-burst"
                    className="rounded-full border border-[#34D399]/60 bg-[#065F46] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#A7F3D0] shadow-md sb-float-delta"
                  >
                    Level up +{levelUpBurst.points}
                  </span>
                )}
              </div>
            )}
            <div
              data-testid="pulse-pad-grid"
              className={`grid grid-cols-3 gap-2.5 sm:gap-3 rounded-[26px] border border-[#986BFF]/35 bg-gradient-to-b from-[#1B1340]/95 to-[#0E0A26]/95 p-3 sm:p-3.5 shadow-[0_20px_50px_rgba(5,3,18,0.65),inset_0_1px_0_rgba(255,255,255,0.1)] transition-shadow ${
                boardHalo ? 'ct-win-stage-glow ring-2 ring-[#00E5FF]/55' : ''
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
                    style={
                      isLit
                        ? {
                            backgroundColor: pad.hex,
                            boxShadow: `0 0 28px ${pad.hex}99, inset 0 1px 0 rgba(255,255,255,0.55)`,
                          }
                        : isExpected
                          ? {
                              borderColor: '#34D399',
                              boxShadow: `0 0 18px rgba(52,211,153,0.45)`,
                            }
                          : undefined
                    }
                    className={`relative overflow-hidden aspect-square rounded-2xl border-2 p-2.5 sm:p-3 flex flex-col justify-between items-start text-left transition-all duration-150 disabled:cursor-default ${
                      isLit
                        ? 'border-white text-white scale-[0.97]'
                        : isMiss
                          ? 'bg-rose-500/30 border-rose-500 text-[#FFE4E6]'
                          : isExpected
                            ? 'bg-[#221A4C] border-emerald-400 ring-2 ring-emerald-400/50 text-[#F7F9FF]'
                            : 'bg-gradient-to-b from-[#261D54]/95 to-[#18123A]/95 border-[#5B4B9E]/55 text-[#F7F9FF] shadow-[0_3px_0_rgba(7,5,22,0.7)] hover:border-[#A78BFA]/80 hover:brightness-110 active:scale-[0.97]'
                    }`}
                  >
                    {isLit && (
                      <span
                        key={`pulse-${pad.id}-${pulseTick}`}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-white/80 sb-pad-pulse sb-ripple-ring"
                      />
                    )}
                    <div className="relative z-10 w-full flex items-center justify-between gap-1">
                      <span
                        className={`h-2.5 w-5 rounded-full transition-all ${isLit ? 'bg-white shadow-[0_0_10px_#FFFFFF]' : ''}`}
                        style={
                          isLit
                            ? undefined
                            : {
                                backgroundColor: pad.hex,
                                boxShadow: `0 0 10px ${pad.hex}88`,
                              }
                        }
                        aria-hidden="true"
                      />
                      <kbd className="hidden sm:inline-flex rounded-md border border-white/20 bg-black/25 px-1.5 py-0.5 font-mono text-[10px] text-[#E2E8F0] opacity-85">
                        {pad.keyHint}
                      </kbd>
                    </div>
                    <div className="relative z-10">
                      <div className="font-display text-xs sm:text-sm font-bold leading-tight tracking-tight">
                        {pad.name}
                      </div>
                      <div className="font-mono text-[10px] text-[#C4B5FD] opacity-90">{pad.note}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {isFullscreen && isPaused && (phase === 'showing' || phase === 'input') && (
            <GamePauseOverlay
              gameId="memory-pulse"
              testId="memory-pulse-paused-overlay"
              resumeTestId="memory-pulse-resume-btn"
              onResume={handleResumeFullscreen}
              surface="dark"
            />
          )}
        </GamePlayArena>
      </section>

      <div className="min-w-0 space-y-4 lg:col-start-2 lg:row-start-1 lg:row-span-2">
        <GameLeaderboard gameId="memory-pulse" gameName="Memory Pulse" auth={auth} localBest={bestLevel} />
      </div>

      <div className="min-w-0 lg:col-start-1 lg:row-start-2">
        <HowToPlayCard
          storageKey="memory"
          goal="Watch the lit 3x3 pad sequence and repeat it in order. Each cleared round extends the sequence by one note."
          controls={[
            { label: 'Click or tap', value: 'Press each colored pad in the same order' },
            { label: 'Number keys', value: 'Press 1 through 9 to trigger pads from the keyboard' },
            { label: 'Mode toggle', value: 'Choose Zen tempo or Speed 1.5x score multiplier inside the game' },
          ]}
          tips={[
            'Play each note carefully at higher levels — speed increases in Speed mode.',
            'Group longer patterns into short two- or three-note phrases.',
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
