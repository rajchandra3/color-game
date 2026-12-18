/**
 * Broadcast Cinema & Shareable Challenge Link module for World Cricket League 3D.
 *
 * Provides:
 * - Authentic, exclamation-free 1-sentence TV play-by-play commentary
 * - 3D Hawk-Eye DRS LBW Review evaluator (RHB & LHB compliant)
 * - Compact URL-safe deterministic match challenge link codec
 */

export const DRS_STUMP_HALF_W = 0.1143;
export const DRS_UMPIRE_CALL_MARGIN = 0.036;
export const DRS_STUMP_TOP_Y = 0.711;
export const DRS_OUTSIDE_LEG_X = 0.13;
export const DRS_STUMPS_Z = 10.06;
export const DRS_BOUNCE_Z = 3.2;
export const DRS_BOUNCE_Y = 0.04;
export const DRS_RELEASE_Z = -8.95;
export const DRS_RELEASE_Y = 2.08;

export const DEFAULT_CHALLENGE_BASE_URL =
  'https://games.rajchandra.me/games/world-cricket-league/';

const CHALLENGE_VERSION = 'wcl1';
const CHALLENGE_SEED_DEFAULT = 2026;
const CHALLENGE_SEED_MIN = 1;
const CHALLENGE_SEED_MAX = 2147483647;
const CHALLENGE_OVERS_MIN = 1;
const CHALLENGE_OVERS_MAX = 20;
const CHALLENGE_TARGET_MIN = 1;
const CHALLENGE_TARGET_MAX = 5000;
const CHALLENGE_RUNS_MIN = 0;
const CHALLENGE_RUNS_MAX = 5000;
const CHALLENGE_NAME_MAX_LEN = 24;

const VALID_MODES = new Set(['blitz', 'world_cup', 'test_series']);
const VALID_PITCH_IDS = new Set(['balanced', 'flat', 'green', 'dusty', 'bouncy']);
const VALID_TEAM_IDS = new Set(['ind', 'aus', 'eng', 'rsa', 'nzl', 'pak', 'win', 'srl']);
const VALID_DIFFICULTIES = new Set(['easy', 'medium', 'hard']);
const VALID_OUTCOMES = new Set(['won', 'lost', 'tied']);

const B64URL_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const B64URL_DECODE_MAP = Object.freeze(
  Object.fromEntries(
    Array.from(B64URL_ALPHABET).map((ch, idx) => [ch, idx]),
  ),
);

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function toFinite(value, fallback) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function round3(value) {
  return Math.round(value * 1000) / 1000;
}

