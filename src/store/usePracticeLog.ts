import { create } from 'zustand';
import { PracticeEntry, PracticeEntryInput, cleanPracticeInput } from '@/domain/practiceLog';
import { loadPracticeLog, savePracticeLog } from '@/services/practiceLogStore';

interface PracticeLogState {
  entries: PracticeEntry[];
  loaded: boolean;
  // injectable for tests
  now: () => number;
  newId: () => string;

  ensureLoaded: () => Promise<void>;
  add: (input: PracticeEntryInput) => Promise<PracticeEntry | null>;
  update: (id: string, input: PracticeEntryInput) => Promise<boolean>;
  remove: (id: string) => Promise<void>;
}

let loading: Promise<void> | null = null;

/** Test helper: forget any in-flight load. */
export function resetPracticeLogLoader() {
  loading = null;
}

export const usePracticeLog = create<PracticeLogState>((set, get) => ({
  entries: [],
  loaded: false,
  now: () => Date.now(),
  newId: () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,

  ensureLoaded: () => {
    if (get().loaded) return Promise.resolve();
    if (!loading) {
      loading = loadPracticeLog().then(entries => { set({ entries, loaded: true }); });
    }
    return loading;
  },

  add: async input => {
    const clean = cleanPracticeInput(input);
    if (!clean) return null;
    await get().ensureLoaded();
    const entry: PracticeEntry = { id: get().newId(), ...clean, createdAt: get().now() };
    const updated = [entry, ...get().entries];
    set({ entries: updated });
    await savePracticeLog(updated);
    return entry;
  },

  update: async (id, input) => {
    const clean = cleanPracticeInput(input);
    if (!clean) return false;
    await get().ensureLoaded();
    if (!get().entries.some(e => e.id === id)) return false;
    const updated = get().entries.map(e => (e.id === id ? { ...e, ...clean } : e));
    set({ entries: updated });
    await savePracticeLog(updated);
    return true;
  },

  remove: async id => {
    await get().ensureLoaded();
    const updated = get().entries.filter(e => e.id !== id);
    set({ entries: updated });
    await savePracticeLog(updated);
  },
}));
