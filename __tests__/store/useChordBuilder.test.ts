const storage: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(storage[key] ?? null)),
  setItem: jest.fn((key: string, value: string) => { storage[key] = value; return Promise.resolve(); }),
  removeItem: jest.fn((key: string) => { delete storage[key]; return Promise.resolve(); }),
}));

import { useChordBuilder } from '@/store/useChordBuilder';
import { GUITAR_STRINGS } from '@/domain/guitarString';
import { loadChordBuilderStats } from '@/services/statsStore';

const st = () => useChordBuilder.getState();
const INTERVALS: Record<string, number[]> = {
  major: [0, 4, 7], minor: [0, 3, 7], dim: [0, 3, 6], sus2: [0, 2, 7], sus4: [0, 5, 7],
};

/** Root on the A string, then the other tones on D, G, B. */
function build() {
  const { rootPc, quality } = st().target!;
  INTERVALS[quality].forEach((iv, i) => {
    const string = GUITAR_STRINGS[1 + i];
    st().tapPosition({ string, fret: (((rootPc + iv) - string.openPitchClass) % 12 + 12) % 12 });
  });
}

beforeEach(async () => {
  Object.keys(storage).forEach(k => delete storage[k]);
  useChordBuilder.setState({ rng: () => 0.42, level: 'triads' });
  await st().initialize();
});

describe('useChordBuilder', () => {
  it('builds the target and records a first-try solve', async () => {
    build();
    await st().check();
    expect(st().result).toMatchObject({ ok: true });
    expect(st().session).toEqual({ solved: 1, attempts: 1, streak: 1 });
    expect(await loadChordBuilderStats()).toMatchObject({ totalAnswers: 1, solvedFirstTry: 1 });
    st().tapPosition({ string: GUITAR_STRINGS[0], fret: 1 }); // locked after solving
    expect(st().selection[0]).toBeUndefined();
  });

  it('a wrong build is reported and the streak resets; peeking at a shape costs the first-try credit', async () => {
    st().tapPosition({ string: GUITAR_STRINGS[2], fret: 2 });
    await st().check();
    expect(st().result).toMatchObject({ ok: false });
    st().next();
    st().showExample();
    build();
    await st().check();
    expect(st().result!.ok).toBe(true);
    expect(st().session.streak).toBe(0);
    expect((await loadChordBuilderStats()).solvedFirstTry).toBe(0);
  });
});
