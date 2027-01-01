import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  ArrowRight,
  Compass,
  Droplets,
  Eye,
  Feather,
  Flame,
  Gem,
  Grid2x2,
  Leaf,
  Moon,
  Music,
  Sparkles,
  Star,
  Sun,
  Zap,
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
import { MechanicsHudStrip, PickOneOfThreeModal } from '../components/GameMechanicsOverlays.jsx';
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
import {
  trackEvent,
  trackGameCompleted,
  trackGameStarted,
} from '../services/analytics.js';
import { requestInterRunBreak } from '../services/h5Ads.js';
import {
  TILE_MATCH_MODES,
  bankTileMatchPot,
  computeMatchScore,
  computeStarRating,
  createMatchDeck,
  createTileMatchMechanicsState,
  evaluateMatchPair,
  getCardSuit,
  getTileMatchMode,
  openTileMatchPerkDraft,
  selectTileMatchPerk,
  spendTileMatchEnergy,
  stepTileMatchMechanics,
  tickTileMatchMechanics,
} from '../services/games/tileMatchEngine.js';
import {
  createGhostRecorder,
  loadBestGhost,
  recordGhostSample,
  sampleGhostDelta,
  saveGhostIfBest,
} from '../services/gameFeelMechanics.js';
import {
  playBankPotSound,
  playCardFlipSound,
  playClickSound,
  playComboStepSound,
  playPerfectTimingSound,
  playPowerSpikeSound,
  playTelegraphWarningSound,
  playWinSound,
} from '../services/sound.js';
import { readStudyBreakProfile, recordGameResult } from '../services/studyBreakProfile.js';

const ICON_COMPONENTS = {
  Sun,
  Moon,
  Flame,
  Leaf,
  Droplets,
  Zap,
  Compass,
  Feather,
  Gem,
  Anchor,
  Music,
  Sparkles,
};

function formatDuration(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return mins > 0 ? `${mins}:${String(secs).padStart(2, '0')}` : `${secs}s`;
}

export function buildTileMatchShareMoment({
  pairs,
  moves,
  elapsedSec = 0,
  comboMax = 1,
  stars = 1,
  roundNumber = 1,
  isNewBest = false,
}) {
  const safePairs = Math.max(1, Number(pairs) || 1);
  const safeMoves = Math.max(1, Number(moves) || 1);
  const perfect = safeMoves <= safePairs;
  const efficiency = Math.min(100, Math.round((safePairs / safeMoves) * 100));
  const timeText = formatDuration(elapsedSec);
  const totalCards = safePairs * 2;

  let headline;
  if (perfect) {
    headline = 'Flawless memory sweep';
  } else if (isNewBest) {
    headline = 'New personal best';
  } else if (stars >= 3) {
    headline = 'Three-star board clear';
  } else {
    headline = `Round ${roundNumber} cleared`;
  }

  let highlight;
  if (perfect) {
    highlight = `Zero misses on ${totalCards} cards in ${timeText}`;
  } else if (comboMax >= 4) {
    highlight = `${comboMax}x match streak across ${safePairs} pairs in ${safeMoves} moves`;
  } else if (efficiency >= 75) {
    highlight = `Cleared ${safePairs} pairs in ${safeMoves} moves (${efficiency}% accuracy)`;
  } else {
    highlight = `Matched all ${safePairs} pairs in ${safeMoves} moves (${timeText})`;
  }

  return {
    headline,
    highlight,
    stats: [
      { label: 'Moves', value: `${safeMoves} (${efficiency}%)` },
      { label: 'Time', value: timeText },
      { label: 'Board', value: `${totalCards} cards` },
    ],
  };
}

