/**
 * Authentic 2021 ICC Men's T20 World Cup Squad Templates, Global Pitch Types,
 * Team Rating Calculators, and Deterministic First-Innings Target Simulator
 * for World Cricket League 3D.
 */

export const WCL_PITCH_TYPES = Object.freeze({
  flat: Object.freeze({
    id: 'flat',
    label: 'Flat Highway',
    venue: 'Chinnaswamy · Wankhede',
    subtitle: 'True bounce, batting paradise, huge targets',
    parRunRateMult: 1.24,
    seamMult: 0.65,
    spinMult: 0.72,
    bounceMult: 1.0,
    paceMult: 1.02,
    pitchTintHex: 0xead8b5,
  }),
  green: Object.freeze({
    id: 'green',
    label: 'Green Seamer',
    venue: "Lord's · Christchurch",
    subtitle: 'Lush seam movement, lower targets, rewards patience',
    parRunRateMult: 0.84,
    seamMult: 1.48,
    spinMult: 0.82,
    bounceMult: 1.06,
    paceMult: 1.05,
    pitchTintHex: 0xc2d1a0,
  }),
  dusty: Object.freeze({
    id: 'dusty',
    label: 'Dusty Turner',
    venue: 'Chepauk · Galle',
    subtitle: 'Dry surface, sharp spin turn, lower targets',
    parRunRateMult: 0.86,
    seamMult: 0.78,
    spinMult: 1.52,
    bounceMult: 0.88,
    paceMult: 0.94,
    pitchTintHex: 0xd9b884,
  }),
  bouncy: Object.freeze({
    id: 'bouncy',
    label: 'Hard & Bouncy',
    venue: 'Perth · Gabba',
    subtitle: 'Steep pace & bounce, rewards pull & cut shots',
    parRunRateMult: 0.96,
    seamMult: 1.12,
    spinMult: 0.88,
    bounceMult: 1.24,
    paceMult: 1.1,
    pitchTintHex: 0xd8a882,
  }),
  balanced: Object.freeze({
    id: 'balanced',
    label: 'Sporting Track',
    venue: 'MCG · Eden Gardens',
    subtitle: 'Balanced contest between bat and ball',
    parRunRateMult: 1.0,
    seamMult: 1.0,
    spinMult: 1.0,
    bounceMult: 1.0,
    paceMult: 1.0,
    pitchTintHex: 0xe2cca4,
  }),
});

export const WCL_PITCH_LIST = Object.freeze([
  WCL_PITCH_TYPES.balanced,
  WCL_PITCH_TYPES.flat,
  WCL_PITCH_TYPES.green,
  WCL_PITCH_TYPES.dusty,
  WCL_PITCH_TYPES.bouncy,
]);

export function getCricketPitch(pitchId = 'balanced') {
  const key = String(pitchId || 'balanced').trim().toLowerCase();
  return WCL_PITCH_TYPES[key] || WCL_PITCH_TYPES.balanced;
}

const ALLOWED_OVERS_BY_MODE = Object.freeze({
  blitz: Object.freeze([2, 3, 5, 10]),
  world_cup: Object.freeze([2, 5, 10, 20]),
  test_series: Object.freeze([5, 10, 15, 20]),
});

const DIFFICULTY_TARGET_MULT = Object.freeze({
  easy: 0.88,
  medium: 1.0,
  hard: 1.12,
});

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function makePlayer(
  id,
  name,
  shortName,
  role,
  jerseyNumber,
  handedness,
  batTuple,
  bowlTuple,
  style,
  strengths,
  weaknesses,
  appearanceTuple,
) {
  const [bOvr, bPow, bTim, bPla, bPace, bSpin] = batTuple;
  const [wOvr, wPace, wCtrl, wVar, wFlat, wSpin] = bowlTuple;
  const [skinHex, hairHex, beardStyle, hairStyle, hasSunglasses] = appearanceTuple;

  return Object.freeze({
    id,
    name,
    shortName,
    role,
    jerseyNumber,
    handedness,
    batting: Object.freeze({
      overall: bOvr,
      power: bPow,
      timing: bTim,
      placement: bPla,
      paceSkill: bPace,
      spinSkill: bSpin,
    }),
    bowling: Object.freeze({
      overall: wOvr,
      pace: wPace,
      control: wCtrl,
      variation: wVar,
      flatTrackSkill: wFlat,
      spinSkill: wSpin,
      style,
    }),
    strengths: Object.freeze([strengths[0], strengths[1]]),
    weaknesses: Object.freeze([weaknesses[0]]),
    appearance: Object.freeze({
      skinHex,
      hairHex,
      beardStyle,
      hairStyle,
      hasSunglasses: Boolean(hasSunglasses),
    }),
  });
}

