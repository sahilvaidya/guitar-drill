// Chord naming quiz: a chord chart is shown, name the chord. The reverse of the
// Chord Detector; shapes come from the Chord Shapes library. Pure TS, no RN deps.

import {
  BARRE_5TH_SHAPES, BARRE_6TH_SHAPES, ChordShape, MoveableChordShape, OPEN_CHORDS,
  OPEN_SEVENTH_CHORDS, POWER_CHORD_SHAPES, SUS_CHORDS, moveableChordName, rootFretFor, transposedFrets,
} from './chordShapes';
import { pitchDisplayName } from './chordDetect';
import { ChordDiagramSnapshot } from './savedDiagram';

export type ChordNamingSet = 'open' | 'all';

export const CHORD_NAMING_SET_LABEL: Record<ChordNamingSet, string> = {
  open: 'Open chords',
  all: 'Open + barre in every key',
};

function openSnapshot(shape: ChordShape): ChordDiagramSnapshot {
  return {
    kind: 'chord', name: shape.label, frets: shape.frets, fingers: shape.fingers,
    barre: shape.barre, baseFret: 1, rootPc: shape.rootPc,
  };
}

function moveableSnapshot(shape: MoveableChordShape, rootPc: number): ChordDiagramSnapshot {
  const rootFret = rootFretFor(shape, rootPc);
  return {
    kind: 'chord',
    name: moveableChordName(shape, rootPc),
    frets: transposedFrets(shape, rootFret),
    fingers: shape.fingers,
    barre: shape.barre && { ...shape.barre, fret: rootFret },
    baseFret: rootFret,
    rootPc,
  };
}

/** Every chart the quiz can show for a set. */
export function chordNamingPool(set: ChordNamingSet): ChordDiagramSnapshot[] {
  const open = [...OPEN_CHORDS, ...OPEN_SEVENTH_CHORDS, ...SUS_CHORDS].map(openSnapshot);
  if (set === 'open') return open;
  const moveable: ChordDiagramSnapshot[] = [];
  for (const shape of [...BARRE_6TH_SHAPES, ...BARRE_5TH_SHAPES, ...POWER_CHORD_SHAPES]) {
    for (let pc = 0; pc < 12; pc++) moveable.push(moveableSnapshot(shape, pc));
  }
  return [...open, ...moveable];
}

const QUALITY_SUFFIXES = ['', 'm', '7', 'maj7', 'm7', 'sus2', 'sus4', '5'];

/** Split a chord symbol like 'Bbm7' into its root and suffix. */
export function splitSymbol(symbol: string): { root: string; suffix: string } {
  const m = /^([A-G](?:#|b)?)(.*)$/.exec(symbol);
  return m ? { root: m[1], suffix: m[2] } : { root: symbol, suffix: '' };
}

/**
 * Four answer choices: the right name, the same root with other qualities
 * (the usual mix-up), and one other root with the same quality.
 */
export function chordNameChoices(answer: string, rootPc: number, rng: () => number): string[] {
  const { root, suffix } = splitSymbol(answer);
  const shuffle = <T,>(xs: T[]): T[] => {
    const out = [...xs];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1)) % (i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  const sameRoot = shuffle(QUALITY_SUFFIXES.filter(s => s !== suffix).map(s => root + s)).slice(0, 2);
  const otherRoot = pitchDisplayName((rootPc + 1 + Math.min(10, Math.floor(rng() * 11))) % 12);
  return shuffle([answer, ...sameRoot, otherRoot + suffix]);
}

export interface ChordNamingPrompt {
  diagram: ChordDiagramSnapshot;
  choices: string[];
}

export function generateChordNamingPrompt(
  set: ChordNamingSet,
  rng: () => number,
  previous?: ChordNamingPrompt | null,
): ChordNamingPrompt {
  const pool = chordNamingPool(set).filter(d => !previous || d.name !== previous.diagram.name);
  const diagram = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
  return { diagram, choices: chordNameChoices(diagram.name, diagram.rootPc, rng) };
}
