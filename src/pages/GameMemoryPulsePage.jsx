import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, Film, Play, RotateCcw, Sparkles, Zap } from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { RewardedVideoModal } from '../components/RewardedVideoModal.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useRewardedShowcase } from '../hooks/useRewardedShowcase.js';
import { unlockActionAds } from '../services/adsManager.js';
import { trackEvent } from '../services/analytics.js';
import {
  PAD_COLORS,
  PULSE_MODES,
  computePulseScore,
  createSequence,
  evaluateTap,
  extendSequence,
} from '../services/games/memoryPulseEngine.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import { playClickSound, playLossSound, playNoteSound, playWinSound } from '../services/sound.js';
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

export function GameMemoryPulsePage() {
  const auth = useAuth();
  const rewarded = useRewardedShowcase();

  const [mode, setMode] = useState('zen'); // 'zen' | 'speed'
  const [phase, setPhase] = useState('idle'); // 'idle' | 'showing' | 'input' | 'gameover'
  const [sequence, setSequence] = useState([]);
  const [inputIndex, setInputIndex] = useState(0);
  const [level, setLevel] = useState(0);
  const [score, setScore] = useState(0);
  const [bestLevel, setBestLevel] = useState(() => readInitialBestLevel());
  const [activePad, setActivePad] = useState(null);
  const [missedPad, setMissedPad] = useState(null);
  const [expectedPad, setExpectedPad] = useState(null);
  const [secondChanceUsed, setSecondChanceUsed] = useState(false);
  const [isNewBest, setIsNewBest] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Tap Start Pulse to hear the first studio tone.');

  const timersRef = useRef([]);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const tapHandlerRef = useRef(null);

  const clearScheduledTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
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

  const playSequence = useCallback(
    (seq, targetMode = mode) => {
      clearScheduledTimers();
      const cfg = PULSE_MODES[targetMode] || PULSE_MODES.zen;
      setPhase('showing');
      phaseRef.current = 'showing';
      setInputIndex(0);
      setMissedPad(null);
      setExpectedPad(null);
      setStatusMessage(`Listen & watch (${seq.length} ${seq.length === 1 ? 'note' : 'notes'})…`);

      seq.forEach((padId, stepIdx) => {
        const startAt = 260 + stepIdx * cfg.stepIntervalMs;
        scheduleTimer(() => {
          setActivePad(padId);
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
        setStatusMessage('Your turn — repeat the harmonic pulse!');
      }, finishAt);
    },
    [clearScheduledTimers, mode, scheduleTimer]
  );

  const startNewRun = useCallback(
    (targetMode = mode) => {
      clearScheduledTimers();
      playClickSound();
      const initialSeq = createSequence(1);
      setSequence(initialSeq);
      setInputIndex(0);
      setLevel(1);
      setScore(0);
      setSecondChanceUsed(false);
      setIsNewBest(false);
      setMissedPad(null);
      setExpectedPad(null);
      trackEvent('game_started', { game: 'memory_pulse', mode: targetMode });
      playSequence(initialSeq, targetMode);
    },
    [clearScheduledTimers, mode, playSequence]
  );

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
      setStatusMessage(`${PULSE_MODES[nextMode].description}. Tap Start Pulse when ready.`);
    },
    [clearScheduledTimers, mode, phase]
  );

  const handlePadTap = useCallback(
    (padId) => {
      if (phase === 'showing' || phase === 'gameover') return;

      playNoteSound(padId);
      setActivePad(padId);
      scheduleTimer(() => {
        setActivePad((curr) => (curr === padId ? null : curr));
      }, 200);

      if (phase === 'idle') {
        setStatusMessage(`Previewing ${PAD_COLORS[padId]?.name} (${PAD_COLORS[padId]?.note}) — tap Start Pulse to play.`);
        return;
      }

      const evalRes = evaluateTap(sequence, inputIndex, padId);
      if (!evalRes.correct) {
        clearScheduledTimers();
        playLossSound();
        setMissedPad(padId);
        setExpectedPad(evalRes.expectedPad);
        setPhase('gameover');
        phaseRef.current = 'gameover';
        setStatusMessage(
          `Missed on Level ${level} — expected ${PAD_COLORS[evalRes.expectedPad]?.name || 'pad'}.`
        );

        unlockActionAds({ trigger: 'memory_pulse_over' });
        requestInterRunBreak();

        const rec = recordGameResult({
          gameId: 'memory-pulse',
          score: level,
          label: `Lvl ${level}`,
          xpEarned: 15,
        });
        if (level > bestLevel || rec?.isNewBest) {
          const nextBest = Math.max(bestLevel, level);
          setBestLevel(nextBest);
          persistBestLevel(nextBest);
          if (rec?.isNewBest || level > bestLevel) {
            setIsNewBest(true);
          }
        }
        trackEvent('game_completed', {
          game: 'memory_pulse',
          mode,
          level,
          score,
        });
        return;
      }

      if (evalRes.completed) {
        const nextScore = computePulseScore(level, mode);
        const nextLevel = level + 1;
        setScore(nextScore);
        if (level > bestLevel) {
          setBestLevel(level);
          persistBestLevel(level);
        }

        const nextSeq = extendSequence(sequence);
        setSequence(nextSeq);
        setLevel(nextLevel);
        setInputIndex(0);
        setPhase('showing');
        phaseRef.current = 'showing';
        setStatusMessage(`Clean! Advancing to Level ${nextLevel}…`);
        playWinSound(Math.min(level, 6));

        scheduleTimer(() => {
          playSequence(nextSeq, mode);
        }, 650);
      } else {
        setInputIndex(evalRes.nextIndex);
      }
    },
    [bestLevel, clearScheduledTimers, inputIndex, level, mode, phase, playSequence, scheduleTimer, score, sequence]
  );

  tapHandlerRef.current = handlePadTap;

  useEffect(() => {
    const onKeyDown = (e) => {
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
      trackEvent('memory_pulse_second_chance', { level, mode });
      playSequence(sequence, mode);
    }
  }, [level, mode, phase, playSequence, rewarded, secondChanceUsed, sequence]);

  return (
    <AppShell
      routeKey="game-memory-pulse"
      contentGroup="study_break_memory_pulse"
      auth={auth}
      showVaultRail={false}
      localSessionStats={{ score, streak: level }}
    >
      <section className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-3 sm:p-6 space-y-4">
        {/* Header + HUD */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-paper-border dark:border-graphite-border">
          <div>
            <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-paper-ink dark:text-graphite-ink">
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
              <div className="text-[10px] font-semibold uppercase tracking-wider text-paper-muted dark:text-graphite-muted">
                Level
              </div>
              <div className="font-mono text-sm font-bold tabular-nums">{level}</div>
            </div>

            <div
              data-testid="pulse-score-badge"
              className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-1.5 text-center"
            >
              <div className="text-[10px] font-semibold uppercase tracking-wider text-paper-muted dark:text-graphite-muted">
                Score
              </div>
              <div className="font-mono text-sm font-bold tabular-nums">{score}</div>
            </div>

            <div
              data-testid="pulse-best-badge"
              className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-center"
            >
              <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Best Lvl
              </div>
              <div className="font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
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

        {/* 3x3 Musical Studio Pad Grid */}
        <div className="mx-auto w-full max-w-[360px]">
          <div
            data-testid="pulse-pad-grid"
            className="grid grid-cols-3 gap-2.5 sm:gap-3"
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
                  className={`relative aspect-square rounded-2xl border-2 p-2.5 flex flex-col justify-between items-start text-left transition-all duration-150 disabled:cursor-default ${
                    isLit
                      ? `${pad.activeBg} border-white text-white scale-[0.97] shadow-lg sb-pad-pulse`
                      : isMiss
                        ? 'bg-pigment-red/25 border-pigment-red text-paper-ink dark:text-graphite-ink'
                        : isExpected
                          ? `${pad.softBg} border-emerald-500 ring-2 ring-emerald-500/50 text-paper-ink dark:text-graphite-ink`
                          : `${pad.softBg} ${pad.border} text-paper-ink dark:text-graphite-ink hover:brightness-105 active:scale-[0.97]`
                  }`}
                >
                  <div className="w-full flex items-center justify-between">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${isLit ? 'bg-white' : ''}`}
                      style={isLit ? undefined : { backgroundColor: pad.hex }}
                      aria-hidden="true"
                    />
                    <kbd className="rounded border border-current/20 px-1.5 py-0.5 font-mono text-[10px] opacity-75">
                      {pad.keyHint}
                    </kbd>
                  </div>
                  <div>
                    <div className="font-display text-xs sm:text-sm font-bold leading-tight">
                      {pad.name}
                    </div>
                    <div className="font-mono text-[10px] opacity-75">{pad.note}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Game Over Card */}
        {phase === 'gameover' && (
          <div
            data-testid="pulse-gameover-card"
            className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-base font-bold text-paper-ink dark:text-graphite-ink">
                  Pulse Ended at Level {level}
                </span>
                {isNewBest && (
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    NEW BEST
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
        )}

        <p className="text-[11px] text-paper-muted dark:text-graphite-muted text-center">
          Click pads or press keys <kbd className="font-mono">1–9</kbd> to echo the studio notes.
        </p>

        {/* Cross-Game Quick Switch */}
        <div className="pt-3 border-t border-paper-border dark:border-graphite-border flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-paper-muted dark:text-graphite-muted">
            Take another Study Break:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <a
              href="/color-tile/"
              className="rounded-lg border border-paper-border dark:border-graphite-border px-2.5 py-1 font-medium hover:border-paper-ink/40"
            >
              Color Tile 3D
            </a>
            <a
              href="/games/2048/"
              className="rounded-lg border border-paper-border dark:border-graphite-border px-2.5 py-1 font-medium hover:border-paper-ink/40"
            >
              2048 Chill
            </a>
            <a
              href="/games/tile-match/"
              className="rounded-lg border border-paper-border dark:border-graphite-border px-2.5 py-1 font-medium hover:border-paper-ink/40"
            >
              Tile Match
            </a>
            <a
              href="/games/reaction-tap/"
              className="rounded-lg border border-paper-border dark:border-graphite-border px-2.5 py-1 font-medium hover:border-paper-ink/40"
            >
              Reaction Tap
            </a>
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
