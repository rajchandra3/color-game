export const PAD_COLORS = [
  {
    id: 0,
    name: 'Coral',
    note: 'C4',
    hex: '#E5484D',
    softBg: 'bg-[#E5484D]/15 dark:bg-[#E5484D]/20',
    activeBg: 'bg-[#E5484D]',
    border: 'border-[#E5484D]/45',
    keyHint: '1',
  },
  {
    id: 1,
    name: 'Amber',
    note: 'D4',
    hex: '#E09F3E',
    softBg: 'bg-[#E09F3E]/15 dark:bg-[#E09F3E]/20',
    activeBg: 'bg-[#E09F3E]',
    border: 'border-[#E09F3E]/45',
    keyHint: '2',
  },
  {
    id: 2,
    name: 'Sage',
    note: 'E4',
    hex: '#2F9E66',
    softBg: 'bg-[#2F9E66]/15 dark:bg-[#2F9E66]/20',
    activeBg: 'bg-[#2F9E66]',
    border: 'border-[#2F9E66]/45',
    keyHint: '3',
  },
  {
    id: 3,
    name: 'Cobalt',
    note: 'G4',
    hex: '#2563EB',
    softBg: 'bg-[#2563EB]/15 dark:bg-[#2563EB]/20',
    activeBg: 'bg-[#2563EB]',
    border: 'border-[#2563EB]/45',
    keyHint: '4',
  },
  {
    id: 4,
    name: 'Indigo',
    note: 'A4',
    hex: '#6366F1',
    softBg: 'bg-[#6366F1]/15 dark:bg-[#6366F1]/20',
    activeBg: 'bg-[#6366F1]',
    border: 'border-[#6366F1]/45',
    keyHint: '5',
  },
  {
    id: 5,
    name: 'Plum',
    note: 'C5',
    hex: '#9333EA',
    softBg: 'bg-[#9333EA]/15 dark:bg-[#9333EA]/20',
    activeBg: 'bg-[#9333EA]',
    border: 'border-[#9333EA]/45',
    keyHint: '6',
  },
  {
    id: 6,
    name: 'Teal',
    note: 'D5',
    hex: '#0D9488',
    softBg: 'bg-[#0D9488]/15 dark:bg-[#0D9488]/20',
    activeBg: 'bg-[#0D9488]',
    border: 'border-[#0D9488]/45',
    keyHint: '7',
  },
  {
    id: 7,
    name: 'Rose',
    note: 'E5',
    hex: '#E11D48',
    softBg: 'bg-[#E11D48]/15 dark:bg-[#E11D48]/20',
    activeBg: 'bg-[#E11D48]',
    border: 'border-[#E11D48]/45',
    keyHint: '8',
  },
  {
    id: 8,
    name: 'Ochre',
    note: 'G5',
    hex: '#CA8A04',
    softBg: 'bg-[#CA8A04]/15 dark:bg-[#CA8A04]/20',
    activeBg: 'bg-[#CA8A04]',
    border: 'border-[#CA8A04]/45',
    keyHint: '9',
  },
];

export const PULSE_MODES = {
  zen: {
    key: 'zen',
    label: 'Zen',
    stepIntervalMs: 580,
    glowDurationMs: 360,
    scoreMultiplier: 1,
    description: 'Relaxed studio tempo',
  },
  speed: {
    key: 'speed',
    label: 'Speed (1.5x)',
    stepIntervalMs: 340,
    glowDurationMs: 210,
    scoreMultiplier: 1.5,
    description: 'Brisk tempo · 1.5x score',
  },
};

export function createSequence(length = 1, rng = Math.random) {
  const safeLen = Math.max(0, Math.floor(Number(length) || 0));
  const seq = [];
  for (let i = 0; i < safeLen; i += 1) {
    seq.push(Math.min(PAD_COLORS.length - 1, Math.floor(rng() * PAD_COLORS.length)));
  }
  return seq;
}

export function extendSequence(seq = [], rng = Math.random) {
  const base = Array.isArray(seq) ? [...seq] : [];
  const nextPad = Math.min(PAD_COLORS.length - 1, Math.floor(rng() * PAD_COLORS.length));
  base.push(nextPad);
  return base;
}

export function evaluateTap(seq, inputIndex, tappedPad) {
  if (!Array.isArray(seq) || inputIndex < 0 || inputIndex >= seq.length) {
    return {
      correct: false,
      completed: false,
      nextIndex: inputIndex,
      expectedPad: null,
    };
  }

  const expectedPad = seq[inputIndex];
  const correct = Number(tappedPad) === expectedPad;
  if (!correct) {
    return {
      correct: false,
      completed: false,
      nextIndex: inputIndex,
      expectedPad,
    };
  }

  const nextIndex = inputIndex + 1;
  return {
    correct: true,
    completed: nextIndex >= seq.length,
    nextIndex,
    expectedPad,
  };
}

export function computePulseScore(level, mode = 'zen') {
  const safeLevel = Math.max(0, Math.floor(Number(level) || 0));
  if (safeLevel === 0) return 0;
  const mult = mode === 'speed' ? PULSE_MODES.speed.scoreMultiplier : PULSE_MODES.zen.scoreMultiplier;
  return Math.round(safeLevel * 100 * mult);
}

export function computeCompletedLevels(currentLevel) {
  return Math.max(0, Math.floor(Number(currentLevel) || 0) - 1);
}
