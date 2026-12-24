import {
  MELODY_MAX_DEGREE, MELODY_MIN_DEGREE, MELODY_TONIC_MAX, MELODY_TONIC_MIN,
  EarMelodyPrompt, degreeSemitones, generateEarMelodyPrompt, isMelodyNoteCorrect,
  melodyKeyName, melodyMidis, melodyNoteNames,
} from '@/domain/earMelody';
import { GUITAR_STRINGS } from '@/domain/guitarString';

const [lowE, A, D, G, B, highE] = GUITAR_STRINGS;

function lcg(seed: number) {
  let s = seed;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

describe('degreeSemitones', () => {
  it('follows the major scale across octaves', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(degreeSemitones)).toEqual([0, 2, 4, 5, 7, 9, 11, 12]);
    expect(degreeSemitones(-1)).toBe(-1); // leading tone below
    expect(degreeSemitones(-3)).toBe(-5); // 5th below
    expect(degreeSemitones(9)).toBe(16);  // 3rd an octave up
  });
});

describe('phrases', () => {
  const g: EarMelodyPrompt = { tonicMidi: 55, degrees: [0, 1, 2, 1] }; // G3 A3 B3 A3

  it('turns degrees into pitches and spells them for the key', () => {
    expect(melodyMidis(g)).toEqual([55, 57, 59, 57]);
    expect(melodyNoteNames(g)).toEqual(['G', 'A', 'B', 'A']);
    expect(melodyKeyName(g)).toBe('G major');
    expect(melodyNoteNames({ tonicMidi: 50, degrees: [0, 1, 2] })).toEqual(['D', 'E', 'F#']);
    expect(melodyNoteNames({ tonicMidi: 51, degrees: [0, -1] })).toEqual(['Eb', 'D']);
  });

  it('grades taps by pitch class on any string', () => {
    expect(isMelodyNoteCorrect(g, 0, { string: lowE, fret: 3 })).toBe(true);  // G
    expect(isMelodyNoteCorrect(g, 0, { string: G, fret: 0 })).toBe(true);     // open G
    expect(isMelodyNoteCorrect(g, 2, { string: B, fret: 0 })).toBe(true);     // B
    expect(isMelodyNoteCorrect(g, 2, { string: A, fret: 2 })).toBe(true);     // B, other octave
    expect(isMelodyNoteCorrect(g, 1, { string: D, fret: 2 })).toBe(false);    // E, not A
    expect(isMelodyNoteCorrect(g, 1, { string: highE, fret: 5 })).toBe(true); // A
  });
});

describe('generateEarMelodyPrompt', () => {
  it('starts on the tonic, moves only by step, and stays in range', () => {
    const rng = lcg(21);
    let prev: EarMelodyPrompt | undefined;
    for (let i = 0; i < 300; i++) {
      const p = generateEarMelodyPrompt({ length: 5 }, rng, prev);
      expect(p.degrees).toHaveLength(5);
      expect(p.degrees[0]).toBe(0);
      for (let j = 1; j < p.degrees.length; j++) {
        expect(Math.abs(p.degrees[j] - p.degrees[j - 1])).toBe(1);
      }
      expect(Math.min(...p.degrees)).toBeGreaterThanOrEqual(MELODY_MIN_DEGREE);
      expect(Math.max(...p.degrees)).toBeLessThanOrEqual(MELODY_MAX_DEGREE);
      expect(p.tonicMidi).toBeGreaterThanOrEqual(MELODY_TONIC_MIN);
      expect(p.tonicMidi).toBeLessThanOrEqual(MELODY_TONIC_MAX);
      if (prev) expect(`${p.tonicMidi}:${p.degrees}`).not.toBe(`${prev.tonicMidi}:${prev.degrees}`);
      prev = p;
    }
  });

  it('respects the phrase length setting', () => {
    expect(generateEarMelodyPrompt({ length: 3 }, lcg(1)).degrees).toHaveLength(3);
    expect(generateEarMelodyPrompt({ length: 4 }, lcg(1)).degrees).toHaveLength(4);
  });
});