export const WCL_2021_SQUADS = Object.freeze({
  ind: Object.freeze([
    makePlayer(
      'ind_rohit_sharma', 'Rohit Sharma', 'Rohit', 'BAT', 45, 'RHB',
      [93, 95, 94, 90, 94, 89], [32, 34, 36, 32, 30, 38], 'off_spin',
      ['Effortless pull shot', 'Powerplay six-hitting'], ['Early left-arm inswing'],
      ['#C68642', '#181412', 'full', 'short', false],
    ),
    makePlayer(
      'ind_kl_rahul', 'KL Rahul', 'KL Rahul', 'BAT', 1, 'RHB',
      [91, 88, 93, 91, 91, 88], [22, 24, 24, 20, 22, 20], 'swing',
      ['Crisp wrist flicks', 'Clean cover drives'], ['Tight new-ball seam'],
      ['#D49A6A', '#1F1A17', 'full', 'fade', false],
    ),
    makePlayer(
      'ind_virat_kohli', 'Virat Kohli', 'Kohli', 'BAT', 18, 'RHB',
      [95, 86, 97, 97, 95, 92], [30, 38, 34, 28, 28, 24], 'swing',
      ['Chase pacing mastery', 'Sublime timing & placement'], ['Wide fifth-stump channel'],
      ['#C68642', '#181412', 'full', 'fade', true],
    ),
    makePlayer(
      'ind_suryakumar_yadav', 'Suryakumar Yadav', 'Surya', 'BAT', 63, 'RHB',
      [90, 89, 91, 93, 88, 92], [24, 26, 26, 24, 24, 26], 'off_spin',
      ['360-degree scoop range', 'Dominates middle-overs spin'], ['High-risk ramp shots'],
      ['#BA7B47', '#181412', 'full', 'fade', true],
    ),
    makePlayer(
      'ind_rishabh_pant', 'Rishabh Pant', 'Pant', 'WK', 17, 'LHB',
      [87, 92, 84, 82, 86, 88], [20, 22, 20, 18, 18, 20], 'swing',
      ['Fearless one-handed sixes', 'Counterattacks spinners'], ['Wide yorkers outside off'],
      ['#D49A6A', '#1F1A17', 'stubble', 'short', false],
    ),
    makePlayer(
      'ind_hardik_pandya', 'Hardik Pandya', 'Hardik', 'AR', 33, 'RHB',
      [84, 93, 82, 79, 85, 83], [77, 84, 75, 78, 76, 30], 'express',
      ['Death-overs power hitting', 'Heavy back-of-length cutters'], ['High full bouncers'],
      ['#9E6234', '#141110', 'goatee', 'fade', true],
    ),
    makePlayer(
      'ind_ravindra_jadeja', 'Ravindra Jadeja', 'Jadeja', 'AR', 8, 'LHB',
      [81, 83, 81, 80, 82, 79], [85, 42, 91, 82, 83, 87], 'off_spin',
      ['Pinpoint darting left-arm spin', 'Calm lower-order finisher'], ['Short balls into body'],
      ['#B5733A', '#181412', 'full', 'athletic', true],
    ),
    makePlayer(
      'ind_ravichandran_ashwin', 'Ravichandran Ashwin', 'Ashwin', 'BWL', 99, 'RHB',
      [44, 38, 48, 50, 42, 48], [89, 36, 92, 93, 84, 93], 'off_spin',
      ['Deceptive carrom ball', 'Tactical flight & drift'], ['Express short-pitched pace'],
      ['#9E6234', '#181412', 'stubble', 'short', false],
    ),
    makePlayer(
      'ind_bhuvneshwar_kumar', 'Bhuvneshwar Kumar', 'Bhuvi', 'BWL', 15, 'RHB',
      [38, 32, 42, 44, 38, 36], [87, 79, 91, 89, 82, 26], 'swing',
      ['Two-way new-ball swing', 'Disguised knuckleball'], ['Drops pace on flat decks'],
      ['#D49A6A', '#1F1A17', 'stubble', 'short', false],
    ),
    makePlayer(
      'ind_mohammed_shami', 'Mohammed Shami', 'Shami', 'BWL', 11, 'RHB',
      [30, 36, 28, 26, 30, 26], [89, 89, 87, 83, 84, 22], 'swing',
      ['Upright seam presentation', 'Skiddy hard-length strikes'], ['Costly when missing yorker'],
      ['#B5733A', '#141110', 'full', 'cropped', false],
    ),
    makePlayer(
      'ind_jasprit_bumrah', 'Jasprit Bumrah', 'Bumrah', 'BWL', 93, 'RHB',
      [28, 30, 26, 26, 28, 24], [95, 93, 96, 95, 95, 25], 'express',
      ['Pinpoint death yorkers', 'Elite flat-track control'], ['Tail-end batting footwork'],
      ['#B5733A', '#181412', 'full', 'athletic', false],
    ),
    makePlayer(
      'ind_ishan_kishan', 'Ishan Kishan', 'Ishan', 'WK', 32, 'LHB',
      [84, 88, 82, 80, 85, 81], [19, 20, 18, 18, 18, 18], 'swing',
      ['Explosive powerplay cuts', 'Strong pull against pace'], ['Off-spin away from left-hander'],
      ['#C68642', '#1F1A17', 'stubble', 'fade', false],
    ),
    makePlayer(
      'ind_shardul_thakur', 'Shardul Thakur', 'Shardul', 'AR', 54, 'RHB',
      [70, 74, 68, 66, 71, 67], [80, 81, 74, 84, 73, 28], 'swing',
      ['Partnership-breaking cutters', 'Fearless lower-order strokes'], ['Occasional loose boundary ball'],
      ['#C68642', '#181412', 'stubble', 'short', false],
    ),
    makePlayer(
      'ind_rahul_chahar', 'Rahul Chahar', 'R. Chahar', 'BWL', 28, 'RHB',
      [31, 34, 30, 28, 30, 32], [83, 44, 79, 86, 77, 87], 'leg_spin',
      ['Brisk leg-break zip', 'Sharp wrong-un'], ['Shorter length under pressure'],
      ['#D49A6A', '#261E19', 'stubble', 'wavy', false],
    ),
    makePlayer(
      'ind_varun_chakravarthy', 'Varun Chakravarthy', 'Varun', 'BWL', 29, 'RHB',
      [24, 22, 25, 24, 22, 26], [86, 46, 85, 91, 82, 90], 'off_spin',
      ['Mystery carrom variations', 'Tight middle-overs economy'], ['Sweeps on flat pitches'],
      ['#9E6234', '#141110', 'full', 'cropped', false],
    ),
  ]),

  aus: Object.freeze([
    makePlayer(
      'aus_david_warner', 'David Warner', 'Warner', 'BAT', 31, 'LHB',
      [93, 93, 92, 90, 94, 88], [26, 28, 26, 26, 24, 28], 'leg_spin',
      ['2021 Player of Tournament form', 'Explosive cut & switch-hit'], ['Round-the-wicket seam'],
      ['#DDA888', '#5A4028', 'stubble', 'short', true],
    ),
    makePlayer(
      'aus_aaron_finch', 'Aaron Finch', 'Finch', 'BAT', 5, 'RHB',
      [87, 91, 85, 83, 88, 82], [28, 30, 30, 26, 26, 30], 'off_spin',
      ['Brutal leg-side launch', 'Powerplay boundary clearing'], ['Sharp incoming yorker'],
      ['#E6B89C', '#3B2A1A', 'stubble', 'short', false],
    ),
    makePlayer(
      'aus_mitchell_marsh', 'Mitchell Marsh', 'M. Marsh', 'AR', 8, 'RHB',
      [86, 92, 85, 82, 90, 80], [76, 85, 74, 74, 75, 26], 'express',
      ['2021 Final match-winning pull', 'Heavy hit-the-deck seam'], ['Slow turning leg-spin'],
      ['#E6B89C', '#5A4028', 'full', 'short', false],
    ),
    makePlayer(
      'aus_glenn_maxwell', 'Glenn Maxwell', 'Maxwell', 'AR', 32, 'RHB',
      [86, 94, 84, 86, 84, 90], [74, 38, 76, 78, 74, 78], 'off_spin',
      ['Reverse-sweep mastery', 'Economical powerplay off-spin'], ['High-pace rib-cage bouncer'],
      ['#ECC2A5', '#3B2A1A', 'full', 'cropped', true],
    ),
    makePlayer(
      'aus_steve_smith', 'Steve Smith', 'Smith', 'BAT', 49, 'RHB',
      [89, 79, 93, 95, 88, 92], [34, 32, 34, 38, 32, 42], 'leg_spin',
      ['Unmatched gap placement', 'Sublime footwork vs spin'], ['Death-overs raw six power'],
      ['#E6B89C', '#8B6B43', 'stubble', 'wavy', false],
    ),
    makePlayer(
      'aus_marcus_stoinis', 'Marcus Stoinis', 'Stoinis', 'AR', 17, 'RHB',
      [82, 90, 80, 78, 85, 76], [76, 83, 74, 79, 75, 26], 'swing',
      ['Clutch middle-overs finisher', 'Deceptive slower-ball bouncers'], ['Turning leg-break early'],
      ['#C8926E', '#2B1E14', 'stubble', 'athletic', true],
    ),
    makePlayer(
      'aus_matthew_wade', 'Matthew Wade', 'Wade', 'WK', 13, 'LHB',
      [84, 88, 83, 81, 86, 80], [21, 26, 22, 20, 20, 18], 'swing',
      ['Clutch ramp & scoop shots', 'Fearless chase composure'], ['Wide slow cutters'],
      ['#DDA888', '#5A4028', 'full', 'cropped', false],
    ),
    makePlayer(
      'aus_pat_cummins', 'Pat Cummins', 'Cummins', 'BWL', 30, 'RHB',
      [44, 48, 42, 40, 46, 38], [91, 91, 92, 87, 89, 24], 'express',
      ['Relentless hard-length bounce', 'Steep seam discipline'], ['Full tosses when aiming yorker'],
      ['#E6B89C', '#3B2A1A', 'stubble', 'short', false],
    ),
    makePlayer(
      'aus_mitchell_starc', 'Mitchell Starc', 'Starc', 'BWL', 56, 'LHB',
      [40, 46, 38, 36, 42, 34], [91, 96, 82, 88, 83, 22], 'express',
      ['Express 150kph left-arm pace', 'Late toe-crushing yorkers'], ['Can leak width on flat tracks'],
      ['#ECC2A5', '#5A4028', 'stubble', 'athletic', false],
    ),
    makePlayer(
      'aus_adam_zampa', 'Adam Zampa', 'Zampa', 'BWL', 88, 'RHB',
      [26, 24, 28, 26, 24, 28], [92, 42, 91, 94, 89, 95], 'leg_spin',
      ['2021 World Cup wicket machine', 'Skiddy slider & sharp wrong-un'], ['High-pace short ball'],
      ['#E0AE8E', '#8B6B43', 'none', 'wavy', true],
    ),
    makePlayer(
      'aus_josh_hazlewood', 'Josh Hazlewood', 'Hazlewood', 'BWL', 38, 'RHB',
      [25, 24, 26, 25, 26, 22], [92, 87, 96, 86, 93, 24], 'swing',
      ['Metronomic top-of-off control', 'Elite flat-track economy'], ['Lower-order strike rotation'],
      ['#ECC2A5', '#5A4028', 'stubble', 'short', false],
    ),
    makePlayer(
      'aus_josh_inglis', 'Josh Inglis', 'Inglis', 'WK', 48, 'RHB',
      [83, 84, 85, 84, 83, 84], [18, 20, 18, 18, 18, 18], 'swing',
      ['Inventive 360-degree ramps', 'Crisp back-foot punch'], ['Express seam bounce early'],
      ['#E6B89C', '#5A4028', 'stubble', 'short', false],
    ),
    makePlayer(
      'aus_ashton_agar', 'Ashton Agar', 'Agar', 'AR', 46, 'LHB',
      [71, 72, 72, 70, 70, 72], [83, 40, 88, 81, 82, 85], 'off_spin',
      ['Economical left-arm orthodox', 'Clean straight hitting'], ['Express pace at the ribs'],
      ['#C8926E', '#2B1E14', 'stubble', 'buzz', false],
    ),
    makePlayer(
      'aus_kane_richardson', 'Kane Richardson', 'K. Richardson', 'BWL', 55, 'RHB',
      [29, 30, 28, 28, 30, 26], [83, 83, 81, 86, 80, 24], 'swing',
      ['Clever back-of-hand slower balls', 'Tight death-overs cutters'], ['New-ball swing consistency'],
      ['#DDA888', '#3B2A1A', 'full', 'short', false],
    ),
    makePlayer(
      'aus_mitchell_swepson', 'Mitchell Swepson', 'Swepson', 'BWL', 4, 'RHB',
      [27, 26, 28, 27, 26, 28], [82, 38, 79, 86, 74, 87], 'leg_spin',
      ['Big-turning flighted leg-breaks', 'Attacking middle-overs drift'], ['Short drag-downs on flat tracks'],
      ['#E6B89C', '#5A4028', 'stubble', 'short', false],
    ),
  ]),

  eng: Object.freeze([
    makePlayer(
      'eng_jos_buttler', 'Jos Buttler', 'Buttler', 'WK', 63, 'RHB',
      [94, 95, 93, 92, 95, 90], [20, 22, 20, 18, 20, 18], 'swing',
      ['2021 World Cup century form', 'Devastating ramp & straight power'], ['Early swinging full ball'],
      ['#E5B89B', '#4B3522', 'stubble', 'short', true],
    ),
    makePlayer(
      'eng_jason_roy', 'Jason Roy', 'Roy', 'BAT', 20, 'RHB',
      [87, 92, 85, 83, 90, 81], [22, 24, 22, 20, 20, 20], 'swing',
      ['Ferocious powerplay drives', 'Dominates hard lengths'], ['Spin turning away early'],
      ['#E5B89B', '#4B3522', 'full', 'short', false],
    ),
    makePlayer(
      'eng_dawid_malan', 'Dawid Malan', 'Malan', 'BAT', 29, 'LHB',
      [90, 86, 92, 93, 91, 85], [27, 28, 28, 26, 26, 30], 'leg_spin',
      ['2021 #1 T20I anchor pacing', 'Pierces off-side gaps'], ['Slow starts on dusty tracks'],
      ['#ECC4A8', '#7B5B38', 'stubble', 'wavy', false],
    ),
    makePlayer(
      'eng_jonny_bairstow', 'Jonny Bairstow', 'Bairstow', 'BAT', 51, 'RHB',
      [88, 92, 87, 84, 91, 83], [19, 22, 20, 18, 18, 18], 'swing',
      ['Brutal pull & leg-side power', 'Attacks express pace cleanly'], ['Inswinging gap between bat and pad'],
      ['#ECC4A8', '#7B5B38', 'full', 'short', false],
    ),
    makePlayer(
      'eng_eoin_morgan', 'Eoin Morgan', 'Morgan', 'BAT', 16, 'LHB',
      [83, 85, 83, 84, 81, 86], [20, 20, 22, 20, 20, 20], 'off_spin',
      ['Tactical chase composure', 'Crisp reverse & slog sweep'], ['Express short ball into ribs'],
      ['#E5B89B', '#261B14', 'stubble', 'short', false],
    ),
    makePlayer(
      'eng_liam_livingstone', 'Liam Livingstone', 'Livingstone', 'AR', 23, 'RHB',
      [85, 95, 81, 79, 86, 84], [75, 42, 74, 84, 74, 81], 'leg_spin',
      ['Monster stadium-clearing sixes', 'Dual leg-spin & off-spin mix'], ['High-risk shot selection'],
      ['#ECC4A8', '#7B5B38', 'stubble', 'wavy', true],
    ),
    makePlayer(
      'eng_moeen_ali', 'Moeen Ali', 'Moeen', 'AR', 18, 'LHB',
      [81, 86, 82, 79, 78, 86], [83, 38, 86, 82, 81, 86], 'off_spin',
      ['Frugal powerplay off-spin', 'Effortless straight loft'], ['Steep express bouncers'],
      ['#C48A5A', '#1C1613', 'full', 'cropped', false],
    ),
    makePlayer(
      'eng_chris_woakes', 'Chris Woakes', 'Woakes', 'AR', 19, 'RHB',
      [72, 70, 75, 74, 74, 68], [86, 84, 91, 83, 83, 24], 'swing',
      ['Textbook powerplay outswing', 'Calm lower-order batting'], ['Flat tracks after new ball softens'],
      ['#E5B89B', '#4B3522', 'stubble', 'short', false],
    ),
    makePlayer(
      'eng_chris_jordan', 'Chris Jordan', 'Jordan', 'BWL', 34, 'RHB',
      [42, 48, 38, 36, 44, 36], [85, 86, 81, 89, 84, 24], 'express',
      ['Wide death-overs yorkers', 'Athletic boundary fielding'], ['Occasional full toss under pressure'],
      ['#8D5524', '#1C1613', 'goatee', 'fade', true],
    ),
    makePlayer(
      'eng_adil_rashid', 'Adil Rashid', 'A. Rashid', 'BWL', 95, 'RHB',
      [39, 34, 42, 44, 38, 42], [91, 38, 89, 95, 87, 94], 'leg_spin',
      ['Unreadable wrong-un', 'Courageous flight to set batters'], ['Flat boundaries when too full'],
      ['#C48A5A', '#1C1613', 'full', 'cropped', false],
    ),
    makePlayer(
      'eng_mark_wood', 'Mark Wood', 'Wood', 'BWL', 33, 'RHB',
      [30, 34, 28, 26, 32, 25], [89, 96, 83, 82, 86, 22], 'express',
      ['Sustained 152kph thunderbolts', 'Skiddy chest-high bouncers'], ['Fine-leg edges on pace'],
      ['#E5B89B', '#4B3522', 'stubble', 'athletic', false],
    ),
    makePlayer(
      'eng_sam_billings', 'Sam Billings', 'Billings', 'WK', 7, 'RHB',
      [82, 82, 83, 84, 81, 84], [18, 20, 18, 18, 18, 18], 'swing',
      ['Deft late-overs ramps', 'Quick running between wickets'], ['Heavy seam bounce early'],
      ['#ECC4A8', '#4B3522', 'stubble', 'short', false],
    ),
    makePlayer(
      'eng_david_willey', 'David Willey', 'Willey', 'AR', 15, 'LHB',
      [73, 78, 72, 70, 74, 69], [82, 82, 84, 81, 78, 24], 'swing',
      ['Sharp left-arm powerplay swing', 'Pinch-hitting straight drives'], ['Death-overs flat-track hitting'],
      ['#D9A584', '#4B3522', 'full', 'short', false],
    ),
    makePlayer(
      'eng_tom_curran', 'Tom Curran', 'T. Curran', 'BWL', 59, 'RHB',
      [45, 48, 44, 42, 46, 40], [82, 80, 79, 88, 79, 26], 'swing',
      ['Disguised back-of-hand slower ball', 'Handy lower-order strikes'], ['Can get lined up on flat highways'],
      ['#ECC4A8', '#7B5B38', 'stubble', 'wavy', false],
    ),
    makePlayer(
      'eng_tymal_mills', 'Tymal Mills', 'Mills', 'BWL', 72, 'LHB',
      [23, 26, 22, 20, 24, 20], [85, 93, 79, 89, 85, 22], 'express',
      ['Express left-arm pace bursts', 'Sharp 110kph dipping slower ball'], ['Erratic radar when searching'],
      ['#8D5524', '#1C1613', 'stubble', 'buzz', false],
    ),
  ]),

  rsa: Object.freeze([
    makePlayer(
      'rsa_quinton_de_kock', 'Quinton de Kock', 'de Kock', 'WK', 12, 'LHB',
      [91, 90, 92, 90, 93, 86], [20, 22, 20, 18, 20, 18], 'swing',
      ['Effortless pickup pull shots', 'Fast powerplay scoring tempo'], ['Off-spin spinning away'],
      ['#D9A889', '#6D5033', 'none', 'short', true],
    ),
    makePlayer(
      'rsa_reeza_hendricks', 'Reeza Hendricks', 'Hendricks', 'BAT', 17, 'RHB',
      [85, 81, 88, 88, 86, 84], [24, 26, 26, 22, 22, 26], 'off_spin',
      ['Classic balanced cover drive', 'Reliable powerplay tempo'], ['Accelerating past 160 SR'],
      ['#9E663D', '#171311', 'stubble', 'fade', false],
    ),
    makePlayer(
      'rsa_rassie_van_der_dussen', 'Rassie van der Dussen', 'Rassie', 'BAT', 72, 'RHB',
      [89, 84, 91, 93, 88, 90], [23, 24, 24, 22, 22, 24], 'leg_spin',
      ['Clinical strike rotation', 'Clean reverse sweep vs spin'], ['High-pace early movement'],
      ['#D9A889', '#4A3623', 'stubble', 'short', false],
    ),
    makePlayer(
      'rsa_aiden_markram', 'Aiden Markram', 'Markram', 'AR', 4, 'RHB',
      [86, 86, 89, 88, 87, 86], [73, 38, 78, 72, 73, 76], 'off_spin',
      ['Fluent classical strokeplay', 'Tight powerplay off-breaks'], ['Wide cutters at the death'],
      ['#D9A889', '#4A3623', 'stubble', 'short', true],
    ),
    makePlayer(
      'rsa_temba_bavuma', 'Temba Bavuma', 'Bavuma', 'BAT', 11, 'RHB',
      [82, 76, 85, 87, 83, 82], [21, 24, 22, 20, 20, 20], 'swing',
      ['Nimble gap-finding footwork', 'Calm captaincy under pressure'], ['Clearing long straight boundaries'],
      ['#5F3822', '#171311', 'full', 'buzz', false],
    ),
    makePlayer(
      'rsa_david_miller', 'David Miller', 'Miller', 'BAT', 10, 'LHB',
      [89, 94, 87, 85, 91, 84], [22, 24, 22, 20, 20, 22], 'off_spin',
      ['Lethal death-overs finisher', 'Clean arc over midwicket'], ['Sharp wrist-spin away early'],
      ['#D9A889', '#4A3623', 'stubble', 'short', true],
    ),
    makePlayer(
      'rsa_dwaine_pretorius', 'Dwaine Pretorius', 'Pretorius', 'AR', 29, 'RHB',
      [72, 77, 71, 69, 73, 68], [84, 81, 86, 89, 85, 26], 'swing',
      ['Pinpoint death slower balls', 'Pinch-hitting lower-order runs'], ['Express pace bouncers'],
      ['#D9A889', '#4A3623', 'full', 'short', false],
    ),
    makePlayer(
      'rsa_kagiso_rabada', 'Kagiso Rabada', 'Rabada', 'BWL', 25, 'RHB',
      [38, 42, 36, 35, 40, 34], [92, 94, 89, 88, 88, 24], 'express',
      ['Ferocious pace & steep bounce', 'Wicket-taking hard lengths'], ['Over-pitching in powerplay'],
      ['#7A4A2A', '#171311', 'goatee', 'cropped', false],
    ),
    makePlayer(
      'rsa_keshav_maharaj', 'Keshav Maharaj', 'Maharaj', 'BWL', 16, 'RHB',
      [41, 40, 43, 42, 40, 42], [86, 38, 91, 83, 83, 89], 'off_spin',
      ['Accurate left-arm orthodox', 'Brave flight in powerplay'], ['Power hitters down the ground'],
      ['#C68B59', '#211A16', 'stubble', 'short', false],
    ),
    makePlayer(
      'rsa_anrich_nortje', 'Anrich Nortje', 'Nortje', 'BWL', 20, 'RHB',
      [25, 28, 24, 22, 26, 22], [93, 97, 89, 86, 92, 22], 'express',
      ['155kph express thunderbolts', 'Elite flat-track hostility'], ['Tail-end bat speed'],
      ['#D9A889', '#4A3623', 'mustache', 'short', false],
    ),
    makePlayer(
      'rsa_tabraiz_shamsi', 'Tabraiz Shamsi', 'Shamsi', 'BWL', 26, 'RHB',
      [24, 22, 25, 24, 22, 26], [92, 36, 88, 95, 86, 96], 'leg_spin',
      ['2021 #1 T20I wrist-spinner', 'Huge left-arm chinaman turn'], ['Dew-soaked gripping conditions'],
      ['#9E663D', '#171311', 'full', 'fade', true],
    ),
    makePlayer(
      'rsa_heinrich_klaasen', 'Heinrich Klaasen', 'Klaasen', 'WK', 45, 'RHB',
      [87, 93, 86, 83, 85, 92], [18, 20, 18, 18, 18, 18], 'swing',
      ['Brutal middle-overs spin assault', 'Lightning bat speed'], ['Early outswing in powerplay'],
      ['#D9A889', '#6D5033', 'full', 'short', false],
    ),
    makePlayer(
      'rsa_wiaan_mulder', 'Wiaan Mulder', 'Mulder', 'AR', 24, 'RHB',
      [74, 73, 76, 75, 75, 72], [78, 81, 82, 76, 76, 24], 'swing',
      ['Disciplined seam movement', 'Composed middle-order bat'], ['Death-overs strike rate'],
      ['#D9A889', '#4A3623', 'stubble', 'short', false],
    ),
    makePlayer(
      'rsa_lungi_ngidi', 'Lungi Ngidi', 'Ngidi', 'BWL', 22, 'RHB',
      [26, 30, 24, 24, 26, 22], [86, 87, 82, 90, 84, 24], 'swing',
      ['Deceptive dipping off-cutters', 'Heavy seam bounce'], ['Straying onto pads'],
      ['#5F3822', '#171311', 'stubble', 'buzz', false],
    ),
    makePlayer(
      'rsa_bjorn_fortuin', 'Bjorn Fortuin', 'Fortuin', 'BWL', 77, 'RHB',
      [34, 34, 36, 34, 32, 36], [82, 38, 86, 79, 80, 84], 'off_spin',
      ['Frugal powerplay left-arm spin', 'Skiddy arm-ball control'], ['Slog sweeps on small grounds'],
      ['#9E663D', '#211A16', 'stubble', 'fade', false],
    ),
  ]),

  nzl: Object.freeze([
    makePlayer(
      'nzl_martin_guptill', 'Martin Guptill', 'Guptill', 'BAT', 31, 'RHB',
      [88, 93, 87, 84, 90, 82], [24, 26, 26, 22, 22, 26], 'off_spin',
      ['Towering straight sixes', 'Explosive powerplay driving'], ['Sharp incoming left-arm swing'],
      ['#E4B79A', '#5C422A', 'stubble', 'short', true],
    ),
    makePlayer(
      'nzl_daryl_mitchell', 'Daryl Mitchell', 'D. Mitchell', 'AR', 75, 'RHB',
      [84, 87, 83, 82, 85, 82], [72, 78, 74, 73, 72, 26], 'swing',
      ['2021 Semi-Final match-winner', 'Fearless straight hitting'], ['Express pace outside off'],
      ['#E4B79A', '#3D2B1D', 'full', 'short', false],
    ),
    makePlayer(
      'nzl_kane_williamson', 'Kane Williamson', 'Williamson', 'BAT', 22, 'RHB',
      [93, 82, 96, 97, 92, 93], [32, 30, 36, 34, 32, 38], 'off_spin',
      ['2021 Final 85(48) masterclass', 'Silken late cuts & calm timing'], ['Raw standing six power'],
      ['#E4B79A', '#3D2B1D', 'full', 'short', false],
    ),
    makePlayer(
      'nzl_devon_conway', 'Devon Conway', 'Conway', 'WK', 88, 'LHB',
      [89, 84, 92, 92, 89, 89], [20, 22, 20, 18, 20, 18], 'swing',
      ['Serene off-side placement', 'Crisp left-hand sweeps'], ['Short-ball rush early'],
      ['#EBC1A5', '#5C422A', 'stubble', 'wavy', false],
    ),
    makePlayer(
      'nzl_glenn_phillips', 'Glenn Phillips', 'Phillips', 'BAT', 23, 'RHB',
      [85, 91, 83, 81, 86, 83], [36, 36, 38, 36, 34, 40], 'off_spin',
      ['Explosive leg-side power', 'Electric outfield athleticism'], ['Quality leg-spin googly'],
      ['#E4B79A', '#755739', 'stubble', 'short', true],
    ),
    makePlayer(
      'nzl_jimmy_neesham', 'Jimmy Neesham', 'Neesham', 'AR', 50, 'LHB',
      [80, 89, 77, 75, 82, 75], [76, 82, 74, 77, 74, 24], 'swing',
      ['Clutch semi-final finishing sixes', 'Heavy seam bouncers'], ['Tight yorkers at death'],
      ['#E4B79A', '#3D2B1D', 'full', 'wavy', false],
    ),
    makePlayer(
      'nzl_mitchell_santner', 'Mitchell Santner', 'Santner', 'AR', 74, 'LHB',
      [73, 74, 75, 74, 72, 74], [86, 40, 92, 85, 86, 88], 'off_spin',
      ['Metronomic left-arm flight', 'High flat-track economy'], ['Express short deliveries'],
      ['#EBC1A5', '#5C422A', 'none', 'short', true],
    ),
    makePlayer(
      'nzl_adam_milne', 'Adam Milne', 'Milne', 'BWL', 20, 'RHB',
      [30, 34, 28, 26, 32, 26], [85, 93, 82, 80, 84, 22], 'express',
      ['149kph skiddy express pace', 'Sharp powerplay bounce'], ['Flat-deck slower-ball variety'],
      ['#D7A37E', '#3D2B1D', 'stubble', 'athletic', false],
    ),
    makePlayer(
      'nzl_tim_southee', 'Tim Southee', 'Southee', 'BWL', 38, 'RHB',
      [40, 48, 36, 34, 42, 34], [89, 82, 91, 90, 84, 24], 'swing',
      ['Classic late outswing', 'Smart cross-seam slower balls'], ['Flat pitches with zero swing'],
      ['#E4B79A', '#3D2B1D', 'stubble', 'short', false],
    ),
    makePlayer(
      'nzl_ish_sodhi', 'Ish Sodhi', 'Sodhi', 'BWL', 61, 'RHB',
      [31, 32, 30, 29, 30, 32], [87, 40, 82, 91, 80, 91], 'leg_spin',
      ['High-release bounce & turn', 'Big-turning wrong-un'], ['Occasional short drag-down'],
      ['#C99268', '#221A14', 'full', 'fade', false],
    ),
    makePlayer(
      'nzl_trent_boult', 'Trent Boult', 'Boult', 'BWL', 18, 'RHB',
      [29, 34, 27, 26, 30, 24], [93, 88, 93, 90, 90, 24], 'swing',
      ['Lethal left-arm powerplay swing', 'Pinpoint death yorkers'], ['Tail-end spin defense'],
      ['#E4B79A', '#5C422A', 'stubble', 'athletic', false],
    ),
    makePlayer(
      'nzl_tim_seifert', 'Tim Seifert', 'Seifert', 'WK', 43, 'RHB',
      [81, 84, 80, 79, 82, 78], [18, 20, 18, 18, 18, 18], 'swing',
      ['Inventive lap scoops', 'Fast powerplay starts'], ['Early seam movement'],
      ['#EBC1A5', '#5C422A', 'stubble', 'short', false],
    ),
    makePlayer(
      'nzl_mark_chapman', 'Mark Chapman', 'Chapman', 'BAT', 80, 'LHB',
      [82, 83, 83, 82, 81, 84], [26, 28, 26, 24, 24, 28], 'off_spin',
      ['Crisp left-hand lofted drives', 'Strong middle-overs spin play'], ['Express short ball'],
      ['#C99268', '#221A14', 'stubble', 'short', false],
    ),
    makePlayer(
      'nzl_todd_astle', 'Todd Astle', 'Astle', 'BWL', 65, 'RHB',
      [38, 36, 40, 39, 38, 40], [80, 38, 80, 83, 74, 84], 'leg_spin',
      ['Flighted attacking leg-spin', 'Handy lower-order grit'], ['Flat boundaries under dew'],
      ['#E4B79A', '#755739', 'stubble', 'short', false],
    ),
    makePlayer(
      'nzl_kyle_jamieson', 'Kyle Jamieson', 'Jamieson', 'BWL', 12, 'RHB',
      [44, 48, 42, 40, 46, 38], [86, 85, 86, 82, 79, 24], 'swing',
      ['Towering steep seam bounce', 'Natural away movement'], ['Death-overs yorker accuracy'],
      ['#EBC1A5', '#5C422A', 'stubble', 'wavy', false],
    ),
  ]),

  pak: Object.freeze([
    makePlayer(
      'pak_babar_azam', 'Babar Azam', 'Babar', 'BAT', 56, 'RHB',
      [94, 84, 97, 96, 94, 92], [22, 24, 24, 20, 22, 22], 'off_spin',
      ['2021 World Cup leading scorer', 'Textbook cover drive & timing'], ['Ultra-fast death power hitting'],
      ['#C98E5B', '#161210', 'full', 'fade', true],
    ),
    makePlayer(
      'pak_mohammad_rizwan', 'Mohammad Rizwan', 'Rizwan', 'WK', 16, 'RHB',
      [92, 85, 93, 93, 92, 90], [20, 22, 20, 18, 20, 18], 'swing',
      ['Relentless chase consistency', 'Whipped leg-side placement'], ['Wide off-side slower balls'],
      ['#D6A172', '#1C1613', 'full', 'cropped', false],
    ),
    makePlayer(
      'pak_fakhar_zaman', 'Fakhar Zaman', 'Fakhar', 'BAT', 39, 'LHB',
      [87, 92, 85, 82, 88, 86], [24, 26, 24, 22, 22, 26], 'off_spin',
      ['Big-match fearless sixes', 'Destroys middle-overs spin'], ['Early outside-off corridor'],
      ['#C98E5B', '#161210', 'stubble', 'short', false],
    ),
    makePlayer(
      'pak_mohammad_hafeez', 'Mohammad Hafeez', 'Hafeez', 'AR', 8, 'RHB',
      [81, 82, 84, 84, 80, 85], [76, 36, 84, 76, 78, 80], 'off_spin',
      ['Veteran match-up off-spin', 'Clean straight driving'], ['Express pace at the throat'],
      ['#C28652', '#1C1613', 'stubble', 'short', false],
    ),
    makePlayer(
      'pak_shoaib_malik', 'Shoaib Malik', 'Malik', 'AR', 18, 'RHB',
      [83, 83, 86, 87, 81, 90], [72, 36, 78, 72, 74, 76], 'off_spin',
      ['Elite spin footwork & sweep', 'Ice-cool chase finisher'], ['Steep 148kph bouncers'],
      ['#D6A172', '#231C18', 'stubble', 'short', true],
    ),
    makePlayer(
      'pak_asif_ali', 'Asif Ali', 'Asif Ali', 'BAT', 45, 'RHB',
      [82, 94, 78, 75, 85, 79], [20, 24, 20, 18, 20, 18], 'swing',
      ['Explosive 2021 death-over sixes', 'Pure standing bat speed'], ['Spin turning away early'],
      ['#B87B49', '#161210', 'full', 'fade', false],
    ),
    makePlayer(
      'pak_shadab_khan', 'Shadab Khan', 'Shadab', 'AR', 7, 'RHB',
      [77, 80, 76, 75, 77, 78], [86, 42, 85, 91, 84, 91], 'leg_spin',
      ['Dynamic wicket-taking googly', 'Crisp counterattacking bat'], ['Occasionally drags short'],
      ['#D6A172', '#231C18', 'full', 'fade', true],
    ),
    makePlayer(
      'pak_imad_wasim', 'Imad Wasim', 'Imad', 'AR', 9, 'LHB',
      [75, 76, 76, 75, 74, 75], [84, 42, 91, 80, 85, 83], 'off_spin',
      ['Pinpoint powerplay arm-ball', 'Frugal flat-track economy'], ['High bouncing decks'],
      ['#C98E5B', '#1C1613', 'full', 'short', false],
    ),
    makePlayer(
      'pak_hasan_ali', 'Hasan Ali', 'Hasan Ali', 'BWL', 32, 'RHB',
      [38, 44, 36, 34, 40, 34], [85, 85, 81, 87, 80, 24], 'swing',
      ['Reverse-swinging yorkers', 'Heavy cross-seam cutters'], ['Can leak boundaries in powerplay'],
      ['#B87B49', '#161210', 'full', 'fade', false],
    ),
    makePlayer(
      'pak_haris_rauf', 'Haris Rauf', 'Rauf', 'BWL', 97, 'RHB',
      [25, 28, 24, 22, 26, 22], [89, 95, 84, 86, 88, 22], 'express',
      ['150kph skiddy death yorkers', 'Fearless flat-track pace'], ['Lower-order batting defense'],
      ['#C28652', '#161210', 'full', 'athletic', false],
    ),
    makePlayer(
      'pak_shaheen_afridi', 'Shaheen Afridi', 'Shaheen', 'BWL', 10, 'LHB',
      [33, 40, 30, 28, 34, 28], [94, 94, 92, 91, 91, 24], 'express',
      ['Lethal new-ball left-arm inswing', 'Express full yorker strikes'], ['Over-attacking at the death'],
      ['#D6A172', '#231C18', 'full', 'athletic', false],
    ),
    makePlayer(
      'pak_sarfaraz_ahmed', 'Sarfaraz Ahmed', 'Sarfaraz', 'WK', 54, 'RHB',
      [81, 75, 83, 85, 79, 86], [19, 20, 19, 18, 18, 18], 'off_spin',
      ['Busy sweep-shot accumulation', 'Sharp glovework vs spin'], ['Express steep bounce'],
      ['#C98E5B', '#161210', 'stubble', 'short', false],
    ),
    makePlayer(
      'pak_haider_ali', 'Haider Ali', 'Haider', 'BAT', 46, 'RHB',
      [81, 86, 81, 78, 83, 79], [20, 22, 20, 18, 18, 20], 'swing',
      ['Bold front-foot straight sixes', 'Fast hand-eye coordination'], ['Inconsistent shot discipline'],
      ['#C28652', '#161210', 'stubble', 'fade', false],
    ),
    makePlayer(
      'pak_mohammad_nawaz', 'Mohammad Nawaz', 'Nawaz', 'AR', 21, 'LHB',
      [74, 78, 74, 72, 74, 74], [83, 40, 86, 82, 81, 86], 'off_spin',
      ['Economical left-arm spin', 'Clean lower-order hitting'], ['Express pace short ball'],
      ['#C98E5B', '#1C1613', 'full', 'short', false],
    ),
    makePlayer(
      'pak_mohammad_wasim_jr', 'Mohammad Wasim Jr', 'Wasim Jr', 'BWL', 74, 'RHB',
      [34, 38, 32, 30, 36, 30], [83, 88, 80, 85, 82, 24], 'express',
      ['Skiddy reverse-swinging yorkers', 'Quick arm speed'], ['New-ball control variance'],
      ['#B87B49', '#161210', 'stubble', 'wavy', false],
    ),
  ]),

  win: Object.freeze([
    makePlayer(
      'win_evin_lewis', 'Evin Lewis', 'E. Lewis', 'BAT', 17, 'LHB',
      [87, 94, 85, 81, 89, 83], [21, 24, 20, 18, 20, 18], 'swing',
      ['Ferocious powerplay sixes', 'Effortless loft over mid-off'], ['Dot-ball pressure vs spin'],
      ['#6B3E26', '#141110', 'stubble', 'fade', false],
    ),
    makePlayer(
      'win_lendl_simmons', 'Lendl Simmons', 'Simmons', 'BAT', 54, 'RHB',
      [82, 85, 82, 81, 84, 79], [28, 32, 28, 26, 26, 24], 'swing',
      ['Strong straight-bat hitting', 'Experienced chase tempo'], ['Slow starters on gripping tracks'],
      ['#7F4D30', '#1C1714', 'goatee', 'cropped', false],
    ),
    makePlayer(
      'win_chris_gayle', 'Chris Gayle', 'Gayle', 'BAT', 45, 'LHB',
      [86, 97, 84, 79, 88, 83], [38, 34, 40, 36, 36, 42], 'off_spin',
      ['Universe Boss standing six power', 'Intimidating powerplay presence'], ['Quick singles & spin drift'],
      ['#6B3E26', '#141110', 'full', 'fade', true],
    ),
    makePlayer(
      'win_shimron_hetmyer', 'Shimron Hetmyer', 'Hetmyer', 'BAT', 2, 'LHB',
      [86, 91, 85, 82, 85, 88], [20, 22, 20, 18, 18, 20], 'swing',
      ['Explosive leg-side pull vs spin', 'High-gear middle-overs scoring'], ['Wide swinging channel early'],
      ['#7F4D30', '#141110', 'stubble', 'fade', false],
    ),
    makePlayer(
      'win_nicholas_pooran', 'Nicholas Pooran', 'Pooran', 'WK', 29, 'LHB',
      [89, 93, 89, 86, 89, 89], [19, 20, 19, 18, 18, 18], 'swing',
      ['Electric left-hand bat speed', 'Effortless inside-out sixes'], ['High-risk early strokes'],
      ['#925B3A', '#1C1714', 'goatee', 'fade', true],
    ),
    makePlayer(
      'win_kieron_pollard', 'Kieron Pollard', 'Pollard', 'AR', 55, 'RHB',
      [84, 95, 80, 77, 85, 84], [74, 76, 76, 83, 77, 28], 'swing',
      ['Towering death-overs brute power', 'Clever wide slower cutters'], ['Express seam movement early'],
      ['#58311D', '#100E0D', 'stubble', 'buzz', true],
    ),
    makePlayer(
      'win_andre_russell', 'Andre Russell', 'Russell', 'AR', 12, 'RHB',
      [85, 96, 81, 76, 87, 82], [82, 90, 77, 84, 81, 24], 'express',
      ['Unmatched raw ball-striking', '145kph heavy seam bursts'], ['Wide yorker discipline'],
      ['#734429', '#141110', 'full', 'fade', true],
    ),
    makePlayer(
      'win_dwayne_bravo', 'Dwayne Bravo', 'Bravo', 'AR', 47, 'RHB',
      [71, 75, 70, 69, 72, 68], [85, 78, 86, 95, 88, 30], 'swing',
      ['Master of dipping slower balls', 'Elite flat-track death craft'], ['Express pace bouncers'],
      ['#7F4D30', '#1C1714', 'goatee', 'cropped', true],
    ),
    makePlayer(
      'win_hayden_walsh_jr', 'Hayden Walsh Jr', 'Walsh Jr', 'BWL', 86, 'RHB',
      [30, 32, 30, 28, 28, 32], [83, 38, 79, 88, 76, 88], 'leg_spin',
      ['Sharp wrist-spin turn', 'Deceptive middle-overs wrong-un'], ['Short balls on batting decks'],
      ['#734429', '#141110', 'stubble', 'cropped', false],
    ),
    makePlayer(
      'win_akeal_hosein', 'Akeal Hosein', 'Hosein', 'BWL', 7, 'LHB',
      [39, 40, 39, 38, 38, 40], [87, 42, 91, 86, 87, 88], 'off_spin',
      ['Pinpoint powerplay arm-ball', 'High flat-track economy'], ['Sweeps when pitching too full'],
      ['#7F4D30', '#141110', 'full', 'fade', false],
    ),
    makePlayer(
      'win_ravi_rampaul', 'Ravi Rampaul', 'Rampaul', 'BWL', 14, 'RHB',
      [27, 30, 26, 24, 28, 24], [83, 82, 84, 84, 79, 24], 'swing',
      ['Experienced heavy seam cutters', 'Smart powerplay angle'], ['Express pace drop-off'],
      ['#925B3A', '#1C1714', 'stubble', 'cropped', false],
    ),
    makePlayer(
      'win_andre_fletcher', 'Andre Fletcher', 'Fletcher', 'WK', 72, 'RHB',
      [81, 86, 79, 77, 82, 78], [18, 20, 18, 18, 18, 18], 'swing',
      ['Aggressive front-foot slog', 'Fearless powerplay intent'], ['Off-side seam consistency'],
      ['#6B3E26', '#100E0D', 'stubble', 'buzz', false],
    ),
    makePlayer(
      'win_roston_chase', 'Roston Chase', 'Chase', 'AR', 10, 'RHB',
      [76, 74, 79, 80, 75, 79], [79, 36, 85, 76, 78, 82], 'off_spin',
      ['Tall steep-bounce off-spin', 'Calm anchor accumulation'], ['Death-overs strike acceleration'],
      ['#58311D', '#100E0D', 'stubble', 'buzz', false],
    ),
    makePlayer(
      'win_jason_holder', 'Jason Holder', 'Holder', 'AR', 98, 'RHB',
      [75, 81, 74, 72, 77, 71], [85, 83, 87, 85, 83, 24], 'swing',
      ['Towering steep seam bounce', 'Clutch late-order sixes'], ['Full straight yorkers'],
      ['#6B3E26', '#141110', 'stubble', 'cropped', false],
    ),
    makePlayer(
      'win_oshane_thomas', 'Oshane Thomas', 'O. Thomas', 'BWL', 42, 'RHB',
      [23, 28, 21, 20, 24, 20], [83, 94, 74, 79, 76, 20], 'express',
      ['Raw 150kph express pace', 'Intimidating steep bouncers'], ['Line control on flat tracks'],
      ['#58311D', '#100E0D', 'stubble', 'fade', false],
    ),
  ]),

  srl: Object.freeze([
    makePlayer(
      'srl_pathum_nissanka', 'Pathum Nissanka', 'Nissanka', 'BAT', 18, 'RHB',
      [87, 81, 90, 90, 88, 86], [20, 22, 20, 18, 20, 18], 'swing',
      ['2021 breakout opener composure', 'Crisp back-foot punch & timing'], ['Raw standing death power'],
      ['#9E6338', '#171311', 'stubble', 'short', false],
    ),
    makePlayer(
      'srl_kusal_perera', 'Kusal Perera', 'K. Perera', 'WK', 55, 'LHB',
      [85, 89, 84, 81, 86, 84], [19, 20, 19, 18, 18, 18], 'swing',
      ['Fearless powerplay slash', 'Strong pull & square cut'], ['Edge risk outside off'],
      ['#8C542D', '#13100F', 'stubble', 'cropped', false],
    ),
    makePlayer(
      'srl_charith_asalanka', 'Charith Asalanka', 'Asalanka', 'BAT', 72, 'LHB',
      [88, 86, 90, 89, 86, 91], [32, 30, 34, 30, 30, 36], 'off_spin',
      ['2021 breakout star strokes', 'Effortless sweeps against spin'], ['Steep express bouncers'],
      ['#B07446', '#211A16', 'stubble', 'fade', true],
    ),
    makePlayer(
      'srl_avishka_fernando', 'Avishka Fernando', 'Avishka', 'BAT', 28, 'RHB',
      [83, 85, 84, 82, 85, 80], [21, 24, 21, 18, 20, 18], 'swing',
      ['Stylish front-foot pace drives', 'Crisp pick-up flicks'], ['Wrist-spin turning away'],
      ['#9E6338', '#171311', 'full', 'fade', false],
    ),
    makePlayer(
      'srl_bhanuka_rajapaksa', 'Bhanuka Rajapaksa', 'Rajapaksa', 'BAT', 54, 'LHB',
      [84, 91, 82, 79, 85, 84], [22, 24, 22, 20, 20, 20], 'swing',
      ['Clean middle-overs six power', 'Fearless counterattacking intent'], ['Short-ball trap at deep midwicket'],
      ['#A56A3E', '#211A16', 'full', 'short', true],
    ),
    makePlayer(
      'srl_dasun_shanaka', 'Dasun Shanaka', 'Shanaka', 'AR', 7, 'RHB',
      [80, 87, 79, 77, 82, 76], [73, 78, 76, 78, 74, 26], 'swing',
      ['Calm death-overs finishing power', 'Smart seam cutters'], ['Early turning leg-spin'],
      ['#9E6338', '#171311', 'full', 'short', false],
    ),
    makePlayer(
      'srl_wanindu_hasaranga', 'Wanindu Hasaranga', 'Hasaranga', 'AR', 49, 'RHB',
      [74, 78, 74, 72, 73, 76], [86, 44, 90, 95, 89, 96], 'leg_spin',
      ['2021 leading wicket-taker & hat-trick', 'Unplayable googly & flat-track bite'], ['Express bouncers early'],
      ['#8C542D', '#171311', 'full', 'fade', true],
    ),
    makePlayer(
      'srl_chamika_karunaratne', 'Chamika Karunaratne', 'Karunaratne', 'AR', 29, 'RHB',
      [70, 74, 69, 68, 72, 66], [80, 83, 79, 82, 78, 24], 'swing',
      ['Energetic hard-length seam', 'Scrappy lower-order runs'], ['Flat tracks when missing cutters'],
      ['#B07446', '#211A16', 'stubble', 'athletic', false],
    ),
    makePlayer(
      'srl_dushmantha_chameera', 'Dushmantha Chameera', 'Chameera', 'BWL', 5, 'RHB',
      [28, 32, 26, 25, 29, 24], [88, 93, 85, 86, 86, 22], 'express',
      ['148kph express pace & late swing', 'Sharp powerplay breakthroughs'], ['Straying full onto pads'],
      ['#9E6338', '#13100F', 'stubble', 'athletic', false],
    ),
    makePlayer(
      'srl_maheesh_theekshana', 'Maheesh Theekshana', 'Theekshana', 'BWL', 61, 'RHB',
      [27, 26, 28, 27, 26, 28], [89, 46, 90, 93, 88, 92], 'off_spin',
      ['Mystery carrom-ball powerplay specialist', 'Tight flat-track drift'], ['Tail-end pace batting'],
      ['#7A4726', '#13100F', 'stubble', 'cropped', false],
    ),
    makePlayer(
      'srl_lahiru_kumara', 'Lahiru Kumara', 'L. Kumara', 'BWL', 8, 'RHB',
      [24, 28, 22, 20, 25, 20], [84, 94, 77, 79, 78, 20], 'express',
      ['Skiddy 149kph express pace', 'Steep aggressive bouncers'], ['Economy on flat highways'],
      ['#8C542D', '#13100F', 'mustache', 'short', false],
    ),
    makePlayer(
      'srl_dinesh_chandimal', 'Dinesh Chandimal', 'Chandimal', 'WK', 17, 'RHB',
      [81, 76, 84, 85, 80, 84], [18, 20, 18, 18, 18, 18], 'swing',
      ['Experienced crease anchor', 'Sharp glovework behind stumps'], ['Death-overs strike rate'],
      ['#A56A3E', '#171311', 'stubble', 'short', false],
    ),
    makePlayer(
      'srl_dhananjaya_de_silva', 'Dhananjaya de Silva', 'Dhananjaya', 'AR', 75, 'RHB',
      [78, 76, 81, 82, 78, 80], [77, 36, 82, 76, 76, 81], 'off_spin',
      ['Elegant classical drives', 'Handy powerplay off-spin'], ['Heavy short-ball barrage'],
      ['#9E6338', '#211A16', 'stubble', 'short', false],
    ),
    makePlayer(
      'srl_akila_dananjaya', 'Akila Dananjaya', 'Dananjaya', 'BWL', 4, 'RHB',
      [30, 28, 32, 30, 28, 32], [83, 40, 80, 90, 76, 89], 'off_spin',
      ['Hybrid off-break & googly', 'Attacking middle-overs turn'], ['Power hitters reading hand'],
      ['#8C542D', '#171311', 'stubble', 'short', false],
    ),
    makePlayer(
      'srl_binura_fernando', 'Binura Fernando', 'B. Fernando', 'BWL', 71, 'RHB',
      [25, 26, 24, 23, 26, 22], [82, 82, 83, 81, 77, 22], 'swing',
      ['Tall left-arm swing angle', 'Awkward powerplay bounce'], ['Death-overs express pace'],
      ['#7A4726', '#13100F', 'stubble', 'cropped', false],
    ),
  ]),
});

