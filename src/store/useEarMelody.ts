import { create } from 'zustand';
import { FretPosition } from '@/domain/fretPosition';
import {
  DEFAULT_EAR_MELODY_SETTINGS, EarMelodyPrompt, EarMelodySettings, MelodyLength,
  generateEarMelodyPrompt, isMelodyNoteCorrect,
} from '@/domain/earMelody';
import {
  EMPTY_EAR_MELODY_STATS, EarMelodyLifetimeStats,
  loadEarMelodySettings, loadEarMelodyStats, recordEarMelodyTap, saveEarMelodySettings,
} from '@/services/statsStore';

interface SessionStats {
  phrases: number;
  clean: number;
  streak: number;
}

const EMPTY_SESSION: SessionStats = { phrases: 0, clean: 0, streak: 0 };

interface EarMelodyState {
  prompt: EarMelodyPrompt | null;
  /** Index of the next note to tap. Equals the phrase length once solved. */
  index: number;
  /** Where each note was correctly tapped, in order. */
  found: FretPosition[];
  /** Wrong tap on the current note, flashed red. */
  wrongTap: FretPosition | null;
  missesThisPhrase: number;
  session: SessionStats;
  lifetime: EarMelodyLifetimeStats;
  settings: EarMelodySettings;
  // injectable for tests
  rng: () => number;

  initialize: () => Promise<void>;
  tap: (pos: FretPosition) => Promise<void>;
  nextPrompt: () => void;
  setLength: (length: MelodyLength) => Promise<void>;
}

export const useEarMelody = create<EarMelodyState>((set, get) => ({
  prompt: null,
  index: 0,
  found: [],
  wrongTap: null,
  missesThisPhrase: 0,
  session: EMPTY_SESSION,
  lifetime: EMPTY_EAR_MELODY_STATS,
  settings: DEFAULT_EAR_MELODY_SETTINGS,
  rng: Math.random,

  initialize: async () => {
    const [settings, lifetime] = await Promise.all([loadEarMelodySettings(), loadEarMelodyStats()]);
    set({ settings, lifetime, session: EMPTY_SESSION, prompt: null });
    get().nextPrompt();
  },

  tap: async pos => {
    const { prompt, index, found, missesThisPhrase, session } = get();
    if (!prompt || index >= prompt.degrees.length) return;
    const correct = isMelodyNoteCorrect(prompt, index, pos);
    if (!correct) {
      set({ wrongTap: pos, missesThisPhrase: missesThisPhrase + 1 });
      set({ lifetime: await recordEarMelodyTap({ correct: false }) });
      return;
    }
    const nextIndex = index + 1;
    const finished = nextIndex === prompt.degrees.length;
    const clean = missesThisPhrase === 0;
    const streak = finished ? (clean ? session.streak + 1 : 0) : session.streak;
    set({
      index: nextIndex,
      found: [...found, pos],
      wrongTap: null,
      session: finished
        ? { phrases: session.phrases + 1, clean: session.clean + (clean ? 1 : 0), streak }
        : session,
    });
    set({
      lifetime: await recordEarMelodyTap({
        correct: true,
        finishedPhrase: finished ? { clean, streak } : undefined,
      }),
    });
  },

  nextPrompt: () => {
    const { settings, rng, prompt } = get();
    set({
      prompt: generateEarMelodyPrompt(settings, rng, prompt ?? undefined),
      index: 0,
      found: [],
      wrongTap: null,
      missesThisPhrase: 0,
    });
  },

  setLength: async length => {
    const settings = { length };
    set({ settings });
    get().nextPrompt();
    await saveEarMelodySettings(settings);
  },
}));
