import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, Sparkles, Zap } from 'lucide-react';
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
import { trackEvent, trackGameCompleted, trackGameStarted } from '../services/analytics.js';
import {
  PAD_COLORS,
  PULSE_MODES,
  applyMemoryPerk,
  bankMemoryPot,
  bustMemoryPot,
  computeCompletedLevels,
  computePulseScore,
  createMemoryMechanicsState,
  createSequence,
  evaluateTap,
  extendSequence,
  spendMemoryEnergy,
  stepMemoryMechanicsOnTap,
} from '../services/games/memoryPulseEngine.js';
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
  playLossSound,
  playNoteSound,
  playPerfectTimingSound,
  playPowerSpikeSound,
  playWinSound,
  triggerHaptic,
} from '../services/sound.js';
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
  const [endedManually, setEndedManually] = useState(false);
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
  const [mechanics, setMechanics] = useState(() => createMemoryMechanicsState());
  const mechanicsRef = useRef(mechanics);
  mechanicsRef.current = mechanics;
  const lastTapAtRef = useRef(0);
  const ghostRecorderRef = useRef(createGhostRecorder('memory-pulse'));
  const bestGhostRef = useRef(loadBestGhost('memory-pulse'));
  const [ghostSplit, setGhostSplit] = useState(null);
  const pendingNextSeqRef = useRef(null);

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
      const isRestart = Boolean(forceRestart) || phaseRef.current !== 'idle';
      setEndedManually(false);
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
      const freshMech = createMemoryMechanicsState();
      mechanicsRef.current = freshMech;
      setMechanics(freshMech);
      lastTapAtRef.current = 0;
      pendingNextSeqRef.current = null;
      ghostRecorderRef.current = createGhostRecorder('memory-pulse');
      bestGhostRef.current = loadBestGhost('memory-pulse');
      setGhostSplit(null);
      resetExitPreference();
      enterFullscreen();
      isFullscreenRef.current = true;
      trackGameStarted({ gameId: 'memory-pulse', mode: targetMode, restart: isRestart });
      playSequence(initialSeq, targetMode);
    },
    [clearScheduledTimers, enterFullscreen, mode, playSequence, resetExitPreference]
  );

  const handleStartFullscreen = useCallback(() => {
    playClickSound();
    clearScheduledTimers();
    setEndedManually(false);
    setIsPaused(false);
    isPausedRef.current = false;
    setPhase('idle');
    phaseRef.current = 'idle';
    setSequence([]);
    setInputIndex(0);
    setLevel(0);
    setScore(0);
    setActivePad(null);
    setMissedPad(null);
    setExpectedPad(null);
    setBoardHalo(false);
    setBoardShake(false);
    setLevelUpBurst({ tick: 0, points: 0 });
    enterFullscreen();
    isFullscreenRef.current = true;
  }, [clearScheduledTimers, enterFullscreen]);

  const handleEndGame = useCallback(() => {
    clearScheduledTimers();
    playClickSound();
    setPhase('idle');
    phaseRef.current = 'idle';
    setEndedManually(false);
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
    isFullscreenRef.current = false;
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
    if (phaseRef.current === 'gameover' || phaseRef.current === 'idle') {
      handleEndGame();
      return;
    }
    if (phaseRef.current === 'showing' || phaseRef.current === 'input') {
      pausedFromPhaseRef.current = phaseRef.current;
      clearScheduledTimers();
      setActivePad(null);
      setIsPaused(true);
      isPausedRef.current = true;
    }
    exitFullscreen();
    isFullscreenRef.current = false;
  }, [clearScheduledTimers, exitFullscreen, handleEndGame]);

  const handleResumeInFullscreen = useCallback(() => {
    playClickSound();
    if (phaseRef.current === 'idle' || phaseRef.current === 'gameover') {
      enterFullscreen();
      isFullscreenRef.current = true;
      return;
    }
    setIsPaused(false);
    isPausedRef.current = false;
    enterFullscreen();
    isFullscreenRef.current = true;
    if (pausedFromPhaseRef.current === 'showing' && sequence.length > 0) {
      playSequence(sequence, mode);
    }
  }, [enterFullscreen, mode, playSequence, sequence]);

  const handlePauseEndGame = useCallback(() => {
    const currentCompleted = computeCompletedLevels(level);
    if (currentCompleted > 0 || score > 0) {
      clearScheduledTimers();
      setEndedManually(true);
      setActivePad(null);
      setIsPaused(false);
      isPausedRef.current = false;
      setPhase('gameover');
      phaseRef.current = 'gameover';

      let finalNewBest = isNewBest;
      if (currentCompleted > 0) {
        const shouldAwardXp = !xpAwardedRef.current;
        xpAwardedRef.current = true;
        const rec = recordGameResult({
          gameId: 'memory-pulse',
          score: currentCompleted,
          label: `Lvl ${currentCompleted}`,
          xpEarned: shouldAwardXp ? 15 : 0,
          incrementSession: shouldAwardXp,
        });
        if (currentCompleted > bestLevel || rec?.isNewBest) {
          const nextBest = Math.max(bestLevel, currentCompleted);
          setBestLevel(nextBest);
          persistBestLevel(nextBest);
          setIsNewBest(true);
          finalNewBest = true;
        }
      }

      if (!completionTrackedRef.current) {
        completionTrackedRef.current = true;
        const durationSec = Math.max(1, Math.round((Date.now() - runStartRef.current) / 1000));
        trackGameCompleted({
          gameId: 'memory-pulse',
          mode,
          score,
          durationSec,
          level: currentCompleted,
          won: currentCompleted > 0,
          isNewBest: Boolean(finalNewBest && currentCompleted > 0),
        });
      }
      return;
    }
    handleEndGame();
  }, [bestLevel, clearScheduledTimers, handleEndGame, isNewBest, level, mode, score]);

  const handleModeSwitch = useCallback(
    (nextMode) => {
      if (nextMode === mode && phase === 'idle') return;
      clearScheduledTimers();
      playClickSound();
      setMode(nextMode);
      setEndedManually(false);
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
      if (phase !== 'input') return;

      playNoteSound(padId);
      triggerHaptic('tap');
      flashTapPad(padId);

      const evalRes = evaluateTap(sequence, inputIndex, padId);
      if (!evalRes.correct) {
        clearScheduledTimers();
        playLossSound();
        const busted = bustMemoryPot(mechanicsRef.current);
        mechanicsRef.current = busted;
        setMechanics(busted);
        const completedLevels = computeCompletedLevels(level);
        const elapsedEnd = Math.max(0.5, (Date.now() - runStartRef.current) / 1000);
        recordGhostSample(ghostRecorderRef.current, elapsedEnd, completedLevels);
        saveGhostIfBest(ghostRecorderRef.current, completedLevels);
        bestGhostRef.current = loadBestGhost('memory-pulse');
        setEndedManually(false);
        setMissedPad(padId);
        setExpectedPad(evalRes.expectedPad);
        setBoardShake(true);
        setPhase('gameover');
        phaseRef.current = 'gameover';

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

      const nowTap = Date.now();
      const cfg = PULSE_MODES[mode] || PULSE_MODES.zen;
      const beatOffsetMs =
        lastTapAtRef.current > 0
          ? Math.abs(nowTap - lastTapAtRef.current - cfg.stepIntervalMs)
          : 140;
      lastTapAtRef.current = nowTap;
      const elapsedSec = Math.max(0, (nowTap - runStartRef.current) / 1000);

      const mechRes = stepMemoryMechanicsOnTap(mechanicsRef.current, {
        padId,
        offsetMs: beatOffsetMs,
        seq: sequence,
        inputIndex,
        completedLevel: evalRes.completed,
        level,
        elapsedSec,
        bestLevel,
        score,
      });
      mechanicsRef.current = mechRes.mechanics;
      setMechanics(mechRes.mechanics);

      if (mechRes.timing.tier === 'perfect') {
        playPerfectTimingSound();
      } else if (mechRes.mechanics.combo?.count > 1) {
        playComboStepSound(mechRes.mechanics.combo.pitchStep);
      }

      if (evalRes.completed) {
        const clearedLevel = level;
        const nextScore = computePulseScore(clearedLevel, mode) + (mechRes.bonusPoints || 0);
        const pointsDelta = Math.max(0, nextScore - score);
        const nextLevel = clearedLevel + 1;

        recordGhostSample(ghostRecorderRef.current, elapsedSec, clearedLevel);
        if (bestGhostRef.current) {
          setGhostSplit(sampleGhostDelta(bestGhostRef.current, elapsedSec, clearedLevel, { unit: ' lvls' }));
        }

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

        if (mechRes.mechanics.pendingPerks?.length) {
          pendingNextSeqRef.current = nextSeq;
        } else {
          const activePlayMode = mechRes.mechanics.speedBetActive ? 'speed' : mode;
          scheduleTimer(() => {
            playSequence(nextSeq, activePlayMode);
          }, 650);
        }
      } else {
        setInputIndex(evalRes.nextIndex);
      }
    },
    [
      bestLevel,
      clearScheduledTimers,
      flashTapPad,
      inputIndex,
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
      if (phaseRef.current !== 'input') return;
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
    if (phase !== 'gameover' || sequence.length === 0) return;
    playClickSound();
    const res = await rewarded.runRewardedVideo({
      placement: 'second_chance',
      streak: level,
    });
    if (res?.granted) {
      setSecondChanceUsed(true);
      setEndedManually(false);
      setMissedPad(null);
      setExpectedPad(null);
      setBoardShake(false);
      trackEvent('memory_pulse_second_chance', { level, mode });
      playSequence(sequence, mode);
    }
  }, [level, mode, phase, playSequence, rewarded, sequence]);

  const handleBankPot = useCallback(() => {
    const res = bankMemoryPot(mechanicsRef.current);
    if (res.bankedDelta > 0) {
      playBankPotSound();
      mechanicsRef.current = res.mechanics;
      setMechanics(res.mechanics);
      setScore((prev) => prev + res.bankedDelta);
    }
  }, []);

  const handleSpendEnergy = useCallback(
    (energyMode) => {
      const res = spendMemoryEnergy(mechanicsRef.current, energyMode);
      if (!res.spent) return;
      mechanicsRef.current = res.mechanics;
      setMechanics(res.mechanics);
      if (energyMode === 'survive') {
        playClickSound();
        if (sequence.length > 0 && phase === 'input') {
          playSequence(sequence, mode);
        }
      } else {
        playPowerSpikeSound();
      }
    },
    [mode, phase, playSequence, sequence]
  );

  const handleSelectPerk = useCallback(
    (perk) => {
      playClickSound();
      const next = applyMemoryPerk(mechanicsRef.current, perk);
      mechanicsRef.current = next;
      setMechanics(next);
      const queuedSeq = pendingNextSeqRef.current;
      pendingNextSeqRef.current = null;
      if (queuedSeq && queuedSeq.length > 0) {
        playSequence(queuedSeq, next.speedBetActive ? 'speed' : mode);
      }
    },
    [mode, playSequence]
  );

  const completedLevels = computeCompletedLevels(level);
  const isPlayingPhase = phase === 'showing' || phase === 'input';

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
        <section className="gh-card relative min-w-0 overflow-hidden p-4 sm:p-6 space-y-4 lg:col-start-1 lg:row-start-1">
          <GamePageHeader
            gameId="memory-pulse"
            icon={Sparkles}
            iconClassName="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
            title="Memory Pulse"
            description="Watch and listen to the pentatonic 3×3 studio pads and echo back each sequence."
          />

          {/* 3x3 Musical Studio Pad Grid inside True Full-Screen Gameplay Arena */}
          <GamePlayArena
            gameId="memory-pulse"
            active={isFullscreen}
            requireFullscreen={true}
            edgeToEdge={true}
            hideFullscreenHeader={true}
            paused={isPaused && isPlayingPhase}
            ended={phase === 'gameover'}
            title="Memory Pulse"
            musicMood="focus"
            musicPlaying={false}
            controls={null}
            onStartFullscreen={handleStartFullscreen}
            onPause={isPlayingPhase ? handlePauseFullscreen : null}
            onResume={handleResumeInFullscreen}
            onEndGame={handleEndGame}
            onExit={handleExitFullscreen}
            isAuthenticated={auth?.isAuthenticated}
            onSignIn={auth?.signIn}
            stageClassName={
              isFullscreen ? 'relative w-full h-full bg-gradient-to-b from-[#0F0A26] via-[#150E36] to-[#080618]' : ''
            }
          >
            {/* Screen 2: Chromeless Gameplay HUD + Bottom-Right Circular Yellow Pause */}
            {isFullscreen && isPlayingPhase && (
              <>
                <ArcadeGameplayHud
                  testId="memory-pulse-hud"
                  dimmed={isPaused}
                  surface="dark"
                  leftMetric={{ label: 'Best', value: bestLevel, testId: 'pulse-hud-best' }}
                  centerMetric={{ label: 'Level', value: level, testId: 'pulse-hud-level' }}
                  rightSlot={
                    phase === 'input' ? (
                      <button
                        type="button"
                        onClick={handlePeekReplay}
                        data-testid="pulse-peek-btn"
                        aria-label="Peek Replay"
                        className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full border border-[#FFC943]/55 bg-[#091330]/90 px-3.5 py-1.5 text-xs font-bold text-[#FFE066] backdrop-blur-md shadow-[0_0_16px_rgba(255,201,67,0.2)] hover:bg-[#16224F] transition-colors"
                      >
                        <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Peek</span>
                      </button>
                    ) : null
                  }
                />
                <div className="pointer-events-none absolute inset-x-3 top-[max(4.4rem,calc(env(safe-area-inset-top)+3.9rem))] z-10 flex justify-center">
                  <MechanicsHudStrip
                    variant="dark"
                    combo={mechanics.combo}
                    pot={mechanics.pot}
                    onBankPot={handleBankPot}
                    energy={mechanics.energy}
                    onSpendEnergy={handleSpendEnergy}
                    ghostSplit={ghostSplit}
                    powerSpike={mechanics.powerSpike}
                    pacing={mechanics.pacing}
                  />
                </div>
              </>
            )}

            <PickOneOfThreeModal
              open={Boolean(isFullscreen && isPlayingPhase && mechanics.pendingPerks?.length)}
              options={mechanics.pendingPerks || []}
              ownedPerks={mechanics.ownedPerks || []}
              onSelect={handleSelectPerk}
              title="Choose One Studio Upgrade"
              subtitle="The other two vanish for this run"
              variant="dark"
            />

            {isFullscreen && !isPaused && isPlayingPhase && (
              <ArcadePauseButton
                testId="memory-pulse-pause-btn"
                onClick={handlePauseFullscreen}
              />
            )}

            <div
              className={`relative sb-play-surface touch-none overscroll-none mx-auto ${
                isFullscreen
                  ? 'w-[min(90vw,58dvh)] max-w-[460px] pt-[max(5.25rem,calc(env(safe-area-inset-top)+4.5rem))] pb-[max(4.75rem,calc(env(safe-area-inset-bottom)+4.25rem))]'
                  : 'w-full max-w-[360px]'
              }`}
            >
              <CelebrationBurst trigger={burstTick} variant={burstVariant} />
              {isFullscreen && isPlayingPhase && (
                <div className="mb-3.5 flex flex-wrap items-center justify-center gap-2">
                  <span
                    data-testid="memory-turn-pill"
                    className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold backdrop-blur-sm ${
                      phase === 'input'
                        ? 'border-[#00E5FF]/55 bg-[#00E5FF]/15 text-[#A5F3FC] shadow-[0_0_18px_rgba(0,229,255,0.2)]'
                        : 'border-[#A78BFA]/55 bg-[#A78BFA]/20 text-[#EDE9FE]'
                    }`}
                  >
                    {phase === 'showing'
                      ? level > 1
                        ? `Nice — Level ${level} · Watch ${sequence.length} notes`
                        : `Listen closely · ${sequence.length} ${sequence.length === 1 ? 'note' : 'notes'}`
                      : `Your turn · ${inputIndex} / ${sequence.length}`}
                  </span>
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
                  const isExpected = phase === 'gameover' && !endedManually && expectedPad === pad.id;
                  return (
                    <button
                      key={pad.id}
                      type="button"
                      disabled={phase !== 'input'}
                      onClick={() => handlePadTap(pad.id)}
                      data-testid={`pulse-pad-${pad.id}`}
                      aria-label={`${pad.name} pad ${pad.note}`}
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
                      <div className="relative z-10 w-full flex items-center justify-start">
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

            {/* Screen 1: Full-Screen Start / Tempo Mode Selection Overlay */}
            {isFullscreen && phase === 'idle' && (
              <GameIntroOverlay
                gameId="memory-pulse"
                testId="memory-pulse-intro-overlay"
                startTestId="pulse-start-btn"
                startLabel={`Start ${PULSE_MODES[mode].label}`}
                objective="Watch and listen to the glowing 3×3 musical pads, then echo the sequence back in order."
                controlsHint="Tap each colored pad in sequence (or keys 1–9 on desktop)"
                surface="dark"
                onBack={handleEndGame}
                onStart={() => startNewRun(mode)}
                modeSelector={
                  <div
                    role="tablist"
                    aria-label="Memory Pulse modes"
                    className="mx-auto grid w-full max-w-[320px] grid-cols-2 gap-1.5 rounded-full border border-[#986BFF]/40 bg-[#0D1638]/90 p-1 shadow-sm"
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
                          className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
                            active
                              ? 'bg-[#FFC943] text-[#182B49] shadow-sm'
                              : 'text-[#C8D0EA] hover:text-white'
                          }`}
                        >
                          {m.key === 'speed' ? (
                            <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                }
              />
            )}

            {/* Screen 3: In-Fullscreen Pause Overlay */}
            {isFullscreen && isPaused && isPlayingPhase && (
              <GamePauseOverlay
                gameId="memory-pulse"
                testId="memory-pulse-paused-overlay"
                resumeTestId="memory-pulse-resume-btn"
                restartTestId="pulse-pause-restart-btn"
                changeModeTestId="pulse-pause-mode-btn"
                endGameTestId="pulse-pause-end-btn"
                surface="dark"
                onResume={handleResumeInFullscreen}
                onRestart={() => {
                  setIsPaused(false);
                  isPausedRef.current = false;
                  startNewRun(mode, true);
                }}
                onChangeMode={() => {
                  clearScheduledTimers();
                  setActivePad(null);
                  setEndedManually(false);
                  setIsPaused(false);
                  isPausedRef.current = false;
                  setSequence([]);
                  setInputIndex(0);
                  setLevel(0);
                  setScore(0);
                  setPhase('idle');
                  phaseRef.current = 'idle';
                }}
                onEndGame={handlePauseEndGame}
              />
            )}

            {/* Screen 4: Post-Game Result Card */}
            {isFullscreen && phase === 'gameover' && (() => {
              const shareMoment = buildMemoryPulseShareMoment({
                completedLevels,
                modeLabel: PULSE_MODES[mode].label,
                isNewBest,
                score,
              });
              return (
                <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#060C22]/80 px-3.5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6 backdrop-blur-sm">
                  <PostGameResultCard
                    testId="pulse-gameover-card"
                    variant="dark"
                    gameId="memory-pulse"
                    gameTitle="Memory Pulse"
                    headline={
                      endedManually
                        ? 'Session Complete'
                        : completedLevels > 0
                          ? `Cleared ${completedLevels} Level${completedLevels === 1 ? '' : 's'} (Missed Lvl ${level})`
                          : 'Missed at Level 1 (0 completed)'
                    }
                    scoreLabel="Levels Cleared"
                    score={completedLevels}
                    scoreUnit="lvls"
                    personalBest={Math.max(bestLevel, completedLevels)}
                    targetGoal={Math.max(5, bestLevel)}
                    isNewBest={Boolean(isNewBest && completedLevels > 0)}
                    newBestLabel="New best"
                    xpEarned={completedLevels > 0 ? 15 : 0}
                    highlights={[
                      { label: 'Score', value: `${score} pts` },
                      { label: 'Reached', value: `Level ${level}` },
                      { label: 'Tempo', value: PULSE_MODES[mode].label },
                    ]}
                    onRevive={endedManually ? null : sequence.length > 0 ? handleSecondChance : null}
                    reviveTestId="pulse-second-chance-btn"
                    reviveLabel="Second Chance"
                    playAgainTestId="pulse-play-again-btn"
                    playAgainLabel="Play Again"
                    onPlayAgain={() => startNewRun(mode, true)}
                    onExitFullscreen={handleEndGame}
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
            })()}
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