function normalizeTeamId(teamId = 'ind') {
  const key = String(teamId || 'ind').trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(WCL_2021_SQUADS, key) ? key : 'ind';
}

export function getTeamSquad(teamId = 'ind') {
  return WCL_2021_SQUADS[normalizeTeamId(teamId)];
}

export function getDefaultPlayingXI(teamId = 'ind') {
  return getTeamSquad(teamId).slice(0, 11);
}

export function resolvePlayingXI(teamId = 'ind', selectedIds = null) {
  const squad = getTeamSquad(teamId);
  if (!Array.isArray(selectedIds) || selectedIds.length === 0) {
    return squad.slice(0, 11);
  }

  const byId = new Map(squad.map((player) => [player.id, player]));
  const picked = [];
  const seen = new Set();

  for (const rawId of selectedIds) {
    if (picked.length >= 11) break;
    const id = typeof rawId === 'string' ? rawId.trim() : '';
    const match = byId.get(id);
    if (match && !seen.has(match.id)) {
      seen.add(match.id);
      picked.push(match);
    }
  }

  for (const fallbackPlayer of squad) {
    if (picked.length >= 11) break;
    if (!seen.has(fallbackPlayer.id)) {
      seen.add(fallbackPlayer.id);
      picked.push(fallbackPlayer);
    }
  }

  return picked;
}

