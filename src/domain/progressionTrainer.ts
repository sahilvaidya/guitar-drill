// Chord progression trainer: a common progression in a random key; find a
// voicing for each chord on the neck, in order. Pure TS, no RN deps.

import { FretPosition } from './fretPosition';
import { KeyQuality, ChordQuality, diatonicChord, keyLabel } from './chordNumberPractice';
import { PlacedTriad, placeDiatonicTriads } from './triadNeighbors';

export interface ProgressionDef {
  id: string;
  /** Roman-numeral name, e.g. 'ii–V–I'. */
  label: string;
  numbers: number[];
  keyQuality: KeyQuality;
  /** Where you hear it. */
  note: string;
}

export const PROGRESSIONS: ProgressionDef[] = [
  { id: 'I-IV-V', label: 'I–IV–V', numbers: [1, 4, 5], keyQuality: 'major', note: 'The backbone of blues, folk and rock.' },
  { id: 'ii-V-I', label: 'ii–V–I', numbers: [2, 5, 1], keyQuality: 'major', note: 'The classic jazz cadence.' },
  { id: 'I-V-vi-IV', label: 'I–V–vi–IV', numbers: [1, 5, 6, 4], keyQuality: 'major', note: 'The four chords behind countless pop songs.' },
  { id: 'I-vi-IV-V', label: 'I–vi–IV–V', numbers: [1, 6, 4, 5], keyQuality: 'major', note: 'The 50s doo-wop progression.' },
  { id: 'vi-IV-I-V', label: 'vi–IV–I–V', numbers: [6, 4, 1, 5], keyQuality: 'major', note: 'The pop progression started on the minor chord.' },
  { id: 'i-iv-v', label: 'i–iv–v', numbers: [1, 4, 5], keyQuality: 'minor', note: 'The minor-key version of I–IV–V.' },
  { id: 'i-VI-III-VII', label: 'i–VI–III–VII', numbers: [1, 6, 3, 7], keyQuality: 'minor', note: 'An epic minor-key loop heard all over rock and film.' },
  { id: 'i-VII-VI-VII', label: 'i–VII–VI–VII', numbers: [1, 7, 6, 7], keyQuality: 'minor', note: 'A rocking minor loop that never settles.' },
];

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

const TRIAD_STEPS: Record<ChordQuality, number[]> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  diminished: [0, 3, 6],
};

export function romanNumeral(number: number, quality: ChordQuality): string {
  const base = ROMAN[number - 1];
  if (quality === 'major') return base;
  return base.toLowerCase() + (quality === 'diminished' ? '°' : '');
}

export interface ProgressionChord {
  number: number;
  roman: string;
  symbol: string;
  rootPc: number;
  quality: ChordQuality;
  /** The triad's pitch classes. */
  pitchClasses: number[];
}

export function progressionChords(keyPc: number, def: ProgressionDef): ProgressionChord[] {
  const MAJOR = [0, 2, 4, 5, 7, 9, 11];
  const MINOR = [0, 2, 3, 5, 7, 8, 10];
  const steps = def.keyQuality === 'major' ? MAJOR : MINOR;
  return def.numbers.map(number => {
    const c = diatonicChord(keyPc, def.keyQuality, number);
    const rootPc = (keyPc + steps[number - 1]) % 12;
    return {
      number,
      roman: romanNumeral(number, c.quality),
      symbol: c.symbol,
      rootPc,
      quality: c.quality,
      pitchClasses: TRIAD_STEPS[c.quality].map(s => (rootPc + s) % 12),
    };
  });
}

export interface ProgressionPrompt {
  keyPc: number;
  def: ProgressionDef;
}

export function promptKeyLabel(p: ProgressionPrompt): string {
  return keyLabel(p.keyPc, p.def.keyQuality);
}

export function generateProgressionPrompt(
  keyQuality: KeyQuality,
  rng: () => number,
  previous?: ProgressionPrompt,
): ProgressionPrompt {
  const defs = PROGRESSIONS.filter(d => d.keyQuality === keyQuality);
  for (let attempt = 0; attempt < 10; attempt++) {
    const def = defs[Math.min(defs.length - 1, Math.floor(rng() * defs.length))];
    const keyPc = Math.min(11, Math.floor(rng() * 12));
    if (!previous || previous.def.id !== def.id || previous.keyPc !== keyPc) return { keyPc, def };
  }
  return { keyPc: ((previous?.keyPc ?? 0) + 5) % 12, def: defs[0] };
}

export type VoicingCheck =
  | { ok: true }
  | { ok: false; reason: 'tooFew' | 'wrongNotes' | 'missingNotes'; wrong: number[]; missing: number[] };

/** At least three strings, only chord tones, and every chord tone present. */
export function checkVoicing(chord: ProgressionChord, positions: FretPosition[]): VoicingCheck {
  const pcs = positions.map(p => (p.string.openPitchClass + p.fret) % 12);
  const wrong = [...new Set(pcs.filter(pc => !chord.pitchClasses.includes(pc)))];
  const missing = chord.pitchClasses.filter(pc => !pcs.includes(pc));
  if (positions.length < 3) return { ok: false, reason: 'tooFew', wrong, missing };
  if (wrong.length > 0) return { ok: false, reason: 'wrongNotes', wrong, missing };
  if (missing.length > 0) return { ok: false, reason: 'missingNotes', wrong, missing };
  return { ok: true };
}

/** Average fret of the fretted (non-open) notes, or 0 for an all-open voicing. */
export function handPosition(positions: FretPosition[]): number {
  const fretted = positions.filter(p => p.fret > 0).map(p => p.fret);
  return fretted.length ? fretted.reduce((a, b) => a + b, 0) / fretted.length : 0;
}

/**
 * Top-string (G·B·e) triads for the progression, each the closest shape to
 * the tonic voicing (reuses the Chord Numbers mapping). Used as the hint.
 */
export function suggestedTopStringTriads(p: ProgressionPrompt): PlacedTriad[] {
  const all = placeDiatonicTriads(p.keyPc, p.def.keyQuality, 0);
  return p.def.numbers.map(n => all[n - 1]);
}
