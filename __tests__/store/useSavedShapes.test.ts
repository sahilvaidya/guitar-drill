const storage: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(storage[key] ?? null)),
  setItem: jest.fn((key: string, value: string) => { storage[key] = value; return Promise.resolve(); }),
}));

import { useSavedShapes, resetSavedShapesLoader } from '@/store/useSavedShapes';
import { loadSavedShapes } from '@/services/libraryStore';
import { DiagramSnapshot, diagramKey } from '@/domain/savedDiagram';
import { OPEN_CHORDS } from '@/domain/chordShapes';

const chord: DiagramSnapshot = {
  kind: 'chord', name: 'C', frets: OPEN_CHORDS[0].frets, baseFret: 1, rootPc: 0,
};

beforeEach(() => {
  Object.keys(storage).forEach(k => delete storage[k]);
  resetSavedShapesLoader();
  useSavedShapes.setState({ saved: [], loaded: false, now: () => 42 });
});

describe('useSavedShapes', () => {
  it('stars, persists, and un-stars a diagram', async () => {
    expect(await useSavedShapes.getState().toggle(chord)).toBe(true);
    expect(await loadSavedShapes()).toEqual([{ key: diagramKey(chord), diagram: chord, savedAt: 42 }]);
    expect(await useSavedShapes.getState().toggle(chord)).toBe(false);
    expect(await loadSavedShapes()).toEqual([]);
  });

  it('loads existing saves before the first toggle so nothing is overwritten', async () => {
    const other: DiagramSnapshot = { ...chord, name: 'Am', frets: [-1, 0, 2, 2, 1, 0], rootPc: 9 };
    storage.savedShapes = JSON.stringify([{ key: diagramKey(other), diagram: other, savedAt: 1 }]);
    await useSavedShapes.getState().toggle(chord);
    expect((await loadSavedShapes()).map(s => s.diagram.kind === 'chord' && s.diagram.name)).toEqual(['C', 'Am']);
  });

  it('shares one load between concurrent callers', async () => {
    const AsyncStorage = require('@react-native-async-storage/async-storage');
    AsyncStorage.getItem.mockClear();
    await Promise.all([
      useSavedShapes.getState().ensureLoaded(),
      useSavedShapes.getState().ensureLoaded(),
    ]);
    expect(AsyncStorage.getItem).toHaveBeenCalledTimes(1);
    expect(useSavedShapes.getState().loaded).toBe(true);
  });

  it('removes by key', async () => {
    await useSavedShapes.getState().toggle(chord);
    await useSavedShapes.getState().remove(diagramKey(chord));
    expect(useSavedShapes.getState().saved).toEqual([]);
  });

  it('ignores corrupt storage', async () => {
    storage.savedShapes = '{bad';
    await useSavedShapes.getState().ensureLoaded();
    expect(useSavedShapes.getState().saved).toEqual([]);
  });
});
