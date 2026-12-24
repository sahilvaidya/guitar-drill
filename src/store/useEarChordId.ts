import { create } from 'zustand';
import { EarLevel } from '@/domain/earInterval';
import {
  DEFAULT_EAR_CHORD_SETTINGS, EarChordPrompt, EarChordQuality, EarChordSettings, EarChordStyle,
  generateEarChordPrompt,
} from '@/domain/earChord';
import {
  EMPTY_FRET_INTERVAL_STATS, EarChordLifetimeStats,
  loadEarChordSettings, loadEarChordStats, recordEarChordAttempt, saveEarChordSettings,
} from '@/services/statsStore';

export type EarChordFeedback = { answer: EarChordQuality; isCorrect: boolean };

interface SessionStats {
  solved: number;
  attempts: number;
  streak: number;
}

const EMPTY_SESSION: SessionStats = { solved: 0, attempts: 0, streak: 0 };

interface EarChordIdState {
  prompt: EarChordPrompt | null;
  feedback: EarChordFeedback | null;
  missesThisPrompt: number;
  session: SessionStats;
  lifetime: EarChordLifetimeStats;
  settings: EarChordSettings;
  // injectable for tests
  rng: () => number;

  initialize: () => Promise<void>;
  submit: (answer: EarChordQuality) => Promise<void>;
  nextPrompt: () => void;
  setLevel: (level: EarLevel) => Promise<void>;
  setStyle: (style: EarChordStyle) => Promise<void>;
}

export const useEarChordId = create<EarChordIdState>((set, get) => ({
  prompt: null,
  feedback: null,
  missesThisPrompt: 0,
  session: EMPTY_SESSION,
  lifetime: EMPTY_FRET_INTERVAL_STATS,
  settings: DEFAULT_EAR_CHORD_SETTINGS,
  rng: Math.random,

  initialize: async () => {
    const [settings, lifetime] = await Promise.all([loadEarChordSettings(), loadEarChordStats()]);
    set({
      settings,
      lifetime,
      session: EMPTY_SESSION,
      prompt: generateEarChordPrompt(settings, get().rng),
      feedback: null,
      missesThisPrompt: 0,
    });
  },

  submit: async answer => {
    const { prompt, feedback, missesThisPrompt, session } = get();
    if (!prompt || feedback?.isCorrect) return;
    const correct = answer === prompt.quality;
    const isFirstTry = missesThisPrompt === 0;
    const streak = correct && isFirstTry ? session.streak + 1 : 0;
    set({
      feedback: { answer, isCorrect: correct },
      missesThisPrompt: correct ? missesThisPrompt : missesThisPrompt + 1,
      session: {
        solved: session.solved + (correct ? 1 : 0),
        attempts: session.attempts + 1,
        streak,
      },
    });
    const lifetime = await recordEarChordAttempt({ correct, isFirstTry, currentStreak: streak });
    set({ lifetime });
  },

  nextPrompt: () => {
    const { settings, rng, prompt } = get();
    set({
      prompt: generateEarChordPrompt(settings, rng, prompt ?? undefined),
      feedback: null,
      missesThisPrompt: 0,
    });
  },

  setLevel: async level => {
    const settings = { ...get().settings, level };
    set({ settings });
    get().nextPrompt();
    await saveEarChordSettings(settings);
  },

  setStyle: async style => {
    const settings = { ...get().settings, style };
    set({ settings });
    get().nextPrompt();
    await saveEarChordSettings(settings);
  },
}));
