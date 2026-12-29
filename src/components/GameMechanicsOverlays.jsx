import React, { useEffect, useState } from 'react';
import { Flame, Gift, Shield, Sparkles, Timer, TrendingUp, Vault, Zap } from 'lucide-react';
import { computeSynergyMultiplier } from '../services/gameFeelMechanics.js';

/**
 * Compact, non-obtrusive HUD strip rendering active game-feel mechanics:
 * ComboBadge, PressYourLuckBankBar, DualUseEnergyBar, GhostSplitChip, PowerSpikeBanner.
 * Zero mobile overlap, zero exclamation marks.
 */
export function MechanicsHudStrip({
  combo = null,
  pot = null,
  onBankPot = null,
  energy = null,
  onSpendEnergy = null,
  ghostSplit = null,
  powerSpike = null,
  pacing = null,
  variant = 'adaptive',
  className = '',
}) {
  const isDark = variant === 'dark';
  const showCombo = Boolean(combo && combo.count > 0);
  const showPot = Boolean(pot && pot.unbanked > 0);
  const showEnergy = Boolean(energy && energy.max > 0);
  const showGhost = Boolean(ghostSplit && ghostSplit.hasGhost);
  const showSpike = Boolean(powerSpike && powerSpike.active);
  const showPacing = Boolean(pacing && (pacing.phase === 'breathe' || pacing.phase === 'climax'));

  if (!showCombo && !showPot && !showEnergy && !showGhost && !showSpike && !showPacing) {
    return null;
  }

  const chipSurface = isDark
    ? 'border-[#986BFF]/40 bg-[#10193B]/90 text-[#F7F9FF]'
    : 'border-paper-border/80 bg-white/90 text-paper-ink dark:border-[#986BFF]/40 dark:bg-[#10193B]/90 dark:text-[#F7F9FF]';

  const canSurvive = showEnergy && energy.current >= (energy.surviveCost || 50);
  const canOverdrive = showEnergy && energy.current >= (energy.overdriveCost || 60);

  return (
    <div
      data-testid="mechanics-hud-strip"
      className={`pointer-events-none flex flex-wrap items-center justify-center gap-1.5 text-[11px] leading-none ${className}`.trim()}
    >
      {showCombo && (
        <div
          data-testid="mechanics-combo-badge"
          aria-label={`Combo x${combo.multiplier}`}
          className={`pointer-events-auto flex items-center gap-1.5 rounded-full border px-2.5 py-1 shadow-sm ${chipSurface}`}
        >
          <Flame className="h-3.5 w-3.5 shrink-0 text-[#F97316]" aria-hidden="true" />
          <span className="font-display font-semibold tabular-nums">x{combo.multiplier}</span>
          <span className="h-1.5 w-10 overflow-hidden rounded-full bg-black/15 dark:bg-white/15">
            <span
              className="block h-full rounded-full bg-gradient-to-r from-[#F97316] to-[#FFC943] transition-all duration-75"
              style={{ width: `${Math.round(Math.max(0, Math.min(1, combo.ratio || 0)) * 100)}%` }}
            />
          </span>
        </div>
      )}

      {showPot && (
        <div
          data-testid="mechanics-pot-bar"
          className={`pointer-events-auto flex items-center gap-1.5 rounded-full border px-2.5 py-1 shadow-sm ${chipSurface}`}
        >
          <Vault className="h-3.5 w-3.5 shrink-0 text-[#FFC943]" aria-hidden="true" />
          <span className="font-mono font-semibold tabular-nums">+{pot.unbanked}</span>
          {typeof onBankPot === 'function' && (
            <button
              type="button"
              data-testid="mechanics-bank-pot-btn"
              onClick={onBankPot}
              className="rounded-full bg-[#22C55E] px-2 py-0.5 text-[10px] font-semibold text-white transition-colors hover:bg-[#16A34A]"
            >
              Bank
            </button>
          )}
        </div>
      )}

      {showEnergy && (
        <div
          data-testid="mechanics-energy-bar"
          className={`pointer-events-auto flex items-center gap-1.5 rounded-full border px-2.5 py-1 shadow-sm ${chipSurface}`}
        >
          <Zap className="h-3.5 w-3.5 shrink-0 text-[#00E5FF]" aria-hidden="true" />
          <span className="h-1.5 w-12 overflow-hidden rounded-full bg-black/15 dark:bg-white/15">
            <span
              className="block h-full rounded-full bg-gradient-to-r from-[#00E5FF] to-[#986BFF] transition-all duration-150"
              style={{
                width: `${Math.round(Math.max(0, Math.min(1, energy.current / energy.max)) * 100)}%`,
              }}
            />
          </span>
          {typeof onSpendEnergy === 'function' && (
            <>
              <button
                type="button"
                data-testid="mechanics-energy-survive-btn"
                disabled={!canSurvive}
                onClick={() => onSpendEnergy('survive')}
                className="inline-flex items-center gap-0.5 rounded-full bg-[#0EA5E9]/90 px-1.5 py-0.5 text-[10px] font-semibold text-white disabled:opacity-40"
              >
                <Shield className="h-2.5 w-2.5" aria-hidden="true" />
                <span>Survive</span>
              </button>
              <button
                type="button"
                data-testid="mechanics-energy-overdrive-btn"
                disabled={!canOverdrive}
                onClick={() => onSpendEnergy('overdrive')}
                className="inline-flex items-center gap-0.5 rounded-full bg-[#986BFF] px-1.5 py-0.5 text-[10px] font-semibold text-white disabled:opacity-40"
              >
                <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                <span>Surge</span>
              </button>
            </>
          )}
        </div>
      )}

      {showGhost && (
        <div
          data-testid="mechanics-ghost-split"
          className={`pointer-events-auto inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono font-semibold tabular-nums shadow-sm ${
            ghostSplit.ahead
              ? 'border-[#22C55E]/50 bg-[#22C55E]/15 text-[#15803D] dark:text-[#86EFAC]'
              : 'border-[#F97316]/50 bg-[#F97316]/15 text-[#C2410C] dark:text-[#FDBA74]'
          }`}
        >
          <TrendingUp className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{ghostSplit.label}</span>
        </div>
      )}

      {showSpike && (
        <div
          data-testid="mechanics-power-spike"
          className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-display font-semibold shadow-sm ${
            powerSpike.isEndingSoon
              ? 'border-[#F97316] bg-[#F97316]/20 text-[#C2410C] dark:text-[#FDBA74]'
              : 'border-[#FFC943] bg-[#FFC943]/20 text-[#975A16] dark:text-[#FFE066]'
          }`}
        >
          <Timer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {powerSpike.isEndingSoon ? 'Surge Ending' : 'Power Surge'} {Math.ceil(powerSpike.remainingSec)}s
          </span>
        </div>
      )}

      {showPacing && (
        <div
          data-testid="mechanics-pacing-chip"
          className={`pointer-events-auto rounded-full border px-2 py-1 text-[10px] font-semibold ${chipSurface}`}
        >
          {pacing.phase === 'breathe' ? 'Breather Beat' : `Climax Wave ${pacing.wave}`}
        </div>
      )}
    </div>
  );
}

/**
 * Paused-action 3-card upgrade selector (#5 Pick One of Three + #6 Synergy).
 * Supports keyboard shortcuts 1, 2, 3.
 */
export function PickOneOfThreeModal({
  open = false,
  options = [],
  ownedPerks = [],
  onSelect = null,
  title = 'Choose One Upgrade',
  subtitle = 'The other two vanish for this run',
  variant = 'adaptive',
}) {
  useEffect(() => {
    if (!open || !Array.isArray(options) || options.length === 0 || typeof onSelect !== 'function') {
      return undefined;
    }
    const handleKey = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const tag = String(event.target?.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const idx = event.key === '1' ? 0 : event.key === '2' ? 1 : event.key === '3' ? 2 : -1;
      if (idx >= 0 && options[idx]) {
        event.preventDefault();
        onSelect(options[idx]);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, options, onSelect]);

  if (!open || !Array.isArray(options) || options.length === 0) {
    return null;
  }

  const isDark = variant === 'dark';
  const baseSynergy = computeSynergyMultiplier(ownedPerks);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid="pick-one-of-three-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#070B1E]/75 p-4 backdrop-blur-sm"
    >
      <div
        className={
          isDark
            ? 'w-full max-w-2xl rounded-[24px] border border-[#986BFF]/45 bg-gradient-to-b from-[#16204A] to-[#0B122E] p-5 text-[#F7F9FF] shadow-2xl space-y-4'
            : 'gh-card w-full max-w-2xl p-5 space-y-4 dark:border-[#986BFF]/45 dark:bg-gradient-to-b dark:from-[#16204A] dark:to-[#0B122E]'
        }
      >
        <div className="text-center space-y-1">
          <h3 className="font-display text-lg sm:text-xl font-semibold">{title}</h3>
          <p className={`text-xs ${isDark ? 'text-[#A8B3CE]' : 'text-paper-muted dark:text-[#A8B3CE]'}`}>
            {subtitle}
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {options.slice(0, 3).map((perk, idx) => {
            const previewSynergy = computeSynergyMultiplier([...ownedPerks, perk]);
            const gainedSynergies = previewSynergy.activeSynergies.filter(
              (s) => !baseSynergy.activeSynergies.some((b) => b.id === s.id)
            );

            return (
              <button
                key={perk.id}
                type="button"
                data-testid={`pick-perk-card-${idx + 1}`}
                onClick={() => onSelect?.(perk)}
                className={
                  isDark
                    ? 'flex flex-col justify-between rounded-2xl border border-[#986BFF]/35 bg-[#111B3D] p-3.5 text-left transition-all hover:border-[#00E5FF] hover:bg-[#192654]'
                    : 'flex flex-col justify-between rounded-2xl border border-paper-border bg-paper-surface/80 p-3.5 text-left transition-all hover:border-[#F97316] dark:border-[#986BFF]/35 dark:bg-[#111B3D] dark:hover:border-[#00E5FF]'
                }
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold">{perk.name}</span>
                    <kbd className="rounded-md border border-current/25 px-1.5 py-0.5 font-mono text-[10px] opacity-75">
                      {idx + 1}
                    </kbd>
                  </div>
                  <p className={`text-xs leading-snug ${isDark ? 'text-[#CBD5E1]' : 'text-paper-muted dark:text-[#CBD5E1]'}`}>
                    {perk.description}
                  </p>
                </div>

                <div className="mt-3 space-y-1.5">
                  <div className="flex flex-wrap gap-1">
                    {(perk.tags || []).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-[#986BFF]/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#7C3AED] dark:text-[#C4B5FD]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  {gainedSynergies.length > 0 && (
                    <div
                      data-testid={`pick-perk-synergy-${idx + 1}`}
                      className="rounded-lg bg-[#FFC943]/20 px-2 py-1 text-[10px] font-semibold text-[#975A16] dark:text-[#FFE066]"
                    >
                      Synergy: {gainedSynergies[0].label} x{gainedSynergies[0].factor}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * Single clean uncluttered progress bar with PB marker & goal label (#13 So Close).
 * Always reflects 100% honest real math.
 */
export function SoCloseProgressBar({
  progress = null,
  variant = 'adaptive',
  className = '',
}) {
  if (!progress || progress.goal <= 0) return null;
  const isDark = variant === 'dark';
  const pct = Math.max(0, Math.min(100, Number(progress.percent) || 0));

  return (
    <div
      data-testid="so-close-progress-bar"
      className={
        isDark
          ? `rounded-2xl border border-[#986BFF]/30 bg-[#111B3D]/90 px-3.5 py-2.5 text-left space-y-1.5 ${className}`.trim()
          : `rounded-2xl border border-paper-border/80 bg-paper-surface/75 px-3.5 py-2.5 text-left space-y-1.5 dark:border-[#986BFF]/30 dark:bg-[#111B3D]/90 ${className}`.trim()
      }
    >
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className={`font-display font-semibold truncate ${isDark ? 'text-[#F7F9FF]' : 'text-paper-ink dark:text-[#F7F9FF]'}`}>
          {progress.label}
        </span>
        <span className={`font-mono font-semibold tabular-nums shrink-0 ${isDark ? 'text-[#FFC943]' : 'text-[#975A16] dark:text-[#FFC943]'}`}>
          {pct}%
        </span>
      </div>

      <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/15">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            progress.isNewBest
              ? 'bg-gradient-to-r from-[#22C55E] to-[#4ADE80]'
              : progress.isSoClose
                ? 'bg-gradient-to-r from-[#F97316] to-[#FFC943]'
                : 'bg-gradient-to-r from-[#38BDF8] to-[#818CF8]'
          }`}
          style={{ width: `${pct}%` }}
        />
        {progress.pbPercent !== null && progress.pbPercent > 0 && progress.pbPercent < 100 && (
          <span
            data-testid="so-close-pb-marker"
            title="Personal Best"
            aria-hidden="true"
            className="absolute top-0 bottom-0 w-0.5 bg-[#FFC943]"
            style={{ left: `${progress.pbPercent}%` }}
          />
        )}
      </div>
    </div>
  );
}

/**
 * Compact 1.4s suspense reveal card for post-game bonus drops (#15 Surprise Reward).
 * Always grants a reward; celebrates rare Jackpot cleanly with zero exclamation marks.
 */
export function SurpriseRewardReveal({
  reward = null,
  instant = false,
  variant = 'adaptive',
  className = '',
}) {
  const [revealed, setRevealed] = useState(Boolean(instant));

  useEffect(() => {
    if (!reward) return undefined;
    if (instant) {
      setRevealed(true);
      return undefined;
    }
    setRevealed(false);
    const delay = Math.max(0, Number(reward.revealMs) || 1400);
    const timer = setTimeout(() => setRevealed(true), delay);
    return () => clearTimeout(timer);
  }, [reward, instant]);

  if (!reward) return null;

  const isDark = variant === 'dark';
  const isJackpot = reward.tier === 'jackpot';

  return (
    <div
      data-testid="surprise-reward-reveal"
      data-tier={reward.tier}
      data-revealed={revealed ? 'true' : 'false'}
      className={
        revealed && isJackpot
          ? `rounded-2xl border border-[#FFC943] bg-gradient-to-r from-[#FFC943]/25 via-[#F97316]/20 to-[#FFC943]/25 px-3.5 py-2 text-left flex items-center justify-between gap-2 ${className}`.trim()
          : isDark
            ? `rounded-2xl border border-[#986BFF]/30 bg-[#111B3D]/90 px-3.5 py-2 text-left flex items-center justify-between gap-2 ${className}`.trim()
            : `rounded-2xl border border-paper-border/80 bg-paper-surface/75 px-3.5 py-2 text-left flex items-center justify-between gap-2 dark:border-[#986BFF]/30 dark:bg-[#111B3D]/90 ${className}`.trim()
      }
    >
      <div className="flex items-center gap-2 min-w-0">
        <span
          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl ${
            revealed && isJackpot
              ? 'bg-[#FFC943] text-[#182B49]'
              : 'bg-[#986BFF]/20 text-[#7C3AED] dark:text-[#C4B5FD]'
          }`}
        >
          <Gift className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <div className={`font-display text-xs font-semibold truncate ${isDark ? 'text-[#F7F9FF]' : 'text-paper-ink dark:text-[#F7F9FF]'}`}>
            {revealed ? reward.title : 'Opening Run Bonus'}
          </div>
          <div className={`text-[10px] truncate ${isDark ? 'text-[#A8B3CE]' : 'text-paper-muted dark:text-[#A8B3CE]'}`}>
            {revealed ? reward.detail : 'Checking vault drop'}
          </div>
        </div>
      </div>

      {revealed && (
        <span className="shrink-0 rounded-full bg-[#22C55E]/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#15803D] dark:text-[#86EFAC]">
          +{reward.xpBonus} XP
        </span>
      )}
    </div>
  );
}
