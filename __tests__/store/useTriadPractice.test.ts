const storage: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(storage[key] ?? null)),
  setItem: jest.fn((key: string, value: string) => { storage[key] = value; return Promise.resolve(); }),
  removeItem: jest.fn((key: string) => { delete storage[key]; return Promise.resolve(); }),
}));

import { useTriadPractice, isTriadSolved } from '@/store/useTriadPractice';
import { triadPitchClasses, triadPromptId } from '@/domain/triadPractice';
import {
  loadTriadPracticeMisses, loadTriadPracticeSet, loadTriadPracticeStats, resetAllStats,
} from '@/services/statsStore';

const st = () => useTriadPractice.getState();
const wrongPc = () => [...Array(12).keys()].find(pc => !triadPitchClasses(st().prompt!).includes(pc))!;

beforeEach(async () => {
  Object.keys(storage).forEach(k => delete storage[k]);
  let s = 6;
  useTriadPractice.setState({ rng: () => { s = (s * 9301 + 49297) % 233280; return s / 233280; } });
  await st().initialize();
});

describe('useTriadPractice', () => {
  it('collects the three notes in any order and counts a clean solve', async () => {
    const [r, t, f] = triadPitchClasses(st().prompt!);
    await st().tap(f);
    await st().tap(f); // already found: ignored
    await st().tap(r);
    expect(isTriadSolved(st())).toBe(false);
    await st().tap(t);
    expect(isTriadSolved(st())).toBe(true);
    expect(st().session).toEqual({ solved: 1, firstTry: 1, streak: 1 });
    expect(await loadTriadPracticeStats()).toMatchObject({ totalAnswers: 3, correctAnswers: 3, solvedFirstTry: 1 });
  });

  it('a wrong note flashes, breaks the streak and is remembered once per triad', async () => {
    const id = triadPromptId(st().prompt!);
    await st().tap(wrongPc());
    await st().tap(wrongPc());
    expect(st().wrongPc).toBe(wrongPc());
    expect(await loadTriadPracticeMisses()).toEqual([id]);
    for (const pc of triadPitchClasses(st().prompt!)) await st().tap(pc);
    expect(st().session).toEqual({ solved: 1, firstTry: 0, streak: 0 });
  });

  it('saves the triad set and resets stats with the others', async () => {
    await st().setPracticeSet('all');
    expect(await loadTriadPracticeSet()).toBe('all');
    await st().tap(wrongPc());
    await resetAllStats();
    expect(await loadTriadPracticeMisses()).toEqual([]);
    expect((await loadTriadPracticeStats()).totalAnswers).toBe(0);
    expect(await loadTriadPracticeSet()).toBe('all'); // a setting, kept on reset
  });
});
