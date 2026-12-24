import {
  PROGRESSIONS, checkVoicing, generateProgressionPrompt, handPosition, progressionChords,
  promptKeyLabel, romanNumeral, suggestedTopStringTriads, ProgressionPrompt,
} from '@/domain/progressionTrainer';
import { GUITAR_STRINGS } from '@/domain/guitarString';
import { TRIAD_STRING_INDEXES } from '@/domain/triadShapes';

const [lowE, A, D, G, B, highE] = GUITAR_STRINGS;
const def = (id: string) => PROGRESSIONS.find(p => p.id === id)!;
const at = (string: typeof lowE, fret: number) => ({ string, fret });

describe('progression chords', () => {
  it('spells ii–V–I in G as Am D G', () => {
    const chords = progressionChords(7, def('ii-V-I'));
    expect(chords.map(c => c.symbol)).toEqual(['Am', 'D', 'G']);
    expect(chords.map(c => c.roman)).toEqual(['ii', 'V', 'I']);
    expect(chords[0].pitchClasses).toEqual([9, 0, 4]);
  });

  it('spells the minor loop i–VI–III–VII in A minor as Am F C G', () => {
    expect(progressionChords(9, def('i-VI-III-VII')).map(c => c.symbol)).toEqual(['Am', 'F', 'C', 'G']);
  });

  it('writes roman numerals by quality', () => {
    expect(romanNumeral(1, 'major')).toBe('I');
    expect(romanNumeral(2, 'minor')).toBe('ii');
    expect(romanNumeral(7, 'diminished')).toBe('vii°');
  });

  it('labels each progression with numerals that match its key', () => {
    for (const d of PROGRESSIONS) {
      const numerals = progressionChords(0, d).map(c => c.roman).join('–');
      expect(numerals).toBe(d.label);
    }
  });
});

describe('checkVoicing', () => {
  const [am] = progressionChords(7, def('ii-V-I'));

  it('accepts open Am and a barre Am', () => {
    const open = [at(A, 0), at(D, 2), at(G, 2), at(B, 1), at(highE, 0)];
    expect(checkVoicing(am, open)).toEqual({ ok: true });
    const barre = [at(lowE, 5), at(A, 7), at(D, 7), at(G, 5), at(B, 5), at(highE, 5)];
    expect(checkVoicing(am, barre)).toEqual({ ok: true });
  });

  it('explains what is wrong', () => {
    expect(checkVoicing(am, [at(A, 0), at(D, 2)])).toMatchObject({ ok: false, reason: 'tooFew' });
    expect(checkVoicing(am, [at(A, 0), at(D, 2), at(G, 1)])).toMatchObject({ ok: false, reason: 'wrongNotes', wrong: [8] });
    expect(checkVoicing(am, [at(A, 0), at(D, 2), at(G, 2)])).toMatchObject({ ok: false, reason: 'missingNotes', missing: [0] });
  });
});

describe('prompts and hints', () => {
  it('picks progressions of the chosen key quality and changes each time', () => {
    let s = 3;
    const rng = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    let prev: ProgressionPrompt | undefined;
    for (let i = 0; i < 100; i++) {
      const p = generateProgressionPrompt('minor', rng, prev);
      expect(p.def.keyQuality).toBe('minor');
      if (prev) expect(`${p.def.id}${p.keyPc}`).not.toBe(`${prev.def.id}${prev.keyPc}`);
      prev = p;
    }
  });

  it('names the key', () => {
    expect(promptKeyLabel({ keyPc: 3, def: def('I-IV-V') })).toBe('Eb major');
  });

  it('suggests a top-string triad that really is each chord', () => {
    for (const d of PROGRESSIONS) {
      for (let keyPc = 0; keyPc < 12; keyPc++) {
        const prompt = { keyPc, def: d };
        const chords = progressionChords(keyPc, d);
        suggestedTopStringTriads(prompt).forEach((t, i) => {
          const positions = t.shape.offsets.map((o, k) => ({
            string: GUITAR_STRINGS[TRIAD_STRING_INDEXES.strings123[k]],
            fret: t.baseFret + o,
          }));
          // a three-note triad is a valid voicing of its chord
          expect(checkVoicing(chords[i], positions)).toEqual({ ok: true });
        });
      }
    }
  });

  it('measures the hand position from fretted notes', () => {
    expect(handPosition([at(A, 0), at(D, 2), at(G, 4)])).toBe(3);
    expect(handPosition([at(A, 0)])).toBe(0);
  });
});
