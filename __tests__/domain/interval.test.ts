import {
  FRET_INTERVAL_SETS, MAX_SPAN, OPEN_STRING_MIDI, generateFretIntervalPrompt, intervalBetween,
  isCorrectTarget, midiAt, positionsForInterval, FretIntervalPrompt,
} from '@/domain/interval';
import { INTERVAL_SEMITONES } from '@/domain/earInterval';
import { GUITAR_STRINGS } from '@/domain/guitarString';

const [lowE, A, D, G, B, highE] = GUITAR_STRINGS;
const FULL = { start: 0, end: 12 };

function lcg(seed: number) {
  let s = seed;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

describe('pitch on the neck', () => {
  it('uses standard tuning E2 A2 D3 G3 B3 E4', () => {
    expect(OPEN_STRING_MIDI).toEqual([40, 45, 50, 55, 59, 64]);
    // 5th fret matches the next open string, except G→B (4th fret)
    expect(midiAt({ string: lowE, fret: 5 })).toBe(midiAt({ string: A, fret: 0 }));
    expect(midiAt({ string: G, fret: 4 })).toBe(midiAt({ string: B, fret: 0 }));
    expect(midiAt({ string: B, fret: 5 })).toBe(midiAt({ string: highE, fret: 0 }));
  });
});

describe('intervalBetween', () => {
  it('names classic shapes', () => {
    expect(intervalBetween({ string: lowE, fret: 3 }, { string: A, fret: 5 })).toBe('P5');  // power chord
    expect(intervalBetween({ string: lowE, fret: 3 }, { string: D, fret: 5 })).toBe('P8');  // octave shape
    expect(intervalBetween({ string: A, fret: 3 }, { string: A, fret: 7 })).toBe('M3');
    expect(intervalBetween({ string: G, fret: 2 }, { string: B, fret: 1 })).toBe('m3');     // A → C
    expect(intervalBetween({ string: D, fret: 0 }, { string: G, fret: 5 })).toBe('m7');     // D → C
  });

  it('is null for unisons, descending notes and wider than an octave', () => {
    expect(intervalBetween({ string: A, fret: 0 }, { string: lowE, fret: 5 })).toBeNull();
    expect(intervalBetween({ string: A, fret: 5 }, { string: lowE, fret: 5 })).toBeNull();
    expect(intervalBetween({ string: lowE, fret: 0 }, { string: highE, fret: 0 })).toBeNull();
  });
});

describe('positionsForInterval', () => {
  it('finds every place the interval sounds', () => {
    // P5 above low-E fret 0 (E2) is B2: low E fret 7, A fret 2
    const pos = positionsForInterval({ string: lowE, fret: 0 }, 'P5', FULL);
    expect(pos.map(p => [p.string.index, p.fret])).toEqual([[0, 7], [1, 2]]);
  });
});

describe('generateFretIntervalPrompt', () => {
  it('produces playable prompts that match their interval, within the range', () => {
    const rng = lcg(7);
    const range = { start: 2, end: 9 };
    let prev: FretIntervalPrompt | null = null;
    for (let i = 0; i < 300; i++) {
      const p: FretIntervalPrompt = generateFretIntervalPrompt(FRET_INTERVAL_SETS.all, range, rng, prev)!;
      expect(midiAt(p.target) - midiAt(p.root)).toBe(INTERVAL_SEMITONES[p.interval]);
      for (const pos of [p.root, p.target]) {
        expect(pos.fret).toBeGreaterThanOrEqual(2);
        expect(pos.fret).toBeLessThanOrEqual(9);
      }
      expect(Math.abs(p.target.fret - p.root.fret)).toBeLessThanOrEqual(MAX_SPAN);
      expect(p.target.string.index).toBeGreaterThanOrEqual(p.root.string.index);
      if (prev) expect(p.interval).not.toBe(prev.interval);
      prev = p;
    }
  });

  it('only asks intervals from the chosen set and eventually asks all of them', () => {
    const rng = lcg(3);
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const p = generateFretIntervalPrompt(FRET_INTERVAL_SETS.major, FULL, rng)!;
      expect(FRET_INTERVAL_SETS.major).toContain(p.interval);
      seen.add(p.interval);
    }
    expect(seen.size).toBe(FRET_INTERVAL_SETS.major.length);
  });

  it('returns null when the range cannot hold the set', () => {
    // A single fret: only intervals across strings at the same fret exist (P4 / M3 / P8 … ), never m2
    expect(generateFretIntervalPrompt(['m2'], { start: 5, end: 5 }, () => 0)).toBeNull();
  });
});

describe('isCorrectTarget', () => {
  const prompt: FretIntervalPrompt = {
    root: { string: A, fret: 3 }, target: { string: D, fret: 2 }, interval: 'M3',
  };
  it('accepts any position with the right pitch', () => {
    expect(isCorrectTarget(prompt, { string: D, fret: 2 })).toBe(true);
    expect(isCorrectTarget(prompt, { string: A, fret: 7 })).toBe(true);
    expect(isCorrectTarget(prompt, { string: lowE, fret: 12 })).toBe(true);
  });
  it('rejects the same pitch class in another octave', () => {
    expect(isCorrectTarget(prompt, { string: B, fret: 5 })).toBe(false); // E4, not E3
    expect(isCorrectTarget(prompt, { string: D, fret: 3 })).toBe(false);
  });
});

describe('shapeForPitches', () => {
  const { shapeForPitches } = require('@/domain/interval') as typeof import('@/domain/interval');

  it('finds a compact two-string shape for the pitches', () => {
    // C3 (48) and G3 (55): A string fret 3 + D string fret 5 (power-chord shape)
    const shape = shapeForPitches(48, 55)!;
    expect(shape.map(midiAt)).toEqual([48, 55]);
    expect(shape[0].string.index).not.toBe(shape[1].string.index);
    expect(Math.abs(shape[0].fret - shape[1].fret)).toBeLessThanOrEqual(MAX_SPAN);
  });

  it('handles descending pairs and every interval in the guitar register', () => {
    for (let root = 40; root <= 64; root++) {
      for (let semis = 1; semis <= 12; semis++) {
        const up = shapeForPitches(root, root + semis);
        expect(up).not.toBeNull();
        expect(up!.map(midiAt)).toEqual([root, root + semis]);
        const down = shapeForPitches(root + semis, root);
        expect(down!.map(midiAt)).toEqual([root + semis, root]);
      }
    }
  });

  it('returns null for pitches off the neck', () => {
    expect(shapeForPitches(30, 40)).toBeNull();
  });
});
