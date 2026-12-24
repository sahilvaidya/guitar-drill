import {
  EAR_CHORD_INTERVALS, EAR_CHORD_LEVELS, EAR_CHORD_ROOT_MAX, EAR_CHORD_ROOT_MIN,
  chordMidis, generateEarChordPrompt, EarChordPrompt,
} from '@/domain/earChord';

// Independent textbook spellings (semitones above the root)
const CHORD_INTERVALS_FOR_TEST = {
  major: [0, 4, 7], minor: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8],
  sus2: [0, 2, 7], sus4: [0, 5, 7],
  dom7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], min7: [0, 3, 7, 10],
};

function lcg(seed: number) {
  let s = seed;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

describe('chord qualities', () => {
  it('match textbook spellings', () => {
    expect(EAR_CHORD_INTERVALS).toEqual(CHORD_INTERVALS_FOR_TEST);
  });

  it('levels grow from major/minor to 7th chords, each containing the last', () => {
    expect(EAR_CHORD_LEVELS.beginner).toEqual(['major', 'minor']);
    for (const q of EAR_CHORD_LEVELS.beginner) expect(EAR_CHORD_LEVELS.intermediate).toContain(q);
    for (const q of EAR_CHORD_LEVELS.intermediate) expect(EAR_CHORD_LEVELS.advanced).toContain(q);
    expect(EAR_CHORD_LEVELS.advanced).toHaveLength(9);
  });
});

describe('chordMidis', () => {
  it('voices triads with the octave root on top and 7ths as four notes', () => {
    expect(chordMidis({ quality: 'major', rootMidi: 48, style: 'strum' })).toEqual([48, 52, 55, 60]);
    expect(chordMidis({ quality: 'min7', rootMidi: 45, style: 'strum' })).toEqual([45, 48, 52, 55]);
  });
});

describe('generateEarChordPrompt', () => {
  it('picks from the level, in the guitar register, never repeating a quality', () => {
    const rng = lcg(5);
    let prev: EarChordPrompt | undefined;
    for (let i = 0; i < 200; i++) {
      const p = generateEarChordPrompt({ level: 'intermediate', style: 'arpeggio' }, rng, prev);
      expect(EAR_CHORD_LEVELS.intermediate).toContain(p.quality);
      expect(p.rootMidi).toBeGreaterThanOrEqual(EAR_CHORD_ROOT_MIN);
      expect(p.rootMidi).toBeLessThanOrEqual(EAR_CHORD_ROOT_MAX);
      expect(p.style).toBe('arpeggio');
      if (prev) expect(p.quality).not.toBe(prev.quality);
      prev = p;
    }
  });

  it('covers every quality of a level', () => {
    const rng = lcg(9);
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) seen.add(generateEarChordPrompt({ level: 'advanced', style: 'strum' }, rng).quality);
    expect(seen.size).toBe(9);
  });
});
