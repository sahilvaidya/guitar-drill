import { create } from 'zustand';
import { LibraryEntry, LibraryEntryInput, cleanEntryInput } from '@/domain/libraryEntry';
import { loadLibraryEntries, saveLibraryEntries } from '@/services/libraryStore';

interface LibraryState {
  entries: LibraryEntry[];
  loaded: boolean;
  // injectable for tests
  now: () => number;
  newId: () => string;

  ensureLoaded: () => Promise<void>;
  /** Returns the new entry, or null when the input has no label. */
  add: (input: LibraryEntryInput) => Promise<LibraryEntry | null>;
  /** Returns false when the input has no label or the entry is gone. */
  update: (id: string, input: LibraryEntryInput) => Promise<boolean>;
  remove: (id: string) => Promise<void>;
}

let loading: Promise<void> | null = null;

/** Test helper: forget any in-flight load. */
export function resetLibraryLoader() {
  loading = null;
}

export const useLibrary = create<LibraryState>((set, get) => ({
  entries: [],
  loaded: false,
  now: () => Date.now(),
  newId: () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,

  ensureLoaded: () => {
    if (get().loaded) return Promise.resolve();
    if (!loading) {
      loading = loadLibraryEntries().then(entries => {
        set({ entries, loaded: true });
      });
    }
    return loading;
  },

  add: async input => {
    const clean = cleanEntryInput(input);
    if (!clean) return null;
    await get().ensureLoaded();
    const t = get().now();
    const entry: LibraryEntry = { id: get().newId(), ...clean, createdAt: t, updatedAt: t };
    const updated = [entry, ...get().entries];
    set({ entries: updated });
    await saveLibraryEntries(updated);
    return entry;
  },

  update: async (id, input) => {
    const clean = cleanEntryInput(input);
    if (!clean) return false;
    await get().ensureLoaded();
    if (!get().entries.some(e => e.id === id)) return false;
    const t = get().now();
    const updated = get().entries.map(e => (e.id === id ? { ...e, ...clean, updatedAt: t } : e));
    set({ entries: updated });
    await saveLibraryEntries(updated);
    return true;
  },

  remove: async id => {
    await get().ensureLoaded();
    const updated = get().entries.filter(e => e.id !== id);
    set({ entries: updated });
    await saveLibraryEntries(updated);
  },
}));
