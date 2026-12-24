const storage: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(storage[key] ?? null)),
  setItem: jest.fn((key: string, value: string) => { storage[key] = value; return Promise.resolve(); }),
  removeItem: jest.fn((key: string) => { delete storage[key]; return Promise.resolve(); }),
}));

import { useEarChordId } from '@/store/useEarChordId';
import { EAR_CHORD_LEVELS } from '@/domain/earChord';
import { loadEarChordSettings, loadEarChordStats, resetAllStats } from '@/services/statsStore';

beforeEach(async () => {
  Object.keys(storage).forEach(k => delete storage[k]);
  let s = 3;
  useEarChordId.setState({ rng: () => { s = (s * 9301 + 49297) % 233280; return s / 233280; } });
  await useEarChordId.getState().initialize();
});

describe('useEarChordId', () => {
  it('retries on a miss and records lifetime stats', async () => {
    const right = useEarChordId.getState().prompt!.quality;
    const wrong = EAR_CHORD_LEVELS.beginner.find(q => q !== right)!;
    await useEarChordId.getState().submit(wrong);
    expect(useEarChordId.getState().feedback).toEqual({ answer: wrong, isCorrect: false });
    await useEarChordId.getState().submit(right);
    expect(useEarChordId.getState().session).toEqual({ solved: 1, attempts: 2, streak: 0 });
    expect(await loadEarChordStats()).toMatchObject({ totalAnswers: 2, correctAnswers: 1, solvedFirstTry: 0 });
  });

  it('builds a streak from first-try answers and ignores taps after solving', async () => {
    for (let i = 0; i < 3; i++) {
      await useEarChordId.getState().submit(useEarChordId.getState().prompt!.quality);
      await useEarChordId.getState().submit('aug');
      useEarChordId.getState().nextPrompt();
    }
    expect(useEarChordId.getState().session).toEqual({ solved: 3, attempts: 3, streak: 3 });
    expect((await loadEarChordStats()).bestStreak).toBe(3);
  });

  it('saves level and playback style, and new prompts follow them', async () => {
    await useEarChordId.getState().setLevel('advanced');
    await useEarChordId.getState().setStyle('arpeggio');
    expect(await loadEarChordSettings()).toEqual({ level: 'advanced', style: 'arpeggio' });
    expect(useEarChordId.getState().prompt!.style).toBe('arpeggio');
  });

  it('resets with the other stats', async () => {
    await useEarChordId.getState().submit(useEarChordId.getState().prompt!.quality);
    await resetAllStats();
    expect((await loadEarChordStats()).totalAnswers).toBe(0);
  });
});
