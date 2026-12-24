// Chord builder: a chord name is given; place its notes on the fretboard.
// Validated with the Chord Detector. Pure TS, no RN deps.

import { FretPosition } from './fretPosition';
import {
  ChordQuality, QUALITY_LABEL, QUALITY_SUFFIX, chordSymbol, detectFromPositions, pitchDisplayName,
} from './chordDetect';
import { ChordDiagramSnapshot } from './savedDiagram';
import { chordNamingPool } from './chordNaming';

export type ChordBuilderLevel = 'triads' | 'sevenths';

export const CHORD_BUILDER_LEVELS: Record<ChordBuilderLevel, ChordQuality[]> = {
  triads: ['major', 'minor', 'dim', 'sus2', 'sus4'],
  sevenths: ['major', 'minor', 'dim', 'sus2', 'sus4', 'dom7', 'maj7', 'min7', 'dim7'],
};

export const CHORD_BUILDER_LEVEL_LABEL: Record<ChordBuilderLevel, string> = {
  triads: 'Triads & sus',
  sevenths: '+ 7th chords',
};

/** Semitones above the root, shown as a hint of what to build. */
export const CHORD_FORMULA: Record<ChordQuality, string> = {
  major: '1 · 3 · 5',
  minor: '1 · ♭3 · 5',
  dim: '1 · ♭3 · ♭5',
  sus2: '1 · 2 · 5',
  sus4: '1 · 4 · 5',
  dom7: '1 · 3 · 5 · ♭7',
  maj7: '1 · 3 · 5 · 7',
  min7: '1 · ♭3 · 5 · ♭7',
  dim7: '1 · ♭3 · ♭5 · 𝄫7',
};

export interface ChordBuilderTarget {
  rootPc: number;
  quality: ChordQuality;
}

export function targetSymbol(t: ChordBuilderTarget): string {
  return pitchDisplayName(t.rootPc) + QUALITY_SUFFIX[t.quality];
}

export function targetLabel(t: ChordBuilderTarget): string {
  return `${pitchDisplayName(t.rootPc)} ${QUALITY_LABEL[t.quality].toLowerCase()}`;
}

export function generateChordBuilderTarget(
  level: ChordBuilderLevel,
  rng: () => number,
  previous?: ChordBuilderTarget | null,
): ChordBuilderTarget {
  const qualities = CHORD_BUILDER_LEVELS[level];
  for (let i = 0; i < 10; i++) {
    const quality = qualities[Math.min(qualities.length - 1, Math.floor(rng() * qualities.length))];
    const rootPc = Math.min(11, Math.floor(rng() * 12));
    if (!previous || previous.rootPc !== rootPc || previous.quality !== quality) return { rootPc, quality };
  }
  return { rootPc: ((previous?.rootPc ?? 0) + 7) % 12, quality: qualities[0] };
}

export type BuildResult =
  | { ok: true; symbol: string; inversion: boolean; shell: boolean }
  | { ok: false; heard: string | null };

/**
 * The build passes when the Chord Detector hears the target chord among its
 * readings (any inversion; 7ths may leave out the 5th). Otherwise reports
 * what it does hear, if anything.
 */
export function checkBuild(target: ChordBuilderTarget, positions: FretPosition[]): BuildResult {
  const matches = detectFromPositions(positions);
  const hit = matches.find(m => m.rootPc === target.rootPc && m.quality === target.quality);
  if (hit) {
    return { ok: true, symbol: chordSymbol(hit), inversion: hit.bassPc !== hit.rootPc, shell: hit.omittedFifth };
  }
  return { ok: false, heard: matches.length ? chordSymbol(matches[0]) : null };
}

/** A chart from the Chord Shapes library for the target, if the library has one. */
export function exampleShape(t: ChordBuilderTarget): ChordDiagramSnapshot | null {
  const symbol = targetSymbol(t);
  const pool = chordNamingPool('all');
  return pool.find(d => d.name === symbol && d.baseFret === 1)
    ?? pool.find(d => d.name === symbol)
    ?? null;
}
