export const REFLEX_ROUNDS = 5;
export const MIN_REFLEX_DELAY_MS = 1400;
export const MAX_REFLEX_DELAY_MS = 3600;

export function getRandomDelayMs(rng = Math.random) {
  const raw = Number(rng());
  const clamped = Number.isFinite(raw) ? Math.max(0, Math.min(1, raw)) : 0.5;
  return Math.round(MIN_REFLEX_DELAY_MS + clamped * (MAX_REFLEX_DELAY_MS - MIN_REFLEX_DELAY_MS));
}

export function getReflexRankLabel(avgMs) {
  const ms = Number(avgMs);
  if (!Number.isFinite(ms) || ms <= 0) return 'Chill';
  if (ms < 200) return 'Lightning';
  if (ms < 250) return 'Sharp';
  if (ms < 320) return 'Quick';
  return 'Chill';
}

export function summarizeReflexTimes(times = []) {
  const valid = Array.isArray(times)
    ? times.map((t) => Number(t)).filter((t) => Number.isFinite(t) && t > 0)
    : [];

  if (valid.length === 0) {
    return { avgMs: 0, bestMs: 0, rankLabel: 'Chill', count: 0 };
  }

  const sum = valid.reduce((acc, val) => acc + val, 0);
  const avgMs = Math.round(sum / valid.length);
  const bestMs = Math.round(Math.min(...valid));

  return {
    avgMs,
    bestMs,
    rankLabel: getReflexRankLabel(avgMs),
    count: valid.length,
  };
}

export function evaluatePulseRing(radiusNorm, targetMin = 0.42, targetMax = 0.58) {
  const r = Number(radiusNorm);
  const min = Number(targetMin);
  const max = Number(targetMax);

  if (!Number.isFinite(r) || !Number.isFinite(min) || !Number.isFinite(max) || r < min || r > max) {
    return { hit: false, grade: 'miss', points: 0 };
  }

  const mid = (min + max) / 2;
  const perfectHalfWindow = (max - min) * 0.28;
  if (Math.abs(r - mid) <= perfectHalfWindow) {
    return { hit: true, grade: 'perfect', points: 100 };
  }

  return { hit: true, grade: 'good', points: 50 };
}

export function getPulseRingSpeed(streak = 0) {
  const s = Math.max(0, Number(streak) || 0);
  return Math.min(0.92, 0.44 + s * 0.032);
}
