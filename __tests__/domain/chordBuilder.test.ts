import {
  CHORD_BUILDER_LEVELS, checkBuild, exampleShape, generateChordBuilderTarget, targetLabel, targetSymbol,
  ChordBuilderTarget,
} from '@/domain/chordBuilder';
import { GUITAR_STRINGS } from '@/domain/guitarString';
import { shapePositions } from '@/domain/chordShapes';

const [lowE, A, D, G, B, highE] = GUITAR_STRINGS;
const at = (string: typeof lowE, fret: number) => ({ string, fret });

describe('chord builder targets', () => {
  it('names targets', () => {
    expect(targetSymbol({ rootPc: 10, quality: 'min7' })).toBe('Bbm7');
    expect(targetLabel({ rootPc: 6, quality: 'dim' })).toBe('F# diminished');
  });

  it('stays in the level and never repeats', () => {
    let s = 4;
    const rng = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    let prev: ChordBuilderTarget | null = null;
    for (let i = 0; i < 200; i++) {
      const t: ChordBuilderTarget = generateChordBuilderTarget('triads', rng, prev);
      expect(CHORD_BUILDER_LEVELS.triads).toContain(t.quality);
      if (prev) expect(`${t.rootPc}${t.quality}`).not.toBe(`${prev.rootPc}${prev.quality}`);
      prev = t;
    }
  });
});

describe('checkBuild', () => {
  it('accepts an open C, an inversion, and a shell 7th', () => {
    const c = { rootPc: 0, quality: 'major' as const };
    expect(checkBuild(c, [at(A, 3), at(D, 2), at(G, 0), at(B, 1), at(highE, 0)]))
      .toEqual({ ok: true, symbol: 'C', inversion: false, shell: false });
    // C/E: open E string under a C shape
    expect(checkBuild(c, [at(lowE, 0), at(A, 3), at(D, 2), at(G, 0), at(B, 1)]))
      .toMatchObject({ ok: true, symbol: 'C/E', inversion: true });
    // G7 shell: G B F
    expect(checkBuild({ rootPc: 7, quality: 'dom7' }, [at(lowE, 3), at(D, 3), at(G, 4)]))
      .toMatchObject({ ok: true, shell: true });
  });

  it('says what it hears instead', () => {
    expect(checkBuild({ rootPc: 0, quality: 'minor' }, [at(A, 3), at(D, 2), at(G, 0), at(B, 1)]))
      .toEqual({ ok: false, heard: 'C' });
    expect(checkBuild({ rootPc: 0, quality: 'major' }, [at(A, 3), at(D, 5)])).toEqual({ ok: false, heard: null });
  });
});

describe('exampleShape', () => {
  it('finds a library chart that passes the check, preferring open position', () => {
    for (let rootPc = 0; rootPc < 12; rootPc++) {
      for (const quality of CHORD_BUILDER_LEVELS.sevenths) {
        const ex = exampleShape({ rootPc, quality });
        if (!ex) continue;
        expect(checkBuild({ rootPc, quality }, shapePositions(ex.frets)).ok).toBe(true);
      }
    }
    expect(exampleShape({ rootPc: 0, quality: 'major' })!.baseFret).toBe(1);
    expect(exampleShape({ rootPc: 0, quality: 'dim7' })).toBeNull();
  });
});
