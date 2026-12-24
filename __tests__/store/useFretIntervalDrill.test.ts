const storage: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(storage[key] ?? null)),
  setItem: jest.fn((key: string, value: string) => { storage[key] = value; return Promise.resolve(); }),
  removeItem: jest.fn((key: string) => { delete storage[key]; return Promise.resolve(); }),
}));

import { useFretIntervalDrill, revealPositions } from '@/store/useFretIntervalDrill';
import { FRET_INTERVAL_SETS, midiAt } from '@/domain/interval';
import { INTERVAL_SEMITONES } from '@/domain/earInterval';
import { loadFretIntervalSettings, loadFretIntervalStats, resetAllStats } from '@/services/statsStore';

beforeEach(async () => {
  Object.keys(storage).forEach(k => delete storage[k]);
  let s = 11;
  useFretIntervalDrill.setState({ rng: () => { s = (s * 9301 + 49297) % 233280; return s / 233280; } });
  await useFretIntervalDrill.getState().initialize();
});

describe('useFretIntervalDrill', () => {
  it('names an interval: retry on a miss, solved on a hit, stats persisted', async () => {
    const st = useFretIntervalDrill.getState();
    const right = st.prompt!.interval;
    const wrong = FRET_INTERVAL_SETS.major.find(i => i !== right)!;
    await st.answer(wrong);
    expect(useFretIntervalDrill.getState()).toMatchObject({ wrongAnswer: wrong, solved: false });
    await useFretIntervalDrill.getState().answer(right);
    expect(useFretIntervalDrill.getState()).toMatchObject({ solved: true, wrongAnswer: null });
    expect(useFretIntervalDrill.getState().session).toEqual({ solved: 1, attempts: 2, streak: 0 });
    expect(await loadFretIntervalStats()).toMatchObject({ totalAnswers: 2, correctAnswers: 1, solvedFirstTry: 0 });
  });

  it('finds an interval by tapping; reveal lists every correct position', async () => {
    await useFretIntervalDrill.getState().setMode('find');
    const { prompt, fretRange } = useFretIntervalDrill.getState();
    await useFretIntervalDrill.getState().tap(prompt!.root); // ignored
    expect(useFretIntervalDrill.getState().session.attempts).toBe(0);
    const wrong = { string: prompt!.root.string, fret: prompt!.root.fret === 12 ? 11 : prompt!.root.fret + 1 };
    if (prompt!.interval !== 'm2') {
      await useFretIntervalDrill.getState().tap(wrong);
      expect(useFretIntervalDrill.getState().wrongTaps).toHaveLength(1);
    }
    await useFretIntervalDrill.getState().tap(prompt!.target);
    expect(useFretIntervalDrill.getState().solved).toBe(true);
    const reveal = revealPositions(prompt!, fretRange);
    expect(reveal.length).toBeGreaterThan(0);
    for (const p of reveal) {
      expect(midiAt(p) - midiAt(prompt!.root)).toBe(INTERVAL_SEMITONES[prompt!.interval]);
    }
  });

  it('saves mode and interval set', async () => {
    await useFretIntervalDrill.getState().setMode('find');
    await useFretIntervalDrill.getState().setIntervalSet('all');
    expect(await loadFretIntervalSettings()).toEqual({ mode: 'find', set: 'all' });
  });

  it('first-try solves build a streak, and the stats reset with the others', async () => {
    for (let i = 0; i < 3; i++) {
      await useFretIntervalDrill.getState().answer(useFretIntervalDrill.getState().prompt!.interval);
      useFretIntervalDrill.getState().nextPrompt();
    }
    expect(useFretIntervalDrill.getState().session.streak).toBe(3);
    expect((await loadFretIntervalStats()).bestStreak).toBe(3);
    await resetAllStats();
    expect((await loadFretIntervalStats()).totalAnswers).toBe(0);
  });
});