export function computeTeamRatings(playingXI = []) {
  const xi = Array.isArray(playingXI) ? playingXI.filter((p) => p && p.batting && p.bowling) : [];
  if (xi.length === 0) {
    return {
      battingRating: 0,
      bowlingRating: 0,
      paceRating: 0,
      spinRating: 0,
      bowlerCount: 0,
      balanceLabel: 'Incomplete XI',
    };
  }

  const batSorted = [...xi].sort((a, b) => b.batting.overall - a.batting.overall);
  const topBatters = batSorted.slice(0, Math.min(7, batSorted.length));
  const tailBatters = batSorted.slice(topBatters.length);
  const topBatAvg = topBatters.reduce((sum, p) => sum + p.batting.overall, 0) / topBatters.length;
  const tailBatAvg = tailBatters.length > 0
    ? tailBatters.reduce((sum, p) => sum + p.batting.overall, 0) / tailBatters.length
    : topBatAvg;
  const battingRating = clamp(Math.round(topBatAvg * 0.85 + tailBatAvg * 0.15), 0, 99);

  const bowlSorted = [...xi].sort((a, b) => b.bowling.overall - a.bowling.overall);
  const topBowlers = bowlSorted.slice(0, Math.min(5, bowlSorted.length));
  const bowlingRating = clamp(
    Math.round(topBowlers.reduce((sum, p) => sum + p.bowling.overall, 0) / topBowlers.length),
    0,
    99,
  );

  const paceScores = xi
    .map((p) => {
      const isPace = p.bowling.style === 'express' || p.bowling.style === 'swing';
      return isPace
        ? p.bowling.overall * 0.55 + p.bowling.pace * 0.45
        : p.bowling.pace * 0.55;
    })
    .sort((a, b) => b - a);
  const topPace = paceScores.slice(0, Math.min(3, paceScores.length));
  const paceRating = clamp(
    Math.round(topPace.reduce((sum, val) => sum + val, 0) / topPace.length),
    0,
    99,
  );

  const spinScores = xi
    .map((p) => {
      const isSpin = p.bowling.style === 'off_spin' || p.bowling.style === 'leg_spin';
      return isSpin
        ? p.bowling.overall * 0.55 + p.bowling.spinSkill * 0.45
        : p.bowling.spinSkill * 0.55;
    })
    .sort((a, b) => b - a);
  const topSpin = spinScores.slice(0, Math.min(2, spinScores.length));
  const spinRating = clamp(
    Math.round(topSpin.reduce((sum, val) => sum + val, 0) / topSpin.length),
    0,
    99,
  );

  const bowlerCount = xi.filter(
    (p) => p.role === 'BWL' || p.role === 'AR' || p.bowling.overall >= 65,
  ).length;

  let balanceLabel = 'Balanced XI';
  if (bowlerCount < 4) {
    balanceLabel = 'Batter-Heavy (Bowling Risk)';
  } else if (bowlerCount === 4) {
    balanceLabel = '4-Bowler Gamble';
  } else if (battingRating - bowlingRating >= 12) {
    balanceLabel = 'Batting-Heavy';
  } else if (bowlingRating - battingRating >= 10) {
    balanceLabel = 'Bowling-Strong';
  }

  return {
    battingRating,
    bowlingRating,
    paceRating,
    spinRating,
    bowlerCount,
    balanceLabel,
  };
}

