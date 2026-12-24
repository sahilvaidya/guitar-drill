const storage: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(storage[key] ?? null)),
  setItem: jest.fn((key: string, value: string) => { storage[key] = value; return Promise.resolve(); }),
  removeItem: jest.fn((key: string) => { delete storage[key]; return Promise.resolve(); }),
}));

import { usePracticeLog, resetPracticeLogLoader } from '@/store/usePracticeLog';
import { loadPracticeLog } from '@/services/practiceLogStore';
import { resetAllStats } from '@/services/statsStore';

let n = 0;
const st = () => usePracticeLog.getState();
const input = (minutes: number) => ({ day: 10, minutes, category: 'chords' as const, songId: null, notes: '' });

beforeEach(() => {
  Object.keys(storage).forEach(k => delete storage[k]);
  resetPracticeLogLoader();
  n = 0;
  usePracticeLog.setState({ entries: [], loaded: false, now: () => 500, newId: () => `id${n++}` });
});

describe('usePracticeLog', () => {
  it('adds, updates, removes and persists sessions', async () => {
    const a = (await st().add(input(20)))!;
    expect(a).toMatchObject({ id: 'id0', minutes: 20, createdAt: 500 });
    expect(await st().update(a.id, { ...input(30), notes: 'barre chords' })).toBe(true);
    expect((await loadPracticeLog())[0]).toMatchObject({ minutes: 30, notes: 'barre chords' });
    await st().remove(a.id);
    expect(await loadPracticeLog()).toEqual([]);
  });

  it('refuses invalid sessions', async () => {
    expect(await st().add(input(0))).toBeNull();
    expect(await st().update('missing', input(10))).toBe(false);
  });

  it('keeps sessions logged before the list loaded', async () => {
    storage.practiceLog = JSON.stringify([{ id: 'old', day: 9, minutes: 15, category: 'ear', createdAt: 1 }]);
    await st().add(input(10));
    expect((await loadPracticeLog()).map(e => e.id)).toEqual(['id0', 'old']);
  });

  it('is not erased by resetting stats', async () => {
    await st().add(input(10));
    await resetAllStats();
    expect(await loadPracticeLog()).toHaveLength(1);
  });
});
