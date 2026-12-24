import { FretPosition, fretPositionId } from './fretPosition';
import { GUITAR_STRINGS } from './guitarString';
import { FretRange, fretRangeToArray } from './fretRange';
import { ALL_INTERVALS, INTERVAL_SEMITONES, IntervalName } from './earInterval';

/**
 * Fretboard interval recognition: two positions on the neck and the interval
 * between them (always measured upward from the root). Pure TS, no RN deps.
 * Interval names and sizes are shared with ear training (earInterval.ts).
 */

/** Sounding pitch (MIDI) of each open string, low E → high e. */
export const OPEN_STRING_MIDI = [40, 45, 50, 55, 59, 64];

export function midiAt(pos: FretPosition): number {
  return OPEN_STRING_MIDI[pos.string.index] + pos.fret;
}

export type FretIntervalSet = 'major' | 'all';

/** The major scale's intervals above its root, or all twelve. */
export const FRET_INTERVAL_SETS: Record<FretIntervalSet, IntervalName[]> = {
  major: ['M2', 'M3', 'P4', 'P5', 'M6', 'M7', 'P8'],
  all: ALL_INTERVALS,
};

export const FRET_INTERVAL_SET_LABEL: Record<FretIntervalSet, string> = {
  major: 'Major-scale',
  all: 'All 12',
};

export type FretIntervalMode = 'name' | 'find';

/** Largest fret stretch allowed between the two notes of a prompt, so every shape is playable. */
export const MAX_SPAN = 4;

/** Interval from `root` up to `target`, or null if target isn't 1–12 semitones above. */
export function intervalBetween(root: FretPosition, target: FretPosition): IntervalName | null {
  const semis = midiAt(target) - midiAt(root);
  return ALL_INTERVALS.find(i => INTERVAL_SEMITONES[i] === semis) ?? null;
}

function positionsInRange(range: FretRange, strings?: number[]): FretPosition[] {
  const out: FretPosition[] = [];
  for (const string of GUITAR_STRINGS) {
    if (strings && !strings.includes(string.index)) continue;
    for (const fret of fretRangeToArray(range)) out.push({ string, fret });
  }
  return out;
}

/** Every position in the range that sounds exactly `interval` above `root`. */
export function positionsForInterval(
  root: FretPosition,
  interval: IntervalName,
  range: FretRange,
): FretPosition[] {
  const target = midiAt(root) + INTERVAL_SEMITONES[interval];
  return positionsInRange(range).filter(p => midiAt(p) === target);
}

/** Playable targets for a root: in range, within MAX_SPAN frets, on the same or a higher string. */
function playableTargets(root: FretPosition, interval: IntervalName, range: FretRange): FretPosition[] {
  return positionsForInterval(root, interval, range).filter(
    p => p.string.index >= root.string.index && Math.abs(p.fret - root.fret) <= MAX_SPAN,
  );
}

export interface FretIntervalPrompt {
  root: FretPosition;
  /** A playable position of the interval above the root (shown in "name" mode). */
  target: FretPosition;
  interval: IntervalName;
}

/**
 * Picks an interval from the set (never the same one twice in a row when the
 * set has more), then a root in the range that has a playable target for it.
 * Returns null when the range can't hold any interval from the set.
 */
export function generateFretIntervalPrompt(
  set: IntervalName[],
  range: FretRange,
  rng: () => number,
  previous: FretIntervalPrompt | null = null,
): FretIntervalPrompt | null {
  const pick = <T,>(xs: T[]): T => xs[Math.min(xs.length - 1, Math.floor(rng() * xs.length))];
  const roots = positionsInRange(range);
  const candidates = set.length > 1 && previous ? set.filter(i => i !== previous.interval) : set;
  // Try intervals in random order until one fits the range
  const order = [...candidates];
  while (order.length > 0) {
    const interval = order.splice(Math.floor(rng() * order.length) % order.length, 1)[0];
    const options = roots.flatMap(root =>
      playableTargets(root, interval, range).map(target => ({ root, target, interval })),
    );
    if (options.length > 0) return pick(options);
  }
  return null;
}

/** True when a tapped position sounds the prompt's interval above its root. */
export function isCorrectTarget(prompt: FretIntervalPrompt, tapped: FretPosition): boolean {
  return midiAt(tapped) === midiAt(prompt.root) + INTERVAL_SEMITONES[prompt.interval]
    && fretPositionId(tapped) !== fretPositionId(prompt.root);
}

/**
 * A playable place on the neck for two pitches (MIDI): the pair of positions
 * on two different strings when possible, with the smallest fret stretch, then
 * the lowest frets. Null when either
 * pitch can't be played in the range or the stretch would exceed MAX_SPAN.
 */
export function shapeForPitches(
  first: number,
  second: number,
  range: FretRange = { start: 0, end: 12 },
): [FretPosition, FretPosition] | null {
  const all = positionsInRange(range);
  const as = all.filter(p => midiAt(p) === first);
  const bs = all.filter(p => midiAt(p) === second);
  let best: [FretPosition, FretPosition] | null = null;
  let bestScore = Infinity;
  for (const a of as) {
    for (const b of bs) {
      if (fretPositionId(a) === fretPositionId(b)) continue;
      const span = Math.abs(a.fret - b.fret);
      if (span > MAX_SPAN) continue;
      // Prefer two strings, so the notes can also ring together
      const sameString = a.string.index === b.string.index ? 1000 : 0;
      const score = sameString + span * 100 + Math.max(a.fret, b.fret);
      if (score < bestScore) { bestScore = score; best = [a, b]; }
    }
  }
  return best;
}