export function getWicketsForOvers(overs = 2) {
  const n = Number(overs);
  const safeOvers = Number.isFinite(n) && n > 0 ? n : 2;
  if (safeOvers <= 2) return 3;
  if (safeOvers <= 5) return 5;
  if (safeOvers <= 10) return 8;
  return 10;
}

export function getAllowedOversForMode(mode = 'blitz') {
  const key = String(mode || 'blitz').trim().toLowerCase();
  if (key === 'league' || key === 'world_cup') return ALLOWED_OVERS_BY_MODE.world_cup;
  if (key === 'test_series') return ALLOWED_OVERS_BY_MODE.test_series;
  return ALLOWED_OVERS_BY_MODE.blitz;
}

function formatBallsAsOvers(balls) {
  const safe = Math.max(0, Math.floor(balls));
  return `${Math.floor(safe / 6)}.${safe % 6}`;
}

function computeBallScoringIndex(batter, bowler, pitch, modeRateMult, diffMult) {
  const isSpin = bowler.bowling.style === 'off_spin' || bowler.bowling.style === 'leg_spin';
  const batterSkill = isSpin
    ? (
      0.35 * batter.batting.overall +
      0.20 * batter.batting.timing +
      0.15 * batter.batting.placement +
      0.30 * batter.batting.spinSkill
    )
    : (
      0.35 * batter.batting.overall +
      0.20 * batter.batting.power +
      0.15 * batter.batting.timing +
      0.30 * batter.batting.paceSkill
    );

  const rawBowlerSkill = isSpin
    ? (
      0.40 * bowler.bowling.overall +
      0.25 * bowler.bowling.control +
      0.15 * bowler.bowling.variation +
      0.20 * bowler.bowling.spinSkill
    )
    : (
      0.40 * bowler.bowling.overall +
      0.25 * bowler.bowling.control +
      0.15 * bowler.bowling.pace +
      0.20 * bowler.bowling.variation
    );

  const pitchBowlerFactor = isSpin
    ? pitch.spinMult
    : (0.65 * pitch.seamMult + 0.35 * pitch.bounceMult);

  const flatWeight = pitch.id === 'flat'
    ? 0.32
    : Math.max(0, (pitch.parRunRateMult - 1.0) * 0.6);

  const effectiveBowlerSkill =
    rawBowlerSkill * (1 - flatWeight) + bowler.bowling.flatTrackSkill * flatWeight;

  const flatPenaltyDampener = pitch.id === 'flat'
    ? 1 - ((bowler.bowling.flatTrackSkill - 50) / 100) * 0.24
    : 1.0;

  const skillRatio = clamp(
    (batterSkill + 18) / (effectiveBowlerSkill * (0.76 + 0.24 * pitchBowlerFactor) + 18),
    0.45,
    2.25,
  );

  return clamp(
    Math.pow(skillRatio, 0.72) * pitch.parRunRateMult * flatPenaltyDampener * modeRateMult * diffMult,
    0.42,
    2.35,
  );
}

