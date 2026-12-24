import {
  FRETBOARD_SCALE_IDS, ScaleDegreePrompt, degreeChoices, generateScaleDegreePrompt, rootPitchClass,
  scaleDegreeIndexAt, scaleTones,
} from '@/domain/fretboardScale';
import { GUITAR_STRINGS } from '@/domain/guitarString';
import { scaleById } from '@/domain/musicTheory';
import { fretPositionId } from '@/domain/fretPosition';

const [lowE, A, , G, B, highE] = GUITAR_STRINGS;
const FULL = { start: 0, end: 12 };

describe('rootPitchClass', () => {
  it('reads naturals and accidentals', () => {
    expect(rootPitchClass('C')).toBe(0);
    expect(rootPitchClass('F#')).toBe(6);
    expect(rootPitchClass('Bb')).toBe(10);
    expect(rootPitchClass('Db')).toBe(1);
  });
});

describe('scaleDegreeIndexAt', () => {
  it('finds degrees of known positions', () => {
    const major = scaleById('major');
    expect(scaleDegreeIndexAt({ string: A, fret: 3 }, 'C', major)).toBe(0);    // C
    expect(scaleDegreeIndexAt({ string: lowE, fret: 0 }, 'C', major)).toBe(2); // E = 3rd
    expect(scaleDegreeIndexAt({ string: B, fret: 0 }, 'C', major)).toBe(6);    // B = 7th
    expect(scaleDegreeIndexAt({ string: lowE, fret: 2 }, 'C', major)).toBeNull(); // F#
  });

  it('handles minor and blues', () => {
    expect(scaleDegreeIndexAt({ string: G, fret: 1 }, 'C', scaleById('naturalMinor'))).toBe(5); // Ab = ♭6
    expect(scaleDegreeIndexAt({ string: highE, fret: 11 }, 'A', scaleById('blues'))).toBe(3);    // Eb = ♭5
  });
});

describe('scaleTones', () => {
  it('covers exactly the scale notes on every string and fret in range', () => {
    for (const id of FRETBOARD_SCALE_IDS) {
      const scale = scaleById(id);
      const tones = scaleTones('G', id, FULL);
      // 13 frets per string × 6 strings; each pitch class appears once or twice per string
      for (const t of tones) {
        const interval = ((t.pos.string.openPitchClass + t.pos.fret) % 12 - 7 + 12) % 12;
        expect(scale.semitones[t.degreeIndex]).toBe(interval);
      }
      const expectedCount = GUITAR_STRINGS.reduce((n, s) => {
        let c = 0;
        for (let f = 0; f <= 12; f++) {
          const interval = ((s.openPitchClass + f) % 12 - 7 + 12) % 12;
          if (scale.semitones.includes(interval)) c++;
        }
        return n + c;
      }, 0);
      expect(tones).toHaveLength(expectedCount);
    }
  });

  it('spells notes for the key and labels degrees', () => {
    const tones = scaleTones('C', 'naturalMinor', FULL);
    const eb = tones.find(t => t.pos.string.index === 2 && t.pos.fret === 1)!; // D string fret 1 = Eb
    expect(eb).toMatchObject({ note: 'Eb', degree: '♭3', degreeIndex: 2 });
    const fSharp = scaleTones('G', 'major', FULL).find(t => t.pos.string.index === 0 && t.pos.fret === 2)!;
    expect(fSharp).toMatchObject({ note: 'F#', degree: '7' });
  });

  it('respects the fret range', () => {
    const tones = scaleTones('A', 'minorPentatonic', { start: 5, end: 8 });
    expect(tones.every(t => t.pos.fret >= 5 && t.pos.fret <= 8)).toBe(true);
    // the classic box 1: two notes per string
    expect(tones).toHaveLength(12);
  });
});

describe('scale-degree drill prompts', () => {
  it('offers the scale formula as answer choices', () => {
    expect(degreeChoices('major')).toEqual(['1', '2', '3', '4', '5', '6', '7']);
    expect(degreeChoices('minorPentatonic')).toEqual(['1', '♭3', '4', '5', '♭7']);
  });

  it('only prompts scale tones within the range and never repeats a position', () => {
    let seed = 0.37;
    const rng = () => { seed = (seed * 9301 + 49297) % 233280 / 233280; return seed; };
    const range = { start: 3, end: 7 };
    let prev: ScaleDegreePrompt | null = null;
    for (let i = 0; i < 200; i++) {
      const p: ScaleDegreePrompt = generateScaleDegreePrompt('E', 'major', range, rng, prev)!;
      expect(p.tone.pos.fret).toBeGreaterThanOrEqual(3);
      expect(p.tone.pos.fret).toBeLessThanOrEqual(7);
      expect(degreeChoices('major')).toContain(p.tone.degree);
      if (prev) expect(fretPositionId(p.tone.pos)).not.toBe(fretPositionId(prev.tone.pos));
      prev = p;
    }
  });

  it('returns null when nothing in range belongs to the scale', () => {
    // Open strings are E A D G B E; Db major pentatonic is Db Eb F Ab Bb
    expect(generateScaleDegreePrompt('Db', 'majorPentatonic', { start: 0, end: 0 }, () => 0)).toBeNull();
  });
});
