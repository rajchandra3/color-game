import { trackLevelUp } from './analytics.js';

export const STUDY_BREAK_PROFILE_KEY = 'study_break_profile_v1';
export const STUDY_BREAK_PROFILE_EVENT = 'sb-profile-change';
export const GAMING_HUB_RUN_COMPLETED_EVENT = 'gaming-hub:run-completed';
export const XP_PER_LEVEL = 150;

export const LEVEL_TIERS = Object.freeze([
  Object.freeze({ minLevel: 25, title: 'Grandmaster' }),
  Object.freeze({ minLevel: 15, title: 'Virtuoso' }),
  Object.freeze({ minLevel: 10, title: 'Tactician' }),
  Object.freeze({ minLevel: 6, title: 'Contender' }),
  Object.freeze({ minLevel: 3, title: 'Regular' }),
  Object.freeze({ minLevel: 1, title: 'Novice' }),
]);

export function getLevelTierTitle(level = 1) {
  const lv = Math.max(1, Math.floor(Number(level) || 1));
  const tier = LEVEL_TIERS.find((t) => lv >= t.minLevel);
  return tier ? tier.title : 'Novice';
}

const DEFAULT_PROFILE = Object.freeze({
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

export function getIstDateKey(date = new Date()) {
  const safeDate = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(safeDate);
}

function getPreviousDateKey(dateKey) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || ''));
  if (!match) return '';
  const utcPrev = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) - 86400000;
  return new Date(utcPrev).toISOString().slice(0, 10);
}

export function getLevelProgress(xp = 0) {
  const safeXp = Math.max(0, Math.floor(Number(xp) || 0));
  const level = Math.floor(safeXp / XP_PER_LEVEL) + 1;
  const currentLevelXp = safeXp % XP_PER_LEVEL;
  const nextLevelXp = XP_PER_LEVEL;
  const pct = Math.min(100, Math.round((currentLevelXp / nextLevelXp) * 100));
  return { level, currentLevelXp, nextLevelXp, pct };
}

function normalizeBestScores(rawBest) {
  if (!rawBest || typeof rawBest !== 'object' || Array.isArray(rawBest)) return {};
  const out = {};
  for (const [gameId, entry] of Object.entries(rawBest)) {
    if (!gameId || entry == null) continue;
    if (typeof entry === 'number' && Number.isFinite(entry)) {
      out[gameId] = { score: entry, label: String(entry), lowerIsBetter: false, updatedAt: '' };
    } else if (typeof entry === 'object' && Number.isFinite(Number(entry.score))) {
      out[gameId] = {
        score: Number(entry.score),
        label: typeof entry.label === 'string' && entry.label ? entry.label : String(entry.score),
        lowerIsBetter: Boolean(entry.lowerIsBetter),
        updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : '',
      };
    }
  }
  return out;
}

export function readStudyBreakProfile(win = typeof window !== 'undefined' ? window : null) {
  try {
    const raw = win?.localStorage?.getItem(STUDY_BREAK_PROFILE_KEY);
    if (!raw) {
      return { ...DEFAULT_PROFILE, bestScores: {} };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_PROFILE, bestScores: {} };
    }
    const xp = Math.max(0, Math.floor(Number(parsed.xp) || 0));
    const level = Math.floor(xp / XP_PER_LEVEL) + 1;
    return {
      xp,
      level,
      dailyStreak: Math.max(0, Math.floor(Number(parsed.dailyStreak) || 0)),
      lastPlayedDate: typeof parsed.lastPlayedDate === 'string' ? parsed.lastPlayedDate : '',
      gamesPlayedToday: Math.max(0, Math.floor(Number(parsed.gamesPlayedToday) || 0)),
      totalSessions: Math.max(0, Math.floor(Number(parsed.totalSessions) || 0)),
      totalWins: Math.max(0, Math.floor(Number(parsed.totalWins) || 0)),
      totalLosses: Math.max(0, Math.floor(Number(parsed.totalLosses) || 0)),
      bestScores: normalizeBestScores(parsed.bestScores),
    };
  } catch {
    return { ...DEFAULT_PROFILE, bestScores: {} };
  }
}

