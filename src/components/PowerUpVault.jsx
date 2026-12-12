import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Film,
  Gift,
  Lock,
  Palette,
  Shield,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { useRewardedShowcase } from '../hooks/useRewardedShowcase.js';
import { trackEvent } from '../services/analytics.js';
import {
  CRATE_REWARD_OPTIONS,
  TILE_SKINS,
  claimVaultReward,
  equipVaultSkin,
  loadVault,
  readLocalVault,
} from '../services/rewardsVault.js';
import { RewardedVideoModal } from './RewardedVideoModal.jsx';

export function VaultRailCard({ vault = readLocalVault(), onOpen }) {
  const skinMeta = TILE_SKINS.find((s) => s.id === vault.activeSkin) || TILE_SKINS[0];
  const questPct = Math.min(100, Math.round(((vault.dailyQuest?.current || 0) / (vault.dailyQuest?.target || 5)) * 100));

  return (
    <section
      data-testid="vault-rail-card"
      aria-label="Rewards Vault"
      className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-card dark:bg-graphite-card p-4 shadow-sm space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Gift className="h-4 w-4 text-amber-500" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold text-paper-ink dark:text-graphite-ink">
            Power-Up Vault
          </h2>
        </div>
        <span className="rounded-full bg-paper-surface dark:bg-graphite-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-paper-muted dark:text-graphite-muted">
          {skinMeta.name}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1.5 text-center">
        <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2 py-1.5">
          <div className="text-[10px] text-paper-muted dark:text-graphite-muted">Hints</div>
          <div className="font-mono text-sm font-bold tabular-nums" data-testid="rail-vault-hints">
            {vault.hints || 0}
          </div>
        </div>
        <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2 py-1.5">
          <div className="text-[10px] text-paper-muted dark:text-graphite-muted">Shields</div>
          <div className="font-mono text-sm font-bold tabular-nums" data-testid="rail-vault-shields">
            {vault.shields || 0}
          </div>
        </div>
        <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-2 py-1.5">
          <div className="text-[10px] text-paper-muted dark:text-graphite-muted">2x Surges</div>
          <div className="font-mono text-sm font-bold tabular-nums" data-testid="rail-vault-boosters">
            {vault.boosters || 0}
          </div>
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-paper-muted dark:text-graphite-muted">Daily Video Quest</span>
          <span className="font-mono font-semibold tabular-nums">
            {vault.dailyQuest?.current || 0}/{vault.dailyQuest?.target || 5}
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-paper-border/70 dark:bg-graphite-border/70">
          <div
            className="h-full rounded-full bg-amber-500 transition-[width] duration-300"
            style={{ width: `${questPct}%` }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={onOpen}
        data-testid="open-vault-rail-btn"
        className="w-full inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-paper-ink dark:bg-graphite-ink px-3 py-2 text-xs font-semibold text-paper-card dark:text-graphite-bg hover:opacity-90 transition-opacity"
      >
        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Open Vault &amp; Skins</span>
      </button>
    </section>
  );
}

const DIRECT_PICKERS = [
  {
    rewardType: 'hint_pack',
    title: '+2 50/50 Hints',
    subtitle: '0%-penalty hints',
    icon: Sparkles,
    accent: 'text-amber-600 dark:text-amber-400',
  },
  {
    rewardType: 'streak_shield',
    title: '+1 Streak Shield',
    subtitle: 'Saves streak on loss',
    icon: Shield,
    accent: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    rewardType: 'double_points_pack',
    title: '+2 2x Surges',
    subtitle: 'Double round points',
    icon: Zap,
    accent: 'text-blue-600 dark:text-blue-400',
  },
];

export function PowerUpVaultModal({ open = false, onClose, bestStreak = 0 }) {
  const dialogRef = useRef(null);
  const rewarded = useRewardedShowcase();
  const [vault, setVault] = useState(() => readLocalVault());
  const [busy, setBusy] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [crateResult, setCrateResult] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const onVaultChange = (e) => {
      if (e?.detail) setVault(e.detail);
    };
    window.addEventListener('ct-vault-change', onVaultChange);
    return () => window.removeEventListener('ct-vault-change', onVaultChange);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal?.();
      setNotice('');
      trackEvent('reward_vault_opened', {
        videos_watched_today: vault.videosWatchedToday || 0,
        active_skin: vault.activeSkin || 'classic',
      });
      loadVault({ syncRemote: true, bestStreak }).then(setVault).catch(() => {});
    } else if (!open && dialog.open) {
      dialog.close?.();
    }
  }, [open, bestStreak]);

  const remainingVideos = Math.max(0, (vault.dailyVideoCap || 10) - (vault.videosWatchedToday || 0));
  const questTarget = vault.dailyQuest?.target || 5;
  const questCurrent = vault.dailyQuest?.current || 0;
  const questPct = Math.min(100, Math.round((questCurrent / questTarget) * 100));
  const canClaimQuest = questCurrent >= questTarget && !vault.dailyQuest?.bonusClaimed;

  const handleWatchAndClaim = async (rewardType) => {
    if (busy || remainingVideos <= 0) return;
    setBusy(true);
    setNotice('');
    setCrateResult('');
    try {
      const adRes = await rewarded.runRewardedVideo({ placement: rewardType });
      if (!adRes.granted) {
        setNotice('Watch the full showcase to unlock this reward.');
        return;
      }

      if (rewardType === 'mystery_crate') {
        setSpinning(true);
      }

      const claimed = await claimVaultReward({
        rewardType,
        provider: adRes.provider || 'house_showcase',
        bestStreak,
      });

      setVault(claimed.vault);
      const rewardLabel =
        typeof claimed.rewardGranted === 'string'
          ? claimed.rewardGranted
          : claimed.rewardGranted?.label || 'Reward unlocked!';

      if (rewardType === 'mystery_crate') {
        setCrateResult(rewardLabel);
      }
      const skinMsg = claimed.newlyUnlockedSkins?.length
        ? ` Unlocked skin: ${claimed.newlyUnlockedSkins.join(', ')}!`
        : '';
      setNotice(`Granted: ${rewardLabel}.${skinMsg}`);
    } catch (err) {
      setNotice(err?.message || 'Unable to claim video reward right now.');
    } finally {
      setSpinning(false);
      setBusy(false);
    }
  };

  const handleClaimQuestBonus = async () => {
    if (busy || !canClaimQuest) return;
    setBusy(true);
    setNotice('');
    try {
      const claimed = await claimVaultReward({
        rewardType: 'daily_quest_bonus',
        provider: 'house_showcase',
        bestStreak,
      });
      setVault(claimed.vault);
      setNotice('Daily Quest Bonus Chest opened: +2 Hints, +1 Shield, +2 2x Surges!');
    } catch (err) {
      setNotice(err?.message || 'Daily quest bonus unavailable.');
    } finally {
      setBusy(false);
    }
  };

  const handleEquipSkin = async (skinId) => {
    setBusy(true);
    setNotice('');
    try {
      const next = await equipVaultSkin(skinId);
      setVault(next);
      setNotice(`Equipped ${TILE_SKINS.find((s) => s.id === skinId)?.name || skinId} 3D tile frame.`);
    } catch (err) {
      setNotice(err?.message || 'Skin locked');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <dialog
        ref={dialogRef}
        onClose={onClose}
        aria-labelledby="powerup-vault-title"
        data-testid="powerup-vault-modal"
        className="m-auto w-[min(95vw,600px)] max-h-[88dvh] rounded-2xl border border-paper-border dark:border-graphite-border p-0 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface px-5 py-4">
          <div className="flex items-center gap-2">
            <Gift className="h-5 w-5 text-amber-500" aria-hidden="true" />
            <div>
              <h1 id="powerup-vault-title" className="font-display text-base font-bold">
                Power-Up Vault &amp; 3D Skins
              </h1>
              <p className="text-[11px] text-paper-muted dark:text-graphite-muted">
                Opt-in rewarded showcases only · {remainingVideos}/{vault.dailyVideoCap || 10} video claims left today
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Power-Up Vault"
            data-testid="close-vault-btn"
            className="rounded-lg p-1.5 text-paper-muted hover:text-paper-ink dark:text-graphite-muted dark:hover:text-graphite-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[calc(88dvh-76px)] overflow-y-auto p-5 space-y-5">
          {/* Live Inventory Strip */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-3 text-center">
              <div className="text-[11px] text-paper-muted dark:text-graphite-muted">50/50 Hints</div>
              <div className="font-mono text-xl font-bold tabular-nums" data-testid="modal-vault-hints">
                {vault.hints || 0}
              </div>
            </div>
            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-3 text-center">
              <div className="text-[11px] text-paper-muted dark:text-graphite-muted">Streak Shields</div>
              <div className="font-mono text-xl font-bold tabular-nums" data-testid="modal-vault-shields">
                {vault.shields || 0}
              </div>
            </div>
            <div className="rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-3 text-center">
              <div className="text-[11px] text-paper-muted dark:text-graphite-muted">2x Surges</div>
              <div className="font-mono text-xl font-bold tabular-nums" data-testid="modal-vault-boosters">
                {vault.boosters || 0}
              </div>
            </div>
          </div>

          {notice && (
            <div
              role="status"
              data-testid="vault-status-notice"
              className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
            >
              {notice}
            </div>
          )}

          {/* Daily Video Quest */}
          <div className="rounded-2xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-bold">Daily Video Quest</h2>
                <p className="text-xs text-paper-muted dark:text-graphite-muted">
                  Watch {questTarget} opt-in videos today to unlock the Bonus Chest (+2 Hints, +1 Shield, +2 2x Surges).
                </p>
              </div>
              <span className="font-mono text-sm font-bold tabular-nums" data-testid="daily-quest-counter">
                {questCurrent}/{questTarget}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-paper-border dark:bg-graphite-border">
              <div
                className="h-full rounded-full bg-amber-500 transition-[width] duration-300"
                style={{ width: `${questPct}%` }}
              />
            </div>
            {canClaimQuest && (
              <button
                type="button"
                disabled={busy}
                onClick={handleClaimQuestBonus}
                data-testid="claim-daily-quest-btn"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
              >
                <Gift className="h-4 w-4" aria-hidden="true" />
                <span>Claim Bonus Chest</span>
              </button>
            )}
            {vault.dailyQuest?.bonusClaimed && (
              <div className="text-xs font-semibold text-pigment-green">Daily Quest Bonus claimed today!</div>
            )}
          </div>

          {/* Mystery Crate 3-Slot Spinner */}
          <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-bold">Mystery Reward Crate</h2>
                <p className="text-xs text-paper-muted dark:text-graphite-muted">
                  Watch a short showcase to spin for Hints, Streak Shields, or 2x Surges.
                </p>
              </div>
              <button
                type="button"
                disabled={busy || remainingVideos <= 0}
                onClick={() => handleWatchAndClaim('mystery_crate')}
                data-testid="vault-mystery-crate-btn"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-paper-ink dark:bg-graphite-ink px-4 py-2 text-xs font-semibold text-paper-card dark:text-graphite-bg disabled:opacity-45"
              >
                <Film className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{remainingVideos > 0 ? 'Watch Video → Open Crate' : 'Daily Cap Reached'}</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2" data-testid="crate-prize-spinner">
              {CRATE_REWARD_OPTIONS.slice(0, 3).map((opt) => {
                const isWon = crateResult && crateResult.toLowerCase().includes(opt.label.toLowerCase().slice(0, 6));
                return (
                  <div
                    key={opt.id}
                    className={`rounded-xl border px-2.5 py-2 text-center font-mono text-[11px] font-semibold transition-all ${
                      spinning
                        ? 'animate-pulse border-amber-500 bg-paper-card dark:bg-graphite-card'
                        : isWon
                          ? 'border-emerald-500 ring-2 ring-emerald-500/30 bg-paper-card dark:bg-graphite-card'
                          : 'border-paper-border dark:border-graphite-border bg-paper-card/80 dark:bg-graphite-card/80'
                    }`}
                  >
                    {opt.label}
                  </div>
                );
              })}
            </div>
            {crateResult && (
              <div className="text-center font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300" data-testid="crate-result-label">
                Won: {crateResult}
              </div>
            )}
          </div>

          {/* Direct Video Pickers */}
          <div className="space-y-2">
            <h2 className="font-display text-sm font-bold">Direct Power-Up Video Pickers</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {DIRECT_PICKERS.map((picker) => {
                const Icon = picker.icon;
                return (
                  <button
                    key={picker.rewardType}
                    type="button"
                    disabled={busy || remainingVideos <= 0}
                    onClick={() => handleWatchAndClaim(picker.rewardType)}
                    data-testid={`vault-picker-${picker.rewardType}`}
                    className="flex flex-col items-start gap-1 rounded-xl border border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface p-3 text-left hover:border-paper-ink/40 disabled:opacity-45 transition-colors"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <Icon className={`h-4 w-4 ${picker.accent}`} aria-hidden="true" />
                      <span>{picker.title}</span>
                    </div>
                    <span className="text-[11px] text-paper-muted dark:text-graphite-muted">{picker.subtitle}</span>
                    <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-paper-ink dark:text-graphite-ink">
                      <Film className="h-3 w-3" aria-hidden="true" /> Watch Video
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3D Tile Skins Gallery */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5">
              <Palette className="h-4 w-4 text-paper-muted dark:text-graphite-muted" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold">3D Tile Rim Skins</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {TILE_SKINS.map((skin) => {
                const unlocked = (vault.unlockedSkins || ['classic']).includes(skin.id);
                const equipped = vault.activeSkin === skin.id;
                const videoProgress = skin.minVideos
                  ? Math.min(100, Math.round(((vault.totalVideosWatched || 0) / skin.minVideos) * 100))
                  : 100;
                return (
                  <div
                    key={skin.id}
                    data-testid={`skin-card-${skin.id}`}
                    className={`rounded-xl border p-3 space-y-2 ${
                      equipped
                        ? 'border-emerald-500 ring-1 ring-emerald-500/35 bg-paper-card dark:bg-graphite-card'
                        : 'border-paper-border dark:border-graphite-border bg-paper-surface dark:bg-graphite-surface'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-5 w-5 rounded-md border border-black/15"
                          style={{ backgroundColor: skin.swatchHex }}
                          aria-hidden="true"
                        />
                        <div>
                          <div className="text-xs font-bold">{skin.name}</div>
                          <div className="text-[10px] text-paper-muted dark:text-graphite-muted">
                            {skin.unlockLabel}
                          </div>
                        </div>
                      </div>
                      {equipped ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                          <Check className="h-3 w-3" aria-hidden="true" /> Equipped
                        </span>
                      ) : unlocked ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleEquipSkin(skin.id)}
                          data-testid={`equip-skin-${skin.id}`}
                          className="rounded-lg bg-paper-ink dark:bg-graphite-ink px-2.5 py-1 text-[11px] font-semibold text-paper-card dark:text-graphite-bg hover:opacity-90"
                        >
                          Equip
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-paper-muted dark:text-graphite-muted">
                          <Lock className="h-3 w-3" aria-hidden="true" /> Locked
                        </span>
                      )}
                    </div>
                    {!unlocked && skin.minVideos > 0 && (
                      <div className="h-1 w-full overflow-hidden rounded-full bg-paper-border dark:bg-graphite-border">
                        <div className="h-full bg-amber-500" style={{ width: `${videoProgress}%` }} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </dialog>

      <RewardedVideoModal
        open={rewarded.modalState.open}
        placement={rewarded.modalState.placement}
        videoUrl={rewarded.modalState.videoUrl}
        mode={rewarded.modalState.mode}
        onComplete={rewarded.handleComplete}
        onDismiss={rewarded.handleDismiss}
      />
    </>
  );
}
