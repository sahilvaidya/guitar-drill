// Ear training: chord quality identification. Pure TS, no RN deps.

import { EarLevel } from './earInterval';

export type EarChordQuality =
  | 'major' | 'minor' | 'dim' | 'aug' | 'sus2' | 'sus4'
  | 'dom7' | 'maj7' | 'min7';

/** Semitones above the root, close voicing. */
export const EAR_CHORD_INTERVALS: Record<EarChordQuality, number[]> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  dim:   [0, 3, 6],
  aug:   [0, 4, 8],
  sus2:  [0, 2, 7],
  sus4:  [0, 5, 7],
  dom7:  [0, 4, 7, 10],
  maj7:  [0, 4, 7, 11],
  min7:  [0, 3, 7, 10],
};

export const EAR_CHORD_LABEL: Record<EarChordQuality, string> = {
  major: 'Major',
  minor: 'Minor',
  dim: 'Diminished',
  aug: 'Augmented',
  sus2: 'Sus2',
  sus4: 'Sus4',
  dom7: 'Dominant 7',
  maj7: 'Major 7',
  min7: 'Minor 7',
};

/** Short symbol shown on answer buttons, as in C, Cm, C° … */
export const EAR_CHORD_SYMBOL: Record<EarChordQuality, string> = {
  major: 'M',
  minor: 'm',
  dim: '°',
  aug: '+',
  sus2: 'sus2',
  sus4: 'sus4',
  dom7: '7',
  maj7: 'maj7',
  min7: 'm7',
};

/** What to listen for, shown after a correct answer. */
export const EAR_CHORD_HINT: Record<EarChordQuality, string> = {
  major: 'Bright and settled.',
  minor: 'Darker and sadder than major.',
  dim: 'Tense and unstable, wants to move.',
  aug: 'Dreamy and unresolved, like a question.',
  sus2: 'Open and airy, no 3rd.',
  sus4: 'Suspended tension that wants to fall to the 3rd.',
  dom7: 'Bluesy, pulls toward the next chord.',
  maj7: 'Soft, jazzy, a little wistful.',
  min7: 'Mellow and smooth, minor without the gloom.',
};

export const EAR_CHORD_LEVELS: Record<EarLevel, EarChordQuality[]> = {
  beginner: ['major', 'minor'],
  intermediate: ['major', 'minor', 'dim', 'aug', 'sus2', 'sus4'],
  advanced: ['major', 'minor', 'dim', 'aug', 'sus2', 'sus4', 'dom7', 'maj7', 'min7'],
};

export type EarChordStyle = 'strum' | 'arpeggio';

export const EAR_CHORD_STYLES: EarChordStyle[] = ['strum', 'arpeggio'];

export interface EarChordSettings {
  level: EarLevel;
  style: EarChordStyle;
}

export const DEFAULT_EAR_CHORD_SETTINGS: EarChordSettings = { level: 'beginner', style: 'strum' };

/** Root range: A2 to A3, so every voicing sits in the guitar's middle register. */
export const EAR_CHORD_ROOT_MIN = 45;
export const EAR_CHORD_ROOT_MAX = 57;

export interface EarChordPrompt {
  quality: EarChordQuality;
  rootMidi: number;
  style: EarChordStyle;
}

/** MIDI notes of the voicing, low to high. Triads add the root an octave up, like a guitar shape. */
export function chordMidis(prompt: EarChordPrompt): number[] {
  const intervals = EAR_CHORD_INTERVALS[prompt.quality];
  const notes = intervals.map(i => prompt.rootMidi + i);
  if (intervals.length === 3) notes.push(prompt.rootMidi + 12);
  return notes;
}

export function generateEarChordPrompt(
  settings: EarChordSettings,
  rng: () => number = Math.random,
  previous?: EarChordPrompt,
): EarChordPrompt {
  const pool = EAR_CHORD_LEVELS[settings.level];
  const candidates = previous && pool.length > 1 ? pool.filter(q => q !== previous.quality) : pool;
  const quality = candidates[Math.floor(rng() * candidates.length) % candidates.length];
  const span = EAR_CHORD_ROOT_MAX - EAR_CHORD_ROOT_MIN + 1;
  const rootMidi = EAR_CHORD_ROOT_MIN + (Math.floor(rng() * span) % span);
  return { quality, rootMidi, style: settings.style };
}
