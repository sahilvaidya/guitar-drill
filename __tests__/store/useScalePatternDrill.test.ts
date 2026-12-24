const storage: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(storage[key] ?? null)),
  setItem: jest.fn((key: string, value: string) => { storage[key] = value; return Promise.resolve(); }),
  removeItem: jest.fn((key: string) => { delete storage[key]; return Promise.resolve(); }),
}));

import { useScalePatternDrill } from '@/store/useScalePatternDrill';
import { DEGREE_CHOICES } from '@/domain/scaleDegreeDrill';
import { loadScalePatternStats, resetAllStats } from '@/services/statsStore';

const st = () => useScalePatternDrill.getState();

beforeEach(async () => {
  Object.keys(storage).forEach(k => delete storage[k]);
  let s = 2;
  useScalePatternDrill.setState({ rng: () => { s = (s * 9301 + 49297) % 233280; return s / 233280; } });
  await st().initialize();
});

describe('answer drill store (scale degrees)', () => {
  it('retries on a miss, counts streaks, persists lifetime stats', async () => {
    const right = st().prompt!.target.degree;
    await st().submit(DEGREE_CHOICES.major.find(d => d !== right)!);
    expect(st().feedback!.isCorrect).toBe(false);
    await st().submit(right);
    expect(st().session).toEqual({ solved: 1, attempts: 2, streak: 0 });
    await st().submit(right); // ignored once solved
    st().nextPrompt();
    await st().submit(st().prompt!.target.degree);
    expect(st().session.streak).toBe(1);
    expect(await loadScalePatternStats()).toMatchObject({ totalAnswers: 3, correctAnswers: 2, solvedFirstTry: 1 });
  });

  it('switching to minor keys makes minor prompts', async () => {
    st().setSettings({ mode: 'minor' });
    expect(st().prompt!.mode).toBe('minor');
    expect(DEGREE_CHOICES.minor).toContain(st().prompt!.target.degree);
  });

  it('resets with the other stats', async () => {
    await st().submit(st().prompt!.target.degree);
    await resetAllStats();
    expect((await loadScalePatternStats()).totalAnswers).toBe(0);
  });
});
