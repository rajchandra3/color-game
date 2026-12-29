/**
 * Broadcast Cinema & Shareable Challenge Link module for World Cricket League 3D.
 *
 * Provides:
 * - Multi-commentator authentic, exclamation-free TV play-by-play commentary
 *   with 3 original broadcast personas (tactician, storyteller, hype)
 * - Coverage for all delivery variations, all 23 shots, bowler aggression &
 *   unique wicket celebrations, close-chase tension, hat-trick balls,
 *   milestones, and innings summaries
 * - Cricbuzz-style ball-by-ball commentary log builder/formatter helpers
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

export const COMMENTARY_SPEAKERS = Object.freeze({
  tactician: Object.freeze({
    speakerId: 'tactician',
    speakerName: 'Vikram Rao',
    speakerRole: 'Tactical Analyst',
  }),
  storyteller: Object.freeze({
    speakerId: 'storyteller',
    speakerName: 'Alistair Reid',
    speakerRole: 'Senior Broadcaster',
  }),
  hype: Object.freeze({
    speakerId: 'hype',
    speakerName: 'Tariq Hassan',
    speakerRole: 'Lead Play-by-Play',
  }),
});

export const DELIVERY_VARIATION_NOTES = Object.freeze({
  yorker: 'full on the base of the stumps',
  wide_yorker: 'wide outside the tramline, darting to the popping crease',
  yorker_flat: 'fired flat right under the toe of the bat',
  good_seam: 'hitting the seam on a testing good length',
  hard_length: 'banging into the splice from a steep hard length',
  outswinger: 'curving away late off the seam',
  inswinger: 'tailing back sharply toward the front pad',
  off_cutter: 'gripping on the surface and cutting back off the pitch',
  leg_cutter: 'rolled off the fingers to bite away across the right-hander',
  slower_ball: 'taking all the pace off to deceive the bat speed',
  knuckle_slower: 'released from the knuckles with no seam spin',
  knuckle_ball: 'released from the knuckles with no seam spin',
  cutter: 'rolling off the fingers to grip and hold in the pitch',
  bouncer: 'rearing steeply toward the helmet badge',
  short_surprise: 'dug in short to rush the hook and pull',
  half_volley_swing: 'pitched full and searching for swing',
  wobble_seam: 'scrambled seam moving unpredictably off the deck',
  off_break: 'turning briskly back into the pads',
  arm_ball: 'skidding straight on with the arm',
  top_spinner: 'dipping sharply and kicking extra bounce off a length',
  slider: 'hurrying flat through the air to beat the back foot',
  doosra: 'spinning the other way out of the front of the hand',
  flighted_loop: 'tossed high with tempting loop above the eyeline',
  leg_break: 'ripping across the crease from leg to off',
  googly: 'disguised wrong-un breaking sharply back in',
  flipper: 'squeezed low and quick off the fingertips',
});

export const BOWLER_CELEBRATION_LINES = Object.freeze({
  fist_pump: 'punches the air with a fierce fist pump',
  airplane: 'spreads both arms wide in an airplane sprint across the turf',
  roar: 'lets out a thunderous roar toward the dressing room',
  shush: 'lifts a calm finger to the lips to quiet the stands',
  salute: 'snaps a crisp salute toward the pavilion balcony',
  finger_point: 'points skyward in fierce celebration',
  chainsaw: 'revs the chainsaw arm pump as teammates sprint in',
  knee_slide: 'launches into a smooth turf knee slide as the cordon converges',
  sky_arms: 'raises both arms to the sky as the fielding side huddles in',
  thigh_slap: 'slaps the thigh in triumph as the pack converges',
  heart_hands: 'shapes heart hands toward the stands surrounded by teammates',
  bow_crowd: 'takes a theatrical bow before the roaring pavilion',
  star_jump: 'leaps high into a star jump as the whole XI converges',
  huddle_sky: 'gathers the entire fielding unit in a tight skyward huddle',
});

const TACTIC_INSIGHT_NOTES = Object.freeze({
  hat_trick_hunt: 'hunting the hat-trick with catchers crowding the bat',
  death_lockdown: 'executing the death-overs squeeze',
  close_chase_squeeze: 'tightening the screws in a tense chase',
  counter_loft: 'taking pace and arc away from the big swing',
  punish_off_bias: 'challenging the off-side scoring pocket',
  punish_leg_bias: 'starving the leg-side whip',
  attack_new_batter: 'probing the fresh batter early in the crease',
  exploit_weakness: 'targeting the matchup edge',
  probe_lhb_channel: 'angling across the left-hander',
});

const FIELD_PRESET_NOTES = Object.freeze({
  off_side_pack: 'with an off-side ring packed tight',
  death_protect: 'with five riders guarding the boundary rope',
  spin_ring: 'with close catchers hovering around the bat',
  attacking: 'with an attacking cordon waiting for the edge',
  spread: 'with the outfield spread deep',
});

function pickVariant(options, event) {
  const ballNum = Math.abs(Math.trunc(toFinite(event.ballNumber, toFinite(event.legalBalls, 0))));
  const seedBase = Math.abs(
    Math.trunc(toFinite(event.runs, 0)) * 3 + Math.trunc(toFinite(event.distanceM, 0)),
  );
  const key = `${event.strikerName || event.batterName || ''}|${event.bowlerName || ''}|${event.shotName || event.dismissalType || ''}`;
  let hash = seedBase;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return options[(hash + ballNum) % options.length];
}

function getTacticalClause(event) {
  const varNote = getVariationClause(event);
  if (varNote) return varNote;
  const tacticKey = cleanText(event.tacticReason, '').toLowerCase();
  if (tacticKey && Object.prototype.hasOwnProperty.call(TACTIC_INSIGHT_NOTES, tacticKey)) {
    return TACTIC_INSIGHT_NOTES[tacticKey];
  }
  const fieldKey = cleanText(event.fieldPreset, '').toLowerCase();
  if (fieldKey && Object.prototype.hasOwnProperty.call(FIELD_PRESET_NOTES, fieldKey)) {
    return FIELD_PRESET_NOTES[fieldKey];
  }
  return '';
}

const SHOT_SPECIAL_PHRASES = Object.freeze({
  'Leave': (s) => `${s} watches the line closely and shoulders arms cleanly outside off stump.`,
  'Left Alone': (s) => `${s} watches the line closely and shoulders arms cleanly outside off stump.`,
  'Forward Defense': (s, b) => `${s} defends ${b} with a dead-straight bat and soft hands for a solid dot ball.`,
  'Backward Defense': (s, b) => `${s} defends ${b} from deep in the crease with a dead-straight bat for a solid dot ball.`,
  'Defensive Push': (s, b) => `${s} defends ${b} softly into the infield for a composed dot ball.`,
  'Straight Drive': (s, b) => `${s} presents the full face of the bat in a pure Straight Drive off ${b}.`,
  'Cover Drive': (s, b) => `${s} leans into a silky Cover Drive off ${b} through the extra-cover pocket.`,
  'On Drive': (s, b) => `${s} times an elegant On Drive off ${b} past the bowler down the ground.`,
  'Off Drive': (s, b) => `${s} punches a crisp Off Drive off ${b} straight past mid-off.`,
  'Square Drive': (s, b) => `${s} opens the face smoothly for a piercing Square Drive off ${b}.`,
  'Lofted Drive': (s, b) => `${s} swings cleanly through the line with a commanding Lofted Drive off ${b}.`,
  'Square Cut': (s, b) => `${s} rocks back to carve a stinging Square Cut off ${b} behind point.`,
  'Late Cut': (s, b) => `${s} waits until the last instant to dab a delicate Late Cut off ${b} past slip.`,
  'Pull Shot': (s, b) => `${s} swivels cleanly onto the back foot with a crisp Pull Shot off ${b}.`,
  'Hook Shot': (s, b) => `${s} takes on the short ball boldly with a soaring Hook Shot off ${b}.`,
  'Slog': (s, b) => `${s} clears the front leg and unleashes a heavy Slog off ${b} toward cow corner.`,
  'Flick': (s, b) => `${s} rolls the wrists cleanly with a trademark Flick off ${b} through midwicket.`,
  'Sweep': (s, b) => `${s} gets low on the knee to execute a crisp Sweep off ${b} toward the leg side.`,
  'Paddle Sweep': (s, b) => `${s} gets low on the knee to execute a crisp Paddle Sweep off ${b} toward the leg side.`,
  'Slog Sweep': (s, b) => `${s} gets low on the knee to execute a crisp Slog Sweep off ${b} toward the leg side.`,
  'Reverse Sweep': (s, b) => `${s} reverses the hands cleanly to sweep ${b} square through the off side.`,
  'Switch Hit': (s, b) => `${s} flips grip and stance mid-delivery to launch a bold Switch Hit off ${b}.`,
  'Dilscoop': (s, b) => `${s} drops onto one knee and ramps ${b} directly over the keeper with an audacious Dilscoop.`,
  'Upper Cut': (s, b) => `${s} arches back to glide ${b} with a deliberate Upper Cut over third man.`,
  'Helicopter Shot': (s, b) => `${s} whips wrists through at the last split second with a trademark Helicopter Shot off ${b}.`,
});

const VARIATION_LABEL_ALIASES = Object.freeze({
  'yorker': 'yorker',
  'wide yorker': 'wide_yorker',
  'toe-crusher yorker': 'yorker',
  'flat yorker': 'yorker_flat',
  'good length seam': 'good_seam',
  'hard length': 'hard_length',
  'back-of-a-length': 'hard_length',
  'outswinger': 'outswinger',
  'outswing': 'outswinger',
  'inswinger': 'inswinger',
  'inswing': 'inswinger',
  'off-cutter': 'off_cutter',
  'off cutter': 'off_cutter',
  'leg-cutter': 'leg_cutter',
  'leg cutter': 'leg_cutter',
  'cutter': 'cutter',
  'slower ball': 'slower_ball',
  'knuckle slower ball': 'knuckle_slower',
  'knuckle ball': 'knuckle_ball',
  'bouncer': 'bouncer',
  'short ball': 'short_surprise',
  'half-volley swing': 'half_volley_swing',
  'wobble seam': 'wobble_seam',
  'off break': 'off_break',
  'arm ball': 'arm_ball',
  'top spinner': 'top_spinner',
  'slider': 'slider',
  'doosra': 'doosra',
  'flighted loop': 'flighted_loop',
  'leg break': 'leg_break',
  'googly': 'googly',
  'flipper': 'flipper',
});

const HIGHLIGHT_MOODS = new Set(['wicket', 'six', 'four', 'milestone', 'tension', 'celebrate']);

function resolveVariationKey(raw) {
  const normalized = cleanText(raw, '').toLowerCase();
  if (!normalized) return '';
  if (Object.prototype.hasOwnProperty.call(DELIVERY_VARIATION_NOTES, normalized)) {
    return normalized;
  }
  if (Object.prototype.hasOwnProperty.call(VARIATION_LABEL_ALIASES, normalized)) {
    return VARIATION_LABEL_ALIASES[normalized];
  }
  const underscored = normalized.replace(/[\s-]+/g, '_');
  if (Object.prototype.hasOwnProperty.call(DELIVERY_VARIATION_NOTES, underscored)) {
    return underscored;
  }
  return '';
}

function getVariationClause(event) {
  const raw = event.variation || event.variationLabel || event.deliveryLabel || '';
  const key = resolveVariationKey(raw);
  if (!key) return '';
  return DELIVERY_VARIATION_NOTES[key] || '';
}

function getCelebrationPhrase(celebrationKey) {
  const key = cleanText(celebrationKey, '').toLowerCase();
  return Object.prototype.hasOwnProperty.call(BOWLER_CELEBRATION_LINES, key)
    ? BOWLER_CELEBRATION_LINES[key]
    : '';
}

function getTensionSuffix(event) {
  const runsNeeded = Number(event.runsNeeded);
  const ballsRemaining = Number(event.ballsRemaining);
  if (event.isHatTrickBall) {
    return ' The entire field crowds in for a hat-trick delivery.';
  }
  if (
    Number.isFinite(runsNeeded) &&
    Number.isFinite(ballsRemaining) &&
    runsNeeded > 0 &&
    ballsRemaining > 0 &&
    ballsRemaining <= 12
  ) {
    const ballWord = ballsRemaining === 1 ? 'ball' : 'balls';
    return ` Equation tightened to ${Math.trunc(runsNeeded)} off ${Math.trunc(ballsRemaining)} ${ballWord}.`;
  }
  return '';
}

/**
 * Deterministically picks one of the 3 original TV broadcast commentators
 * so the box naturally trades tactical insight, storytelling, and high-energy play-by-play.
 */
