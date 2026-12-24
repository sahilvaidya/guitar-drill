import { create } from 'zustand';
import { DiagramSnapshot, SavedShape, diagramKey, toggleSavedShape } from '@/domain/savedDiagram';
import { loadSavedShapes, saveSavedShapes } from '@/services/libraryStore';

interface SavedShapesState {
  saved: SavedShape[];
  loaded: boolean;
  // injectable for tests
  now: () => number;

  /** Loads once; concurrent callers share the same load. */
  ensureLoaded: () => Promise<void>;
  /** Stars or un-stars a diagram. Returns true when it is now saved. */
  toggle: (diagram: DiagramSnapshot) => Promise<boolean>;
  remove: (key: string) => Promise<void>;
}

let loading: Promise<void> | null = null;

/** Test helper: forget any in-flight load. */
export function resetSavedShapesLoader() {
  loading = null;
}

export const useSavedShapes = create<SavedShapesState>((set, get) => ({
  saved: [],
  loaded: false,
  now: () => Date.now(),

  ensureLoaded: () => {
    if (get().loaded) return Promise.resolve();
    if (!loading) {
      loading = loadSavedShapes().then(saved => {
        set({ saved, loaded: true });
      });
    }
    return loading;
  },

  toggle: async diagram => {
    await get().ensureLoaded();
    const updated = toggleSavedShape(get().saved, diagram, get().now());
    set({ saved: updated });
    await saveSavedShapes(updated);
    const key = diagramKey(diagram);
    return updated.some(s => s.key === key);
  },

  remove: async key => {
    await get().ensureLoaded();
    const updated = get().saved.filter(s => s.key !== key);
    set({ saved: updated });
    await saveSavedShapes(updated);
  },
}));