function cleanText(value, fallback = '') {
  const str = String(value ?? '')
    .replace(/!+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return str || fallback;
}

function sanitizeChallengerName(raw) {
  const cleaned = String(raw ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/[^a-zA-Z0-9 ._-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, CHALLENGE_NAME_MAX_LEN);
  return cleaned || 'Player';
}

function formatRunWord(runs) {
  if (runs === 1) return 'a single';
  if (runs === 2) return 'two runs';
  return `${runs} runs`;
}

function formatWicketsPhrase(wickets) {
  if (wickets === 'HITTING') return 'hitting the stumps';
  if (wickets === 'UMPIRES CALL') return "clipping on Umpire's Call";
  return 'missing the stumps';
}

function formatShotCommentary(event) {
  const runs = Math.max(0, Math.trunc(toFinite(event.runs, 0)));
  const striker = cleanText(event.strikerName, 'The batter');
  const bowler = cleanText(event.bowlerName, 'the bowler');
  const shot = cleanText(event.shotName, 'stroke');
  const pitch = cleanText(event.pitchLabel, '');
  const timing = cleanText(event.timingGrade, '').toLowerCase();
  const distanceM = Math.round(toFinite(event.distanceM, 0));
  const exitSpeedKmh = Math.round(toFinite(event.exitSpeedKmh, 0));
  const isSix = Boolean(event.isSix) || runs >= 6;
  const isBoundary4 = !isSix && (Boolean(event.isBoundary4) || runs === 4);
  const isEdged = Boolean(event.isEdged);

  const distTag = distanceM > 0 ? ` ${distanceM}m` : '';
  const speedTag = exitSpeedKmh > 0 ? ` at ${exitSpeedKmh} km/h` : '';

  if (shot === 'Leave' || shot === 'Left Alone') {
    return cleanText(
      `${striker} watches the line closely and shoulders arms cleanly outside off stump.`,
    );
  }

  if (shot === 'Forward Defense' || shot === 'Backward Defense') {
    return cleanText(
      `${striker} defends ${bowler} with a dead-straight bat and soft hands for a solid dot ball.`,
    );
  }

  if (isSix) {
    if (distanceM >= 95) {
      return cleanText(
        `${striker} launches a monstrous${distTag} ${shot} off ${bowler}${speedTag} deep into the upper tier for six.`,
      );
    }
    return cleanText(
      `${striker} lifts a crisp${distTag} ${shot} off ${bowler}${speedTag} cleanly over the rope for six.`,
    );
  }

  if (isBoundary4) {
    if (isEdged) {
      return cleanText(
        `${striker} gets a thick outside edge off ${bowler} that races past the slips to the fence for four.`,
      );
    }
    if (timing === 'perfect') {
      const surface = pitch ? `across the ${pitch} surface` : 'across the outfield';
      return cleanText(
        `${striker} threads a textbook ${shot} off ${bowler} ${surface}, beating the sweeper for four.`,
      );
    }
    return cleanText(
      `${striker} punches a crisp ${shot} off ${bowler} through the gap and into the boundary rope for four.`,
    );
  }

  if (shot === 'Dilscoop') {
    return cleanText(
      `${striker} drops onto one knee and ramps ${bowler} directly over the keeper with an audacious Dilscoop.`,
    );
  }

  if (shot === 'Switch Hit') {
    return cleanText(
      `${striker} flips grip and stance mid-delivery to launch a bold Switch Hit off ${bowler}.`,
    );
  }

  if (shot === 'Reverse Sweep') {
    return cleanText(
      `${striker} reverses the hands cleanly to sweep ${bowler} square through the off side.`,
    );
  }

  if (shot === 'Upper Cut') {
    return cleanText(
      `${striker} arches back to glide ${bowler} with a deliberate Upper Cut over third man.`,
    );
  }

  if (shot === 'Helicopter Shot') {
    return cleanText(
      `${striker} whips wrists through at the last split second with a trademark Helicopter Shot off ${bowler}.`,
    );
  }

  if (shot === 'Sweep' || shot === 'Paddle Sweep' || shot === 'Slog Sweep') {
    return cleanText(
      `${striker} gets low on the knee to execute a crisp ${shot} off ${bowler} toward the leg side.`,
    );
  }

  if (runs >= 1 && runs <= 3) {
    if (isEdged) {
      return cleanText(
        `${striker} steers an outside edge off ${bowler} into open space to collect ${formatRunWord(runs)}.`,
      );
    }
    if (runs === 3) {
      return cleanText(
        `${striker} places the ${shot} off ${bowler} into the deep outfield and sprints back for three.`,
      );
    }
    if (runs === 2) {
      return cleanText(
        `${striker} works the ${shot} off ${bowler} into the gap and returns comfortably for two.`,
      );
    }
    return cleanText(
      `${striker} nudges the ${shot} off ${bowler} into the infield to rotate the strike for a single.`,
    );
  }

  if (isEdged) {
    return cleanText(
      `${striker} flashes an outside edge off ${bowler} that drops just short of the cordon for no run.`,
    );
  }

  if (timing === 'miss' || timing === 'early' || timing === 'late') {
    const surface = pitch ? ` on this ${pitch}` : '';
    return cleanText(
      `${bowler} beats ${striker} with sharp movement${surface}, sharp dot ball.`,
    );
  }

  return cleanText(
    `${striker} defends the ${shot} off ${bowler} straight to the infielder for a dot ball.`,
  );
}

function formatWicketCommentary(event) {
  const dismissalType = cleanText(event.dismissalType, 'caught').toLowerCase();
  const batter = cleanText(event.batterName, 'The batter');
  const bowler = cleanText(event.bowlerName, 'the bowler');
  const fielder = cleanText(event.fielderName, 'the fielder');
  const isDivingCatch = Boolean(event.isDivingCatch);

  if (isDivingCatch) {
    return cleanText(
      `${fielder} flies full-stretch to hold a sensational diving catch, sending ${batter} back off ${bowler}.`,
    );
  }

  if (dismissalType === 'bowled') {
    return cleanText(
      `${bowler} crashes right through the gate and shatters the stumps, dismissing ${batter}.`,
    );
  }

  if (dismissalType === 'lbw') {
    return cleanText(
      `${bowler} traps ${batter} plumb in front of the stumps, and the finger goes up for LBW.`,
    );
  }

  if (dismissalType === 'caught') {
    return cleanText(
      `${batter} finds ${fielder} off ${bowler}, a timely breakthrough for the bowling side.`,
    );
  }

  return cleanText(
    `${bowler} strikes to remove ${batter} at a pivotal moment in the innings.`,
  );
}

function formatDrsCommentary(event) {
  const verdict = cleanText(event.verdict, 'OUT').toUpperCase();
  const overturned = Boolean(event.overturned);
  const wickets = cleanText(event.wickets, 'HITTING').toUpperCase();
  const batter = cleanText(event.batterName, 'The batter');
  const wicketsPhrase = formatWicketsPhrase(wickets);

  if (overturned) {
    return cleanText(
      `Hawk-Eye shows the ball ${wicketsPhrase} and the decision is overturned, ${batter} survives as NOT OUT.`,
    );
  }

  if (verdict === 'NOT OUT') {
    return cleanText(
      `Ball-tracking confirms the delivery ${wicketsPhrase}, so ${batter} remains NOT OUT on review.`,
    );
  }

  if (wickets === 'UMPIRES CALL') {
    return cleanText(
      `Hawk-Eye returns Umpire's Call on the stumps, so the on-field OUT decision stands against ${batter}.`,
    );
  }

  return cleanText(
    `Three reds on Hawk-Eye with the ball ${wicketsPhrase}, and ${batter} is confirmed OUT.`,
  );
}

function formatSuperOverCommentary(event) {
  const target = Math.max(1, Math.trunc(toFinite(event.targetRuns, 12)));
  const teamCode = cleanText(event.playerTeamCode, 'The chasing side').toUpperCase();
  return cleanText(
    `${teamCode} walk out for a sudden-death Super Over needing ${target} runs from six deliveries.`,
  );
}

function formatMilestoneCommentary(event) {
  const runs = Math.max(0, Math.trunc(toFinite(event.runs, 50)));
  const batter = cleanText(event.batterName, 'The batter');

  if (runs >= 100) {
    return cleanText(
      `${batter} raises the bat for a commanding century, an innings of pure authority.`,
    );
  }
  if (runs >= 50) {
    return cleanText(
      `${batter} brings up a composed half-century with crisp timing and control.`,
    );
  }
  return cleanText(
    `${batter} reaches ${runs} runs to steady the innings with calm precision.`,
  );
}

function formatBowlingDeliveryCommentary(event) {
  const bowler = cleanText(event.bowlerName, 'The bowler');
  const delivery = cleanText(event.deliveryLabel, 'delivery');
  const batter = cleanText(event.batterName, 'the batter');
  const speedKmh = Math.round(toFinite(event.speedKmh, 0));
  const releaseQuality = cleanText(event.releaseQuality, 'controlled').toLowerCase();
  const runs = Math.max(0, Math.trunc(toFinite(event.runs, 0)));
  const isWicket = Boolean(event.isWicket);
  const dismissalType = cleanText(event.dismissalType, 'caught').toLowerCase();
  const speedTag = speedKmh > 0 ? ` at ${speedKmh} km/h` : '';

  if (isWicket) {
    if (dismissalType === 'bowled') {
      return cleanText(
        `${bowler} fires a sharp ${delivery}${speedTag} right through ${batter} to rattle the timber.`,
      );
    }
    if (dismissalType === 'lbw') {
      return cleanText(
        `${bowler} nails the ${delivery}${speedTag} to trap ${batter} plumb in front for LBW.`,
      );
    }
    return cleanText(
      `${bowler} deceives ${batter} with a clever ${delivery}${speedTag} and draws the catch.`,
    );
  }

  if (runs >= 6) {
    return cleanText(
      `${batter} reads ${bowler}'s ${delivery}${speedTag} early and launches it over the ropes for six.`,
    );
  }

  if (runs === 4) {
    return cleanText(
      `${batter} punishes ${bowler}'s ${delivery}${speedTag} through the gap for four.`,
    );
  }

  if (runs >= 1) {
    return cleanText(
      `${bowler} lands a ${releaseQuality} ${delivery}${speedTag}, and ${batter} works it away for ${formatRunWord(runs)}.`,
    );
  }

  return cleanText(
    `${bowler} hits the spot with a ${releaseQuality} ${delivery}${speedTag}, keeping ${batter} quiet for a dot ball.`,
  );
}

function formatMatchEndCommentary(event) {
  const won = Boolean(event.won);
  const teamName = cleanText(event.playerTeamName, 'The side');
  const summary = cleanText(event.resultSummary, '');

  if (won) {
    return summary
      ? cleanText(`${teamName} seal a clinical victory, ${summary}.`)
      : cleanText(`${teamName} seal a memorable victory under the stadium lights.`);
  }

  return summary
    ? cleanText(`${teamName} fall short at the finish, ${summary}.`)
    : cleanText(`${teamName} come up just short in a gripping contest.`);
}

/**
 * Generates a concise 1-sentence TV broadcast commentary line with zero `!`.
 */
export function generateCricketCommentary(event = {}) {
  const safeEvent = event && typeof event === 'object' ? event : {};
  const type = cleanText(safeEvent.type, '').toLowerCase();

  switch (type) {
    case 'shot':
      return formatShotCommentary(safeEvent);
    case 'wicket':
      return formatWicketCommentary(safeEvent);
    case 'drs':
      return formatDrsCommentary(safeEvent);
    case 'super_over':
      return formatSuperOverCommentary(safeEvent);
    case 'milestone':
      return formatMilestoneCommentary(safeEvent);
    case 'bowling_delivery':
      return formatBowlingDeliveryCommentary(safeEvent);
    case 'match_end':
      return formatMatchEndCommentary(safeEvent);
    default:
      return 'Play continues in the middle with both sides pressing for control.';
  }
}

/**
 * Evaluates a 3D Hawk-Eye DRS LBW Review following authentic cricket LBW rules
 * for both right-handed ('RHB') and left-handed ('LHB') batters.
 */
export function evaluateDrsReview({
  pitchX = 0,
  impactX = 0,
  impactY = 0.42,
  impactZ = 8.4,
  projectedStumpX = 0,
  projectedStumpY = 0.52,
  batterHandedness = 'RHB',
  onFieldOut = true,
} = {}) {
  const safePitchX = toFinite(pitchX, 0);
  const safeImpactX = toFinite(impactX, 0);
  const safeImpactY = toFinite(impactY, 0.42);
  const safeImpactZ = toFinite(impactZ, 8.4);
  const safeStumpX = toFinite(projectedStumpX, 0);
  const safeStumpY = toFinite(projectedStumpY, 0.52);
  const handedness =
    String(batterHandedness || 'RHB').toUpperCase() === 'LHB' ? 'LHB' : 'RHB';
  const isLhb = handedness === 'LHB';
  const isOnFieldOut = Boolean(onFieldOut);

  // For RHB: leg side is x < 0, off side is x > 0.
  // For LHB: leg side is x > 0, off side is x < 0.
  const legSignedPitchX = isLhb ? -safePitchX : safePitchX;
  let pitching;
  if (legSignedPitchX < -DRS_OUTSIDE_LEG_X) {
    pitching = 'OUTSIDE LEG';
  } else if (legSignedPitchX > DRS_OUTSIDE_LEG_X) {
    pitching = 'OUTSIDE OFF';
  } else {
    pitching = 'IN LINE';
  }

  const absImpactX = Math.abs(safeImpactX);
  let impact;
  if (absImpactX <= DRS_STUMP_HALF_W) {
    impact = 'IN LINE';
  } else if (absImpactX <= DRS_STUMP_HALF_W + DRS_UMPIRE_CALL_MARGIN) {
    impact = 'UMPIRES CALL';
  } else {
    impact = 'OUTSIDE OFF';
  }

  const absStumpX = Math.abs(safeStumpX);
  let wickets;
  if (
    absStumpX <= DRS_STUMP_HALF_W - 0.015 &&
    safeStumpY >= 0.04 &&
    safeStumpY <= DRS_STUMP_TOP_Y - 0.03
  ) {
    wickets = 'HITTING';
  } else if (
    absStumpX <= DRS_STUMP_HALF_W + DRS_UMPIRE_CALL_MARGIN &&
    safeStumpY >= 0 &&
    safeStumpY <= DRS_STUMP_TOP_Y + 0.035
  ) {
    wickets = 'UMPIRES CALL';
  } else {
    wickets = 'MISSING';
  }

  const clearlyNotOut =
    pitching === 'OUTSIDE LEG' ||
    impact === 'OUTSIDE OFF' ||
    wickets === 'MISSING';

  const verdict = clearlyNotOut ? 'NOT OUT' : isOnFieldOut ? 'OUT' : 'NOT OUT';
  const overturned = Boolean(isOnFieldOut && verdict === 'NOT OUT');
  const retainsReview = Boolean(
    overturned ||
      (verdict === 'OUT' &&
        (impact === 'UMPIRES CALL' || wickets === 'UMPIRES CALL')),
  );

  const releaseX = safePitchX * 0.4;
  const trajectoryPoints = [
    { x: round3(releaseX), y: DRS_RELEASE_Y, z: DRS_RELEASE_Z },
    {
      x: round3((releaseX + safePitchX) * 0.5),
      y: round3((DRS_RELEASE_Y + DRS_BOUNCE_Y) * 0.5 + 0.28),
      z: round3((DRS_RELEASE_Z + DRS_BOUNCE_Z) * 0.5),
    },
    { x: round3(safePitchX), y: DRS_BOUNCE_Y, z: DRS_BOUNCE_Z },
    {
      x: round3((safePitchX + safeImpactX) * 0.5),
      y: round3((DRS_BOUNCE_Y + safeImpactY) * 0.5 + 0.05),
      z: round3((DRS_BOUNCE_Z + safeImpactZ) * 0.5),
    },
    { x: round3(safeImpactX), y: round3(safeImpactY), z: round3(safeImpactZ) },
    { x: round3(safeStumpX), y: round3(safeStumpY), z: DRS_STUMPS_Z },
  ];

  const stumpImpactPos = {
    x: round3(safeStumpX),
    y: round3(safeStumpY),
    z: DRS_STUMPS_Z,
  };

  let verdictTag = verdict;
  if (overturned) {
    verdictTag = 'NOT OUT (Overturned)';
  } else if (retainsReview && verdict === 'OUT') {
    verdictTag = 'OUT (Review Retained)';
  }

  const summaryText = `Pitching ${pitching} · Impact ${impact} · Wickets ${wickets} — ${verdictTag}`;

  return {
    pitching,
    impact,
    wickets,
    verdict,
    overturned,
    retainsReview,
    batterHandedness: handedness,
    trajectoryPoints,
    stumpImpactPos,
    summaryText,
  };
}

function encodeBase64UrlAscii(text) {
  let out = '';
  const len = text.length;
  for (let i = 0; i < len; i += 3) {
    const b0 = text.charCodeAt(i) & 0xff;
    const has1 = i + 1 < len;
    const has2 = i + 2 < len;
    const b1 = has1 ? text.charCodeAt(i + 1) & 0xff : 0;
    const b2 = has2 ? text.charCodeAt(i + 2) & 0xff : 0;

    out += B64URL_ALPHABET[b0 >> 2];
    out += B64URL_ALPHABET[((b0 & 0x03) << 4) | (b1 >> 4)];
    if (has1) {
      out += B64URL_ALPHABET[((b1 & 0x0f) << 2) | (b2 >> 6)];
    }
    if (has2) {
      out += B64URL_ALPHABET[b2 & 0x3f];
    }
  }
  return out;
}

function decodeBase64UrlAscii(token) {
  if (
    typeof token !== 'string' ||
    token.length === 0 ||
    token.length > 512 ||
    token.length % 4 === 1 ||
    !/^[A-Za-z0-9_-]+$/.test(token)
  ) {
    return null;
  }

  let out = '';
  for (let i = 0; i < token.length; i += 4) {
    const c0 = B64URL_DECODE_MAP[token[i]];
    const c1 = B64URL_DECODE_MAP[token[i + 1]];
    const has2 = i + 2 < token.length;
    const has3 = i + 3 < token.length;
    const c2 = has2 ? B64URL_DECODE_MAP[token[i + 2]] : 0;
    const c3 = has3 ? B64URL_DECODE_MAP[token[i + 3]] : 0;

    out += String.fromCharCode((c0 << 2) | (c1 >> 4));
    if (has2) {
      out += String.fromCharCode(((c1 & 0x0f) << 4) | (c2 >> 2));
    }
    if (has3) {
      out += String.fromCharCode(((c2 & 0x03) << 6) | c3);
    }
  }
  return out;
}

function parseStrictInt(raw) {
  if (!/^-?\d+$/.test(raw)) {
    return null;
  }
  const num = Number(raw);
  return Number.isSafeInteger(num) ? num : null;
}

function normalizeValidEnum(value, validSet, fallback) {
  const normalized = String(value ?? '').trim().toLowerCase();
  return validSet.has(normalized) ? normalized : fallback;
}

/**
 * Encodes match challenge parameters into a compact, deterministic, URL-safe token.
 */
export function encodeChallengeParams({
  seed = CHALLENGE_SEED_DEFAULT,
  mode = 'blitz',
  overs = 2,
  pitchId = 'balanced',
  playerTeamId = 'ind',
  opponentTeamId = 'aus',
  difficulty = 'medium',
  targetRuns,
  challengerName = 'Player',
  challengerRuns = 0,
  challengerOutcome = 'won',
} = {}) {
  const safeSeed = clamp(
    Math.trunc(toFinite(seed, CHALLENGE_SEED_DEFAULT)),
    CHALLENGE_SEED_MIN,
    CHALLENGE_SEED_MAX,
  );
  const safeMode = normalizeValidEnum(mode, VALID_MODES, 'blitz');
  const safeOvers = clamp(
    Math.trunc(toFinite(overs, 2)),
    CHALLENGE_OVERS_MIN,
    CHALLENGE_OVERS_MAX,
  );
  const safePitch = normalizeValidEnum(pitchId, VALID_PITCH_IDS, 'balanced');
  const safePlayerTeam = normalizeValidEnum(playerTeamId, VALID_TEAM_IDS, 'ind');
  const safeOpponentTeam = normalizeValidEnum(opponentTeamId, VALID_TEAM_IDS, 'aus');
  const safeDifficulty = normalizeValidEnum(difficulty, VALID_DIFFICULTIES, 'medium');
  const safeChallengerRuns = clamp(
    Math.trunc(toFinite(challengerRuns, 0)),
    CHALLENGE_RUNS_MIN,
    CHALLENGE_RUNS_MAX,
  );
  const parsedTarget =
    targetRuns !== undefined && targetRuns !== null
      ? Math.trunc(toFinite(targetRuns, Number.NaN))
      : Number.NaN;
  const hasExplicitTarget =
    Number.isFinite(parsedTarget) && parsedTarget >= CHALLENGE_TARGET_MIN;
  const resolvedTarget = hasExplicitTarget
    ? parsedTarget
    : safeChallengerRuns > 0
      ? safeChallengerRuns + 1
      : 24;
  const safeTarget = clamp(
    resolvedTarget,
    CHALLENGE_TARGET_MIN,
    CHALLENGE_TARGET_MAX,
  );
  const safeOutcome = normalizeValidEnum(challengerOutcome, VALID_OUTCOMES, 'won');
  const safeName = sanitizeChallengerName(challengerName);

  const payload = [
    CHALLENGE_VERSION,
    safeSeed,
    safeMode,
    safeOvers,
    safePitch,
    safePlayerTeam,
    safeOpponentTeam,
    safeDifficulty,
    safeTarget,
    safeChallengerRuns,
    safeOutcome,
    safeName,
  ].join('|');

  return encodeBase64UrlAscii(payload);
}

/**
 * Decodes and validates a match challenge token. Returns null on invalid or corrupted input.
 */
export function decodeChallengeParams(token) {
  const decoded = decodeBase64UrlAscii(token);
  if (!decoded) {
    return null;
  }

  const parts = decoded.split('|');
  if (parts.length !== 12 || parts[0] !== CHALLENGE_VERSION) {
    return null;
  }

  const [
    ,
    seedRaw,
    modeRaw,
    oversRaw,
    pitchRaw,
    playerTeamRaw,
    opponentTeamRaw,
    difficultyRaw,
    targetRaw,
    challengerRunsRaw,
    outcomeRaw,
    nameRaw,
  ] = parts;

  const parsedSeed = parseStrictInt(seedRaw);
  const parsedOvers = parseStrictInt(oversRaw);
  const parsedTarget = parseStrictInt(targetRaw);
  const parsedChallengerRuns = parseStrictInt(challengerRunsRaw);

  if (
    parsedSeed === null ||
    parsedOvers === null ||
    parsedTarget === null ||
    parsedChallengerRuns === null
  ) {
    return null;
  }

  const mode = modeRaw.trim().toLowerCase();
  const pitchId = pitchRaw.trim().toLowerCase();
  const playerTeamId = playerTeamRaw.trim().toLowerCase();
  const opponentTeamId = opponentTeamRaw.trim().toLowerCase();
  const difficulty = difficultyRaw.trim().toLowerCase();
  const challengerOutcome = outcomeRaw.trim().toLowerCase();

  if (
    !VALID_MODES.has(mode) ||
    !VALID_PITCH_IDS.has(pitchId) ||
    !VALID_TEAM_IDS.has(playerTeamId) ||
    !VALID_TEAM_IDS.has(opponentTeamId) ||
    !VALID_DIFFICULTIES.has(difficulty) ||
    !VALID_OUTCOMES.has(challengerOutcome)
  ) {
    return null;
  }

  return {
    seed: clamp(parsedSeed, CHALLENGE_SEED_MIN, CHALLENGE_SEED_MAX),
    mode,
    overs: clamp(parsedOvers, CHALLENGE_OVERS_MIN, CHALLENGE_OVERS_MAX),
    pitchId,
    playerTeamId,
    opponentTeamId,
    difficulty,
    targetRuns: clamp(parsedTarget, CHALLENGE_TARGET_MIN, CHALLENGE_TARGET_MAX),
    challengerName: sanitizeChallengerName(nameRaw),
    challengerRuns: clamp(
      parsedChallengerRuns,
      CHALLENGE_RUNS_MIN,
      CHALLENGE_RUNS_MAX,
    ),
    challengerOutcome,
  };
}

/**
 * Builds a complete shareable challenge URL with `?challenge=<token>`.
 */
export function buildChallengeShareUrl(
  params = {},
  baseUrl = DEFAULT_CHALLENGE_BASE_URL,
) {
  const token = encodeChallengeParams(params);
  const safeBase =
    typeof baseUrl === 'string' && baseUrl.trim()
      ? baseUrl.trim()
      : DEFAULT_CHALLENGE_BASE_URL;
  const [withoutHash, hash] = safeBase.split('#');
  const separator = withoutHash.includes('?') ? '&' : '?';
  const suffix = hash ? `#${hash}` : '';
  return `${withoutHash}${separator}challenge=${token}${suffix}`;
}

/**
 * Safely extracts and decodes `?challenge=<token>` from a URL search string.
 */
export function readChallengeFromSearch(search = '') {
  if (typeof search !== 'string' || !search.trim()) {
    return null;
  }
  const trimmed = search.trim();
  const qIndex = trimmed.indexOf('?');
  const rawQuery = qIndex >= 0 ? trimmed.slice(qIndex + 1) : trimmed;
  const hashIndex = rawQuery.indexOf('#');
  const cleanQuery = hashIndex >= 0 ? rawQuery.slice(0, hashIndex) : rawQuery;
  const params = new URLSearchParams(cleanQuery);
  const token = params.get('challenge');
  if (!token) {
    return null;
  }
  return decodeChallengeParams(token);
}
