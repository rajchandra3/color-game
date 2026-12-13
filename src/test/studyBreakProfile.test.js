import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STUDY_BREAK_PROFILE_EVENT,
  STUDY_BREAK_PROFILE_KEY,
  getIstDateKey,
  getLevelProgress,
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
    expect(dispatched).toHaveLength(1);
    expect(dispatched[0].type).toBe(STUDY_BREAK_PROFILE_EVENT);
    expect(dispatched[0].detail.xp).toBe(15);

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
});
