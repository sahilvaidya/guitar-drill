// Scale degree drill: a CAGED scale position is drawn in some key and one of
// its notes is highlighted; name that note's degree. Pure TS, no RN deps.

import { CagedBox, KeyMode, SCALE_BOXES, boxShapeName, degreeLabel, pitchClassAt } from './cagedShapes';
import { pitchDisplayName } from './chordDetect';

/** Canonical key of the box data: C major, or its relative A minor. */
const CANONICAL_ROOT: Record<KeyMode, number> = { major: 0, minor: 9 };
export const MAX_FRET = 12;

export const DEGREE_CHOICES: Record<KeyMode, string[]> = {
  major: ['1', '2', '3', '4', '5', '6', '7'],
  minor: ['1', '2', '♭3', '4', '5', '♭6', '♭7'],
};

export interface DegreePosition {
  stringIndex: number;
  fret: number;
  degree: string;
}

export interface ScaleDegreeDrillPrompt {
  keyPc: number;
  mode: KeyMode;
  box: CagedBox;
  /** Frets the canonical box is moved by (may be negative). */
  shift: number;
  positions: DegreePosition[];
  target: DegreePosition;
}

/** Shift that moves a box from its canonical key to `keyPc` while staying on frets 0–12, or null. */
export function boxShiftForKey(box: CagedBox, keyPc: number, mode: KeyMode): number | null {
  const base = ((keyPc - CANONICAL_ROOT[mode]) % 12 + 12) % 12;
  const offsets = box.frets.flat();
  const lo = box.baseFret + Math.min(...offsets);
  const hi = box.baseFret + Math.max(...offsets);
  for (const shift of [base, base - 12, base + 12]) {
    if (lo + shift >= 0 && hi + shift <= MAX_FRET) return shift;
  }
  return null;
}

/** Every note of the box placed in the key, with its degree (root written as 1). */
export function boxPositions(box: CagedBox, shift: number, mode: KeyMode): DegreePosition[] {
  return box.frets.flatMap((offsets, stringIndex) =>
    offsets.map(offset => {
      const fret = box.baseFret + offset + shift;
      // the canonical pitch class tells us the degree, whatever the key
      const canonicalPc = pitchClassAt(stringIndex, box.baseFret + offset);
      const label = degreeLabel(canonicalPc, mode) ?? '?';
      return { stringIndex, fret, degree: label === 'R' ? '1' : label };
    }),
  );
}

export function promptKeyName(p: ScaleDegreeDrillPrompt): string {
  const tonic = pitchDisplayName(p.keyPc);
  return `${tonic} ${p.mode === 'major' ? 'major' : 'minor'}`;
}

export function promptShapeName(p: ScaleDegreeDrillPrompt): string {
  return `${boxShapeName(p.box, p.mode)} shape`;
}

export function generateScaleDegreeDrillPrompt(
  mode: KeyMode,
  rng: () => number,
  previous?: ScaleDegreeDrillPrompt,
): ScaleDegreeDrillPrompt {
  const pick = <T,>(xs: T[]): T => xs[Math.min(xs.length - 1, Math.floor(rng() * xs.length))];
  const options: { keyPc: number; box: CagedBox; shift: number }[] = [];
  for (let keyPc = 0; keyPc < 12; keyPc++) {
    for (const box of SCALE_BOXES) {
      const shift = boxShiftForKey(box, keyPc, mode);
      if (shift !== null) options.push({ keyPc, box, shift });
    }
  }
  const { keyPc, box, shift } = pick(options);
  const positions = boxPositions(box, shift, mode);
  const prevTarget = previous ? `${previous.target.stringIndex}-${previous.target.fret}` : null;
  const pool = positions.filter(p => `${p.stringIndex}-${p.fret}` !== prevTarget || keyPc !== previous?.keyPc);
  return { keyPc, mode, box, shift, positions, target: pick(pool.length ? pool : positions) };
}
