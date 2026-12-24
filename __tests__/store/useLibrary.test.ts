const storage: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(storage[key] ?? null)),
  setItem: jest.fn((key: string, value: string) => { storage[key] = value; return Promise.resolve(); }),
}));

import { useLibrary, resetLibraryLoader } from '@/store/useLibrary';
import { loadLibraryEntries } from '@/services/libraryStore';

let t: number;
let n: number;

beforeEach(() => {
  Object.keys(storage).forEach(k => delete storage[k]);
  resetLibraryLoader();
  t = 100;
  n = 0;
  useLibrary.setState({ entries: [], loaded: false, now: () => t, newId: () => `id${n++}` });
});

const note = (label: string) => ({ type: 'note' as const, label, text: '', diagram: null });

describe('useLibrary', () => {
  it('adds, persists and reloads entries', async () => {
    const e = await useLibrary.getState().add(note('  Metronome tip '));
    expect(e).toMatchObject({ id: 'id0', label: 'Metronome tip', createdAt: 100, updatedAt: 100 });
    expect((await loadLibraryEntries()).map(x => x.label)).toEqual(['Metronome tip']);
    useLibrary.setState({ entries: [], loaded: false });
    resetLibraryLoader();
    await useLibrary.getState().ensureLoaded();
    expect(useLibrary.getState().entries).toHaveLength(1);
  });

  it('refuses entries without a label', async () => {
    expect(await useLibrary.getState().add(note('   '))).toBeNull();
    expect(useLibrary.getState().entries).toEqual([]);
  });

  it('updates the entry and its edit time, keeping when it was created', async () => {
    const e = (await useLibrary.getState().add(note('One')))!;
    t = 200;
    expect(await useLibrary.getState().update(e.id, { ...note('One'), type: 'scale', text: 'more' })).toBe(true);
    expect(useLibrary.getState().entries[0]).toMatchObject({ type: 'scale', text: 'more', createdAt: 100, updatedAt: 200 });
    expect(await useLibrary.getState().update('missing', note('x'))).toBe(false);
  });

  it('removes entries', async () => {
    const e = (await useLibrary.getState().add(note('One')))!;
    await useLibrary.getState().remove(e.id);
    expect(await loadLibraryEntries()).toEqual([]);
  });

  it('keeps stored entries when adding before the screen finished loading', async () => {
    storage.libraryEntries = JSON.stringify([{ id: 'old', label: 'Old', type: 'chord', createdAt: 1, updatedAt: 1 }]);
    await useLibrary.getState().add(note('New'));
    expect((await loadLibraryEntries()).map(x => x.id)).toEqual(['id0', 'old']);
  });
});
