import { FretPosition, fretPositionId } from './fretPosition';
import { GUITAR_STRINGS } from './guitarString';
import { FretRange, fretRangeToArray } from './fretRange';
import { ScaleDef, ScaleId, degreeFormula, scaleById, spellScale } from './musicTheory';

/**
 * Scales on the fretboard: which positions belong to a scale in a given key,
 * what degree each one is, and prompts for the scale-degree drill.
 * Pure TS, no RN deps.
 */

/** Scales offered by the Scales module (a subset of the theory page's list). */
export const FRETBOARD_SCALE_IDS: ScaleId[] = [
  'major', 'naturalMinor', 'majorPentatonic', 'minorPentatonic', 'blues',
];

/** Pitch class of a tonic spelled like 'C', 'Eb' or 'F#'. */
export function rootPitchClass(root: string): number {
  const base: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  let pc = base[root[0]];
  for (const ch of root.slice(1)) pc += ch === '#' ? 1 : ch === 'b' ? -1 : 0;
  return ((pc % 12) + 12) % 12;
}

export interface ScaleTone {
  pos: FretPosition;
  /** Index into the scale's notes (0 = root). */
  degreeIndex: number;
  /** Degree label relative to major, e.g. '♭3'. */
  degree: string;
  /** Note name spelled for the key, e.g. 'Eb' in C minor. */
  note: string;
}

function pitchClassAt(pos: FretPosition): number {
  return (pos.string.openPitchClass + pos.fret) % 12;
}

/** Degree index of a position in the scale, or null when it is outside the scale. */
export function scaleDegreeIndexAt(pos: FretPosition, root: string, scale: ScaleDef): number | null {
  const interval = (pitchClassAt(pos) - rootPitchClass(root) + 12) % 12;
  const i = scale.semitones.indexOf(interval);
  return i === -1 ? null : i;
}

/** Every position of the scale inside the fret range, low E string first. */
export function scaleTones(root: string, scaleId: ScaleId, range: FretRange): ScaleTone[] {
  const scale = scaleById(scaleId);
  const degrees = degreeFormula(scale);
  const notes = spellScale(root, scale);
  const tones: ScaleTone[] = [];
  for (const string of GUITAR_STRINGS) {
    for (const fret of fretRangeToArray(range)) {
      const pos = { string, fret };
      const i = scaleDegreeIndexAt(pos, root, scale);
      if (i !== null) tones.push({ pos, degreeIndex: i, degree: degrees[i], note: notes[i] });
    }
  }
  return tones;
}

// ── Scale-degree drill ───────────────────────────────────────────────────────

export interface ScaleDegreePrompt {
  root: string;
  scaleId: ScaleId;
  tone: ScaleTone;
}

/** Answer choices for the drill: the scale's degree labels in order. */
export function degreeChoices(scaleId: ScaleId): string[] {
  return degreeFormula(scaleById(scaleId));
}

/**
 * Picks a random scale tone in the range, never the same position twice in a row
 * (unless it is the only one). Returns null when the range holds no scale tones.
 */
export function generateScaleDegreePrompt(
  root: string,
  scaleId: ScaleId,
  range: FretRange,
  rng: () => number,
  previous: ScaleDegreePrompt | null = null,
): ScaleDegreePrompt | null {
  const tones = scaleTones(root, scaleId, range);
  if (tones.length === 0) return null;
  const prevId = previous ? fretPositionId(previous.tone.pos) : null;
  const pool = tones.length > 1 ? tones.filter(t => fretPositionId(t.pos) !== prevId) : tones;
  const tone = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
  return { root, scaleId, tone };
}
