import {
  chordNameChoices, chordNamingPool, generateChordNamingPrompt, splitSymbol, ChordNamingPrompt,
} from '@/domain/chordNaming';
import { detectFromPositions, chordSymbol } from '@/domain/chordDetect';
import { shapePositions } from '@/domain/chordShapes';

function lcg(seed: number) {
  let s = seed;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

describe('chordNamingPool', () => {
  it('has the open shapes, then every moveable shape in all 12 keys', () => {
    expect(chordNamingPool('open')).toHaveLength(19);
    expect(chordNamingPool('all')).toHaveLength(19 + 12 * 12);
  });

  it('every chart sounds the chord it claims to be (checked by the Chord Detector)', () => {
    for (const d of chordNamingPool('all')) {
      if (d.name.endsWith('5')) continue; // power chords are two-note shapes, not detected
      const names = detectFromPositions(shapePositions(d.frets)).map(chordSymbol);
      expect(names).toContain(d.name);
    }
  });
});

describe('choices', () => {
  it('splits symbols', () => {
    expect(splitSymbol('Bbm7')).toEqual({ root: 'Bb', suffix: 'm7' });
    expect(splitSymbol('F#')).toEqual({ root: 'F#', suffix: '' });
    expect(splitSymbol('Asus4')).toEqual({ root: 'A', suffix: 'sus4' });
  });

  it('offers four different names including the answer', () => {
    const rng = lcg(5);
    for (const d of chordNamingPool('all')) {
      const c = chordNameChoices(d.name, d.rootPc, rng);
      expect(c).toHaveLength(4);
      expect(new Set(c).size).toBe(4);
      expect(c).toContain(d.name);
    }
  });
});

describe('generateChordNamingPrompt', () => {
  it('never shows the same chord twice in a row and stays in the set', () => {
    const rng = lcg(8);
    const openNames = new Set(chordNamingPool('open').map(d => d.name));
    let prev: ChordNamingPrompt | null = null;
    for (let i = 0; i < 100; i++) {
      const p: ChordNamingPrompt = generateChordNamingPrompt('open', rng, prev);
      expect(openNames.has(p.diagram.name)).toBe(true);
      if (prev) expect(p.diagram.name).not.toBe(prev.diagram.name);
      prev = p;
    }
  });
});
