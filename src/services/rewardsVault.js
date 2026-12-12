import { trackEvent } from './analytics.js';
import { claimVideoReward, equipRewardSkin, getRewardsVault } from './api.js';
import { getIstDateKey } from './colorEngine.js';

export const VAULT_STORAGE_KEY = 'ct_rewards_vault_v1';
export const DAILY_VIDEO_CAP = 10;
export const DAILY_QUEST_TARGET = 5;

export const TILE_SKINS = Object.freeze([
  Object.freeze({
    id: 'classic',
    name: 'Classic Ceramic',
    description: 'Matte warm-paper or graphite ceramic bezel.',
    unlockLabel: 'Default',
    minVideos: 0,
    minStreak: 0,
    swatchHex: '#e2dfd5',
  }),
  Object.freeze({
    id: 'brass',
    name: 'Brushed Brass',
    description: 'Metallic gold-brass studio bezel.',
    unlockLabel: '2 videos or 5-streak',
    minVideos: 2,
    minStreak: 5,
    swatchHex: '#c9a24b',
  }),
  Object.freeze({
    id: 'obsidian',
    name: 'Obsidian Rim',
    description: 'Deep carbon-slate edge framing.',
    unlockLabel: '4 videos or 10-streak',
    minVideos: 4,
    minStreak: 10,
    swatchHex: '#16181f',
  }),
  Object.freeze({
    id: 'prism',
    name: 'Prismatic Glass',
    description: 'Frosted sky-prism specular frame.',
    unlockLabel: '6 videos or 15-streak',
    minVideos: 6,
    minStreak: 15,
    swatchHex: '#e0f2fe',
  }),
]);

export const CRATE_REWARD_OPTIONS = Object.freeze([
  Object.freeze({ id: 'hint_pack', label: '+2 Prism Hints', hints: 2, shields: 0, boosters: 0 }),
  Object.freeze({ id: 'streak_shield', label: '+1 Streak Shield', hints: 0, shields: 1, boosters: 0 }),
  Object.freeze({ id: 'double_points_pack', label: '+2 Chromatic 2x Surges', hints: 0, shields: 0, boosters: 2 }),
  Object.freeze({ id: 'combo_pack', label: '+1 Hint & +1 2x Surge', hints: 1, shields: 0, boosters: 1 }),
]);

export function createDefaultVault(dateKey = getIstDateKey()) {
  return {
    date: dateKey,
    hints: 0,
    shields: 0,
    boosters: 0,
    videosWatchedToday: 0,
    dailyVideoCap: DAILY_VIDEO_CAP,
    totalVideosWatched: 0,
    bestStreak: 0,
    unlockedSkins: ['classic'],
    activeSkin: 'classic',
    dailyQuest: {
      current: 0,
      target: DAILY_QUEST_TARGET,
      bonusClaimed: false,
    },
  };
}

function computeUnlockedSkins({ totalVideosWatched = 0, bestStreak = 0, existing = ['classic'] }) {
  const unlocked = new Set(Array.isArray(existing) && existing.length ? existing : ['classic']);
  unlocked.add('classic');
  for (const skin of TILE_SKINS) {
    if (
      (skin.minVideos > 0 && totalVideosWatched >= skin.minVideos) ||
      (skin.minStreak > 0 && bestStreak >= skin.minStreak)
    ) {
      unlocked.add(skin.id);
    }
  }
  return Array.from(unlocked);
}

export function normalizeVault(raw = {}, { dateKey = getIstDateKey(), bestStreak = 0 } = {}) {
  const base = createDefaultVault(dateKey);
  const sameDay = !raw?.date || raw.date === dateKey;
  const videosToday = sameDay ? Math.max(0, Number(raw?.videosWatchedToday) || 0) : 0;
  const totalVideos = Math.max(0, Number(raw?.totalVideosWatched) || 0);
  const resolvedStreak = Math.max(Number(raw?.bestStreak) || 0, Number(bestStreak) || 0);
  const unlockedSkins = computeUnlockedSkins({
    totalVideosWatched: totalVideos,
    bestStreak: resolvedStreak,
    existing: raw?.unlockedSkins,
  });
  const activeSkin = unlockedSkins.includes(raw?.activeSkin) ? raw.activeSkin : 'classic';
  const rawQuest = raw?.dailyQuest || {};

  return {
    date: dateKey,
    hints: Math.max(0, Number(raw?.hints) || 0),
    shields: Math.max(0, Number(raw?.shields) || 0),
    boosters: Math.max(0, Number(raw?.boosters) || 0),
    videosWatchedToday: videosToday,
    dailyVideoCap: Math.max(1, Number(raw?.dailyVideoCap) || DAILY_VIDEO_CAP),
    totalVideosWatched: totalVideos,
    bestStreak: resolvedStreak,
    unlockedSkins,
    activeSkin,
    dailyQuest: {
      current: sameDay
        ? Math.min(DAILY_QUEST_TARGET, Math.max(0, Number(rawQuest.current ?? videosToday) || 0))
        : 0,
      target: Math.max(1, Number(rawQuest.target) || DAILY_QUEST_TARGET),
      bonusClaimed: sameDay ? Boolean(rawQuest.bonusClaimed) : false,
    },
  };
}