export function recordGameResult(
  {
    gameId,
    leaderboardGameId,
    score,
    label,
    won,
    xpEarned = 15,
    lowerIsBetter = false,
    incrementSession = true,
  } = {},
  win = typeof window !== 'undefined' ? window : null,
  now = new Date()
) {
  const prev = readStudyBreakProfile(win);
  const previousLevel = prev.level;
  const todayIst = getIstDateKey(now);
  const yesterdayIst = getPreviousDateKey(todayIst);

  const safeXpGain = Math.max(0, Math.round(Number(xpEarned) || 0));
  const nextXp = prev.xp + safeXpGain;
  const nextLevel = Math.floor(nextXp / XP_PER_LEVEL) + 1;
  const shouldIncrement = incrementSession !== false;

  let nextDailyStreak = prev.dailyStreak || 0;
  let nextGamesPlayedToday = prev.gamesPlayedToday || 0;
  let nextLastPlayedDate = prev.lastPlayedDate || '';
  let nextTotalSessions = prev.totalSessions || 0;
  let nextTotalWins = prev.totalWins || 0;
  let nextTotalLosses = prev.totalLosses || 0;

  if (shouldIncrement) {
    if (prev.lastPlayedDate === todayIst) {
      nextDailyStreak = Math.max(1, prev.dailyStreak || 0);
      nextGamesPlayedToday = (prev.gamesPlayedToday || 0) + 1;
    } else if (prev.lastPlayedDate && prev.lastPlayedDate === yesterdayIst) {
      nextDailyStreak = (prev.dailyStreak || 0) + 1;
      nextGamesPlayedToday = 1;
    } else {
      nextDailyStreak = 1;
      nextGamesPlayedToday = 1;
    }
    nextLastPlayedDate = todayIst;
    nextTotalSessions = (prev.totalSessions || 0) + 1;
  }

  const nextBestScores = { ...prev.bestScores };
  let isNewBest = false;
  const numericScore = Number(score);
  const hasValidGameId = typeof gameId === 'string' && gameId.trim().length > 0;

  if (hasValidGameId && Number.isFinite(numericScore) && numericScore > 0) {
    const key = gameId.trim();
    const existing = nextBestScores[key];
    const resolvedLabel =
      typeof label === 'string' && label.trim() ? label.trim() : String(numericScore);

    if (!existing) {
      isNewBest = true;
      nextBestScores[key] = {
        score: numericScore,
        label: resolvedLabel,
        lowerIsBetter: Boolean(lowerIsBetter),
        updatedAt: todayIst,
      };
    } else {
      const better = lowerIsBetter
        ? numericScore < existing.score
        : numericScore > existing.score;
      if (better) {
        isNewBest = true;
        nextBestScores[key] = {
          score: numericScore,
          label: resolvedLabel,
          lowerIsBetter: Boolean(lowerIsBetter),
          updatedAt: todayIst,
        };
      }
    }
  }

  const resolvedWon =
    typeof won === 'boolean'
      ? won
      : Boolean(isNewBest || (Number.isFinite(numericScore) && numericScore > 0));

  if (shouldIncrement) {
    if (resolvedWon) {
      nextTotalWins += 1;
    } else {
      nextTotalLosses += 1;
    }
  }

  const profile = {
    xp: nextXp,
    level: nextLevel,
    dailyStreak: nextDailyStreak,
    lastPlayedDate: nextLastPlayedDate,
    gamesPlayedToday: nextGamesPlayedToday,
    totalSessions: nextTotalSessions,
    totalWins: nextTotalWins,
    totalLosses: nextTotalLosses,
    bestScores: nextBestScores,
  };

  try {
    win?.localStorage?.setItem(STUDY_BREAK_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage errors
  }

  const CustomEvt = win?.CustomEvent || (typeof CustomEvent === 'function' ? CustomEvent : null);
  if (win && typeof win.dispatchEvent === 'function' && typeof CustomEvt === 'function') {
    win.dispatchEvent(new CustomEvt(STUDY_BREAK_PROFILE_EVENT, { detail: profile }));
    if (shouldIncrement && hasValidGameId) {
      const targetLbId =
        typeof leaderboardGameId === 'string' && leaderboardGameId.trim()
          ? leaderboardGameId.trim()
          : gameId.trim();
      win.dispatchEvent(
        new CustomEvt(GAMING_HUB_RUN_COMPLETED_EVENT, {
          detail: {
            gameId: targetLbId,
            score: numericScore,
            label:
              typeof label === 'string' && label.trim()
                ? label.trim()
                : Number.isFinite(numericScore)
                  ? String(numericScore)
                  : '',
            lowerIsBetter: Boolean(lowerIsBetter),
            won: resolvedWon,
          },
        })
      );
    }
  }

  const leveledUp = nextLevel > previousLevel;
  if (leveledUp) {
    trackLevelUp(
      {
        level: profile.level,
        xp: profile.xp,
        gameId,
        dailyStreak: profile.dailyStreak,
      },
      { win }
    );
  }

  return { profile, isNewBest, leveledUp, previousLevel };
}

export function resetStudyBreakProfileForTest(
  win = typeof window !== 'undefined' ? window : null
) {
  try {
    win?.localStorage?.removeItem(STUDY_BREAK_PROFILE_KEY);
  } catch {
    // Ignore storage errors
  }
}
