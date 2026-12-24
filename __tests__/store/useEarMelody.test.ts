const storage: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(storage[key] ?? null)),
  setItem: jest.fn((key: string, value: string) => { storage[key] = value; return Promise.resolve(); }),
  removeItem: jest.fn((key: string) => { delete storage[key]; return Promise.resolve(); }),
}));

import { useEarMelody } from '@/store/useEarMelody';
import { melodyMidis } from '@/domain/earMelody';
import { GUITAR_STRINGS } from '@/domain/guitarString';
import { loadEarMelodySettings, loadEarMelodyStats, resetAllStats } from '@/services/statsStore';

/** A low-E-string position that sounds the pitch class of `midi`. */
const posFor = (midi: number) => ({ string: GUITAR_STRINGS[0], fret: ((midi % 12) - 4 + 12) % 12 });

async function tapWholePhrase() {
  for (const m of melodyMidis(useEarMelody.getState().prompt!)) await useEarMelody.getState().tap(posFor(m));
}

beforeEach(async () => {
  Object.keys(storage).forEach(k => delete storage[k]);
  let s = 17;
  useEarMelody.setState({ rng: () => { s = (s * 9301 + 49297) % 233280; return s / 233280; } });
  await useEarMelody.getState().initialize();
});

describe('useEarMelody', () => {
  it('advances note by note and finishes the phrase', async () => {
    const midis = melodyMidis(useEarMelody.getState().prompt!);
    await useEarMelody.getState().tap(posFor(midis[0]));
    expect(useEarMelody.getState().index).toBe(1);
    await useEarMelody.getState().tap(posFor(midis[1] + 6)); // tritone away: always wrong
    expect(useEarMelody.getState().index).toBe(1);
    expect(useEarMelody.getState().wrongTap).not.toBeNull();
    for (const m of midis.slice(1)) await useEarMelody.getState().tap(posFor(m));
    const st = useEarMelody.getState();
    expect(st.index).toBe(midis.length);
    expect(st.found).toHaveLength(midis.length);
    expect(st.session).toEqual({ phrases: 1, clean: 0, streak: 0 });
    expect(await loadEarMelodyStats()).toMatchObject({
      totalTaps: midis.length + 1, correctTaps: midis.length, phrasesSolved: 1, cleanPhrases: 0,
    });
    await useEarMelody.getState().tap(posFor(midis[0])); // ignored once solved
    expect((await loadEarMelodyStats()).totalTaps).toBe(midis.length + 1);
  });

  it('counts clean phrases in a streak', async () => {
    await tapWholePhrase();
    useEarMelody.getState().nextPrompt();
    await tapWholePhrase();
    expect(useEarMelody.getState().session).toEqual({ phrases: 2, clean: 2, streak: 2 });
    expect((await loadEarMelodyStats()).bestStreak).toBe(2);
  });

  it('saves the phrase length and uses it for the next phrase', async () => {
    await useEarMelody.getState().setLength(5);
    expect(await loadEarMelodySettings()).toEqual({ length: 5 });
    expect(useEarMelody.getState().prompt!.degrees).toHaveLength(5);
  });

  it('resets with the other stats', async () => {
    await tapWholePhrase();
    await resetAllStats();
    expect((await loadEarMelodyStats()).phrasesSolved).toBe(0);
  });
});