export function GameTileMatchPage({ initialMode = 'standard', initialDeck = null }) {
  const auth = useAuth();
  const rewarded = useRewardedShowcase();
  const {
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
    requestAutoFullscreen,
    resetExitPreference,
  } = useGameFullscreen(false);

  const [mode, setMode] = useState(() => getTileMatchMode(initialMode).key);
  const [cards, setCards] = useState(() =>
    Array.isArray(initialDeck) ? initialDeck : createMatchDeck(getTileMatchMode(initialMode).key)
  );
  const [selectedIds, setSelectedIds] = useState([]);
  const [mismatchIds, setMismatchIds] = useState([]);
  const [justMatchedIds, setJustMatchedIds] = useState([]);
  const [isResolving, setIsResolving] = useState(false);
  const [moves, setMoves] = useState(0);
  const [combo, setCombo] = useState(0);
  const [comboMax, setComboMax] = useState(1);
  const [comboPopup, setComboPopup] = useState(null);
  const [hasStarted, setHasStarted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [won, setWon] = useState(false);
  const [manualEnded, setManualEnded] = useState(false);
  const [finalScore, setFinalScore] = useState(0);
  const [roundNumber, setRoundNumber] = useState(1);
  const [cumulativeScore, setCumulativeScore] = useState(0);
  const [stars, setStars] = useState(3);
  const [isNewBest, setIsNewBest] = useState(false);
  const [burstTick, setBurstTick] = useState(0);
  const [peekActive, setPeekActive] = useState(false);
  const [peekUsed, setPeekUsed] = useState(false);
  const [bestScore, setBestScore] = useState(
    () => readStudyBreakProfile()?.bestScores?.['tile-match']?.score || 0
  );
  const [mech, setMech] = useState(() => createTileMatchMechanicsState({ cards: Array.isArray(initialDeck) ? initialDeck : [] }));
  const [ghostSplit, setGhostSplit] = useState(null);

  const resolveTimerRef = useRef(null);
  const peekTimerRef = useRef(null);
  const matchAnimTimerRef = useRef(null);
  const comboPopupTimerRef = useRef(null);
  const roundRecordedRef = useRef(false);
  const manualEndRecordedRef = useRef(false);
  const ghostRecRef = useRef(createGhostRecorder('tile-match'));
  const bestGhostRef = useRef(loadBestGhost('tile-match'));
  const elapsedSecRef = useRef(elapsedSec);
  elapsedSecRef.current = elapsedSec;
  const cumulativeScoreRef = useRef(cumulativeScore);
  cumulativeScoreRef.current = cumulativeScore;

  const modeConfig = useMemo(() => getTileMatchMode(mode), [mode]);
  const matchedPairs = useMemo(() => Math.floor(cards.filter((c) => c.matched).length / 2), [cards]);

  useEffect(() => {
    return () => {
      if (resolveTimerRef.current) clearTimeout(resolveTimerRef.current);
      if (peekTimerRef.current) clearTimeout(peekTimerRef.current);
      if (matchAnimTimerRef.current) clearTimeout(matchAnimTimerRef.current);
      if (comboPopupTimerRef.current) clearTimeout(comboPopupTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!hasStarted || won || manualEnded || isPaused || !isFullscreen || rewarded.modalState.open || mech.pendingPerks) {
      return undefined;
    }
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasStarted, isFullscreen, isPaused, manualEnded, mech.pendingPerks, rewarded.modalState.open, won]);

  useEffect(() => {
    if (!hasStarted || won || manualEnded || isPaused || !isFullscreen || rewarded.modalState.open || mech.pendingPerks) {
      return undefined;
    }
    const id = window.setInterval(() => {
      setMech((prev) => tickTileMatchMechanics(prev, 0.25, elapsedSecRef.current));
      recordGhostSample(ghostRecRef.current, elapsedSecRef.current, cumulativeScoreRef.current);
      if (bestGhostRef.current) {
        setGhostSplit(sampleGhostDelta(bestGhostRef.current, elapsedSecRef.current, cumulativeScoreRef.current, { unit: '' }));
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [hasStarted, isFullscreen, isPaused, manualEnded, mech.pendingPerks, rewarded.modalState.open, won]);

  const startNewBoard = useCallback((nextMode = mode, customDeck = null) => {
    if (resolveTimerRef.current) {
      clearTimeout(resolveTimerRef.current);
      resolveTimerRef.current = null;
    }
    if (peekTimerRef.current) {
      clearTimeout(peekTimerRef.current);
      peekTimerRef.current = null;
    }
    if (matchAnimTimerRef.current) {
      clearTimeout(matchAnimTimerRef.current);
      matchAnimTimerRef.current = null;
    }
    if (comboPopupTimerRef.current) {
      clearTimeout(comboPopupTimerRef.current);
      comboPopupTimerRef.current = null;
    }
    const resolved = getTileMatchMode(nextMode);
    const nextDeck = Array.isArray(customDeck) ? customDeck : createMatchDeck(resolved.key);
    setMode(resolved.key);
    setCards(nextDeck);
    setMech(createTileMatchMechanicsState({ cards: nextDeck }));
    setGhostSplit(null);
    ghostRecRef.current = createGhostRecorder('tile-match');
    bestGhostRef.current = loadBestGhost('tile-match');
    setSelectedIds([]);
    setMismatchIds([]);
    setJustMatchedIds([]);
    setIsResolving(false);
    setMoves(0);
    setCombo(0);
    setComboMax(1);
    setComboPopup(null);
    setHasStarted(false);
    setIsPaused(false);
    setElapsedSec(0);
    setWon(false);
    setManualEnded(false);
    setFinalScore(0);
    setStars(3);
    setIsNewBest(false);
    setPeekActive(false);
    setPeekUsed(false);
    manualEndRecordedRef.current = false;
  }, [mode]);

  const handleModeChange = (nextMode) => {
    if (nextMode === mode && !won && !manualEnded) return;
    playClickSound();
    resetExitPreference();
    setRoundNumber(1);
    setCumulativeScore(0);
    roundRecordedRef.current = false;
    startNewBoard(nextMode);
  };

  const handleRestart = (nextModeArg) => {
    const targetMode = typeof nextModeArg === 'string' ? nextModeArg : mode;
    playClickSound();
    const wasActive = hasStarted || won || manualEnded || roundNumber > 1;
    resetExitPreference();
    setRoundNumber(1);
    setCumulativeScore(0);
    roundRecordedRef.current = false;
    startNewBoard(targetMode);
    setHasStarted(true);
    setIsPaused(false);
    enterFullscreen();
    if (wasActive) {
      trackGameStarted({ gameId: 'tile-match', mode: targetMode, restart: true });
    }
  };

  const handleNextBoard = () => {
    playClickSound();
    resetExitPreference();
    setRoundNumber((prev) => prev + 1);
    startNewBoard(mode);
    setHasStarted(true);
    setIsPaused(false);
    enterFullscreen();
    trackGameStarted({ gameId: 'tile-match', mode, restart: false });
  };

  const handleStartFullscreen = () => {
    playClickSound();
    setIsPaused(false);
    enterFullscreen();
  };

  const handleBeginFromIntro = () => {
    setHasStarted(true);
    setIsPaused(false);
    setManualEnded(false);
    trackGameStarted({ gameId: 'tile-match', mode, restart: false });
  };

  const handleEndGame = () => {
    playClickSound();
    resetExitPreference();
    setRoundNumber(1);
    setCumulativeScore(0);
    roundRecordedRef.current = false;
    startNewBoard(mode);
    exitFullscreen();
  };

  const handlePauseEndGame = () => {
    if (cumulativeScore === 0 && matchedPairs === 0 && moves === 0) {
      handleEndGame();
      return;
    }
    if (cumulativeScore > 0 && !manualEndRecordedRef.current) {
      manualEndRecordedRef.current = true;
      const shouldAwardXp = !roundRecordedRef.current;
      roundRecordedRef.current = true;
      const res = recordGameResult({
        gameId: 'tile-match',
        score: cumulativeScore,
        label: `${cumulativeScore} pts`,
        xpEarned: shouldAwardXp ? 15 : 0,
        incrementSession: shouldAwardXp,
      });
      if (res?.isNewBest) {
        setIsNewBest(true);
      }
      setBestScore(res?.profile?.bestScores?.['tile-match']?.score || Math.max(bestScore, cumulativeScore));
      if (shouldAwardXp) {
        trackGameCompleted({
          gameId: 'tile-match',
          mode,
          score: cumulativeScore,
          durationSec: elapsedSec,
          moves,
          won: false,
          isNewBest: Boolean(res?.isNewBest),
          extra: { ended_manually: true },
        });
      }
    }
    setManualEnded(true);
    setIsPaused(false);
  };

  const handleExitFullscreen = () => {
    if (won || manualEnded) {
      handleEndGame();
      return;
    }
    if (hasStarted) {
      setIsPaused(true);
    }
    exitFullscreen();
  };

  const handleResumeFullscreen = () => {
    playClickSound();
    setHasStarted(true);
    setIsPaused(false);
    enterFullscreen();
  };

  const handleCardClick = (cardId) => {
    if (!isFullscreen || !hasStarted || isPaused || won || manualEnded || isResolving || peekActive || mech.pendingPerks) return;
    if (selectedIds.includes(cardId)) return;

    const targetCard = cards.find((c) => c.id === cardId);
    if (!targetCard || targetCard.matched) return;

    requestAutoFullscreen();

    if (selectedIds.length === 0) {
      playCardFlipSound(false, 1);
      setSelectedIds([cardId]);
      return;
    }

    if (selectedIds.length === 1) {
      const firstId = selectedIds[0];
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      setSelectedIds([firstId, cardId]);

      const evalRes = evaluateMatchPair(cards, firstId, cardId);
      const mechRes = stepTileMatchMechanics(mech, {
        matched: evalRes.matched,
        pairKey: evalRes.pairKey,
        isWin: evalRes.isWin,
        matchedPairs: evalRes.matchedPairs,
        totalPairs: evalRes.totalPairs,
        nowMs: Date.now(),
        elapsedSec,
        score: cumulativeScore,
        bestScore,
      });
      setMech(mechRes.mech);

      if (evalRes.matched) {
        const nextCombo = combo + 1;
        const nextComboMax = Math.max(comboMax, nextCombo);
        setCombo(nextCombo);
        setComboMax(nextComboMax);
        setCards(evalRes.cards);
        setSelectedIds([]);
        setJustMatchedIds([firstId, cardId]);
        if (matchAnimTimerRef.current) clearTimeout(matchAnimTimerRef.current);
        matchAnimTimerRef.current = window.setTimeout(() => {
          setJustMatchedIds([]);
          matchAnimTimerRef.current = null;
        }, 480);

        if (nextCombo >= 2) {
          setComboPopup({ id: `${nextMoves}-${nextCombo}`, text: `${nextCombo}x combo` });
          if (comboPopupTimerRef.current) clearTimeout(comboPopupTimerRef.current);
          comboPopupTimerRef.current = window.setTimeout(() => {
            setComboPopup(null);
            comboPopupTimerRef.current = null;
          }, 950);
        }

        playCardFlipSound(true, nextCombo);
        if (mechRes.perfectTiming) playPerfectTimingSound();
        else if (mechRes.mech.combo.count >= 2) playComboStepSound(mechRes.mech.combo.pitchStep);
        if (mechRes.mech.powerSpike.active && !mech.powerSpike.active) playPowerSpikeSound();

        if (evalRes.isWin) {
          const score = computeMatchScore({
            pairs: modeConfig.pairs,
            moves: nextMoves,
            comboMax: nextComboMax,
            elapsedSec,
            mode,
          });
          const nextCumulative = cumulativeScore + score;
          const earnedStars = computeStarRating(nextMoves, modeConfig.pairs);
          setWon(true);
          setFinalScore(score);
          setCumulativeScore(nextCumulative);
          setStars(earnedStars);
          setBurstTick((t) => t + 1);
          playWinSound(nextComboMax);
          recordGhostSample(ghostRecRef.current, elapsedSec, nextCumulative);
          saveGhostIfBest(ghostRecRef.current, nextCumulative);

          const res = recordGameResult({
            gameId: 'tile-match',
            score: nextCumulative,
            label: `${nextCumulative} pts`,
            xpEarned: 15,
          });
          roundRecordedRef.current = true;
          const newBest = Boolean(res?.isNewBest);
          setIsNewBest(newBest);
          setBestScore(res?.profile?.bestScores?.['tile-match']?.score || nextCumulative);

          unlockActionAds({ trigger: 'tile_match_won' });
          requestInterRunBreak();
          trackGameCompleted({
            gameId: 'tile-match',
            mode,
            score: nextCumulative,
            durationSec: elapsedSec,
            moves: nextMoves,
            won: true,
            isNewBest: newBest,
            extra: {
              stars: earnedStars,
              combo_max: nextComboMax,
              round: roundNumber,
              board_score: score,
            },
          });
        }
      } else {
        playCardFlipSound(false, 1);
        if (mechRes.mech.telegraph) playTelegraphWarningSound();
        setIsResolving(true);
        setMismatchIds([firstId, cardId]);
        setCombo(0);
        resolveTimerRef.current = window.setTimeout(() => {
          setSelectedIds([]);
          setMismatchIds([]);
          setIsResolving(false);
          resolveTimerRef.current = null;
        }, 650);
      }
    }
  };

  const handleBankPot = () => {
    const res = bankTileMatchPot(mech);
    if (res.bankedDelta <= 0) return;
    playBankPotSound();
    setMech(res.mech);
    setCumulativeScore((prev) => prev + res.bankedDelta);
  };

  const handleSpendEnergy = (energyMode) => {
    const res = spendTileMatchEnergy(mech, energyMode);
    if (!res.spent) return;
    setMech(res.mech);
    if (energyMode === 'overdrive') {
      playPowerSpikeSound();
    } else if (res.triggerPeekMs > 0) {
      playClickSound();
      setPeekActive(true);
      if (peekTimerRef.current) clearTimeout(peekTimerRef.current);
      peekTimerRef.current = window.setTimeout(() => {
        setPeekActive(false);
        peekTimerRef.current = null;
      }, res.triggerPeekMs);
    }
  };

  const handleSelectPerk = (perk) => {
    playClickSound();
    setMech((prev) => selectTileMatchPerk(prev, perk));
  };

  const handlePeek = async () => {
    if (!hasStarted || won || manualEnded || peekActive) return;
    playClickSound();
    const adRes = await rewarded.runRewardedVideo({
      placement: 'tile_peek',
      streak: combo,
    });
    if (!adRes?.granted) return;

    setPeekUsed(true);
    setPeekActive(true);
    trackEvent('tile_match_peek_used', { mode });
    if (peekTimerRef.current) clearTimeout(peekTimerRef.current);
    peekTimerRef.current = window.setTimeout(() => {
      setPeekActive(false);
      peekTimerRef.current = null;
    }, 2000);
  };

  return (
    <AppShell
      routeKey="game-tile-match"
      contentGroup="gaming_hub_tile_match"
      gameId="tile-match"
      auth={auth}
      localSessionStats={{ score: cumulativeScore || bestScore, streak: combo }}
      showVaultRail={false}
    >
      <div
        data-testid="game-page-layout"
        className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] lg:items-start"
      >
        <section className="gh-card relative min-w-0 overflow-hidden p-4 sm:p-6 space-y-4 lg:col-start-1 lg:row-start-1">
          <CelebrationBurst trigger={burstTick} variant="win" />

          <GamePageHeader
            gameId="tile-match"
            icon={Grid2x2}
            iconClassName="bg-blue-500/15 text-blue-600 dark:text-blue-400"
            title="Tile Match"
            description="Flip matching geometric symbol pairs and chain consecutive streaks."
          />

          {/* 3D Perspective Card Grid + Win Celebration inside GamePlayArena */}
          <GamePlayArena
            gameId="tile-match"
            active={isFullscreen}
            requireFullscreen={true}
            edgeToEdge={true}
            hideFullscreenHeader={true}
            paused={isPaused && !won && !manualEnded}
            ended={won || manualEnded}
            musicMood="chill"
            musicPlaying={isFullscreen && hasStarted && !isPaused && !won && !manualEnded}
            title={roundNumber > 1 ? `Tile Match · Round ${roundNumber}` : 'Tile Match'}
            controls={null}
            onStartFullscreen={handleStartFullscreen}
            onPause={
              hasStarted && !isPaused && !won && !manualEnded
                ? () => {
                    playClickSound();
                    setIsPaused(true);
                  }
                : null
            }
            onResume={handleResumeFullscreen}
            onEndGame={handleEndGame}
            onExit={handleExitFullscreen}
            isAuthenticated={auth?.isAuthenticated}
            onSignIn={auth?.signIn}
            stageClassName={isFullscreen ? 'relative' : ''}
          >
            {/* Screen 1: Full-Screen Start / Board-Size Mode Selection Overlay */}
            {isFullscreen && !hasStarted && (
              <GameIntroOverlay
                gameId="tile-match"
                testId="tile-match-intro-overlay"
                startTestId="tile-match-start-btn"
                startLabel="Start Board"
                objective="Flip matching symbol pairs across the grid and chain consecutive combo streaks."
                controlsHint="Tap any two cards to flip and match pairs"
                surface="adaptive"
                onBack={handleEndGame}
                onStart={handleBeginFromIntro}
                modeSelector={
                  <div
                    className="inline-flex flex-wrap items-center justify-center gap-1.5 rounded-full border border-paper-border dark:border-[#986BFF]/35 bg-paper-card/90 dark:bg-[#111B3D]/90 p-1 shadow-sm backdrop-blur-md"
                    role="group"
                    aria-label="Board size modes"
                  >
                    {Object.values(TILE_MATCH_MODES).map((m) => {
                      const active = m.key === mode;
                      return (
                        <button
                          key={m.key}
                          type="button"
                          data-testid={`tile-match-mode-${m.key}`}
                          onClick={() => handleModeChange(m.key)}
                          aria-pressed={active}
                          aria-label={m.label}
                          className={`min-h-[36px] rounded-full px-3.5 py-1.5 text-xs font-bold transition-all whitespace-nowrap ${
                            active
                              ? 'bg-[#FFC943] text-[#182B49] shadow-sm'
                              : 'text-paper-muted hover:text-paper-ink dark:text-[#A8B3CE] dark:hover:text-[#F7F9FF]'
                          }`}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                }
              />
            )}

            {/* Screen 2: Chromeless Gameplay HUD + Floating Pause Button */}
            {isFullscreen && hasStarted && !won && !manualEnded && (
              <ArcadeGameplayHud
                testId="tile-match-hud"
                dimmed={isPaused}
                surface="adaptive"
                leftMetric={{ label: 'Moves', value: moves, testId: 'tile-match-hud-moves' }}
                centerMetric={{
                  label: 'Pairs',
                  value: `${matchedPairs}/${modeConfig.pairs}`,
                  testId: 'tile-match-hud-pairs',
                }}
                rightSlot={
                  <button
                    type="button"
                    data-testid="tile-match-peek-btn"
                    onClick={handlePeek}
                    disabled={won || manualEnded || peekActive}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#E5A91A]/55 bg-[#FFF6D6]/90 dark:bg-[#2A2416]/90 px-3.5 py-1.5 text-xs font-bold text-[#975A16] dark:text-[#FFE066] shadow-sm backdrop-blur-md transition-all hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{peekActive ? 'Peeking…' : peekUsed ? '2s Peek+' : '2s Peek'}</span>
                  </button>
                }
              />
            )}

            {isFullscreen && hasStarted && !isPaused && !won && !manualEnded && (
              <ArcadePauseButton
                testId="tile-match-pause-btn"
                onClick={() => setIsPaused(true)}
              />
            )}

            <div
              className={
                isFullscreen
                  ? 'relative w-full h-full md:h-auto md:max-w-[680px] mx-auto flex flex-col justify-center px-3 pt-[calc(max(0.75rem,env(safe-area-inset-top))+4.5rem)] pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-3'
                  : 'relative w-full space-y-4'
              }
            >
              {isFullscreen && hasStarted && !won && !manualEnded && (
                <div className="space-y-1">
                  <MechanicsHudStrip
                    combo={mech.combo}
                    pot={mech.pot}
                    onBankPot={handleBankPot}
                    energy={mech.energy}
                    onSpendEnergy={handleSpendEnergy}
                    ghostSplit={ghostSplit}
                    powerSpike={mech.powerSpike}
                    pacing={mech.pacing}
                    variant="adaptive"
                  />
                  {(mech.telegraph || mech.lastEventLabel || mech.perkReady) && (
                    <div
                      data-testid="tile-match-mech-banner"
                      className="flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-semibold text-amber-800 dark:text-amber-200"
                    >
                      {mech.perkReady && (
                        <button
                          type="button"
                          data-testid="tile-match-open-perk-btn"
                          onClick={() => {
                            playClickSound();
                            setMech((prev) => openTileMatchPerkDraft(prev));
                          }}
                          className="rounded-full border border-[#FFC943] bg-[#FFC943]/25 px-2.5 py-0.5 font-bold text-[#975A16] dark:text-[#FFE066]"
                        >
                          Upgrade Ready
                        </button>
                      )}
                      {mech.telegraph && (
                        <span className="rounded-full border border-orange-500/40 bg-orange-500/15 px-2 py-0.5">
                          Lock warning — match cleanly
                        </span>
                      )}
                      {mech.lastEventLabel && (
                        <span className="rounded-full border border-violet-500/35 bg-violet-500/15 px-2 py-0.5">
                          {mech.lastEventLabel}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}
              {isFullscreen && comboPopup && (
                <div
                  key={comboPopup.id}
                  data-testid="tile-match-combo-popup"
                  className="sb-float-delta pointer-events-none absolute left-1/2 top-12 md:top-0 z-20 -translate-x-1/2 rounded-full border border-[#E5A91A] bg-[#FFC943] px-3.5 py-0.5 font-mono text-xs font-bold text-[#182B49] shadow-md"
                >
                  {comboPopup.text}
                </div>
              )}
              <div
                data-testid="tile-match-grid"
                className={`sb-play-surface touch-none overscroll-none grid ${modeConfig.gridClass} gap-2 sm:gap-3`}
              >
                {cards.map((card, idx) => {
                  const isSelected = selectedIds.includes(card.id);
                  const isRevealed = card.matched || isSelected || peekActive;
                  const isMismatch = mismatchIds.includes(card.id);
                  const isJustMatched = justMatchedIds.includes(card.id);
                  const IconComp = ICON_COMPONENTS[card.icon] || Sparkles;
                  const suit = getCardSuit(card.pairKey);
                  const isGoldenPair = Boolean(isFullscreen && hasStarted && mech.goldenPairKey === card.pairKey && !card.matched);

                  return (
                    <button
                      key={card.id}
                      type="button"
                      data-testid={`tile-match-card-${idx}`}
                      data-pair-key={card.pairKey}
                      data-revealed={isRevealed ? 'true' : 'false'}
                      disabled={card.matched}
                      onClick={() => handleCardClick(card.id)}
                      aria-label={
                        isRevealed
                          ? `${card.label} tile${card.matched ? ', matched' : ''}`
                          : `Tile ${idx + 1}, face down`
                      }
                      aria-pressed={isRevealed}
                      className={`sb-3d-scene group relative block w-full rounded-2xl select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        mode === 'relaxed'
                          ? 'aspect-[5/4] min-h-[76px] sm:aspect-auto sm:min-h-[92px]'
                          : mode === 'flow'
                            ? isFullscreen
                              ? 'min-h-[70px] sm:min-h-[86px]'
                              : 'min-h-[64px] sm:min-h-[86px]'
                            : 'min-h-[76px] sm:min-h-[92px]'
                      } ${
                        isMismatch ? 'ct-loss-shake' : isJustMatched ? 'sb-merge-spring' : ''
                      }`}
                    >
                      <span
                        className={`sb-3d-card block relative h-full w-full ${
                          mode === 'relaxed'
                            ? 'min-h-[76px] sm:min-h-[92px]'
                            : mode === 'flow'
                              ? isFullscreen
                                ? 'min-h-[70px] sm:min-h-[86px]'
                                : 'min-h-[64px] sm:min-h-[86px]'
                              : 'min-h-[76px] sm:min-h-[92px]'
                        } ${isRevealed ? 'is-flipped' : ''}`}
                      >
                        {/* Face-down Editorial Card Back */}
                        <span
                          aria-hidden={isRevealed ? 'true' : undefined}
                          className="sb-3d-face flex flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-[#C8D5EC] dark:border-[#354472] bg-gradient-to-br from-[#FFFFFF] via-[#F4F7FC] to-[#E9EFFA] dark:from-[#1B254B] dark:via-[#141C3B] dark:to-[#0F1630] shadow-[0_3px_0_rgba(24,43,73,0.12)] dark:shadow-[0_3px_0_rgba(4,8,22,0.55)] group-hover:border-[#72C9EC] dark:group-hover:border-[#72C9EC]/75 transition-all"
                        >
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-1.5 rounded-xl border border-[#72C9EC]/30 dark:border-[#72C9EC]/20"
                          />
                          <svg
                            width="26"
                            height="26"
                            viewBox="0 0 28 28"
                            fill="none"
                            aria-hidden="true"
                            className="opacity-75 group-hover:opacity-100 group-hover:scale-105 transition-all"
                          >
                            <polygon
                              points="14,3 17.2,10.8 25,14 17.2,17.2 14,25 10.8,17.2 3,14 10.8,10.8"
                              fill="currentColor"
                              className="text-[#72C9EC]/35 dark:text-[#72C9EC]/30"
                              stroke="#72C9EC"
                              strokeWidth="1.4"
                              strokeLinejoin="round"
                            />
                            <circle cx="14" cy="14" r="2.4" fill="#FFC943" />
                          </svg>
                          {isGoldenPair && (
                            <span
                              aria-hidden="true"
                              data-testid="tile-match-golden-glint"
                              className="pointer-events-none absolute right-2 top-2 h-2 w-2 rounded-full bg-[#FFC943] shadow-[0_0_8px_#FFC943]"
                            />
                          )}
                        </span>

                        {/* Revealed Symbol Face */}
                        <span
                          aria-hidden={!isRevealed ? 'true' : undefined}
                          style={{
                            backgroundColor: card.bgTint,
                            borderColor: isMismatch
                              ? '#E5484D'
                              : card.matched
                                ? card.color
                                : undefined,
                            boxShadow:
                              card.matched && card.color
                                ? `0 4px 16px -4px ${card.color}55, inset 0 1px 0 rgba(255,255,255,0.35)`
                                : undefined,
                          }}
                          className={`sb-3d-face sb-3d-face-back flex flex-col items-center justify-center gap-1 rounded-2xl border-2 px-2 py-2 text-center ${
                            isMismatch
                              ? 'ring-2 ring-pigment-red/40 shadow-sm'
                              : card.matched
                                ? 'opacity-100'
                                : 'border-paper-ink/40 dark:border-white/35 shadow-md'
                          }`}
                        >
                          {card.matched && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute right-2 top-2 h-2 w-2 rounded-full"
                              style={{ backgroundColor: card.color }}
                            />
                          )}
                          <span
                            aria-hidden="true"
                            className="inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-white/70 dark:bg-[#0D142C]/55 shadow-sm"
                          >
                            <IconComp
                              className="h-5 w-5 sm:h-6 sm:w-6 shrink-0"
                              style={{ color: card.color }}
                              aria-hidden="true"
                            />
                          </span>
                          <span className="font-display text-[11px] font-bold tracking-tight text-paper-ink dark:text-graphite-ink">
                            {card.label}
                          </span>
                          <span
                            aria-hidden="true"
                            className="text-[9px] font-semibold opacity-75"
                            style={{ color: suit.color }}
                          >
                            {suit.label}
                          </span>
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Screen 3: In-Fullscreen Pause Overlay */}
              {isFullscreen && hasStarted && isPaused && !won && !manualEnded && (
                <GamePauseOverlay
                  gameId="tile-match"
                  testId="tile-match-paused-overlay"
                  resumeTestId="tile-match-resume-btn"
                  restartTestId="game-pause-restart-btn"
                  changeModeTestId="tile-match-pause-mode-btn"
                  endGameTestId="tile-match-pause-end-btn"
                  surface="adaptive"
                  onResume={() => setIsPaused(false)}
                  onRestart={() => handleRestart(mode)}
                  onChangeMode={() => {
                    setIsPaused(false);
                    startNewBoard(mode);
                    setHasStarted(false);
                  }}
                  onEndGame={handlePauseEndGame}
                />
              )}
            </div>

            {/* Screen 4: Win Celebration / Manual End Result Card */}
            {isFullscreen && (won || manualEnded) && (() => {
              const lastRoundScore = finalScore;
              const shareMoment = buildTileMatchShareMoment({
                pairs: modeConfig.pairs,
                moves,
                elapsedSec,
                comboMax,
                stars,
                roundNumber,
                isNewBest,
              });
              return (
                <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#080F27]/65 dark:bg-[#060C22]/80 backdrop-blur-sm px-3.5 pt-[max(3.25rem,calc(env(safe-area-inset-top)+2.75rem))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6">
                  <PostGameResultCard
                    testId="tile-match-win-card"
                    role="status"
                    variant="adaptive"
                    gameId="tile-match"
                    gameTitle="Tile Match"
                    headline={manualEnded && !won ? 'Session Complete' : `Round ${roundNumber} cleared`}
                    subheadline={
                      manualEnded && !won
                        ? `${matchedPairs}/${modeConfig.pairs} pairs matched · Round ${roundNumber}`
                        : `+${lastRoundScore} pts · Total ${cumulativeScore} pts`
                    }
                    scoreLabel="Total Score"
                    score={cumulativeScore}
                    scoreUnit="pts"
                    personalBest={Math.max(bestScore, cumulativeScore)}
                    targetGoal={Math.max(bestScore, 1500)}
                    isNewBest={isNewBest}
                    newBestTestId="tile-match-new-best"
                    newBestLabel="New best"
                    xpEarned={won || cumulativeScore > 0 ? 15 : 0}
                    highlights={
                      manualEnded && !won
                        ? [
                            { label: 'Pairs', value: `${matchedPairs}/${modeConfig.pairs}` },
                            { label: 'Moves', value: String(moves) },
                            { label: 'Time', value: formatDuration(elapsedSec) },
                            { label: 'Max Combo', value: `${comboMax}x` },
                          ]
                        : [
                            { label: 'Round Pts', value: `+${lastRoundScore}` },
                            { label: 'Moves', value: String(moves) },
                            { label: 'Time', value: formatDuration(elapsedSec) },
                            { label: 'Max Combo', value: `${comboMax}x` },
                          ]
                    }
                    primaryAction={
                      won ? (
                        <button
                          type="button"
                          data-testid="tile-match-next-board-btn"
                          onClick={handleNextBoard}
                          className="gh-btn-primary min-h-[44px] w-full px-5 py-2 text-sm sm:text-base"
                        >
                          <span>Next Board</span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                      ) : null
                    }
                    playAgainTestId="tile-match-play-again-btn"
                    playAgainLabel="Play Again"
                    onPlayAgain={() => handleRestart(mode)}
                    onExitFullscreen={handleEndGame}
                    extraActions={
                      <ShareScoreButton
                        gameId="tile-match"
                        score={cumulativeScore}
                        unit="points"
                        isNewBest={isNewBest}
                        headline={shareMoment.headline}
                        highlight={shareMoment.highlight}
                        stats={shareMoment.stats}
                        playerName={auth?.user?.name || auth?.user?.displayName || ''}
                        testId="tile-match-share-btn"
                      />
                    }
                  >
                    {won ? (
                      <div
                        data-testid="tile-match-stars"
                        aria-label={`${stars} out of 3 stars`}
                        className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-[#F6DF9F] dark:border-[#FFC943]/35 bg-[#FFF9E6] dark:bg-[#232136] px-3.5 py-1.5"
                      >
                        {[1, 2, 3].map((idx) => (
                          <Star
                            key={idx}
                            className={`h-5 w-5 ${
                              idx <= stars
                                ? 'fill-[#FFC943] text-[#E5A91A] drop-shadow-[0_1px_4px_rgba(245,174,15,0.45)]'
                                : 'text-paper-border dark:text-graphite-border'
                            }`}
                            aria-hidden="true"
                          />
                        ))}
                        <span className="ml-1 font-mono text-xs font-bold text-[#975A16] dark:text-[#FFE066]">
                          {stars}/3
                        </span>
                      </div>
                    ) : null}
                  </PostGameResultCard>
                </div>
              );
            })()}
            {/* Screen 5: Pick One of Three Milestone Perks */}
            <PickOneOfThreeModal
              open={Boolean(isFullscreen && hasStarted && !won && !manualEnded && mech.pendingPerks)}
              options={mech.pendingPerks || []}
              ownedPerks={mech.ownedPerks}
              onSelect={handleSelectPerk}
              title="Memory Milestone Upgrade"
              subtitle="Pick one perk to stack synergies for this run"
              variant="adaptive"
            />
          </GamePlayArena>
        </section>

        <div className="min-w-0 space-y-4 lg:col-start-2 lg:row-start-1 lg:row-span-2">
          <GameLeaderboard gameId="tile-match" gameName="Tile Match" auth={auth} localBest={bestScore} />
        </div>

        {/* How to play */}
        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <HowToPlayCard
            storageKey="tile-match"
            goal="Flip cards two at a time to clear all matching symbol pairs from the board in as few moves as possible."
            controls={[
              { label: 'Flip a tile', value: 'Click or tap any face-down card to reveal its symbol' },
              { label: 'Board size', value: 'Switch between 4×3 Chill, 4×4 Classic, and 6×4 Flow inside the game' },
              { label: '2s Peek', value: 'Watch a short break anytime to reveal all unmatched cards for two seconds' },
            ]}
            tips={[
              'Matching pairs on consecutive turns builds your streak multiplier.',
              'Solving the board in fewer moves earns up to three stars.',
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
