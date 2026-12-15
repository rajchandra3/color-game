import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Calendar, Check, Copy, Eye, Film, Layers, Share2, Sparkles } from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { Board2DLite } from '../components/Board2DLite.jsx';
import { CelebrationBurst } from '../components/CelebrationBurst.jsx';
import { FocusArenaOverlay, FocusInlineGate } from '../components/FocusArenaOverlay.jsx';
import { GameLeaderboard } from '../components/GameLeaderboard.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
import { RewardedVideoModal } from '../components/RewardedVideoModal.jsx';
import { ShareScoreButton } from '../components/ShareScoreButton.jsx';
import { StudioStageSkeleton } from '../components/Skeletons.jsx';
import { StudioCanvas3D } from '../components/StudioCanvas3D.jsx';
import { useAuth } from '../hooks/useAuth.js';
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
  getDailyToday,
  isForbiddenRoundError,
  requestColorTileHint,
  startColorTileRound,
  submitColorTileGuess,
} from '../services/api.js';
import {
  buildDailyShareText,
  generateLocalRound,
  getDailyDayNumber,
  getIstDateKey,
  normalizeDailyResults,
  requestLocalHint,
  submitLocalGuess,
} from '../services/colorEngine.js';
import { isSoundMuted, playClickSound, playHintSound, playLossSound, playMissSound, playWinSound, setSoundMuted } from '../services/sound.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import { readLocalVault, spendVaultPowerUp } from '../services/rewardsVault.js';
import { recordGameResult } from '../services/studyBreakProfile.js';

function getLocalDailyStorageKey(dateKey) {
  return `color_tile_daily_${dateKey}`;
}

function normalizeCompletedIndices(raw) {
  return Array.isArray(raw)
    ? Array.from(new Set(raw.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < 5)))
    : [];
}

function readLocalDaily(dateKey) {
  try {
    const raw = window.localStorage?.getItem(getLocalDailyStorageKey(dateKey));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      ...parsed,
      completedIndices: normalizeCompletedIndices(parsed?.completedIndices),
      results: normalizeDailyResults(parsed?.results),
    };
  } catch {
    return null;
  }
}

function saveLocalDaily(dateKey, payload) {
  try {
    window.localStorage?.setItem(getLocalDailyStorageKey(dateKey), JSON.stringify(payload));
  } catch {
    // Ignore storage issues
  }
}

export function buildDailyShareMoment({
  dayNumber = 1,
  results = {},
  totalScore = 0,
  isNewBest = false,
} = {}) {
  const entries = [0, 1, 2, 3, 4].map((i) => results?.[i]).filter(Boolean);
  const played = entries.length;
  const solved = entries.filter((r) => r?.correct).length;
  const accuracy = played > 0 ? Math.round((solved / played) * 100) : 0;
  const day = dayNumber || 1;

  let headline = `Daily #${day} · ${solved}/5`;
  let highlight = `Finished Daily #${day} with ${totalScore} pts (${accuracy}% accuracy)`;

  if (solved === 5) {
    headline = `Daily #${day} · 5/5 perfect`;
    highlight = `Swept all 5 daily color puzzles for ${totalScore} pts`;
  } else if (solved >= 3) {
    headline = `Daily #${day} · ${solved}/5 solved`;
    highlight = `${solved}/5 daily puzzles right with ${accuracy}% accuracy`;
  }

  return {
    headline,
    highlight,
    solved,
    accuracy,
    isPerfect: solved === 5,
    isNewBest: Boolean(isNewBest),
    stats: [
      { label: 'Solved', value: `${solved}/5` },
      { label: 'Accuracy', value: `${accuracy}%` },
      { label: 'Score', value: totalScore },
    ],
  };
}