export function selectCommentatorSpeaker(event = {}) {
  const safeEvent = event && typeof event === 'object' ? event : {};
  const explicit = cleanText(safeEvent.speakerId, '').toLowerCase();
  if (explicit && Object.prototype.hasOwnProperty.call(COMMENTARY_SPEAKERS, explicit)) {
    return COMMENTARY_SPEAKERS[explicit];
  }

  const type = cleanText(safeEvent.type, '').toLowerCase();
  const runs = Math.max(0, Math.trunc(toFinite(safeEvent.runs, 0)));
  const isSix = Boolean(safeEvent.isSix) || runs >= 6;
  const isFour = !isSix && (Boolean(safeEvent.isBoundary4) || runs === 4);
  const isWicket = Boolean(safeEvent.isWicket) || type === 'wicket';
  const shot = cleanText(safeEvent.shotName, '');

  if (type === 'drs' || type === 'bowling_delivery' || safeEvent.variation || safeEvent.variationLabel) {
    return COMMENTARY_SPEAKERS.tactician;
  }
  if (
    type === 'milestone' ||
    type === 'match_end' ||
    type === 'innings_summary' ||
    type === 'batter_walk_in' ||
    type === 'new_batter' ||
    type === 'over_complete' ||
    type === 'over_break' ||
    shot === 'Leave' ||
    shot === 'Left Alone' ||
    shot === 'Forward Defense' ||
    shot === 'Backward Defense' ||
    shot === 'Cover Drive' ||
    shot === 'Straight Drive'
  ) {
    return COMMENTARY_SPEAKERS.storyteller;
  }
  if (
    isWicket ||
    isSix ||
    isFour ||
    type === 'super_over' ||
    type === 'bowler_celebration' ||
    type === 'team_celebration' ||
    type === 'live_celebration' ||
    type === 'hat_trick_ball' ||
    type === 'hat_trick' ||
    type === 'close_chase' ||
    type === 'tension' ||
    safeEvent.isHatTrickBall ||
    shot === 'Helicopter Shot' ||
    shot === 'Dilscoop' ||
    shot === 'Switch Hit'
  ) {
    return COMMENTARY_SPEAKERS.hype;
  }

  const seed = Math.abs(
    Math.trunc(toFinite(safeEvent.ballNumber, toFinite(safeEvent.legalBalls, runs))),
  );
  const cycle = [
    COMMENTARY_SPEAKERS.storyteller,
    COMMENTARY_SPEAKERS.tactician,
    COMMENTARY_SPEAKERS.hype,
  ];
  return cycle[seed % cycle.length];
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
  const timing = cleanText(event.timingCategory || event.timingGrade, '').toLowerCase();
  const distanceM = Math.round(toFinite(event.distanceM, 0));
  const exitSpeedKmh = Math.round(toFinite(event.exitSpeedKmh, 0));
  const isSix = Boolean(event.isSix) || runs >= 6;
  const isBoundary4 = !isSix && (Boolean(event.isBoundary4) || runs === 4);
  const rawContactType = cleanText(event.contactType, '').toLowerCase();
  const contactQuality =
    rawContactType && rawContactType !== 'middle'
      ? rawContactType
      : cleanText(event.contactType || event.contactQuality, '').toLowerCase();
  const isInsideEdge = contactQuality === 'inside_edge';
  const isEdged =
    Boolean(event.isEdged) ||
    contactQuality === 'outside_edge' ||
    isInsideEdge ||
    contactQuality === 'edge';
  const isMishit =
    contactQuality === 'mishit' ||
    contactQuality === 'top_edge' ||
    contactQuality === 'leading_edge' ||
    timing === 'very_early' ||
    timing === 'very_late';
  const edgeKind = isInsideEdge ? 'inside edge' : 'outside edge';
  const tension = getTensionSuffix(event);
  const tacticalNote = getTacticalClause(event);
  const tacticalTag = tacticalNote ? `, ${tacticalNote}` : '';

  const distTag = distanceM > 0 ? ` ${distanceM}m` : '';
  const batSpeedTag = exitSpeedKmh > 0 ? ` (${exitSpeedKmh} km/h off the bat)` : '';

  if (shot === 'Leave' || shot === 'Left Alone') {
    return cleanText(
      `${striker} watches the line closely and shoulders arms cleanly outside off stump${tacticalTag}.${tension}`,
    );
  }

  if (shot === 'Forward Defense' || shot === 'Backward Defense') {
    const styleCue = shot === 'Backward Defense' ? 'from deep in the crease' : 'right under the eyes';
    return cleanText(
      `${striker} defends ${bowler} ${styleCue} with a dead-straight bat and soft hands for a solid dot ball${tacticalTag}.${tension}`,
    );
  }

  if (isSix) {
    if (distanceM >= 95) {
      const line = pickVariant(
        [
          `${striker} launches a monstrous${distTag} ${shot}${batSpeedTag} off ${bowler} deep into the upper tier for six.`,
          `${striker} holds the pose as a towering${distTag} ${shot}${batSpeedTag} off ${bowler} sails high over the pavilion tier for six.`,
          `Pure willow thunder from ${striker}, sending a colossal${distTag} ${shot}${batSpeedTag} off ${bowler} deep into the stands for six.`,
        ],
        event,
      );
      return cleanText(`${line}${tension}`);
    }
    const line = pickVariant(
      [
        `${striker} lifts a crisp${distTag} ${shot}${batSpeedTag} off ${bowler} cleanly over the rope for six.`,
        `${striker} picks the length early and dispatches a fluid${distTag} ${shot}${batSpeedTag} off ${bowler} beyond the boundary for six.`,
        `${striker} swings through the arc with effortless poise, clearing the fence with a${distTag} ${shot}${batSpeedTag} off ${bowler} for six.`,
      ],
      event,
    );
    return cleanText(`${line}${tension}`);
  }

  if (isBoundary4) {
    if (isEdged) {
      const edgeLine = isInsideEdge
        ? `${striker} gets a fine inside edge off ${bowler} that sneaks past leg stump and races away to the fine-leg rope for four.`
        : `${striker} gets a thick outside edge off ${bowler} that flies past the grasping slip cordon and races to the fence for four.`;
      return cleanText(`${edgeLine}${tension}`);
    }
    if (timing === 'perfect') {
      const surface = pitch ? `across the ${pitch} surface` : 'across the outfield';
      const line = pickVariant(
        [
          `${striker} threads a textbook ${shot} off ${bowler} ${surface}, beating the sweeper for four.`,
          `Velvet timing from ${striker}, caressing a textbook ${shot} off ${bowler} ${surface} to split the infield for four.`,
        ],
        event,
      );
      return cleanText(`${line}${tension}`);
    }
    const line = pickVariant(
      [
        `${striker} punches a crisp ${shot} off ${bowler} through the gap and into the boundary rope for four.`,
        `${striker} pierces the ring with a sharp ${shot} off ${bowler}, skimming across the turf into the boundary rope for four.`,
      ],
      event,
    );
    return cleanText(`${line}${tension}`);
  }

  const unorthodoxAndSweep = new Set([
    'Dilscoop',
    'Switch Hit',
    'Reverse Sweep',
    'Upper Cut',
    'Helicopter Shot',
    'Sweep',
    'Paddle Sweep',
    'Slog Sweep',
  ]);
  if (unorthodoxAndSweep.has(shot) && SHOT_SPECIAL_PHRASES[shot]) {
    return cleanText(`${SHOT_SPECIAL_PHRASES[shot](striker, bowler)}${tension}`);
  }

  if (runs >= 1 && runs <= 3) {
    if (isEdged) {
      return cleanText(
        `${striker} steers an ${edgeKind} off ${bowler} into open space past the cordon to collect ${formatRunWord(runs)}.${tension}`,
      );
    }
    if (isMishit) {
      const contactCue =
        contactQuality === 'top_edge'
          ? 'top edge'
          : contactQuality === 'leading_edge'
            ? 'leading edge'
            : 'mistimed splice';
      return cleanText(
        `${striker} skews a ${contactCue} off ${bowler} that drops safely into open outfield for ${formatRunWord(runs)}.${tension}`,
      );
    }
    if (runs === 3) {
      return cleanText(
        `${striker} places the ${shot} off ${bowler} into the deep outfield pocket, forcing a long chase and sprints back for three.${tension}`,
      );
    }
    if (runs === 2) {
      return cleanText(
        `${striker} works the ${shot} off ${bowler} into the gap with soft wrists and returns comfortably for two.${tension}`,
      );
    }
    const singleLine = pickVariant(
      [
        `${striker} nudges the ${shot} off ${bowler} into the infield to rotate the strike for a single.`,
        `${striker} drops the ${shot} off ${bowler} into open turf with brisk calling to rotate the strike for a single.`,
      ],
      event,
    );
    return cleanText(`${singleLine}${tension}`);
  }

  if (isEdged) {
    return cleanText(
      `${striker} flashes an ${edgeKind} off ${bowler} that dies just short of the diving cordon for no run.${tension}`,
    );
  }

  if (isMishit) {
    const contactCue =
      contactQuality === 'top_edge'
        ? 'top edge'
        : contactQuality === 'leading_edge'
          ? 'leading edge'
          : 'thick mishit off the splice';
    return cleanText(
      `${striker} checks a ${contactCue} off ${bowler} straight back down the pitch for a dot ball${tacticalTag}.${tension}`,
    );
  }

  if (
    timing === 'miss' ||
    timing === 'early' ||
    timing === 'late' ||
    timing === 'slightly_early' ||
    timing === 'slightly_late'
  ) {
    const surface = pitch ? ` on this ${pitch}` : '';
    const varNote = getVariationClause(event);
    const varTag = varNote ? `, ${varNote}` : tacticalTag;
    return cleanText(
      `${bowler} beats ${striker} with sharp movement${surface}${varTag}, sharp dot ball.${tension}`,
    );
  }

  if (
    runs === 0 &&
    (Boolean(event.fieldedByBowler) || /^bowler$/i.test(cleanText(event.fielderRole, '')))
  ) {
    return cleanText(
      `${striker} drives ${bowler} straight back down the pitch, and ${bowler} gets down quickly in his follow-through for a sharp stop and dot ball${tacticalTag}.${tension}`,
    );
  }

  if (SHOT_SPECIAL_PHRASES[shot]) {
    return cleanText(`${SHOT_SPECIAL_PHRASES[shot](striker, bowler)}${tension}`);
  }

  return cleanText(
    `${striker} defends the ${shot} off ${bowler} straight to the infielder for a dot ball${tacticalTag}.${tension}`,
  );
}

