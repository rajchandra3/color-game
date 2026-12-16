import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GAMING_HUB_RUN_COMPLETED_EVENT,
  LEVEL_TIERS,
  STUDY_BREAK_PROFILE_EVENT,
  STUDY_BREAK_PROFILE_KEY,
  getIstDateKey,
  getLevelProgress,
  getLevelTierTitle,
  readStudyBreakProfile,
  recordGameResult,
  resetStudyBreakProfileForTest,
} from '../services/studyBreakProfile.js';

function createMockWin() {
  const store = new Map();
  const dispatched = [];
  const win = {
    CustomEvent: typeof CustomEvent === 'function' ? CustomEvent : undefined,
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
    dispatchEvent: vi.fn((evt) => {
      dispatched.push(evt);
      return true;
    }),
  };
  return { win, store, dispatched };
}

beforeEach(() => {
  resetStudyBreakProfileForTest();
});

describe('studyBreakProfile service', () => {
  it('returns default profile on empty, malformed, missing-window, or failing storage', () => {
    expect(readStudyBreakProfile(null)).toEqual({
      xp: 0,
      level: 1,
      dailyStreak: 0,
      lastPlayedDate: '',
      gamesPlayedToday: 0,
      totalSessions: 0,
      totalWins: 0,
      totalLosses: 0,
      bestScores: {},
    });

    const { win, store } = createMockWin();
    expect(readStudyBreakProfile(win).xp).toBe(0);

    store.set(STUDY_BREAK_PROFILE_KEY, '{not-valid-json');
    expect(readStudyBreakProfile(win).level).toBe(1);

    store.set(STUDY_BREAK_PROFILE_KEY, JSON.stringify('scalar'));
    expect(readStudyBreakProfile(win).totalSessions).toBe(0);

    store.set(
      STUDY_BREAK_PROFILE_KEY,
      JSON.stringify({
        xp: 310,
        dailyStreak: 3,
        lastPlayedDate: '2026-12-12',
        gamesPlayedToday: 2,
        totalSessions: 9,
        bestScores: {
          'color-tile': 200,
          '2048': { score: 1024, label: '1024 pts' },
          broken: null,
          arr: [],
        },
      })
    );
    const loaded = readStudyBreakProfile(win);
    expect(loaded).toEqual({
      xp: 310,
      level: 3,
      dailyStreak: 3,
      lastPlayedDate: '2026-12-12',
      gamesPlayedToday: 2,
      totalSessions: 9,
      totalWins: 0,
      totalLosses: 0,
      bestScores: {
        'color-tile': { score: 200, label: '200', lowerIsBetter: false, updatedAt: '' },
        '2048': { score: 1024, label: '1024 pts', lowerIsBetter: false, updatedAt: '' },
      },
    });

    const brokenWin = {
      get localStorage() {
        throw new Error('blocked');
      },
    };
    expect(readStudyBreakProfile(brokenWin).xp).toBe(0);
    expect(() => resetStudyBreakProfileForTest(brokenWin)).not.toThrow();
  });

  it('computes level progress and IST calendar dates accurately across UTC midnight', () => {
    expect(getLevelProgress(0)).toEqual({ level: 1, currentLevelXp: 0, nextLevelXp: 150, pct: 0 });
    expect(getLevelProgress(75)).toEqual({ level: 1, currentLevelXp: 75, nextLevelXp: 150, pct: 50 });
    expect(getLevelProgress(150)).toEqual({ level: 2, currentLevelXp: 0, nextLevelXp: 150, pct: 0 });
    expect(getLevelProgress(345)).toEqual({ level: 3, currentLevelXp: 45, nextLevelXp: 150, pct: 30 });
    expect(getLevelProgress(-20)).toEqual({ level: 1, currentLevelXp: 0, nextLevelXp: 150, pct: 0 });

    // 18:29:59Z = 23:59:59 IST (same date), 18:30:01Z = 00:00:01 IST (next date)
    expect(getIstDateKey(new Date('2026-12-12T18:29:59Z'))).toBe('2026-12-12');
    expect(getIstDateKey(new Date('2026-12-12T18:30:01Z'))).toBe('2026-12-13');
  });

  it('records game results, updates IST dailyStreak, gamesPlayedToday, bestScores, and dispatches sb-profile-change', () => {
    const { win, dispatched } = createMockWin();
    const day1Morning = new Date('2026-12-10T04:00:00Z'); // 2026-12-10 IST
    const day1Evening = new Date('2026-12-10T17:00:00Z'); // 2026-12-10 IST
    const day2 = new Date('2026-12-11T10:00:00Z'); // 2026-12-11 IST
    const day4 = new Date('2026-12-13T10:00:00Z'); // 2026-12-13 IST (missed day 3)

    // Session 1 (Day 1)
    const r1 = recordGameResult(
      { gameId: 'color-tile', score: 120, label: '120 pts', xpEarned: 15 },
      win,
      day1Morning
    );
    expect(r1.isNewBest).toBe(true);
    expect(r1.profile).toMatchObject({
      xp: 15,
      level: 1,
      dailyStreak: 1,
      lastPlayedDate: '2026-12-10',
      gamesPlayedToday: 1,
      totalSessions: 1,
    });
    expect(r1.profile.bestScores['color-tile']).toMatchObject({
      score: 120,
      label: '120 pts',
    });
    expect(dispatched).toHaveLength(2);
    expect(dispatched[0].type).toBe(STUDY_BREAK_PROFILE_EVENT);
    expect(dispatched[0].detail.xp).toBe(15);
    expect(dispatched[1].type).toBe(GAMING_HUB_RUN_COMPLETED_EVENT);
    expect(dispatched[1].detail).toMatchObject({ gameId: 'color-tile', score: 120, label: '120 pts', won: true });

    // Session 2 (Same IST Day, lower score -> not new best)
    const r2 = recordGameResult(
      { gameId: 'color-tile', score: 80, label: '80 pts' },
      win,
      day1Evening
    );
    expect(r2.isNewBest).toBe(false);
    expect(r2.profile.dailyStreak).toBe(1);
    expect(r2.profile.gamesPlayedToday).toBe(2);
    expect(r2.profile.bestScores['color-tile'].score).toBe(120);

    // Session 3 (Consecutive IST Day -> streak increments to 2, gamesPlayedToday resets to 1, new best + level up)
    const r3 = recordGameResult(
      { gameId: 'color-tile', score: 250, xpEarned: 135 },
      win,
      day2
    );
    expect(r3.isNewBest).toBe(true);
    expect(r3.profile).toMatchObject({
      xp: 165,
      level: 2,
      dailyStreak: 2,
      lastPlayedDate: '2026-12-11',
      gamesPlayedToday: 1,
      totalSessions: 3,
    });
    expect(r3.profile.bestScores['color-tile']).toMatchObject({
      score: 250,
      label: '250',
    });

    // Session 4 (Gap day -> streak resets to 1, lowerIsBetter handling for reaction-tap)
    const r4 = recordGameResult(
      { gameId: 'reaction-tap', score: 245, label: '245 ms', lowerIsBetter: true },
      win,
      day4
    );
    expect(r4.isNewBest).toBe(true);
    expect(r4.profile.dailyStreak).toBe(1);
    expect(r4.profile.bestScores['reaction-tap'].score).toBe(245);

    const r5 = recordGameResult(
      { gameId: 'reaction-tap', score: 270, label: '270 ms', lowerIsBetter: true },
      win,
      day4
    );
    expect(r5.isNewBest).toBe(false);
    expect(r5.profile.bestScores['reaction-tap'].score).toBe(245);

    const r6 = recordGameResult(
      { gameId: 'reaction-tap', score: 192, label: '192 ms', lowerIsBetter: true },
      win,
      day4
    );
    expect(r6.isNewBest).toBe(true);
    expect(r6.profile.bestScores['reaction-tap']).toMatchObject({
      score: 192,
      label: '192 ms',
      lowerIsBetter: true,
    });

    // Zero score / missing gameId do not create bestScores entry
    const r7 = recordGameResult({ gameId: '2048', score: 0, label: '0 pts' }, win, day4);
    expect(r7.isNewBest).toBe(false);
    expect(r7.profile.bestScores['2048']).toBeUndefined();

    // Reset works
    resetStudyBreakProfileForTest(win);
    expect(readStudyBreakProfile(win).xp).toBe(0);
  });

  it('handles storage write errors and missing dispatchEvent cleanly', () => {
    const throwingWin = {
      localStorage: {
        getItem: () => null,
        setItem: () => {
          throw new Error('quota exceeded');
        },
      },
    };
    const res = recordGameResult({ gameId: '2048', score: 512, label: '512 pts' }, throwingWin);
    expect(res.isNewBest).toBe(true);
    expect(res.profile.xp).toBe(15);
  });

  it('supports incrementSession=false mid-run best sync and returns leveledUp + emits trackLevelUp', () => {
    const { win, store } = createMockWin();
    win.location = { hostname: 'games.rajchandra.me', search: '' };
    win.navigator = { webdriver: false };
    win.dataLayer = [];

    const day1 = new Date('2026-12-13T10:00:00Z');
    const first = recordGameResult(
      { gameId: '2048', score: 120, label: '120 pts (16)', xpEarned: 140 },
      win,
      day1
    );
    expect(first.leveledUp).toBe(false);
    expect(first.previousLevel).toBe(1);
    expect(first.profile.totalSessions).toBe(1);

    // Mid-run high score sync with incrementSession=false & xpEarned=0
    const midRun = recordGameResult(
      { gameId: '2048', score: 320, label: '320 pts (32)', xpEarned: 0, incrementSession: false },
      win,
      day1
    );
    expect(midRun.isNewBest).toBe(true);
    expect(midRun.leveledUp).toBe(false);
    expect(midRun.profile.totalSessions).toBe(1);
    expect(midRun.profile.gamesPlayedToday).toBe(1);
    expect(midRun.profile.bestScores['2048'].score).toBe(320);

    // Finalize run crossing 150 XP -> leveledUp=true + level_up analytics event
    const levelUpRes = recordGameResult(
      { gameId: '2048', score: 320, label: '320 pts (32)', xpEarned: 15, incrementSession: true },
      win,
      day1
    );
    expect(levelUpRes.leveledUp).toBe(true);
    expect(levelUpRes.previousLevel).toBe(1);
    expect(levelUpRes.profile.level).toBe(2);
    expect(levelUpRes.profile.totalSessions).toBe(2);
    expect(store.has(STUDY_BREAK_PROFILE_KEY)).toBe(true);

    const levelEvents = win.dataLayer.filter((a) => a[0] === 'event' && a[1] === 'level_up');
    expect(levelEvents).toHaveLength(1);
    expect(levelEvents[0][2]).toMatchObject({
      level: 2,
      character: '2048',
      xp: 155,
      daily_streak: 1,
      transport_type: 'beacon',
    });
  });

  it('maps LEVEL_TIERS and getLevelTierTitle across all 6 tiers and tracks totalWins / totalLosses with won overrides', () => {
    expect(LEVEL_TIERS).toHaveLength(6);
    expect(getLevelTierTitle(1)).toBe('Novice');
    expect(getLevelTierTitle(2)).toBe('Novice');
    expect(getLevelTierTitle(3)).toBe('Regular');
    expect(getLevelTierTitle(5)).toBe('Regular');
    expect(getLevelTierTitle(6)).toBe('Contender');
    expect(getLevelTierTitle(9)).toBe('Contender');
    expect(getLevelTierTitle(10)).toBe('Tactician');
    expect(getLevelTierTitle(14)).toBe('Tactician');
    expect(getLevelTierTitle(15)).toBe('Virtuoso');
    expect(getLevelTierTitle(24)).toBe('Virtuoso');
    expect(getLevelTierTitle(25)).toBe('Grandmaster');
    expect(getLevelTierTitle(99)).toBe('Grandmaster');

    const { win, dispatched } = createMockWin();
    // Explicit loss even with positive score
    const lossRun = recordGameResult(
      { gameId: 'word-sprint', score: 50, label: 'Missed', won: false },
      win
    );
    expect(lossRun.profile.totalWins).toBe(0);
    expect(lossRun.profile.totalLosses).toBe(1);
    expect(dispatched[dispatched.length - 1].detail.won).toBe(false);

    // Zero score defaults to loss when won is omitted
    const zeroRun = recordGameResult({ gameId: 'snake-zen', score: 0, label: '0 pts' }, win);
    expect(zeroRun.profile.totalWins).toBe(0);
    expect(zeroRun.profile.totalLosses).toBe(2);
    expect(dispatched[dispatched.length - 1].detail.won).toBe(false);

    // Explicit win even with zero score
    const explicitWin = recordGameResult(
      { gameId: 'world-cricket-league', score: 0, label: 'Won', won: true },
      win
    );
    expect(explicitWin.profile.totalWins).toBe(1);
    expect(explicitWin.profile.totalLosses).toBe(2);
    expect(dispatched[dispatched.length - 1].detail.won).toBe(true);
  });
});
