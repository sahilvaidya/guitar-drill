const storage: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(storage[key] ?? null)),
  setItem: jest.fn((key: string, value: string) => { storage[key] = value; return Promise.resolve(); }),
  removeItem: jest.fn((key: string) => { delete storage[key]; return Promise.resolve(); }),
}));

import { useChordNaming } from '@/store/useChordNaming';
import { loadChordNamingStats, resetAllStats } from '@/services/statsStore';

const st = () => useChordNaming.getState();

beforeEach(async () => {
  Object.keys(storage).forEach(k => delete storage[k]);
  useChordNaming.setState({ rng: () => 0.37 });
  await st().initialize();
});

describe('useChordNaming', () => {
  it('grades answers against the chart name and saves stats', async () => {
    const right = st().prompt!.diagram.name;
    await st().submit(st().prompt!.choices.find(c => c !== right)!);
    await st().submit(right);
    expect(st().session).toEqual({ solved: 1, attempts: 2, streak: 0 });
    expect(await loadChordNamingStats()).toMatchObject({ totalAnswers: 2, correctAnswers: 1 });
    await resetAllStats();
    expect((await loadChordNamingStats()).totalAnswers).toBe(0);
  });

  it('can include barre chords in every key', () => {
    st().setSettings({ set: 'all' });
    expect(st().settings.set).toBe('all');
    expect(st().prompt).not.toBeNull();
  });
});
