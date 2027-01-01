import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getSkinMaterialSpec } from '../scene/ColorStudioScene.js';
import {
  claimVaultReward,
  equipVaultSkin,
  getEquippedSkinId,
  loadVault,
  readLocalVault,
  recordLocalBestStreak,
  resetRewardsVaultForTest,
  spendVaultPowerUp,
} from '../services/rewardsVault.js';

beforeEach(() => {
  resetRewardsVaultForTest();
});

describe('rewardsVault service & 3D tile skins', () => {
  it('claims offline power-ups, mystery crates, auto-unlocks 3D skins, and enforces 10/day video cap + 5/5 quest', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    const initial = await loadVault({ syncRemote: true });
    expect(initial.unlockedSkins).toEqual(['classic']);
    expect(getEquippedSkinId()).toBe('classic');

    // Claim mystery crate (deterministic random -> hint_pack +2 hints)
    const c1 = await claimVaultReward({
      rewardType: 'mystery_crate',
      provider: 'house_showcase',
      random: () => 0.05,
    });
    expect(c1.rewardGranted).toBe('+2 Prism Hints');
    expect(c1.vault.hints).toBe(2);
    expect(c1.vault.videosWatchedToday).toBe(1);

    // 2nd video unlocks Brushed Brass
    const c2 = await claimVaultReward({
      rewardType: 'streak_shield',
      provider: 'direct_video',
    });
    expect(c2.vault.shields).toBe(1);
    expect(c2.newlyUnlockedSkins).toContain('brass');
    expect(c2.vault.unlockedSkins).toContain('brass');

    // Spend powerups
    expect(spendVaultPowerUp('hint')).toBe(true);
    expect(readLocalVault().hints).toBe(1);
    expect(spendVaultPowerUp('shield')).toBe(true);
    expect(spendVaultPowerUp('shield')).toBe(false);

    // Daily quest bonus blocked before 5 videos
    await expect(
      claimVaultReward({ rewardType: 'daily_quest_bonus', provider: 'house_showcase' })
    ).rejects.toMatchObject({ status: 409 });

    // Watch 3 more to reach 5/5 (total 5 -> obsidian unlocked at 4)
    await claimVaultReward({ rewardType: 'double_points_pack' });
    await claimVaultReward({ rewardType: 'hint_pack' });
    const c5 = await claimVaultReward({ rewardType: 'hint_pack' });
    expect(c5.vault.dailyQuest.current).toBe(5);
    expect(c5.vault.unlockedSkins).toContain('obsidian');

    // Claim daily quest bonus chest
    const bonus = await claimVaultReward({ rewardType: 'daily_quest_bonus' });
    expect(bonus.vault.dailyQuest.bonusClaimed).toBe(true);
    expect(bonus.vault.shields).toBe(1);

    // Reach 10/day video cap
    for (let i = 0; i < 5; i += 1) {
      await claimVaultReward({ rewardType: 'hint_pack' });
    }
    await expect(
      claimVaultReward({ rewardType: 'hint_pack' })
    ).rejects.toMatchObject({ status: 429, code: 'DAILY_VIDEO_CAP_REACHED' });

    vi.unstubAllGlobals();
  });

  it('syncs remote vault, equips skins with ct-skin-change, and unlocks skins by streak', async () => {
    const skinEvents = [];
    const onSkin = (e) => skinEvents.push(e.detail?.skinId);
    window.addEventListener('ct-skin-change', onSkin);

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    await expect(equipVaultSkin('brass')).rejects.toMatchObject({ status: 403, code: 'SKIN_LOCKED' });
    await expect(equipVaultSkin('nope')).rejects.toMatchObject({ status: 400, code: 'INVALID_SKIN' });

    const unlocked = recordLocalBestStreak(15);
    expect(unlocked).toEqual(expect.arrayContaining(['brass', 'obsidian', 'prism']));

    const equipped = await equipVaultSkin('brass');
    expect(equipped.activeSkin).toBe('brass');
    expect(skinEvents).toContain('brass');

    // Remote API sync test
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        const s = String(url);
        if (s.includes('/two-minute-break/rewards/vault')) {
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                error: false,
                data: {
                  hints: 4,
                  shields: 2,
                  boosters: 3,
                  videosWatchedToday: 2,
                  dailyVideoCap: 10,
                  totalVideosWatched: 4,
                  unlockedSkins: ['classic', 'brass', 'obsidian'],
                  activeSkin: 'obsidian',
                  dailyQuest: { current: 2, target: 5, bonusClaimed: false },
                },
              }),
          };
        }
        return { ok: false, status: 404, text: async () => '' };
      })
    );
    const remote = await loadVault({ syncRemote: true });
    expect(remote.hints).toBe(4);
    expect(remote.activeSkin).toBe('obsidian');

    // Remote claimVideoReward + equipRewardSkin paths
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        const s = String(url);
        if (s.includes('/two-minute-break/rewards/claim')) {
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                error: false,
                data: {
                  rewardGranted: '+2 Prism Hints',
                  newlyUnlockedSkins: ['prism'],
                  vault: {
                    hints: 6,
                    shields: 2,
                    boosters: 3,
                    videosWatchedToday: 3,
                    dailyVideoCap: 10,
                    totalVideosWatched: 6,
                    unlockedSkins: ['classic', 'brass', 'obsidian', 'prism'],
                    activeSkin: 'obsidian',
                    dailyQuest: { current: 3, target: 5, bonusClaimed: false },
                  },
                },
              }),
          };
        }
        if (s.includes('/two-minute-break/rewards/equip-skin')) {
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                error: false,
                data: {
                  activeSkin: 'prism',
                  vault: {
                    hints: 6,
                    shields: 2,
                    boosters: 3,
                    videosWatchedToday: 3,
                    dailyVideoCap: 10,
                    totalVideosWatched: 6,
                    unlockedSkins: ['classic', 'brass', 'obsidian', 'prism'],
                    activeSkin: 'prism',
                    dailyQuest: { current: 3, target: 5, bonusClaimed: false },
                  },
                },
              }),
          };
        }
        return { ok: false, status: 404, text: async () => '' };
      })
    );
    const remoteClaim = await claimVaultReward({ rewardType: 'mystery_crate', provider: 'h5_adbreak' });
    expect(remoteClaim.vault.hints).toBe(6);
    expect(remoteClaim.newlyUnlockedSkins).toEqual(['prism']);
    const remoteEquip = await equipVaultSkin('prism');
    expect(remoteEquip.activeSkin).toBe('prism');

    // Verify 3D skin material specs preserve non-zero metallic/roughness properties
    expect(getSkinMaterialSpec('brass', false)).toMatchObject({ color: 0xc9a24b, metalness: 0.65 });
    expect(getSkinMaterialSpec('obsidian', true)).toMatchObject({ color: 0x101218, roughness: 0.22 });
    expect(getSkinMaterialSpec('prism', false)).toMatchObject({ color: 0xe0f2fe, roughness: 0.15 });
    expect(getSkinMaterialSpec('unknown', false).skinId).toBe('classic');

    window.removeEventListener('ct-skin-change', onSkin);
    vi.unstubAllGlobals();
  });
});
