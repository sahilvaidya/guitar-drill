import { create } from 'zustand';
import { FretPosition } from '@/domain/fretPosition';
import { GUITAR_STRINGS } from '@/domain/guitarString';
import { KeyQuality } from '@/domain/chordNumberPractice';
import {
  ProgressionPrompt, VoicingCheck, checkVoicing, generateProgressionPrompt, progressionChords,
} from '@/domain/progressionTrainer';

interface ProgressionTrainerState {
  keyQuality: KeyQuality;
  prompt: ProgressionPrompt | null;
  /** Index of the chord being found. Equals the progression length when finished. */
  index: number;
  /** Current selection: string index → fret (one note per string). */
  selection: Record<number, number>;
  /** Voicings already found, in order. */
  found: FretPosition[][];
  lastCheck: VoicingCheck | null;
  hintShown: boolean;
  progressionsDone: number;
  chordsFound: number;
  // injectable for tests
  rng: () => number;

  start: () => void;
  setKeyQuality: (q: KeyQuality) => void;
  tapPosition: (pos: FretPosition) => void;
  clearSelection: () => void;
  check: () => void;
  showHint: () => void;
}

export function selectionPositions(selection: Record<number, number>): FretPosition[] {
  return Object.entries(selection)
    .map(([s, fret]) => ({ string: GUITAR_STRINGS[Number(s)], fret }))
    .sort((a, b) => a.string.index - b.string.index);
}

export const useProgressionTrainer = create<ProgressionTrainerState>((set, get) => ({
  keyQuality: 'major',
  prompt: null,
  index: 0,
  selection: {},
  found: [],
  lastCheck: null,
  hintShown: false,
  progressionsDone: 0,
  chordsFound: 0,
  rng: Math.random,

  start: () => {
    const { keyQuality, rng, prompt } = get();
    set({
      prompt: generateProgressionPrompt(keyQuality, rng, prompt ?? undefined),
      index: 0, selection: {}, found: [], lastCheck: null, hintShown: false,
    });
  },

  setKeyQuality: keyQuality => {
    set({ keyQuality });
    get().start();
  },

  tapPosition: pos => {
    const { selection, prompt, index } = get();
    if (!prompt || index >= prompt.def.numbers.length) return;
    const next = { ...selection };
    if (next[pos.string.index] === pos.fret) delete next[pos.string.index]; // tap again to mute
    else next[pos.string.index] = pos.fret;
    set({ selection: next, lastCheck: null });
  },

  clearSelection: () => set({ selection: {}, lastCheck: null }),

  check: () => {
    const { prompt, index, selection, found, progressionsDone, chordsFound } = get();
    if (!prompt || index >= prompt.def.numbers.length) return;
    const chord = progressionChords(prompt.keyPc, prompt.def)[index];
    const positions = selectionPositions(selection);
    const result = checkVoicing(chord, positions);
    if (!result.ok) {
      set({ lastCheck: result });
      return;
    }
    const nextIndex = index + 1;
    const finished = nextIndex === prompt.def.numbers.length;
    set({
      lastCheck: result,
      found: [...found, positions],
      index: nextIndex,
      selection: {},
      chordsFound: chordsFound + 1,
      progressionsDone: progressionsDone + (finished ? 1 : 0),
    });
  },

  showHint: () => set({ hintShown: true }),
}));