let cachedVault = null;

function dispatchVaultEvents(vault, prevSkin = null) {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
  window.dispatchEvent(new CustomEvent('ct-vault-change', { detail: vault }));
  if (prevSkin !== vault.activeSkin) {
    window.dispatchEvent(new CustomEvent('ct-skin-change', { detail: { skinId: vault.activeSkin } }));
  }
}

export function readLocalVault(win = typeof window !== 'undefined' ? window : null) {
  if (cachedVault) return cachedVault;
  try {
    const raw = win?.localStorage?.getItem(VAULT_STORAGE_KEY);
    if (raw) {
      cachedVault = normalizeVault(JSON.parse(raw));
      return cachedVault;
    }
  } catch {
    // Ignore storage issues
  }
  cachedVault = createDefaultVault();
  return cachedVault;
}

export function writeLocalVault(nextVault, win = typeof window !== 'undefined' ? window : null) {
  const prevSkin = cachedVault?.activeSkin || null;
  const normalized = normalizeVault(nextVault);
  cachedVault = normalized;
  try {
    win?.localStorage?.setItem(VAULT_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore storage issues
  }
  dispatchVaultEvents(normalized, prevSkin);
  return normalized;
}

export function getEquippedSkinId() {
  return readLocalVault().activeSkin || 'classic';
}

export async function loadVault({ syncRemote = true, bestStreak = 0 } = {}) {
  const local = normalizeVault(readLocalVault(), { bestStreak });
  if (bestStreak > readLocalVault().bestStreak) {
    writeLocalVault(local);
  }
  if (!syncRemote) return local;
  try {
    const remote = await getRewardsVault();
    if (remote && typeof remote === 'object') {
      const merged = normalizeVault(
        {
          ...remote,
          date: getIstDateKey(),
          bestStreak: Math.max(local.bestStreak, Number(remote.bestStreak) || 0),
        },
        { bestStreak }
      );
      return writeLocalVault(merged);
    }
  } catch {
    // Offline or guest fallback uses local vault
  }
  return local;
}

function resolveLocalReward(rewardType, random = Math.random) {
  if (rewardType === 'hint_pack') {
    return { label: '+2 Prism Hints', hints: 2, shields: 0, boosters: 0 };
  }
  if (rewardType === 'streak_shield') {
    return { label: '+1 Streak Shield', hints: 0, shields: 1, boosters: 0 };
  }
  if (rewardType === 'double_points_pack') {
    return { label: '+2 Chromatic 2x Surges', hints: 0, shields: 0, boosters: 2 };
  }
  if (rewardType === 'daily_quest_bonus') {
    return { label: '+2 Hints, +1 Shield, +2 Surges', hints: 2, shields: 1, boosters: 2 };
  }
  const idx = Math.min(
    CRATE_REWARD_OPTIONS.length - 1,
    Math.floor(Math.max(0, Number(random()) || 0) * CRATE_REWARD_OPTIONS.length)
  );
  return CRATE_REWARD_OPTIONS[idx];
}

export async function claimVaultReward({
  rewardType = 'mystery_crate',
  provider = 'house_showcase',
  bestStreak = 0,
  random = Math.random,
} = {}) {
  const current = normalizeVault(readLocalVault(), { bestStreak });

  try {
    const res = await claimVideoReward({ rewardType, provider });
    if (res?.vault) {
      const prevSkins = new Set(current.unlockedSkins);
      const nextVault = writeLocalVault({
        ...res.vault,
        date: getIstDateKey(),
        bestStreak: Math.max(current.bestStreak, Number(res.vault.bestStreak) || 0),
      });
      const newlyUnlockedSkins = Array.isArray(res.newlyUnlockedSkins)
        ? res.newlyUnlockedSkins
        : nextVault.unlockedSkins.filter((s) => !prevSkins.has(s));

      if (rewardType === 'mystery_crate') {
        trackEvent('reward_crate_opened', {
          provider,
          reward: typeof res.rewardGranted === 'string' ? res.rewardGranted : res.rewardGranted?.label || 'crate',
        });
      }
      for (const skinId of newlyUnlockedSkins) {
        trackEvent('skin_unlocked', { skin_id: skinId, source: 'video_claim' });
      }
      return {
        rewardGranted: res.rewardGranted,
        newlyUnlockedSkins,
        vault: nextVault,
      };
    }
  } catch (err) {
    if (err?.status === 429 || err?.status === 409) {
      throw err;
    }
  }

  // Offline / local fallback
  const isQuestBonus = rewardType === 'daily_quest_bonus';
  if (isQuestBonus) {
    if (current.dailyQuest.current < current.dailyQuest.target || current.dailyQuest.bonusClaimed) {
      const err = new Error('Daily quest bonus not available');
      err.status = 409;
      err.code = 'QUEST_BONUS_UNAVAILABLE';
      throw err;
    }
  } else if (current.videosWatchedToday >= current.dailyVideoCap) {
    const err = new Error('Daily video reward limit (10/day) reached');
    err.status = 429;
    err.code = 'DAILY_VIDEO_CAP_REACHED';
    throw err;
  }

  const reward = resolveLocalReward(rewardType, random);
  const nextVideosToday = isQuestBonus ? current.videosWatchedToday : current.videosWatchedToday + 1;
  const nextTotalVideos = isQuestBonus ? current.totalVideosWatched : current.totalVideosWatched + 1;
  const nextUnlocked = computeUnlockedSkins({
    totalVideosWatched: nextTotalVideos,
    bestStreak: current.bestStreak,
    existing: current.unlockedSkins,
  });
  const newlyUnlockedSkins = nextUnlocked.filter((s) => !current.unlockedSkins.includes(s));

  const nextVault = writeLocalVault({
    ...current,
    hints: current.hints + reward.hints,
    shields: current.shields + reward.shields,
    boosters: current.boosters + reward.boosters,
    videosWatchedToday: nextVideosToday,
    totalVideosWatched: nextTotalVideos,
    unlockedSkins: nextUnlocked,
    dailyQuest: {
      current: Math.min(current.dailyQuest.target, nextVideosToday),
      target: current.dailyQuest.target,
      bonusClaimed: isQuestBonus ? true : current.dailyQuest.bonusClaimed,
    },
  });

  if (rewardType === 'mystery_crate') {
    trackEvent('reward_crate_opened', { provider, reward: reward.label });
  }
  for (const skinId of newlyUnlockedSkins) {
    trackEvent('skin_unlocked', { skin_id: skinId, source: 'video_claim' });
  }

  return {
    rewardGranted: reward.label,
    newlyUnlockedSkins,
    vault: nextVault,
  };
}

export async function equipVaultSkin(skinId) {
  const current = readLocalVault();
  try {
    const res = await equipRewardSkin({ skinId });
    if (res?.vault) {
      const nextVault = writeLocalVault({ ...res.vault, date: getIstDateKey() });
      trackEvent('skin_equipped', { skin_id: skinId });
      return nextVault;
    }
  } catch (err) {
    if (err?.status === 400 || err?.status === 403) {
      throw err;
    }
  }

  const valid = TILE_SKINS.some((s) => s.id === skinId);
  if (!valid) {
    const err = new Error('Invalid skin');
    err.status = 400;
    err.code = 'INVALID_SKIN';
    throw err;
  }
  if (!current.unlockedSkins.includes(skinId)) {
    const err = new Error('Skin is still locked');
    err.status = 403;
    err.code = 'SKIN_LOCKED';
    throw err;
  }

  const nextVault = writeLocalVault({ ...current, activeSkin: skinId });
  trackEvent('skin_equipped', { skin_id: skinId });
  return nextVault;
}

export function spendVaultPowerUp(type) {
  const current = readLocalVault();
  const field = type === 'hint' ? 'hints' : type === 'shield' ? 'shields' : type === 'booster' ? 'boosters' : null;
  if (!field || (current[field] || 0) <= 0) return false;
  writeLocalVault({
    ...current,
    [field]: Math.max(0, current[field] - 1),
  });
  return true;
}

export function recordLocalBestStreak(streak) {
  const s = Math.max(0, Number(streak) || 0);
  const current = readLocalVault();
  if (s <= current.bestStreak) return [];
  const nextUnlocked = computeUnlockedSkins({
    totalVideosWatched: current.totalVideosWatched,
    bestStreak: s,
    existing: current.unlockedSkins,
  });
  const newlyUnlocked = nextUnlocked.filter((id) => !current.unlockedSkins.includes(id));
  writeLocalVault({
    ...current,
    bestStreak: s,
    unlockedSkins: nextUnlocked,
  });
  for (const skinId of newlyUnlocked) {
    trackEvent('skin_unlocked', { skin_id: skinId, source: 'streak' });
  }
  return newlyUnlocked;
}

export function resetRewardsVaultForTest(win = typeof window !== 'undefined' ? window : null) {
  cachedVault = null;
  try {
    win?.localStorage?.removeItem(VAULT_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
