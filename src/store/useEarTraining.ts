import { create } from 'zustand';
import {
  EarIntervalPrompt, EarDirectionSetting, EarLevel, IntervalAccuracy, IntervalName,
  generateEarIntervalPrompt, tallyFirstAnswer,
} from '@/domain/earInterval';
import {
  EarLifetimeStats, EMPTY_EAR_LIFETIME_STATS,
  EarTrainingSettings, DEFAULT_EAR_TRAINING_SETTINGS,
  loadEarLifetimeStats, loadEarTrainingSettings,
  recordEarIntervalAttempt, saveEarTrainingSettings,
  loadEarIntervalAccuracy, saveEarIntervalAccuracy,
} from '@/services/statsStore';

export type EarFeedback = { answer: IntervalName; isCorrect: boolean };

interface EarSessionStats {
  solvedPrompts: number;
  attempts: number;
  streak: number;
  incorrectThisPrompt: number;
}

interface EarTrainingState {
  prompt: EarIntervalPrompt | null;
  feedback: EarFeedback | null;
  sessionStats: EarSessionStats;
  lifetimeStats: EarLifetimeStats;
  settings: EarTrainingSettings;
  /** First-answer accuracy per interval; drives adaptive weighting and the breakdown. */
  accuracy: IntervalAccuracy;
  // injectable for tests
  rng: () => number;
}

interface EarTrainingActions {
  initialize: () => Promise<void>;
  submit: (answer: IntervalName) => Promise<void>;
  nextPrompt: () => void;
  setDirection: (direction: EarDirectionSetting) => Promise<void>;
  setLevel: (level: EarLevel) => Promise<void>;
  setShowOnFretboard: (on: boolean) => Promise<void>;
}

const initialSessionStats: EarSessionStats = {
  solvedPrompts: 0,
  attempts: 0,
  streak: 0,
  incorrectThisPrompt: 0,
};

export const useEarTraining = create<EarTrainingState & EarTrainingActions>(
  (set, get) => ({
    prompt: null,
    feedback: null,
    sessionStats: initialSessionStats,
    lifetimeStats: EMPTY_EAR_LIFETIME_STATS,
    settings: DEFAULT_EAR_TRAINING_SETTINGS,
    accuracy: {},
    rng: Math.random,

    initialize: async () => {
      const [lifetimeStats, settings, accuracy] = await Promise.all([
        loadEarLifetimeStats(),
        loadEarTrainingSettings(),
        loadEarIntervalAccuracy(),
      ]);
      const prompt = generateEarIntervalPrompt(settings, get().rng, undefined, accuracy);
      set({
        lifetimeStats,
        settings,
        accuracy,
        prompt,
        feedback: null,
        sessionStats: initialSessionStats,
      });
    },

    submit: async (answer: IntervalName) => {
      const state = get();
      if (!state.prompt || state.feedback?.isCorrect) return;

      const correct = answer === state.prompt.interval;
      const isFirstTry = state.sessionStats.incorrectThisPrompt === 0;
      const newStreak = correct ? state.sessionStats.streak + 1 : 0;

      set(s => ({
        feedback: { answer, isCorrect: correct },
        sessionStats: {
          ...s.sessionStats,
          attempts: s.sessionStats.attempts + 1,
          streak: newStreak,
          incorrectThisPrompt: correct
            ? s.sessionStats.incorrectThisPrompt
            : s.sessionStats.incorrectThisPrompt + 1,
        },
      }));

      if (isFirstTry) {
        const accuracy = tallyFirstAnswer(get().accuracy, state.prompt.interval, correct);
        set({ accuracy });
        await saveEarIntervalAccuracy(accuracy);
      }

      await recordEarIntervalAttempt({
        correct,
        currentStreak: newStreak,
        isFirstTry,
        isSolvedPrompt: correct && isFirstTry,
      });
      const lifetimeStats = await loadEarLifetimeStats();
      set({ lifetimeStats });
    },

    nextPrompt: () => {
      const state = get();
      const next = generateEarIntervalPrompt(
        state.settings, state.rng, state.prompt ?? undefined, state.accuracy,
      );
      set(s => ({
        prompt: next,
        feedback: null,
        sessionStats: {
          ...s.sessionStats,
          solvedPrompts: s.feedback?.isCorrect
            ? s.sessionStats.solvedPrompts + 1
            : s.sessionStats.solvedPrompts,
          incorrectThisPrompt: 0,
        },
      }));
    },

    setDirection: async (direction: EarDirectionSetting) => {
      const settings: EarTrainingSettings = { ...get().settings, direction };
      await saveEarTrainingSettings(settings);
      const prompt = generateEarIntervalPrompt(settings, get().rng, undefined, get().accuracy);
      set(s => ({
        settings,
        prompt,
        feedback: null,
        sessionStats: { ...s.sessionStats, incorrectThisPrompt: 0 },
      }));
    },

    setLevel: async (level: EarLevel) => {
      const settings: EarTrainingSettings = { ...get().settings, level };
      await saveEarTrainingSettings(settings);
      const prompt = generateEarIntervalPrompt(settings, get().rng, undefined, get().accuracy);
      set(s => ({
        settings,
        prompt,
        feedback: null,
        sessionStats: { ...s.sessionStats, incorrectThisPrompt: 0 },
      }));
    },

    setShowOnFretboard: async (on: boolean) => {
      const settings: EarTrainingSettings = { ...get().settings, showOnFretboard: on };
      set({ settings });
      await saveEarTrainingSettings(settings);
    },
  })
);