function formatWicketCommentary(event) {
  const dismissalType = cleanText(event.dismissalType, 'caught').toLowerCase();
  const batter = cleanText(event.batterName, 'The batter');
  const bowler = cleanText(event.bowlerName, 'the bowler');
  const fielder = cleanText(event.fielderName, 'the fielder');
  const isDivingCatch = Boolean(event.isDivingCatch);
  const celebPhrase = getCelebrationPhrase(event.bowlerCelebration);
  const celebTag = celebPhrase ? ` ${bowler} ${celebPhrase}.` : '';
  const tacticalNote = getTacticalClause(event);
  const craftTag = tacticalNote ? `, ${tacticalNote}` : '';
  const tension = getTensionSuffix(event);

  const catchZone = cleanText(event.catchZone, '').toLowerCase();
  const catcherRole = cleanText(event.catcherRole, '').toLowerCase();
  const isCaughtAndBowled =
    dismissalType === 'caught_and_bowled' ||
    Boolean(event.isCaughtAndBowled) ||
    (dismissalType === 'caught' &&
      (catchZone === 'bowler' || catcherRole === 'bowler' || /^bowler$/i.test(fielder)));
  const isKeeperFielder = /^wicketkeeper$|^keeper$/i.test(fielder);
  const isKeeperCatch =
    dismissalType === 'caught_behind' ||
    Boolean(event.isCaughtBehind) ||
    (dismissalType === 'caught' && (catchZone === 'keeper' || isKeeperFielder));

  if (isCaughtAndBowled) {
    if (isDivingCatch) {
      return cleanText(
        `Caught and bowled, ${bowler} dives full-stretch off his own bowling to hold a reflex return catch and remove ${batter}${craftTag}.${celebTag}${tension}`,
      );
    }
    const line = pickVariant(
      [
        `Caught and bowled, ${batter} chips it straight back down the pitch and ${bowler} snaps up the return catch off his own bowling${craftTag}.`,
        `Caught and bowled, ${bowler} reacts sharply in his follow-through to pouch a clean return catch and dismiss ${batter}${craftTag}.`,
      ],
      event,
    );
    return cleanText(`${line}${celebTag}${tension}`);
  }

  if (isDivingCatch) {
    const divingFielder = isKeeperFielder ? 'The wicketkeeper' : fielder;
    const divingWhere = isKeeperCatch ? ' behind the stumps' : '';
    return cleanText(
      `${divingFielder} flies full-stretch to hold a sensational diving catch${divingWhere}, sending ${batter} back off ${bowler}${craftTag}.${celebTag}${tension}`,
    );
  }

  if (isKeeperCatch) {
    const keeperLabel = isKeeperFielder
      ? 'the wicketkeeper'
      : cleanText(event.fielderName, 'the keeper');
    const line = pickVariant(
      [
        `A faint edge off ${bowler}, and ${keeperLabel} pouches it cleanly behind the stumps to dismiss ${batter}${craftTag}.`,
        `${bowler} finds the outside edge of ${batter}'s bat and ${keeperLabel} completes a crisp catch behind the timber${craftTag}.`,
      ],
      event,
    );
    return cleanText(`${line}${celebTag}${tension}`);
  }

  if (
    dismissalType === 'slip_catch' ||
    (dismissalType === 'caught' && (Boolean(event.isSlipCatch) || catchZone === 'slip' || /slip/i.test(fielder)))
  ) {
    const line = pickVariant(
      [
        `${batter} edges ${bowler} into the cordon and ${fielder} holds a sharp catch in the slips${craftTag}.`,
        `Thick outside edge off ${bowler} flying straight to the cordon, where ${fielder} takes it cleanly at slip to remove ${batter}${craftTag}.`,
      ],
      event,
    );
    return cleanText(`${line}${celebTag}${tension}`);
  }

  if (dismissalType === 'bowled') {
    const line = pickVariant(
      [
        `${bowler} crashes right through the gate and shatters the stumps, dismissing ${batter}${craftTag}.`,
        `What a delivery from ${bowler}, bursting past the inside edge as it shatters the stumps to send ${batter} back${craftTag}.`,
      ],
      event,
    );
    return cleanText(`${line}${celebTag}${tension}`);
  }

  if (dismissalType === 'lbw') {
    const line = pickVariant(
      [
        `${bowler} traps ${batter} plumb in front of the stumps${craftTag}, and the finger goes up for LBW.`,
        `${bowler} beats the bat to strike ${batter} dead in front of middle${craftTag}, given out LBW.`,
      ],
      event,
    );
    return cleanText(`${line}${celebTag}${tension}`);
  }

  if (dismissalType === 'caught') {
    const line = pickVariant(
      [
        `${batter} mistimes straight to ${fielder} off ${bowler}${craftTag}, a timely breakthrough for the bowling side.`,
        `${batter} slices the loft off ${bowler} and ${fielder} settles underneath for a composed breakthrough catch${craftTag}.`,
      ],
      event,
    );
    return cleanText(`${line}${celebTag}${tension}`);
  }

  return cleanText(
    `${bowler} strikes to remove ${batter} at a pivotal moment in the innings${craftTag}.${celebTag}${tension}`,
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
  const delivery = cleanText(event.deliveryLabel || event.variationLabel, 'delivery');
  const batter = cleanText(event.batterName, 'the batter');
  const speedKmh = Math.round(toFinite(event.speedKmh, 0));
  const releaseQuality = cleanText(event.releaseQuality, 'controlled').toLowerCase();
  const runs = Math.max(0, Math.trunc(toFinite(event.runs, 0)));
  const isWicket = Boolean(event.isWicket);
  const dismissalType = cleanText(event.dismissalType, 'caught').toLowerCase();
  const speedTag = speedKmh > 0 ? ` at ${speedKmh} km/h` : '';
  const varNote = getVariationClause(event);
  const varTag = varNote ? `, ${varNote}` : '';
  const celebPhrase = isWicket ? getCelebrationPhrase(event.bowlerCelebration) : '';
  const celebTag = celebPhrase ? ` ${bowler} ${celebPhrase}.` : '';

  if (isWicket) {
    if (dismissalType === 'bowled') {
      return cleanText(
        `${bowler} fires a sharp ${delivery}${speedTag} right through ${batter} to rattle the timber.${celebTag}`,
      );
    }
    if (dismissalType === 'lbw') {
      return cleanText(
        `${bowler} nails the ${delivery}${speedTag} to trap ${batter} plumb in front for LBW.${celebTag}`,
      );
    }
    if (
      Boolean(event.isCaughtAndBowled) ||
      dismissalType === 'caught_and_bowled' ||
      /^bowler$/i.test(cleanText(event.catcherRole, ''))
    ) {
      return cleanText(
        `Caught and bowled, ${bowler} deceives ${batter} with the ${delivery}${speedTag} and snaps up the return catch off his own bowling.${celebTag}`,
      );
    }
    return cleanText(
      `${bowler} deceives ${batter} with a clever ${delivery}${speedTag} and draws the catch.${celebTag}`,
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
      `${bowler} lands a ${releaseQuality} ${delivery}${speedTag}${varTag}, and ${batter} works it away for ${formatRunWord(runs)}.`,
    );
  }

  return cleanText(
    `${bowler} hits the spot with a ${releaseQuality} ${delivery}${speedTag}${varTag}, keeping ${batter} quiet for a dot ball.`,
  );
}

function formatBowlerCelebrationCommentary(event) {
  const bowler = cleanText(event.bowlerName, 'The bowler');
  const celebKey = event.bowlerCelebration || event.celebration || 'fist_pump';
  const phrase = getCelebrationPhrase(celebKey) || BOWLER_CELEBRATION_LINES.fist_pump;
  const aggression = cleanText(event.bowlerAggression, '').toLowerCase();
  const moodTag = aggression === 'fierce' || aggression === 'high' ? ' with raw intensity' : '';
  return cleanText(`${bowler} ${phrase}${moodTag} as the stadium erupts.`);
}

function formatCloseChaseCommentary(event) {
  const runsNeeded = Math.max(1, Math.trunc(toFinite(event.runsNeeded, 6)));
  const ballsRemaining = Math.max(1, Math.trunc(toFinite(event.ballsRemaining, 6)));
  const rrr = Number(event.requiredRunRate);
  const ballWord = ballsRemaining === 1 ? 'ball' : 'balls';
  const rrrTag = Number.isFinite(rrr) && rrr > 0 ? ` at ${rrr.toFixed(1)} per over` : '';
  return cleanText(
    `Tension tightens across the ground with ${runsNeeded} needed from ${ballsRemaining} ${ballWord}${rrrTag}.`,
  );
}

function formatHatTrickCommentary(event) {
  const bowler = cleanText(event.bowlerName, 'The bowler');
  const completed = Boolean(event.completed || event.type === 'hat_trick');
  if (completed) {
    return cleanText(
      `${bowler} completes a sensational hat-trick with three wickets in three consecutive deliveries.`,
    );
  }
  return cleanText(
    `The slips close in and the stadium holds its breath as ${bowler} runs in on a hat-trick ball.`,
  );
}

function formatInningsSummaryCommentary(event) {
  const team = cleanText(event.teamName || event.playerTeamName, 'The batting side');
  const runs = Math.max(0, Math.trunc(toFinite(event.runs, 0)));
  const wickets = Math.max(0, Math.trunc(toFinite(event.wickets, 0)));
  const overs = cleanText(event.overs, '');
  const target = Math.trunc(toFinite(event.targetRuns, 0));
  const topScorer = cleanText(event.topScorer, '');
  const oversTag = overs ? ` in ${overs} overs` : '';
  const targetTag = target > 0 ? `, setting a target of ${target}` : '';
  const scorerTag = topScorer ? ` led by ${topScorer}` : '';
  return cleanText(
    `${team} finish on ${runs}/${wickets}${oversTag}${scorerTag}${targetTag}.`,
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

function formatBatterWalkInCommentary(event) {
  const batter = cleanText(event.batterName || event.incomingBatterName || event.strikerName, 'The new batter');
  const handedness = cleanText(event.handedness, '').toUpperCase();
  const handNote = handedness === 'LHB' ? ', the left-hander,' : '';
  return cleanText(
    `${batter}${handNote} strides out from the pavilion to take guard at the popping crease.`,
  );
}

function formatOverCompleteCommentary(event) {
  const overNumber = Math.max(1, Math.trunc(toFinite(event.overNumber ?? event.over, 1)));
  const team = cleanText(event.teamName || event.playerTeamName || event.teamCode, 'The batting side');
  const runs = Math.max(0, Math.trunc(toFinite(event.runs, 0)));
  const wickets = Math.max(0, Math.trunc(toFinite(event.wickets, 0)));
  const nextBowler = cleanText(event.nextBowlerName, '');
  const nextTag = nextBowler ? `, with ${nextBowler} preparing from the other end` : '';
  return cleanText(
    `End of over ${overNumber}, ${team} stand at ${runs}/${wickets}${nextTag}.`,
  );
}

function formatTeamCelebrationCommentary(event) {
  const bowler = cleanText(event.bowlerName, 'The bowler');
  const celebKey = event.bowlerCelebration || event.celebration || 'huddle_sky';
  const phrase = getCelebrationPhrase(celebKey) || BOWLER_CELEBRATION_LINES.huddle_sky;
  const dismissed = cleanText(event.batterName || event.dismissedBatterName, '');
  const walkOffTag = dismissed ? ` while ${dismissed} begins the long walk back to the pavilion` : '';
  return cleanText(
    `${bowler} ${phrase} as the keeper and fielders converge in celebration${walkOffTag}.`,
  );
}

function formatMechanicsCueCommentary(event) {
  const cue = cleanText(event.cue || event.subtype, '').toLowerCase();
  const batter = cleanText(event.batterName || event.strikerName, 'The batter');
  const bowler = cleanText(event.bowlerName, 'The bowler');
  if (cue === 'pot_banked') {
    const amount = Math.max(0, Math.round(toFinite(event.bankedDelta, 0)));
    return cleanText(`Smart game awareness from ${batter}, banking ${amount} bonus points from the Powerplay Pot.`);
  }
  if (cue === 'pot_busted') {
    const lost = Math.max(0, Math.round(toFinite(event.lostAmount, 0)));
    return cleanText(`Pressure pays off for ${bowler}, wiping ${lost} unbanked points off the Powerplay Pot.`);
  }
  if (cue === 'power_spike') {
    return cleanText(`Super Surge activated for ${batter}, with an expanded sweet spot and double scoring momentum.`);
  }
  if (cue === 'energy_survive') {
    return cleanText(`${batter} locks into Focus Slow-Mo, slowing the read and protecting the crease.`);
  }
  if (cue === 'energy_overdrive') {
    return cleanText(`${batter} unleashes Power Surge energy, lining up double runs on the next clean strike.`);
  }
  if (cue === 'tactical_perk') {
    const perkName = cleanText(event.perkName, 'a tactical upgrade');
    return cleanText(`End-of-over Tactical Draft locked in: ${perkName} joins the innings plan.`);
  }
  if (cue === 'hidden_shortcut') {
    const pct = Math.max(10, Math.round(toFinite(event.bonusPct, 12)));
    return cleanText(`Clever read from ${batter}, threading the glinting ramp gap behind the keeper for a ${pct}% pace boost.`);
  }
  if (cue === 'comeback_free_hit') {
    return cleanText(`Momentum lifeline in the chase: Comeback Free Hit active on the next delivery.`);
  }
  if (cue === 'telegraph_counter') {
    const label = cleanText(event.telegraphLabel, 'the special variation');
    return cleanText(`${batter} picked ${label} early out of the hand and punished it cleanly.`);
  }
  return 'Tactical momentum shifts in the middle.';
}

/**
 * Generates a concise TV broadcast commentary line with zero `!`.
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
    case 'bowler_celebration':
      return formatBowlerCelebrationCommentary(safeEvent);
    case 'team_celebration':
    case 'live_celebration':
      return formatTeamCelebrationCommentary(safeEvent);
    case 'batter_walk_in':
    case 'new_batter':
      return formatBatterWalkInCommentary(safeEvent);
    case 'over_complete':
    case 'over_break':
      return formatOverCompleteCommentary(safeEvent);
    case 'close_chase':
    case 'tension':
      return formatCloseChaseCommentary(safeEvent);
    case 'hat_trick_ball':
    case 'hat_trick':
      return formatHatTrickCommentary(safeEvent);
    case 'innings_summary':
      return formatInningsSummaryCommentary(safeEvent);
    case 'match_end':
      return formatMatchEndCommentary(safeEvent);
    case 'mechanics_cue':
      return formatMechanicsCueCommentary(safeEvent);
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

/**
 * Formats an `over.ball` string (e.g. `1.4`) from explicit label, over/ball fields, or legal ball count.
 */
export function formatOverBallLabel(entry = {}) {
  if (!entry || typeof entry !== 'object') return '';
  const explicit = cleanText(entry.overBall, '');
  if (/^\d+\.\d+$/.test(explicit)) return explicit;

  const overNum = Number(entry.over);
  const ballNum = Number(entry.ball);
  if (Number.isFinite(overNum) && overNum >= 0 && Number.isFinite(ballNum) && ballNum >= 0) {
    return `${Math.trunc(overNum)}.${Math.trunc(ballNum)}`;
  }

  const legalBalls = Number(entry.legalBalls ?? entry.ballNumber);
  if (Number.isFinite(legalBalls) && legalBalls > 0) {
    const count = Math.trunc(legalBalls);
    const over = Math.floor((count - 1) / 6);
    const ball = ((count - 1) % 6) + 1;
    return `${over}.${ball}`;
  }

  return '';
}

/**
 * Resolves a concise Cricbuzz-style ball badge (`W`, `6`, `4`, `•`, `1`-`3`, or event tag).
 */
export function resolveCommentaryBadge(entry = {}) {
  if (!entry || typeof entry !== 'object') return '•';
  const explicit = cleanText(entry.badge, '');
  if (explicit) return explicit;

  const type = cleanText(entry.type, '').toLowerCase();
  const runs = Math.max(0, Math.trunc(toFinite(entry.runs, 0)));
  const isWicket = Boolean(entry.isWicket) || type === 'wicket';
  const isSix = Boolean(entry.isSix) || runs >= 6;
  const isFour = !isSix && (Boolean(entry.isBoundary4) || runs === 4);

  if (isWicket) return 'W';
  if (type === 'milestone') return runs >= 100 ? '100' : runs >= 50 ? '50' : String(runs);
  if (type === 'drs') return 'DRS';
  if (type === 'super_over') return 'SO';
  if (type === 'hat_trick' || type === 'hat_trick_ball') return 'HT';
  if (type === 'innings_summary') return 'INN';
  if (type === 'over_complete' || type === 'over_break') return 'OV';
  if (type === 'batter_walk_in' || type === 'new_batter') return 'IN';
  if (type === 'team_celebration' || type === 'live_celebration') return 'W';
  if (type === 'match_end') return 'END';
  if (isSix) return '6';
  if (isFour) return '4';
  if (runs >= 1 && runs <= 3) return String(runs);
  return '•';
}

/**
 * Resolves a normalized highlight mood used by the broadcast strip & Commentary tab.
 */
export function resolveCommentaryMood(entry = {}) {
  if (!entry || typeof entry !== 'object') return 'dot';
  const explicit = cleanText(entry.mood, '').toLowerCase();
  if (
    explicit === 'wicket' ||
    explicit === 'six' ||
    explicit === 'four' ||
    explicit === 'milestone' ||
    explicit === 'tension' ||
    explicit === 'celebrate' ||
    explicit === 'run' ||
    explicit === 'dot' ||
    explicit === 'info'
  ) {
    return explicit;
  }

  const type = cleanText(entry.type, '').toLowerCase();
  const runs = Math.max(0, Math.trunc(toFinite(entry.runs, 0)));
  if (Boolean(entry.isWicket) || type === 'wicket') return 'wicket';
  if (type === 'milestone') return 'milestone';
  if (
    type === 'hat_trick_ball' ||
    type === 'hat_trick' ||
    type === 'close_chase' ||
    type === 'tension' ||
    type === 'drs' ||
    Boolean(entry.isHatTrickBall)
  ) {
    return 'tension';
  }
  if (
    type === 'bowler_celebration' ||
    type === 'team_celebration' ||
    type === 'live_celebration' ||
    type === 'super_over' ||
    type === 'match_end'
  ) {
    return 'celebrate';
  }
  if (
    type === 'innings_summary' ||
    type === 'over_complete' ||
    type === 'over_break' ||
    type === 'batter_walk_in' ||
    type === 'new_batter'
  ) {
    return 'info';
  }
  if (Boolean(entry.isSix) || runs >= 6) return 'six';
  if (Boolean(entry.isBoundary4) || runs === 4) return 'four';
  if (runs >= 1) return 'run';
  return 'dot';
}

/**
 * Generates a rich structured broadcast commentary entry with speaker metadata,
 * badge, highlight mood, over.ball label, and zero-exclamation text.
 */
export function generateCricketBroadcastEntry(event = {}) {
  const safeEvent = event && typeof event === 'object' ? event : {};
  const speaker = selectCommentatorSpeaker(safeEvent);
  const text = generateCricketCommentary(safeEvent);
  const mood = resolveCommentaryMood(safeEvent);
  const badge = resolveCommentaryBadge(safeEvent);
  const overBall = formatOverBallLabel(safeEvent);
  const variationLabel = cleanText(safeEvent.variationLabel || safeEvent.deliveryLabel, '');
  const celebration = cleanText(safeEvent.bowlerCelebration || safeEvent.celebration, '').toLowerCase();

  return {
    speakerId: speaker.speakerId,
    speakerName: speaker.speakerName,
    speakerRole: speaker.speakerRole,
    text,
    mood,
    badge,
    overBall,
    variationLabel,
    celebration,
  };
}

/**
 * Normalizes a raw ball event or history record into a Cricbuzz-style Commentary tab entry.
 */
export function buildCommentaryLogEntry(rawEntry = {}, index = 0) {
  const safe = rawEntry && typeof rawEntry === 'object' ? rawEntry : {};
  const hasExplicitText = typeof safe.text === 'string' && safe.text.trim().length > 0;
  const generated = hasExplicitText ? null : generateCricketBroadcastEntry(safe);
  const speaker = selectCommentatorSpeaker(safe);
  const text = hasExplicitText ? cleanText(safe.text) : generated.text;
  const speakerId = cleanText(safe.speakerId, generated?.speakerId || speaker.speakerId).toLowerCase();
  const speakerMeta = Object.prototype.hasOwnProperty.call(COMMENTARY_SPEAKERS, speakerId)
    ? COMMENTARY_SPEAKERS[speakerId]
    : speaker;
  const speakerName = cleanText(safe.speakerName, speakerMeta.speakerName);
  const speakerRole = cleanText(safe.speakerRole, speakerMeta.speakerRole);
  const overBall = formatOverBallLabel(safe);
  const badge = resolveCommentaryBadge(safe);
  const mood = resolveCommentaryMood(safe);
  const runs = Math.max(0, Math.trunc(toFinite(safe.runs, 0)));
  const isWicket = Boolean(safe.isWicket) || badge === 'W' || cleanText(safe.type, '').toLowerCase() === 'wicket';
  const ballPart = overBall ? Number(overBall.split('.')[1]) : 0;
  const isOverBreak = Boolean(safe.isOverBreak) || ballPart === 6;

  return {
    id: cleanText(safe.id, overBall ? `ball-${overBall}-${index}` : `comm-${index}`),
    overBall,
    badge,
    speakerId: speakerMeta.speakerId,
    speakerName,
    speakerRole,
    text,
    mood,
    isHighlight: HIGHLIGHT_MOODS.has(mood),
    isOverBreak,
    runs,
    isWicket,
    shotName: cleanText(safe.shotName, ''),
    variationLabel: cleanText(safe.variationLabel || safe.deliveryLabel, ''),
    bowlerCelebration: cleanText(safe.bowlerCelebration || safe.celebration, '').toLowerCase(),
  };
}

/**
 * Builds a complete Cricbuzz-style ball-by-ball commentary log object for UI rendering.
 */
export function buildCommentaryLog(
  entries = [],
  { newestFirst = true, filter = 'all' } = {},
) {
  const rawList = Array.isArray(entries) ? entries : [];
  const normalized = rawList.map((entry, idx) => buildCommentaryLogEntry(entry, idx));

  const filterMode = cleanText(filter, 'all').toLowerCase();
  const filtered = normalized.filter((item) => {
    if (filterMode === 'highlights') return item.isHighlight;
    if (filterMode === 'wickets') return item.isWicket;
    if (filterMode === 'boundaries') return item.badge === '4' || item.badge === '6';
    return true;
  });

  const ordered = newestFirst ? [...filtered].reverse() : filtered;

  return {
    items: ordered,
    latest: normalized.length > 0 ? normalized[normalized.length - 1] : null,
    totalBalls: normalized.length,
    highlightsCount: normalized.filter((item) => item.isHighlight).length,
  };
}

/**
 * Resolves `speakCricketCommentary` voice options (`{ speaker, priority }`) from a broadcast entry or raw ball event.
 */
export function resolveCommentarySpeechOptions(entryOrEvent = {}) {
  const safe = entryOrEvent && typeof entryOrEvent === 'object' ? entryOrEvent : {};
  const speaker = selectCommentatorSpeaker(safe);
  const mood = resolveCommentaryMood(safe);
  let priority = 'normal';
  if (mood === 'wicket') {
    priority = 'wicket';
  } else if (mood === 'six') {
    priority = 'six';
  } else if (mood === 'four') {
    priority = 'four';
  } else if (mood === 'milestone' || mood === 'celebrate') {
    priority = 'high';
  }
  return {
    speaker: speaker.speakerId,
    priority,
  };
}

export const BROADCAST_LED_DURATIONS = Object.freeze({
  four: 5.4,
  six: 6.2,
  out: 5.4,
  drs: 4.8,
});

/**
 * Returns an inactive/cleared broadcast LED & Big-Screen state object.
 */
export function createInactiveBroadcastLed() {
  return {
    active: false,
    event: null,
    phase: null,
    progress: 0,
    totalProgress: 0,
    elapsedSec: 0,
    durationSec: 0,
    holdSec: 0,
    verdictLabel: '',
    subLabel: '',
    skippable: true,
  };
}

/**
 * Computes deterministic perimeter LED & Big Stadium Jumbotron decision/celebration
 * timeline state (`perimeter_pulse`, `big_led_zoom_in`, `big_led_pending`,
 * `big_led_verdict`, `big_led_zoom_out`) for FOUR, SIX, OUT, and DRS events.
 * All returned labels are strictly exclamation-free.
 */
export function evaluateBroadcastLedState({
  event = null,
  elapsedSec = 0,
  durationSec = null,
  verdictLabel = '',
  subLabel = '',
  pendingSubLabel = '',
  mode = 'standard',
} = {}) {
  const normEvent = cleanText(event, '').toLowerCase();
  if (
    normEvent !== 'four' &&
    normEvent !== 'six' &&
    normEvent !== 'out' &&
    normEvent !== 'not_out'
  ) {
    return createInactiveBroadcastLed();
  }

  const defaultDur =
    mode === 'drs'
      ? BROADCAST_LED_DURATIONS.drs
      : normEvent === 'six'
        ? BROADCAST_LED_DURATIONS.six
        : normEvent === 'four'
          ? BROADCAST_LED_DURATIONS.four
          : BROADCAST_LED_DURATIONS.out;
  const totalDur =
    durationSec === null || durationSec === undefined
      ? defaultDur
      : Math.max(0.25, toFinite(durationSec, defaultDur));
  const safeElapsed = round3(clamp(toFinite(elapsedSec, 0), 0, totalDur));
  const totalProgress = round3(clamp(safeElapsed / totalDur, 0, 1));
  const cleanSub = cleanText(subLabel, '');
  const cleanPendingSub = cleanText(pendingSubLabel, cleanSub);

  if (mode === 'perimeter_only') {
    const fallbackVerdict =
      normEvent === 'six'
        ? 'SIX'
        : normEvent === 'four'
          ? 'FOUR'
          : normEvent === 'not_out'
            ? 'NOT OUT'
            : 'OUT';
    return {
      active: true,
      event: normEvent,
      phase: 'perimeter_pulse',
      progress: totalProgress,
      totalProgress,
      elapsedSec: safeElapsed,
      durationSec: round3(totalDur),
      holdSec: round3(totalDur),
      verdictLabel: cleanText(verdictLabel, fallbackVerdict),
      subLabel: cleanSub,
      skippable: true,
    };
  }

  let segments;
  if (mode === 'drs') {
    const finalVerdict = cleanText(
      verdictLabel,
      normEvent === 'not_out' ? 'NOT OUT' : 'OUT',
    );
    segments = [
      { phase: 'big_led_zoom_in', endFrac: 0.85 / 4.8, label: 'DECISION PENDING', sub: cleanPendingSub || 'HAWK-EYE BALL TRACKING' },
      { phase: 'big_led_pending', endFrac: 2.35 / 4.8, label: 'DECISION PENDING', sub: cleanPendingSub || 'THIRD UMPIRE REVIEW' },
      { phase: 'big_led_verdict', endFrac: 3.95 / 4.8, label: finalVerdict, sub: cleanSub },
      { phase: 'big_led_zoom_out', endFrac: 1.0, label: finalVerdict, sub: cleanSub },
    ];
  } else if (normEvent === 'out' || normEvent === 'not_out' || mode === 'decision') {
    const finalVerdict = cleanText(
      verdictLabel,
      normEvent === 'not_out' ? 'NOT OUT' : 'OUT',
    );
    segments = [
      { phase: 'big_led_zoom_in', endFrac: 1.1 / 5.4, label: 'DECISION PENDING', sub: cleanPendingSub || 'CHECKING DISMISSAL' },
      { phase: 'big_led_pending', endFrac: 2.15 / 5.4, label: 'DECISION PENDING', sub: cleanPendingSub || 'THIRD UMPIRE' },
      { phase: 'big_led_verdict', endFrac: 4.05 / 5.4, label: finalVerdict, sub: cleanSub },
      { phase: 'big_led_zoom_out', endFrac: 1.0, label: finalVerdict, sub: cleanSub },
    ];
  } else if (normEvent === 'six') {
    const label = cleanText(verdictLabel, 'SIX');
    segments = [
      { phase: 'perimeter_pulse', endFrac: 1.35 / 6.2, label, sub: cleanSub },
      { phase: 'big_led_zoom_in', endFrac: 2.35 / 6.2, label, sub: cleanSub },
      { phase: 'big_led_verdict', endFrac: 4.95 / 6.2, label, sub: cleanSub },
      { phase: 'big_led_zoom_out', endFrac: 1.0, label, sub: cleanSub },
    ];
  } else {
    const label = cleanText(verdictLabel, 'FOUR');
    segments = [
      { phase: 'perimeter_pulse', endFrac: 1.15 / 5.4, label, sub: cleanSub },
      { phase: 'big_led_zoom_in', endFrac: 2.1 / 5.4, label, sub: cleanSub },
      { phase: 'big_led_verdict', endFrac: 4.25 / 5.4, label, sub: cleanSub },
      { phase: 'big_led_zoom_out', endFrac: 1.0, label, sub: cleanSub },
    ];
  }

  let prevFrac = 0;
  let activeSeg = segments[segments.length - 1];
  let segProgress = 1;
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    if (totalProgress < seg.endFrac || i === segments.length - 1) {
      activeSeg = seg;
      const span = Math.max(0.0001, seg.endFrac - prevFrac);
      segProgress = round3(clamp((totalProgress - prevFrac) / span, 0, 1));
      break;
    }
    prevFrac = seg.endFrac;
  }

  return {
    active: true,
    event: normEvent,
    phase: activeSeg.phase,
    progress: segProgress,
    totalProgress,
    elapsedSec: safeElapsed,
    durationSec: round3(totalDur),
    holdSec: round3(totalDur),
    verdictLabel: cleanText(activeSeg.label, ''),
    subLabel: cleanText(activeSeg.sub, ''),
    skippable: true,
  };
}