function sampleBallOutcome(scoringIndex, u) {
  const cW = clamp(0.052 / Math.pow(scoringIndex, 1.05), 0.01, 0.15);
  const c0 = clamp(cW + 0.31 / Math.pow(scoringIndex, 0.85), cW + 0.05, 0.68);
  const c1 = clamp(c0 + 0.34 / Math.pow(scoringIndex, 0.25), c0 + 0.12, 0.86);
  const c2 = clamp(c1 + 0.105, c1 + 0.04, 0.93);
  const c3 = clamp(c2 + 0.015, c2 + 0.005, 0.95);
  const p6 = clamp(0.06 * Math.pow(scoringIndex, 1.35), 0.012, 0.34);
  const c4 = clamp(1.0 - p6, c3 + 0.02, 0.988);

  if (u < cW) return { isWicket: true, runs: 0 };
  if (u < c0) return { isWicket: false, runs: 0 };
  if (u < c1) return { isWicket: false, runs: 1 };
  if (u < c2) return { isWicket: false, runs: 2 };
  if (u < c3) return { isWicket: false, runs: 3 };
  if (u < c4) return { isWicket: false, runs: 4 };
  return { isWicket: false, runs: 6 };
}

export function simulateFirstInningsTarget({
  userXI,
  opponentXI,
  overs = 2,
  pitchId = 'balanced',
  mode = 'blitz',
  difficulty = 'medium',
  rng = Math.random,
} = {}) {
  const resolvedUserXI = Array.isArray(userXI) && userXI.length > 0
    ? userXI
    : getDefaultPlayingXI('ind');
  const resolvedOpponentXI = Array.isArray(opponentXI) && opponentXI.length > 0
    ? opponentXI
    : getDefaultPlayingXI('aus');

  const safeOvers = Math.max(1, Math.round(Number(overs) || 2));
  const maxWickets = Math.min(getWicketsForOvers(safeOvers), Math.max(1, resolvedOpponentXI.length - 1));
  const pitch = getCricketPitch(pitchId);
  const normalizedMode = String(mode || 'blitz').trim().toLowerCase();
  const modeRateMult = normalizedMode === 'test_series' ? 0.84 : 1.0;
  const normalizedDiff = String(difficulty || 'medium').trim().toLowerCase();
  const diffMult = DIFFICULTY_TARGET_MULT[normalizedDiff] || 1.0;
  const rand = typeof rng === 'function' ? rng : Math.random;

  const attackPool = [...resolvedUserXI]
    .sort((a, b) => b.bowling.overall - a.bowling.overall)
    .slice(0, Math.min(5, resolvedUserXI.length));

  const bowlerStats = attackPool.map((player) => ({
    player,
    name: player.name,
    shortName: player.shortName,
    wickets: 0,
    runs: 0,
    balls: 0,
  }));

  const batterStats = resolvedOpponentXI.map((player) => ({
    player,
    name: player.name,
    shortName: player.shortName,
    runs: 0,
    balls: 0,
    batted: false,
  }));

  let strikerIdx = 0;
  let nonStrikerIdx = resolvedOpponentXI.length > 1 ? 1 : 0;
  let nextBatterIdx = resolvedOpponentXI.length > 2 ? 2 : 0;
  batterStats[strikerIdx].batted = true;
  batterStats[nonStrikerIdx].batted = true;

  let opponentRuns = 0;
  let opponentWickets = 0;
  let ballsBowled = 0;

  for (let over = 0; over < safeOvers && opponentWickets < maxWickets; over += 1) {
    const bowlerEntry = bowlerStats[over % bowlerStats.length];
    const bowler = bowlerEntry.player;

    for (let ball = 0; ball < 6 && opponentWickets < maxWickets; ball += 1) {
      const strikerEntry = batterStats[strikerIdx];
      const scoringIndex = computeBallScoringIndex(
        strikerEntry.player,
        bowler,
        pitch,
        modeRateMult,
        diffMult,
      );
      const u = clamp(Number(rand()), 0, 0.999999);
      const outcome = sampleBallOutcome(scoringIndex, u);

      ballsBowled += 1;
      bowlerEntry.balls += 1;
      strikerEntry.balls += 1;

      if (outcome.isWicket) {
        opponentWickets += 1;
        bowlerEntry.wickets += 1;
        if (opponentWickets < maxWickets && nextBatterIdx < batterStats.length) {
          strikerIdx = nextBatterIdx;
          batterStats[strikerIdx].batted = true;
          nextBatterIdx += 1;
        }
      } else {
        opponentRuns += outcome.runs;
        bowlerEntry.runs += outcome.runs;
        strikerEntry.runs += outcome.runs;
        if (outcome.runs % 2 === 1) {
          const prev = strikerIdx;
          strikerIdx = nonStrikerIdx;
          nonStrikerIdx = prev;
        }
      }
    }

    const prev = strikerIdx;
    strikerIdx = nonStrikerIdx;
    nonStrikerIdx = prev;
  }

  const targetRuns = opponentRuns + 1;
  const oversCompleted = Math.max(1 / 6, ballsBowled / 6);
  const runRate = Number((opponentRuns / oversCompleted).toFixed(2));
  const userRatings = computeTeamRatings(resolvedUserXI);
  const oppRatings = computeTeamRatings(resolvedOpponentXI);

  const topBowlers = bowlerStats
    .filter((b) => b.balls > 0)
    .sort((a, b) => (b.wickets - a.wickets) || (a.runs - b.runs) || (b.balls - a.balls))
    .slice(0, 3)
    .map((b) => ({
      name: b.name,
      shortName: b.shortName,
      wickets: b.wickets,
      runs: b.runs,
      overs: formatBallsAsOvers(b.balls),
    }));

  const topBatters = batterStats
    .filter((b) => b.batted && b.balls > 0)
    .sort((a, b) => (b.runs - a.runs) || (a.balls - b.balls))
    .slice(0, 3)
    .map((b) => ({
      name: b.name,
      shortName: b.shortName,
      runs: b.runs,
      balls: b.balls,
    }));

  const bowlerHighlights = topBowlers
    .slice(0, 2)
    .map((b) => `${b.shortName} ${b.wickets}/${b.runs}`)
    .join(', ');

  const summaryText = `1st Inns: ${opponentRuns}/${opponentWickets} (${safeOvers} ov) · ${bowlerHighlights} on ${pitch.label} — Target ${targetRuns}`;

  return {
    targetRuns,
    opponentRuns,
    opponentWickets,
    overs: safeOvers,
    pitchId: pitch.id,
    pitchLabel: pitch.label,
    runRate,
    userBowlingRating: userRatings.bowlingRating,
    opponentBattingRating: oppRatings.battingRating,
    topBowlers,
    topBatters,
    summaryText,
  };
}
