import {
  DEGREE_CHOICES, MAX_FRET, boxPositions, boxShiftForKey, generateScaleDegreeDrillPrompt,
  promptKeyName, ScaleDegreeDrillPrompt,
} from '@/domain/scaleDegreeDrill';
import { SCALE_BOXES } from '@/domain/cagedShapes';
import { GUITAR_STRINGS } from '@/domain/guitarString';

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];

function lcg(seed: number) {
  let s = seed;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

describe('boxShiftForKey', () => {
  it('leaves C major boxes alone and moves them for other keys within frets 0–12', () => {
    for (const box of SCALE_BOXES) {
      const c = boxShiftForKey(box, 0, 'major');
      if (c !== null) expect(((c % 12) + 12) % 12).toBe(0);
      for (let key = 0; key < 12; key++) {
        const shift = boxShiftForKey(box, key, 'major');
        if (shift === null) continue;
        expect(((shift % 12) + 12) % 12).toBe(key);
        for (const p of boxPositions(box, shift, 'major')) {
          expect(p.fret).toBeGreaterThanOrEqual(0);
          expect(p.fret).toBeLessThanOrEqual(MAX_FRET);
        }
      }
    }
  });
});

describe('degrees in every key', () => {
  it('labels every note with its true degree in the target key', () => {
    for (const mode of ['major', 'minor'] as const) {
      const steps = mode === 'major' ? MAJOR : MINOR;
      for (let key = 0; key < 12; key++) {
        for (const box of SCALE_BOXES) {
          const shift = boxShiftForKey(box, key, mode);
          if (shift === null) continue;
          for (const p of boxPositions(box, shift, mode)) {
            const pc = (GUITAR_STRINGS[p.stringIndex].openPitchClass + p.fret) % 12;
            const interval = (pc - key + 12) % 12;
            const idx = steps.indexOf(interval);
            expect(idx).toBeGreaterThanOrEqual(0);
            expect(p.degree).toBe(DEGREE_CHOICES[mode][idx]);
          }
        }
      }
    }
  });
});

describe('generateScaleDegreeDrillPrompt', () => {
  it('targets a note of the drawn pattern and covers many keys', () => {
    const rng = lcg(13);
    const keys = new Set<number>();
    let prev: ScaleDegreeDrillPrompt | undefined;
    for (let i = 0; i < 200; i++) {
      const p = generateScaleDegreeDrillPrompt('major', rng, prev);
      expect(p.positions).toContainEqual(p.target);
      expect(DEGREE_CHOICES.major).toContain(p.target.degree);
      keys.add(p.keyPc);
      prev = p;
    }
    expect(keys.size).toBeGreaterThan(8);
  });

  it('names the key', () => {
    const p = generateScaleDegreeDrillPrompt('minor', () => 0);
    expect(promptKeyName(p)).toMatch(/ minor$/);
  });
});
