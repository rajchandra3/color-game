import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  Copy,
  Eye,
  Film,
  Gift,
  HelpCircle,
  Layers,
  Sparkles,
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
import { MechanicsHudStrip } from '../components/GameMechanicsOverlays.jsx';
import { GamePageHeader } from '../components/GamePageHeader.jsx';
import { HowToPlayCard } from '../components/HowToPlayCard.jsx';
import { PostGameResultCard } from '../components/PostGameResultCard.jsx';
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
import { isSoftBlockApiError } from '../services/softBlock.js';
import {
  bankColorPot,
  buildDailyShareText,
  createColorMechanicsState,
  evaluateColorMatchMechanics,
  generateLocalRound,
  getDailyDayNumber,
  getIstDateKey,
  normalizeDailyResults,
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
import { requestInterRunBreak } from '../services/h5Ads.js';
import { readLocalVault, spendVaultPowerUp } from '../services/rewardsVault.js';
import { recordGameResult } from '../services/studyBreakProfile.js';

const DAILY_PREVIEW_ROUND = {
  roundId: 'daily-preview',
  mode: 'daily',
  difficulty: 'easy',
  maxAttempts: 1,
  clue: {
    channels: [
      { channel: 'red', value: 184, percentage: 72, showPercentage: true },
      { channel: 'green', value: 112, percentage: 44, showPercentage: true },
      { channel: 'blue', value: 148, percentage: 58, showPercentage: true },
    ],
  },
  tiles: [
    { id: 'daily-preview-1', rgb: { r: 184, g: 112, b: 148 } },
    { id: 'daily-preview-2', rgb: { r: 96, g: 170, b: 132 } },
  ],
};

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
  const [focusMode, setFocusMode] = useState(() => isDirectPlayLocation());
  const [sessionStarted, setSessionStarted] = useState(false);
  const [introOpen, setIntroOpen] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [isPausedInFullscreen, setIsPausedInFullscreen] = useState(false);
  const [sessionSummaryOpen, setSessionSummaryOpen] = useState(false);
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
  const [mechanics, setMechanics] = useState(() => createColorMechanicsState({ mode: 'daily' }));
  const [ghostSplit, setGhostSplit] = useState(null);
  const mechanicsRef = useRef(mechanics);
  mechanicsRef.current = mechanics;
  const puzzleStartedAtRef = useRef(Date.now());
  const ghostRecorderRef = useRef(createGhostRecorder('color-tile-daily'));
  const bestGhostRef = useRef(loadBestGhost('color-tile-daily'));
  const dailyCompletionRecordedRef = useRef(false);
  const dailyStartedAtRef = useRef(Date.now());
  const dailyStartTrackedRef = useRef(false);
  const userExitedFocusRef = useRef(false);

  const completedCount = dailyMeta?.completedIndices?.length || 0;
  const showSummary = Boolean(dailyMeta?.completed) || sessionSummaryOpen;
  const showIntro = introOpen && !showSummary;

  const focusModeRef = useRef(focusMode);
  focusModeRef.current = focusMode;
  const sessionStartedRef = useRef(sessionStarted);
  sessionStartedRef.current = sessionStarted;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const showIntroRef = useRef(showIntro);
  showIntroRef.current = showIntro;
  const isPausedInFullscreenRef = useRef(isPausedInFullscreen);
  isPausedInFullscreenRef.current = isPausedInFullscreen;
  const showSummaryRef = useRef(showSummary);
  showSummaryRef.current = showSummary;

  useFocusPlayUrlSync(focusMode, setFocusMode, {
    onPopExit: () => {
      userExitedFocusRef.current = true;
      setIsPausedInFullscreen(false);
      if (sessionStartedRef.current && !dailyMeta?.completed) {
        setIsPaused(true);
      }
    },
  });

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
    puzzleStartedAtRef.current = Date.now();

    try {
      const serverRound = await startColorTileRound({ mode: 'daily', dailyIndex: index });
      setRound(serverRound);
    } catch (err) {
      if (isSoftBlockApiError(err)) {
        setNotice(err.message);
      } else if (err?.code === 'DAILY_PUZZLE_ALREADY_PLAYED' || err?.status === 409) {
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
          setIntroOpen(false);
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
          setIntroOpen(false);
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [auth.loading, auth.isAuthenticated, loadPuzzle]);

  const handleToggleViewMode = useCallback(() => {
    setViewMode((prev) => {
      const next = prev === '3d' ? '2d' : '3d';
      trackEvent('view_mode_toggled', { mode: 'daily', view_mode: next });
      return next;
    });
  }, []);

  const handleStartFocus = () => {
    playClickSound();
    userExitedFocusRef.current = false;
    setIsPaused(false);
    setIsPausedInFullscreen(false);
    setSessionSummaryOpen(false);
    if (dailyMeta?.completed || sessionStartedRef.current) {
      setIntroOpen(false);
    } else {
      setIntroOpen(true);
    }
    setFocusMode(true);
  };

  const handleBeginDailyFromIntro = () => {
    setIntroOpen(false);
    setIsPaused(false);
    setIsPausedInFullscreen(false);
    setSessionSummaryOpen(false);
    setSessionStarted(true);
    if (!dailyStartTrackedRef.current && !dailyMeta?.completed) {
      dailyStartTrackedRef.current = true;
      dailyStartedAtRef.current = Date.now();
      trackGameStarted({ gameId: 'color-tile', mode: 'daily', restart: false });
    }
  };

  const handleExitFocus = () => {
    userExitedFocusRef.current = true;
    setIsPausedInFullscreen(false);
    if (sessionStartedRef.current && !dailyMeta?.completed) {
      setIsPaused(true);
    }
    setFocusMode(false);
  };

  const handleEndGame = () => {
    playClickSound();
    userExitedFocusRef.current = true;
    setIsPausedInFullscreen(false);
    setSessionSummaryOpen(false);
    setIntroOpen(true);
    setSessionStarted(false);
    setIsPaused(false);
    setFocusMode(false);
  };

  const handlePauseEndGame = () => {
    setIsPausedInFullscreen(false);
    if (completedCount > 0) {
      setSessionSummaryOpen(true);
      return;
    }
    handleEndGame();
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
            setIsPaused(false);
            setIsPausedInFullscreen(false);
            if (!sessionStartedRef.current && !dailyMeta?.completed) {
              setIntroOpen(true);
            }
          } else {
            setIsPausedInFullscreen(false);
            if (sessionStartedRef.current && !dailyMeta?.completed) {
              setIsPaused(true);
            }
          }
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dailyMeta?.completed]);

  const { pressedTileId, triggerTilePress } = useTilePress();

  const handleSelectTile = async (tileId) => {
    if (
      !focusModeRef.current ||
      isPausedRef.current ||
      isPausedInFullscreenRef.current ||
      showIntroRef.current ||
      showSummaryRef.current
    ) {
      return;
    }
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
        const elapsedMs = Math.max(0, Date.now() - puzzleStartedAtRef.current);
        const mechEval = evaluateColorMatchMechanics(mechanicsRef.current, {
          correct: true,
          elapsedMs,
          difficulty: round.difficulty,
          streak: activeIndex + 1,
          scoreAfter: (dailyMeta?.totalScore || 0) + (res.pointsAwarded || 0),
        });
        setMechanics(mechEval.state);
        playWinSound(activeIndex + 1);
        if (mechEval.timing?.tier === 'perfect') {
          playPerfectTimingSound();
        } else if ((mechEval.state.combo?.pitchStep || 0) >= 2) {
          playComboStepSound(mechEval.state.combo.pitchStep);
        }
        const elapsedSessionSec = Math.max(0.25, (Date.now() - dailyStartedAtRef.current) / 1000);
        const nextTotalEstimate = (dailyMeta?.totalScore || 0) + (res.pointsAwarded || 0);
        recordGhostSample(ghostRecorderRef.current, elapsedSessionSec, nextTotalEstimate);
        if (bestGhostRef.current) {
          const split = sampleGhostDelta(bestGhostRef.current, elapsedSessionSec, nextTotalEstimate, {
            unit: 'pts',
          });
          if (split?.hasGhost) setGhostSplit(split);
        }
        setBurstVariant('win');
        setBurstTick((t) => t + 1);
        setPopupBanner({
          id: Date.now(),
          variant: 'win',
          text: `+${res.scoreEarned ?? res.pointsAwarded ?? 0} pts`,
        });
      } else {
        const mechLoss = evaluateColorMatchMechanics(mechanicsRef.current, {
          correct: false,
          scoreAfter: dailyMeta?.totalScore || 0,
        });
        setMechanics(mechLoss.state);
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
        const adRes = await rewarded.runRewardedVideo({
          placement: 'rewarded_hint',
          streak: activeIndex,
        });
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
    saveGhostIfBest(ghostRecorderRef.current, dailyMeta.totalScore || 0);
    bestGhostRef.current = loadBestGhost('color-tile-daily');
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
          title: `Two Minute Break · Color Tile Daily #${dailyMeta.dayNumber}`,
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
          setIsPaused(false);
          setIsPausedInFullscreen(false);
          if (!sessionStartedRef.current && !dailyMeta?.completed) {
            setIntroOpen(true);
          }
        } else {
          setIsPausedInFullscreen(false);
          if (sessionStartedRef.current && !dailyMeta?.completed) {
            setIsPaused(true);
          }
        }
        return next;
      });
    const onToggleView = () => handleToggleViewMode();
    window.addEventListener('ct-toggle-focus', onToggleFocus);
    window.addEventListener('ct-toggle-view-mode', onToggleView);
    return () => {
      window.removeEventListener('ct-toggle-focus', onToggleFocus);
      window.removeEventListener('ct-toggle-view-mode', onToggleView);
    };
  }, [dailyMeta?.completed, handleToggleViewMode]);

  const nextUnplayed = dailyMeta
    ? [0, 1, 2, 3, 4].find((i) => !dailyMeta.completedIndices.includes(i))
    : undefined;

  const handleNextPuzzle = useCallback(() => {
    if (nextUnplayed === undefined) return;
    setActiveIndex(nextUnplayed);
    loadPuzzle(nextUnplayed, dailyMeta);
  }, [nextUnplayed, dailyMeta, loadPuzzle]);

  const swipeNextHandlers = useSwipeNextRound({
    enabled:
      Boolean(roundResult && nextUnplayed !== undefined) &&
      !showIntro &&
      !isPausedInFullscreen &&
      !showSummary,
    onNextRound: handleNextPuzzle,
    mode: 'daily',
  });

  const roundRef = useRef(round);
  roundRef.current = round;
  const selectTileRef = useRef(handleSelectTile);
  selectTileRef.current = handleSelectTile;

  useEffect(() => {
    const onKeyDown = (e) => {
      if (
        !focusModeRef.current ||
        isPausedRef.current ||
        isPausedInFullscreenRef.current ||
        showIntroRef.current ||
        showSummaryRef.current
      ) {
        return;
      }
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

  const handleBankPot = useCallback(() => {
    const { state: nextMech, banked } = bankColorPot(mechanicsRef.current);
    if (banked <= 0) return;
    playBankPotSound();
    setMechanics(nextMech);
    setDailyMeta((prev) =>
      prev
        ? {
            ...prev,
            totalScore: (prev.totalScore || 0) + banked,
          }
        : prev
    );
    setNotice(`Banked daily pot (+${banked} pts)`);
  }, []);

  const handleSpendEnergy = useCallback((mode) => {
    const res = spendColorEnergy(mechanicsRef.current, mode);
    if (!res.spent) return;
    setMechanics(res.state);
    if (mode === 'overdrive') {
      playPowerSpikeSound();
      setNotice('Daily Surge active');
    } else {
      playClickSound();
      setNotice('Daily Shield armed');
    }
  }, []);

  const attemptsUsed = Object.keys(revealedMisses).length;
  const dailyOutcome = roundResult
    ? roundResult.correct
      ? 'win'
      : 'loss'
    : attemptsUsed > 0
      ? 'miss'
      : 'idle';

  const totalVaultItems = (vault.hints || 0) + (vault.shields || 0) + (vault.boosters || 0);
  const dailyToolsControls = (
    <div className="grid grid-cols-3 gap-1.5 text-left">
      <button
        type="button"
        data-testid="daily-view-toggle"
        onClick={() => {
          playClickSound();
          handleToggleViewMode();
        }}
        className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border border-paper-border dark:border-[#333333] bg-white/90 dark:bg-[#202020]/90 px-2 py-1.5 text-xs font-semibold text-paper-ink dark:text-[#F7F9FF] transition-colors hover:border-paper-ink/40"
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
        data-testid="focus-guide-btn"
        onClick={() => {
          playClickSound();
          setIsPausedInFullscreen(false);
          window.dispatchEvent(new CustomEvent('ct-open-onboarding'));
        }}
        className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border border-paper-border dark:border-[#333333] bg-white/90 dark:bg-[#202020]/90 px-2 py-1.5 text-xs font-semibold text-paper-ink dark:text-[#F7F9FF] transition-colors hover:border-paper-ink/40"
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
        className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-amber-500/45 bg-amber-500/15 px-2 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 transition-colors hover:bg-amber-500/20"
      >
        <Gift className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Vault</span>
        <span className="font-mono text-[11px] font-bold tabular-nums">{totalVaultItems}</span>
      </button>
    </div>
  );

  const viewModeAndProgressSelector = (
    <div className="w-full space-y-2">
      <div className="flex items-center justify-center gap-1.5 rounded-2xl border border-paper-border dark:border-[#333333] bg-white/90 dark:bg-[#202020]/90 p-1.5">
        {[0, 1, 2, 3, 4].map((idx) => {
          const res = dailyMeta?.results?.[idx];
          const isPlayed = dailyMeta?.completedIndices?.includes(idx);
          const active = activeIndex === idx;
          return (
            <span
              key={idx}
              className={`flex-1 inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-1 text-xs font-bold tabular-nums ${
                isPlayed
                  ? res?.correct
                    ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'border-pigment-red/45 bg-pigment-red/15 text-pigment-red'
                  : active
                    ? 'border-[#E5A91A] bg-[#FFF6D6] dark:bg-[#2A2416] text-[#182B49] dark:text-[#FFE066]'
                    : 'border-paper-border dark:border-[#333333] text-paper-muted dark:text-[#A8B3CE]'
              }`}
            >
              <span>#{idx + 1}</span>
            </span>
          );
        })}
      </div>
      {dailyToolsControls}
    </div>
  );

  const renderStage = (isFocus) => (
    <div
      className={
        isFocus
          ? 'relative flex flex-1 flex-col min-h-full sb-play-surface touch-none overscroll-none'
          : 'relative space-y-3 sb-play-surface touch-none overscroll-none'
      }
    >
      {isFocus && !showIntro && !showSummary && (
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
      )}
      {isFocus && round && (
        <div className="sr-only sm:not-sr-only sm:flex items-center justify-between gap-2 text-xs text-paper-muted dark:text-graphite-muted">
          <span>
            Puzzle {activeIndex + 1} of 5 ·{' '}
            <strong className="capitalize font-semibold text-paper-ink dark:text-graphite-ink">
              {round.difficulty}
            </strong>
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
      {isFocus && notice && (
        <div className="sm:hidden rounded-xl border border-amber-500/35 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-300">
          {notice}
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
          disabled={
            loading ||
            submitting ||
            Boolean(roundResult) ||
            showIntro ||
            isPausedInFullscreen ||
            showSummary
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
          winnerTileId={roundResult?.revealedAnswer?.tileId || null}
          outcome={dailyOutcome}
          selectedTileId={selectedTileId}
          pressedTileId={pressedTileId}
          streak={activeIndex + 1}
          disabled={
            loading ||
            submitting ||
            Boolean(roundResult) ||
            showIntro ||
            isPausedInFullscreen ||
            showSummary
          }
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
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-3.5 py-2 text-xs font-bold text-paper-ink dark:text-graphite-ink shadow-sm disabled:opacity-45 hover:border-paper-ink/40 transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#E5A91A] dark:text-[#FFC943]" aria-hidden="true" />
            <span>{hintUsed ? '50/50 Used' : '50/50 Hint'}</span>
          </button>

          {!hintUsed && (vault.hints || 0) > 0 && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleHint('vault')}
              data-testid="daily-use-vault-hint-btn"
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
              data-testid="daily-rewarded-hint-btn"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-amber-500/45 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-800 dark:text-amber-300 shadow-sm hover:bg-amber-500/20 transition-colors"
            >
              <Film className="h-3.5 w-3.5" aria-hidden="true" />
              <span>0%-Penalty Hint</span>
            </button>
          )}
        </div>
      )}

      {roundResult && nextUnplayed !== undefined && (
        <div className="w-full flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleNextPuzzle}
            data-testid="daily-next-puzzle-btn"
            className="gh-btn-primary min-h-[44px] w-full sm:w-auto px-5 py-2 text-xs sm:text-sm"
          >
            <span>Next Puzzle (#{nextUnplayed + 1})</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span
            data-testid="mobile-swipe-next-hint"
            className="sm:hidden w-full text-center text-[11px] font-medium text-paper-muted dark:text-graphite-muted"
          >
            Swipe ← or ↑ for next puzzle
          </span>
        </div>
      )}
    </div>
  );

  const dailyMoment = buildDailyShareMoment({
    dayNumber: dailyMeta?.dayNumber || 1,
    results: dailyMeta?.results,
    totalScore: dailyMeta?.totalScore || 0,
    isNewBest,
  });
  const gridLine = dailyMeta
    ? buildDailyShareText({
        dayNumber: dailyMeta.dayNumber,
        results: dailyMeta.results,
        totalScore: dailyMeta.totalScore,
      }).split('\n')[1] || ''
    : '';

  return (
    <AppShell
      routeKey="daily"
      contentGroup="color_tile_daily"
      gameId="color-tile"
      auth={auth}
      suppressShellRailAds={focusMode}
      localSessionStats={{
        score: dailyMeta?.totalScore || 0,
        streak: completedCount,
      }}
    >
      <div
        data-testid="game-page-layout"
        className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] lg:items-start"
      >
        {loading && !focusMode ? (
          <div className="min-w-0 lg:col-start-1 lg:row-start-1">
            <StudioStageSkeleton />
          </div>
        ) : !focusMode ? (
          <section
            {...swipeNextHandlers}
            data-testid="daily-stage-card"
            className="gh-card relative min-w-0 p-4 sm:p-6 space-y-4 lg:col-start-1 lg:row-start-1"
          >
            <CelebrationBurst trigger={burstTick} variant={burstVariant} />
            <GamePageHeader
              gameId="color-tile"
              icon={Calendar}
              iconClassName="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              title="Daily Color Challenge"
              description="Solve the same 5 deterministic color puzzles in order each day."
            />

            <div className="relative">
              <div aria-hidden="true" className="pointer-events-none select-none opacity-45 space-y-4">
                {round ? (
                  renderStage(false)
                ) : (
                  <Board2DLite round={DAILY_PREVIEW_ROUND} outcome="idle" disabled={true} />
                )}
              </div>
              <FocusInlineGate
                gameId="color-tile"
                paused={isPaused}
                title="Daily Color Challenge"
                onStart={handleStartFocus}
                onResume={handleStartFocus}
                onEndGame={handleEndGame}
              />
            </div>
          </section>
        ) : null}

        {!focusMode && (
          <div className="min-w-0 space-y-4 lg:col-start-2 lg:row-start-1 lg:row-span-2">
            <GameLeaderboard
              gameId="color-tile-daily"
              gameName="Daily 5 Color Challenge"
              auth={auth}
              refreshKey={completedCount}
            />
          </div>
        )}

        {!focusMode && (
          <div className="min-w-0 lg:col-start-1 lg:row-start-2">
            <HowToPlayCard
              storageKey="daily"
              goal="Solve all 5 daily color puzzles in order — everyone gets the same sequence each day."
              controls={[
                { label: 'Pick a tile', value: 'Click, tap, or press keys 1–6' },
                { label: 'Next puzzle', value: 'Tap Next Puzzle or swipe after each swatch' },
                { label: 'Puzzle pips & 2D/3D', value: 'Jump across puzzles #1–#5 or toggle 2D/3D inside the game' },
              ]}
              tips={[
                'Puzzle #1 starts with 2 tiles; puzzles #4 and #5 narrow down to 6 close shades.',
                'Share your grid card inside the game after finishing all 5 puzzles.',
              ]}
            />
          </div>
        )}
      </div>

      <FocusArenaOverlay
        open={focusMode && (!loading || Boolean(round) || showIntro || showSummary)}
        chromeless={true}
        activeMode="daily"
        score={dailyMeta?.totalScore || 0}
        streak={completedCount}
        multiplier="1.0"
        isNewBest={isNewBest}
        viewMode={viewMode}
        onToggleViewMode={handleToggleViewMode}
        muted={muted}
        onToggleMute={() => {
          const next = !muted;
          setSoundMuted(next);
          setMuted(next);
        }}
        hintUsed={hintUsed}
        canHint={Boolean(round) && !roundResult}
        onHint={() => handleHint('free')}
        onPause={() => {
          if (showIntro || showSummary) {
            handleEndGame();
            return;
          }
          setIsPausedInFullscreen(true);
        }}
        onEndGame={handleEndGame}
        onExit={handleExitFocus}
        hudOverlay={
          !showIntro && !showSummary ? (
            <ArcadeGameplayHud
              testId="daily-playing-hud"
              dimmed={isPausedInFullscreen}
              surface="neutral"
              leftMetric={{
                label: 'Puzzle',
                value: `${completedCount}/5`,
                testId: 'daily-hud-progress',
              }}
              centerMetric={{
                label: 'Score',
                value: `${dailyMeta?.totalScore || 0} pts`,
                testId: 'daily-hud-score',
              }}
              rightSlot={
                <ArcadePauseButton
                  testId="daily-pause-btn"
                  placement="inline"
                  onClick={() => setIsPausedInFullscreen(true)}
                />
              }
            />
          ) : null
        }
        topBar={
          !showIntro && !showSummary ? (
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 rounded-2xl border border-paper-border dark:border-[#333333] bg-white/95 dark:bg-[#202020]/95 p-1.5 sm:p-2 shadow-sm">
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
                    className={`flex-1 min-h-[38px] min-w-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold tabular-nums transition-all ${
                      active
                        ? 'border-[#E5A91A] ring-2 ring-[#FFC943]/40 shadow-sm'
                        : 'border-paper-border dark:border-[#333333] hover:border-paper-ink/35'
                    } ${
                      isPlayed
                        ? res?.correct
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-pigment-red/15 text-pigment-red'
                        : active
                          ? 'bg-[#FFF6D6] dark:bg-[#2A2416] text-[#182B49] dark:text-[#FFE066]'
                          : 'bg-paper-surface dark:bg-[#262626] text-paper-ink dark:text-graphite-ink'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 rounded-full ${
                        isPlayed
                          ? res?.correct
                            ? 'bg-emerald-500'
                            : 'bg-pigment-red'
                          : active
                            ? 'bg-[#FFC943]'
                            : 'bg-paper-border dark:bg-graphite-border'
                      }`}
                    />
                    <span>#{idx + 1}</span>
                  </button>
                );
              })}
            </div>
          ) : null
        }
        bottomBar={!showIntro && !showSummary && round ? renderFooterActions() : null}
        lifecycleOverlay={
          showIntro ? (
            <GameIntroOverlay
              gameId="color-tile-daily"
              testId="daily-intro-overlay"
              startTestId="daily-start-btn"
              startLabel={
                completedCount > 0
                  ? `Continue Puzzle #${activeIndex + 1}`
                  : `Start Daily #${dailyMeta?.dayNumber || 1}`
              }
              surface="neutral"
              objective="Solve 5 curated daily RGB color puzzles and compare your total score on the daily leaderboard."
              controlsHint="Tap any 3D or 2D tile directly (or keys 1–6 on desktop)"
              onBack={handleEndGame}
              onStart={handleBeginDailyFromIntro}
              modeSelector={viewModeAndProgressSelector}
            />
          ) : isPausedInFullscreen ? (
            <GamePauseOverlay
              gameId="color-tile-daily"
              testId="daily-paused-overlay"
              resumeTestId="daily-resume-btn"
              endGameTestId="daily-pause-end-btn"
              surface="neutral"
              extraControls={dailyToolsControls}
              onResume={() => setIsPausedInFullscreen(false)}
              onEndGame={handlePauseEndGame}
            />
          ) : showSummary ? (
            <div
              data-testid="daily-summary-overlay"
              className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto px-4 py-4 bg-[#f7f7f7]/95 dark:bg-[#161616]/95 backdrop-blur-md"
            >
              <PostGameResultCard
                testId="daily-summary-card"
                variant="adaptive"
                gameId="color-tile-daily"
                gameTitle="Color Tile Daily 5"
                headline={
                  dailyMeta?.completed
                    ? `Daily #${dailyMeta?.dayNumber || 1} Complete`
                    : `Daily #${dailyMeta?.dayNumber || 1} Progress`
                }
                subheadline={gridLine}
                scoreLabel="Daily Score"
                score={dailyMeta?.totalScore || 0}
                scoreUnit="pts"
                targetGoal={500}
                isNewBest={isNewBest}
                newBestLabel="New best"
                xpEarned={dailyMeta?.completed ? 25 : 10}
                highlights={[
                  { label: 'Solved', value: `${dailyMoment.solved}/5` },
                  { label: 'Accuracy', value: `${dailyMoment.accuracy}%` },
                  { label: 'Day', value: `#${dailyMeta?.dayNumber || 1}` },
                ]}
                playAgainTestId={!dailyMeta?.completed ? 'daily-continue-btn' : undefined}
                playAgainLabel={
                  !dailyMeta?.completed
                    ? `Continue Puzzle #${(nextUnplayed ?? activeIndex) + 1}`
                    : undefined
                }
                onPlayAgain={
                  !dailyMeta?.completed
                    ? () => {
                        setSessionSummaryOpen(false);
                        if (roundResult && nextUnplayed !== undefined) {
                          handleNextPuzzle();
                        }
                      }
                    : null
                }
                onExitFullscreen={handleEndGame}
                extraActions={
                  <>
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
                      className="gh-btn-secondary min-h-[40px] px-3.5 py-1.5 text-xs font-bold"
                    >
                      {copied ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{copied ? 'Copied grid' : 'Copy result'}</span>
                    </button>
                  </>
                }
              />
            </div>
          ) : null
        }
      >
        <div {...swipeNextHandlers} className="flex-1 min-h-0 flex flex-col touch-none overscroll-none">
          <CelebrationBurst trigger={burstTick} variant={burstVariant} />
          {round ? (
            renderStage(true)
          ) : !showSummary ? (
            <div className="gh-card p-6 text-center space-y-3 my-auto mx-auto max-w-md">
              <p className="text-sm font-semibold">Puzzle #{activeIndex + 1} already completed today.</p>
              {nextUnplayed !== undefined && (
                <button
                  type="button"
                  onClick={handleNextPuzzle}
                  className="gh-btn-primary min-h-[42px] px-5 py-2 text-xs"
                >
                  <span>Next Unplayed (#{nextUnplayed + 1})</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          ) : null}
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