export function DailyPage() {
  const auth = useAuth();
  const { isDark } = useTheme();
  const rewarded = useRewardedShowcase();
  const [viewMode, setViewMode] = useState(() =>
    typeof window !== 'undefined' &&
    !window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches &&
    isWebGLAvailable()
      ? '3d'
      : '2d'
  );
  const [focusMode, setFocusMode] = useState(() =>
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('focus') === '1' : false
  );
  const [sessionStarted, setSessionStarted] = useState(() =>
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('focus') === '1' : false
  );
  const [isPaused, setIsPaused] = useState(false);
  const [muted, setMuted] = useState(() => isSoundMuted());
  const [dailyMeta, setDailyMeta] = useState(null);
  const [isNewBest, setIsNewBest] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [round, setRound] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [eliminatedIds, setEliminatedIds] = useState([]);
  const [revealedMisses, setRevealedMisses] = useState({});
  const [hintUsed, setHintUsed] = useState(false);
  const [roundResult, setRoundResult] = useState(null);
  const [selectedTileId, setSelectedTileId] = useState(null);
  const [popupBanner, setPopupBanner] = useState(null);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState('');
  const [vault, setVault] = useState(() => readLocalVault());
  const [burstTick, setBurstTick] = useState(0);
  const [burstVariant, setBurstVariant] = useState('win');
  const dailyCompletionRecordedRef = useRef(false);
  const dailyStartedAtRef = useRef(Date.now());
  const dailyStartTrackedRef = useRef(false);
  const userExitedFocusRef = useRef(false);
  const focusModeRef = useRef(focusMode);
  focusModeRef.current = focusMode;
  const sessionStartedRef = useRef(sessionStarted);
  sessionStartedRef.current = sessionStarted;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;

  useEffect(() => {
    const onVaultChange = (e) => {
      if (e?.detail) setVault(e.detail);
    };
    window.addEventListener('ct-vault-change', onVaultChange);
    return () => window.removeEventListener('ct-vault-change', onVaultChange);
  }, []);

  const loadPuzzle = useCallback(async (index, metaSnapshot) => {
    setLoading(true);
    setEliminatedIds([]);
    setRevealedMisses({});
    setHintUsed(false);
    setRoundResult(null);
    setSelectedTileId(null);
    setPopupBanner(null);
    setNotice('');

    try {
      const serverRound = await startColorTileRound({ mode: 'daily', dailyIndex: index });
      setRound(serverRound);
    } catch (err) {
      if (err?.code === 'DAILY_PUZZLE_ALREADY_PLAYED' || err?.status === 409) {
        const existing = metaSnapshot?.results?.[index];
        setRound(null);
        setRoundResult(
          existing || { correct: true, gameOver: true, pointsAwarded: 0, alreadyPlayed: true }
        );
      } else {
        const dateKey = metaSnapshot?.date || getIstDateKey();
        const localRound = generateLocalRound({ mode: 'daily', dailyIndex: index, dateKey });
        setRound(localRound);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (auth.loading) return undefined;
    let active = true;
    const dateKey = getIstDateKey();

    getDailyToday()
      .then((data) => {
        if (!active) return;
        const normalized = {
          date: data.date || dateKey,
          dayNumber: data.dayNumber || getDailyDayNumber(data.date || dateKey),
          puzzleCount: data.puzzleCount || 5,
          completedIndices: normalizeCompletedIndices(data.completedIndices),
          results: normalizeDailyResults(data.results),
          totalScore: data.totalScore || 0,
          completed: Boolean(data.completed),
        };
        setDailyMeta(normalized);
        const nextIdx = [0, 1, 2, 3, 4].find((i) => !normalized.completedIndices.includes(i));
        const startIdx = nextIdx !== undefined ? nextIdx : 0;
        setActiveIndex(startIdx);
        if (!normalized.completed) {
          loadPuzzle(startIdx, normalized);
        } else {
          setLoading(false);
        }
      })
      .catch(() => {
        if (!active) return;
        const localSaved = readLocalDaily(dateKey) || {
          date: dateKey,
          dayNumber: getDailyDayNumber(dateKey),
          puzzleCount: 5,
          completedIndices: [],
          results: [null, null, null, null, null],
          totalScore: 0,
          completed: false,
        };
        setDailyMeta(localSaved);
        const nextIdx = [0, 1, 2, 3, 4].find((i) => !localSaved.completedIndices.includes(i));
        const startIdx = nextIdx !== undefined ? nextIdx : 0;
        setActiveIndex(startIdx);
        if (!localSaved.completed) {
          loadPuzzle(startIdx, localSaved);
        } else {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [auth.loading, auth.isAuthenticated, loadPuzzle]);

  const handleStartFocus = () => {
    playClickSound();
    userExitedFocusRef.current = false;
    setSessionStarted(true);
    setIsPaused(false);
    setFocusMode(true);
    if (!dailyStartTrackedRef.current && !dailyMeta?.completed) {
      dailyStartTrackedRef.current = true;
      dailyStartedAtRef.current = Date.now();
      trackEvent('daily_started', {
        day_number: dailyMeta?.dayNumber || getDailyDayNumber(getIstDateKey()),
      });
      trackGameStarted({ gameId: 'color-tile', mode: 'daily', restart: false });
    }
  };

  const handleExitFocus = () => {
    userExitedFocusRef.current = true;
    if (sessionStartedRef.current && !dailyMeta?.completed) {
      setIsPaused(true);
    }
    setFocusMode(false);
  };

  const handleEndGame = () => {
    playClickSound();
    userExitedFocusRef.current = true;
    setSessionStarted(false);
    setIsPaused(false);
    setFocusMode(false);
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('[role="dialog"], dialog[open]')) return;
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        setFocusMode((p) => {
          const next = !p;
          userExitedFocusRef.current = !next;
          if (next) {
            setSessionStarted(true);
            setIsPaused(false);
            if (!dailyStartTrackedRef.current && !dailyMeta?.completed) {
              dailyStartTrackedRef.current = true;
              dailyStartedAtRef.current = Date.now();
              trackEvent('daily_started', {
                day_number: dailyMeta?.dayNumber || getDailyDayNumber(getIstDateKey()),
              });
              trackGameStarted({ gameId: 'color-tile', mode: 'daily', restart: false });
            }
          } else if (sessionStartedRef.current) {
            setIsPaused(true);
          }
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const { pressedTileId, triggerTilePress } = useTilePress();

  const handleSelectTile = async (tileId) => {
    if (!focusModeRef.current || isPausedRef.current) return;
    if (!round || roundResult || submitting) return;
    if (eliminatedIds.includes(tileId) || revealedMisses[tileId]) return;
    setSessionStarted(true);
    const tileIdx = (round.tiles || []).findIndex((t) => t.id === tileId);
    setSubmitting(true);
    setSelectedTileId(tileId);
    triggerTilePress(tileId, Math.max(0, tileIdx));

    try {
      const res = round.isLocal
        ? submitLocalGuess(round.roundId, tileId, { streak: 0 })
        : await submitColorTileGuess(round.roundId, { tileId });

      if (!res.gameOver) {
        playMissSound();
        setEliminatedIds((prev) => [...prev, tileId]);
        if (res.guessedTile) {
          setRevealedMisses((prev) => ({ ...prev, [tileId]: res.guessedTile }));
        }
        setNotice(`${res.attemptsRemaining} attempt left.`);
        return;
      }

      setRoundResult(res);
      setNotice('');
      if (typeof document !== 'undefined' && document.activeElement?.tagName === 'BUTTON') {
        document.activeElement.blur();
      }
      if (res.correct) {
        playWinSound(activeIndex + 1);
        setBurstVariant('win');
        setBurstTick((t) => t + 1);
        setPopupBanner({
          id: Date.now(),
          variant: 'win',
          text: `+${res.scoreEarned ?? res.pointsAwarded ?? 0} pts`,
        });
      } else {
        playLossSound();
        if (res.guessedTile) {
          setRevealedMisses((prev) => ({ ...prev, [tileId]: res.guessedTile }));
        }
        setPopupBanner({
          id: Date.now(),
          variant: 'loss',
          text: 'Missed',
        });
      }
      window.setTimeout(() => setPopupBanner(null), 1100);

      trackEvent('daily_puzzle_completed', {
        puzzle_index: activeIndex,
        correct: res.correct,
        points_awarded: res.pointsAwarded || 0,
      });
      trackCgpaFunnelFirstRound({ mode: 'daily' });
      window.dispatchEvent(new CustomEvent('ct-round-completed', { detail: { mode: 'daily' } }));

      setDailyMeta((prev) => {
        if (!prev) return prev;
        const nextCompleted = Array.from(
          new Set([...normalizeCompletedIndices(prev.completedIndices), activeIndex])
        );
        const nextResults = Array.isArray(prev.results)
          ? [...prev.results]
          : normalizeDailyResults(prev.results);
        nextResults[activeIndex] = {
          correct: res.correct,
          attemptsUsed: res.attemptsUsed,
          pointsAwarded: res.pointsAwarded || 0,
          revealedAnswer: res.revealedAnswer,
        };
        const nextTotal = nextResults.reduce((acc, r) => acc + (r?.pointsAwarded || 0), 0);
        const updated = {
          ...prev,
          completedIndices: nextCompleted,
          results: nextResults,
          totalScore: nextTotal,
          completed: nextCompleted.length >= 5,
        };
        saveLocalDaily(prev.date, updated);
        if (nextCompleted.length >= 2) {
          trackCgpaFunnelEngaged({ trigger: 'daily_puzzles' });
        }
        return updated;
      });
    } catch (err) {
      if (isForbiddenRoundError(err)) {
        await loadPuzzle(activeIndex, dailyMeta);
        setNotice('Session refreshed — starting a fresh round.');
      } else {
        setNotice(err?.message || 'Could not submit guess');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleHint = async (source = 'free') => {
    if (!round || roundResult || hintUsed || submitting) return;
    setSubmitting(true);
    try {
      let effectiveSource = source;
      if (source === 'vault') {
        if (!spendVaultPowerUp('hint')) {
          setSubmitting(false);
          return;
        }
        effectiveSource = 'vault_hint';
        trackEvent('powerup_used', { type: 'hint', mode: 'daily' });
      } else if (source === 'rewarded_video') {
        const adRes = await rewarded.runRewardedVideo({ placement: 'rewarded_hint', streak: activeIndex });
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
      if (hintRes.eliminatedTileIds?.length) {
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
      trackEvent('hint_used', { mode: 'daily', puzzle_index: activeIndex, source });
    } catch (err) {
      if (isForbiddenRoundError(err)) {
        await loadPuzzle(activeIndex, dailyMeta);
        setNotice('Session refreshed — starting a fresh round.');
      } else {
        setNotice(err?.message || 'Hint unavailable');
      }
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (!dailyMeta?.completed || dailyCompletionRecordedRef.current) return;
    if ((dailyMeta.completedIndices?.length || 0) < 5) return;
    dailyCompletionRecordedRef.current = true;
    unlockActionAds({ trigger: 'daily_completed' });
    requestInterRunBreak();
    const rec = recordGameResult({
      gameId: 'color-tile',
      leaderboardGameId: 'color-tile-daily',
      score: dailyMeta.totalScore || 0,
      label: `${dailyMeta.totalScore || 0} pts`,
      xpEarned: 25,
    });
    setIsNewBest(Boolean(rec?.isNewBest));
    setBurstVariant('milestone');
    setBurstTick((t) => t + 1);
    trackEvent('daily_completed', {
      total_score: dailyMeta.totalScore || 0,
      day_number: dailyMeta.dayNumber,
    });
    trackGameCompleted({
      gameId: 'color-tile',
      mode: 'daily',
      score: dailyMeta.totalScore || 0,
      durationSec: Math.max(1, Math.round((Date.now() - dailyStartedAtRef.current) / 1000)),
      won: true,
      isNewBest: Boolean(rec?.isNewBest),
      extra: { day_number: dailyMeta.dayNumber },
    });
  }, [dailyMeta]);

  const handleShare = async () => {
    if (!dailyMeta) return;
    const text = buildDailyShareText({
      dayNumber: dailyMeta.dayNumber,
      results: dailyMeta.results,
      totalScore: dailyMeta.totalScore,
    });
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({
          title: `Gaming Hub · Color Tile Daily #${dailyMeta.dayNumber}`,
          text,
        });
        trackEvent('daily_shared', { method: 'web_share' });
        return;
      }
    } catch {
      // Fall back to clipboard copy
    }

    try {
      await navigator.clipboard?.writeText?.(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      trackEvent('daily_shared', { method: 'clipboard' });
    } catch {
      setNotice(text);
    }
  };

  useEffect(() => {
    const onToggleFocus = () =>
      setFocusMode((p) => {
        const next = !p;
        userExitedFocusRef.current = !next;
        if (next) {
          setSessionStarted(true);
          setIsPaused(false);
        } else if (sessionStartedRef.current) {
          setIsPaused(true);
        }
        return next;
      });
    const onToggleView = () => {
      setViewMode((prev) => {
        const next = prev === '3d' ? '2d' : '3d';
        trackEvent('view_mode_toggled', { mode: 'daily', view_mode: next });
        return next;
      });
    };
    window.addEventListener('ct-toggle-focus', onToggleFocus);
    window.addEventListener('ct-toggle-view-mode', onToggleView);
    return () => {
      window.removeEventListener('ct-toggle-focus', onToggleFocus);
      window.removeEventListener('ct-toggle-view-mode', onToggleView);
    };
  }, []);

  const nextUnplayed = dailyMeta
    ? [0, 1, 2, 3, 4].find((i) => !dailyMeta.completedIndices.includes(i))
    : undefined;

  const handleNextPuzzle = useCallback(() => {
    if (nextUnplayed === undefined) return;
    setActiveIndex(nextUnplayed);
    loadPuzzle(nextUnplayed, dailyMeta);
  }, [nextUnplayed, dailyMeta, loadPuzzle]);

  const swipeNextHandlers = useSwipeNextRound({
    enabled: Boolean(roundResult && nextUnplayed !== undefined),
    onNextRound: handleNextPuzzle,
    mode: 'daily',
  });

  const roundRef = useRef(round);
  roundRef.current = round;
  const selectTileRef = useRef(handleSelectTile);
  selectTileRef.current = handleSelectTile;

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!focusModeRef.current || isPausedRef.current) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('[role="dialog"], dialog[open]')) return;

      if (e.key >= '1' && e.key <= '6') {
        if (e.repeat) return;
        const idx = Number(e.key) - 1;
        const tile = roundRef.current?.tiles?.[idx];
        if (tile && !roundResult && !submitting) {
          e.preventDefault();
          selectTileRef.current?.(tile.id);
        }
      } else if ((e.key === 'n' || e.key === 'N') && roundResult && nextUnplayed !== undefined) {
        e.preventDefault();
        handleNextPuzzle();
      } else if ((e.key === 'Enter' || e.key === ' ') && roundResult && nextUnplayed !== undefined) {
        const isEnabledInteractive = (tag === 'BUTTON' && !e.target?.disabled) || tag === 'A';
        if (isEnabledInteractive) return;
        e.preventDefault();
        handleNextPuzzle();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [roundResult, submitting, nextUnplayed, handleNextPuzzle]);
  const attemptsUsed = Object.keys(revealedMisses).length;
  const dailyOutcome = roundResult
    ? roundResult.correct
      ? 'win'
      : 'loss'
    : attemptsUsed > 0
      ? 'miss'
      : 'idle';

  const renderStage = (isFocus) => (
    <div
      className={
        isFocus
          ? 'relative flex flex-1 flex-col min-h-full sb-play-surface touch-none overscroll-none'
          : 'relative space-y-3 sb-play-surface touch-none overscroll-none'
      }
    >
      {isFocus && round && (
        <div className="sr-only sm:not-sr-only sm:flex items-center justify-between gap-2 text-xs text-paper-muted dark:text-graphite-muted">
          <span>
            Puzzle {activeIndex + 1} of 5 · <strong className="capitalize font-semibold text-paper-ink dark:text-graphite-ink">{round.difficulty}</strong>
          </span>
          <div className="flex items-center gap-2">
            {loading && (
              <span
                data-testid="daily-loading-pill"
                className="rounded-full border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2 py-0.5 text-[11px] font-medium"
              >
                Loading…
              </span>
            )}
            {notice && <span className="text-amber-600 dark:text-amber-400">{notice}</span>}
          </div>
        </div>
      )}
      {popupBanner && (
        <div
          key={popupBanner.id}
          data-testid="daily-score-popup"
          className={`${
            popupBanner.variant === 'loss'
              ? 'ct-drop-down bg-pigment-red'
              : 'ct-float-pop bg-emerald-600'
          } pointer-events-none absolute right-4 top-2 z-20 rounded-full px-3 py-1 font-mono text-xs font-semibold text-white shadow-lg`}
        >
          {popupBanner.text}
        </div>
      )}

      {viewMode === '3d' ? (
        <StudioCanvas3D
          round={round}
          isDark={isDark}
          eliminatedIds={eliminatedIds}
          revealedMisses={revealedMisses}
          winnerTileId={roundResult?.revealedAnswer?.tileId || null}
          outcome={dailyOutcome}
          selectedTileId={selectedTileId}
          pressedTileId={pressedTileId}
          streak={activeIndex + 1}
          disabled={loading || submitting || Boolean(roundResult)}
          focusMode={isFocus}
          onSelectTile={handleSelectTile}
          onFallback2D={() => setViewMode('2d')}
        />
      ) : (
        <Board2DLite
          round={round}
          eliminatedIds={eliminatedIds}
          revealedMisses={revealedMisses}
          winnerTileId={roundResult?.revealedAnswer?.tileId || null}
          outcome={dailyOutcome}
          selectedTileId={selectedTileId}
          pressedTileId={pressedTileId}
          streak={activeIndex + 1}
          disabled={loading || submitting || Boolean(roundResult)}
          focusMode={isFocus}
          onSelectTile={handleSelectTile}
        />
      )}
    </div>
  );

  const renderFooterActions = () => (
    <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
      {!roundResult && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={hintUsed || submitting}
            onClick={() => handleHint('free')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3 py-2 text-xs font-semibold disabled:opacity-45"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{hintUsed ? '50/50 Used' : '50/50 Hint'}</span>
          </button>

          {!hintUsed && (vault.hints || 0) > 0 && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleHint('vault')}
              data-testid="daily-use-vault-hint-btn"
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
              data-testid="daily-rewarded-hint-btn"
              className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300"
            >
              <Film className="h-3.5 w-3.5" aria-hidden="true" />
              <span>0%-Penalty Hint</span>
            </button>
          )}
        </div>
      )}

      {roundResult && (
        <div className="w-full flex flex-wrap items-center justify-end gap-2">
          {nextUnplayed !== undefined ? (
            <>
              <button
                type="button"
                onClick={handleNextPuzzle}
                data-testid="daily-next-puzzle-btn"
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-paper-ink dark:bg-graphite-ink px-4 py-2 text-xs font-semibold text-paper-card dark:text-graphite-bg"
              >
                <span>Next Puzzle (#{nextUnplayed + 1})</span>
                <kbd className="hidden sm:inline-block rounded border border-current/25 px-1.5 py-0.5 font-mono text-[10px] leading-none">
                  N
                </kbd>
              </button>
              <span
                data-testid="mobile-swipe-next-hint"
                className="sm:hidden w-full text-center text-[11px] font-medium text-paper-muted dark:text-graphite-muted"
              >
                Swipe ← or ↑ for next puzzle
              </span>
            </>
          ) : (() => {
            const dailyMoment = buildDailyShareMoment({
              dayNumber: dailyMeta?.dayNumber,
              results: dailyMeta?.results,
              totalScore: dailyMeta?.totalScore || 0,
              isNewBest,
            });
            return (
              <div className="flex w-full sm:w-auto flex-wrap items-center justify-center gap-2">
                <ShareScoreButton
                  gameId="color-tile-daily"
                  score={dailyMeta?.totalScore || 0}
                  unit="points"
                  isNewBest={isNewBest}
                  emphasize={isNewBest || dailyMoment.isPerfect}
                  headline={dailyMoment.headline}
                  highlight={dailyMoment.highlight}
                  stats={dailyMoment.stats}
                  playerName={auth?.user?.displayName || auth?.user?.name || ''}
                  testId="daily-share-btn"
                />
                <button
                  type="button"
                  onClick={handleShare}
                  data-testid="daily-copy-grid-btn"
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3.5 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink"
                >
                  {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>{copied ? 'Copied' : 'Copy result'}</span>
                </button>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );

  return (
    <AppShell
      routeKey="daily"
      contentGroup="color_tile_daily"
      gameId="color-tile"
      auth={auth}
      suppressShellRailAds={focusMode}
      localSessionStats={{
        score: dailyMeta?.totalScore || 0,
        streak: dailyMeta?.completedIndices?.length || 0,
      }}
    >
      <section className="relative space-y-3 sm:space-y-4">
        <CelebrationBurst trigger={burstTick} variant={burstVariant} />
        <div className="hidden sm:flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-paper-muted dark:text-graphite-muted">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Daily #{dailyMeta?.dayNumber || 1} · {dailyMeta?.date || getIstDateKey()} IST
              </span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-medium tracking-tight text-paper-ink dark:text-graphite-ink">
              Daily Color Challenge
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3 py-1.5 text-center">
              <div className="text-[11px] font-medium text-paper-muted dark:text-graphite-muted">
                Daily score
              </div>
              <div className="font-mono text-sm font-semibold tabular-nums">
                {dailyMeta?.totalScore || 0}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const next = viewMode === '3d' ? '2d' : '3d';
                setViewMode(next);
                trackEvent('view_mode_toggled', { mode: 'daily', view_mode: next });
              }}
              className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card px-3 py-2 text-xs font-medium"
            >
              {viewMode === '3d' ? <Layers className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span>{viewMode === '3d' ? '2D Lite' : '3D Studio'}</span>
            </button>
          </div>
        </div>

        {/* 5 Deterministic Puzzle Pips */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-2.5 sm:p-3">
          {[0, 1, 2, 3, 4].map((idx) => {
            const res = dailyMeta?.results?.[idx];
            const isPlayed = dailyMeta?.completedIndices?.includes(idx);
            const active = activeIndex === idx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setActiveIndex(idx);
                  loadPuzzle(idx, dailyMeta);
                }}
                data-testid={`daily-pip-${idx + 1}`}
                aria-label={`Puzzle ${idx + 1}${isPlayed ? (res?.correct ? ' solved' : ' missed') : ' pending'}`}
                className={`flex-1 min-h-[44px] min-w-[50px] rounded-xl border px-3 py-2 text-xs font-semibold tabular-nums transition-colors ${
                  active
                    ? 'border-paper-ink dark:border-graphite-ink ring-1 ring-paper-ink/20 dark:ring-graphite-ink/20'
                    : 'border-paper-border dark:border-graphite-border'
                } ${
                  isPlayed
                    ? res?.correct
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-pigment-red/15 text-pigment-red'
                    : 'bg-paper-surface dark:bg-graphite-surface'
                }`}
              >
                #{idx + 1}
              </button>
            );
          })}
        </div>

        {dailyMeta?.completed && !round ? (
          <div
            data-testid="daily-summary-card"
            className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-6 text-center space-y-4"
          >
            <h2 className="font-display text-xl font-medium">
              Daily #{dailyMeta.dayNumber} Complete
            </h2>
            <p className="font-mono text-sm text-paper-muted dark:text-graphite-muted">
              {buildDailyShareText({
                dayNumber: dailyMeta.dayNumber,
                results: dailyMeta.results,
                totalScore: dailyMeta.totalScore,
              })
                .split('\n')[1]}
            </p>
            <div className="font-mono text-2xl font-semibold tabular-nums">
              {dailyMeta.totalScore} pts
            </div>
            {(() => {
              const dailyMoment = buildDailyShareMoment({
                dayNumber: dailyMeta.dayNumber,
                results: dailyMeta.results,
                totalScore: dailyMeta.totalScore || 0,
                isNewBest,
              });
              return (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <ShareScoreButton
                    gameId="color-tile-daily"
                    score={dailyMeta.totalScore || 0}
                    unit="points"
                    isNewBest={isNewBest}
                    emphasize={isNewBest || dailyMoment.isPerfect}
                    headline={dailyMoment.headline}
                    highlight={dailyMoment.highlight}
                    stats={dailyMoment.stats}
                    playerName={auth?.user?.displayName || auth?.user?.name || ''}
                    testId="daily-share-btn"
                  />
                  <button
                    type="button"
                    onClick={handleShare}
                    data-testid="daily-copy-grid-btn"
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3.5 py-2 text-xs font-semibold text-paper-ink dark:text-graphite-ink"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                    <span>{copied ? 'Copied grid' : 'Copy result'}</span>
                  </button>
                </div>
              );
            })()}
          </div>
        ) : loading && !focusMode ? (
          <StudioStageSkeleton tileCount={activeIndex === 0 ? 2 : activeIndex <= 2 ? 4 : 6} />
        ) : round && !focusMode ? (
          <div
            {...swipeNextHandlers}
            data-testid="daily-stage-card"
            className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-3 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-paper-muted dark:text-graphite-muted pb-3 border-b border-paper-border dark:border-graphite-border">
              <span>
                Puzzle {activeIndex + 1} of 5 · <strong className="capitalize text-paper-ink dark:text-graphite-ink">{round.difficulty}</strong>
              </span>
              <div className="flex items-center gap-1.5">
                {notice && <span className="text-amber-600 dark:text-amber-400">{notice}</span>}
                <button
                  type="button"
                  onClick={() => {
                    const next = viewMode === '3d' ? '2d' : '3d';
                    setViewMode(next);
                    trackEvent('view_mode_toggled', { mode: 'daily', view_mode: next });
                  }}
                  data-testid="mobile-view-mode-toggle"
                  className="sm:hidden inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2 py-1 text-xs font-medium text-paper-ink dark:text-graphite-ink"
                >
                  {viewMode === '3d' ? <Layers className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span>{viewMode === '3d' ? '2D' : '3D'}</span>
                </button>
              </div>
            </div>

            <div className="relative">
              <div aria-hidden="true" className="pointer-events-none select-none opacity-45 space-y-4">
                {renderStage(false)}

                <div className="pt-2 border-t border-paper-border dark:border-graphite-border">
                  {renderFooterActions()}
                </div>
              </div>
              <FocusInlineGate
                paused={isPaused}
                title="Daily Color Challenge"
                onStart={handleStartFocus}
                onResume={handleStartFocus}
                onEndGame={handleEndGame}
              />
            </div>
          </div>
        ) : !round ? (
          <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-6 text-center space-y-3">
            <p className="text-sm font-semibold">Puzzle #{activeIndex + 1} already completed today.</p>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-paper-border dark:border-graphite-border px-4 py-2 text-xs font-semibold"
            >
              <Share2 className="h-3.5 w-3.5" /> Share Daily Progress
            </button>
          </div>
        ) : null}

        {!focusMode && (
          <GameLeaderboard
            gameId="color-tile-daily"
            gameName="Daily 5 Color Challenge"
            auth={auth}
            refreshKey={dailyMeta?.completedIndices?.length || 0}
          />
        )}

        {!focusMode && (
          <HowToPlayCard
            storageKey="daily"
            goal="Solve all 5 daily color puzzles in order — everyone gets the same sequence each day."
            controls={[
              { label: 'Pick a tile', value: 'Click, tap, or press keys 1–6' },
              { label: 'Next puzzle', value: 'Tap Next Puzzle, swipe, or press N, Space, or Enter' },
              { label: 'Focus view', value: 'Press F to toggle Focus view' },
            ]}
            tips={[
              'Puzzle #1 starts with 2 tiles; puzzles #4 and #5 narrow down to 6 close shades.',
              'Share your emoji grid after finishing all 5 puzzles.',
            ]}
          />
        )}
      </section>

      <FocusArenaOverlay
        open={focusMode && (!loading || Boolean(round))}
        activeMode="daily"
        score={dailyMeta?.totalScore || 0}
        streak={dailyMeta?.completedIndices?.length || 0}
        multiplier="1.0"
        viewMode={viewMode}
        onToggleViewMode={() => setViewMode((m) => (m === '3d' ? '2d' : '3d'))}
        muted={muted}
        onToggleMute={() => {
          const next = !muted;
          setSoundMuted(next);
          setMuted(next);
        }}
        hintUsed={hintUsed}
        canHint={!roundResult}
        onHint={() => handleHint('free')}
        onEndGame={handleEndGame}
        onExit={handleExitFocus}
        bottomBar={renderFooterActions()}
      >
        <div {...swipeNextHandlers} className="flex-1 min-h-0 flex flex-col touch-none overscroll-none">
          {round && renderStage(true)}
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
