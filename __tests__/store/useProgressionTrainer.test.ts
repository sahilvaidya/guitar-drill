import { useProgressionTrainer } from '@/store/useProgressionTrainer';
import { progressionChords } from '@/domain/progressionTrainer';
import { GUITAR_STRINGS } from '@/domain/guitarString';

const st = () => useProgressionTrainer.getState();

/** One position per string 3–5 sounding each chord tone (works for any triad). */
function playChord(pcs: number[]) {
  pcs.forEach((pc, i) => {
    const string = GUITAR_STRINGS[3 + i];
    st().tapPosition({ string, fret: ((pc - string.openPitchClass) % 12 + 12) % 12 });
  });
}

beforeEach(() => {
  let s = 9;
  useProgressionTrainer.setState({
    prompt: null, keyQuality: 'major', progressionsDone: 0, chordsFound: 0,
    rng: () => { s = (s * 9301 + 49297) % 233280; return s / 233280; },
  });
  st().start();
});

describe('useProgressionTrainer', () => {
  it('walks through the progression chord by chord', () => {
    const chords = progressionChords(st().prompt!.keyPc, st().prompt!.def);
    chords.forEach((c, i) => {
      expect(st().index).toBe(i);
      playChord(c.pitchClasses);
      st().check();
      expect(st().lastCheck).toEqual({ ok: true });
      expect(st().selection).toEqual({});
    });
    expect(st().index).toBe(chords.length);
    expect(st()).toMatchObject({ chordsFound: chords.length, progressionsDone: 1 });
    expect(st().found).toHaveLength(chords.length);
  });

  it('keeps the selection and explains a wrong voicing', () => {
    const chord = progressionChords(st().prompt!.keyPc, st().prompt!.def)[0];
    playChord(chord.pitchClasses.slice(0, 2));
    st().check();
    expect(st().lastCheck).toMatchObject({ ok: false, reason: 'tooFew' });
    expect(Object.keys(st().selection)).toHaveLength(2);
    expect(st().index).toBe(0);
  });

  it('tapping the same fret again mutes the string', () => {
    const pos = { string: GUITAR_STRINGS[2], fret: 5 };
    st().tapPosition(pos);
    st().tapPosition(pos);
    expect(st().selection).toEqual({});
  });

  it('switching to minor keys starts a minor progression', () => {
    st().setKeyQuality('minor');
    expect(st().prompt!.def.keyQuality).toBe('minor');
    expect(st().index).toBe(0);
  });
});
