import { create, StoreApi, UseBoundStore } from 'zustand';
import { DrillLifetimeStats } from '@/services/statsStore';

/**
 * A small factory for "one prompt, pick the answer, retry until right" drills
 * with session and lifetime stats. Each drill supplies how to make a prompt,
 * what its right answer is, and where its stats are stored.
 */

export interface AnswerDrillSession {
  solved: number;
  attempts: number;
  streak: number;
}

export interface AnswerDrillState<P, S> {
  settings: S;
  prompt: P | null;
  feedback: { answer: string; isCorrect: boolean } | null;
  missesThisPrompt: number;
  session: AnswerDrillSession;
  lifetime: DrillLifetimeStats;
  rng: () => number;

  initialize: () => Promise<void>;
  submit: (answer: string) => Promise<void>;
  nextPrompt: () => void;
  setSettings: (settings: S) => void;
}

export interface AnswerDrillConfig<P, S> {
  defaultSettings: S;
  makePrompt: (settings: S, rng: () => number, previous: P | null) => P;
  answerOf: (prompt: P) => string;
  loadStats: () => Promise<DrillLifetimeStats>;
  recordAttempt: (p: { correct: boolean; isFirstTry: boolean; currentStreak: number }) => Promise<DrillLifetimeStats>;
}

const EMPTY_SESSION: AnswerDrillSession = { solved: 0, attempts: 0, streak: 0 };
const EMPTY_LIFETIME: DrillLifetimeStats = { totalAnswers: 0, correctAnswers: 0, solvedFirstTry: 0, bestStreak: 0 };

export function createAnswerDrill<P, S>(
  config: AnswerDrillConfig<P, S>,
): UseBoundStore<StoreApi<AnswerDrillState<P, S>>> {
  return create<AnswerDrillState<P, S>>((set, get) => ({
    settings: config.defaultSettings,
    prompt: null,
    feedback: null,
    missesThisPrompt: 0,
    session: EMPTY_SESSION,
    lifetime: EMPTY_LIFETIME,
    rng: Math.random,

    initialize: async () => {
      const lifetime = await config.loadStats();
      set({ lifetime, session: EMPTY_SESSION, prompt: null });
      get().nextPrompt();
    },

    submit: async answer => {
      const { prompt, feedback, missesThisPrompt, session } = get();
      if (!prompt || feedback?.isCorrect) return;
      const correct = answer === config.answerOf(prompt);
      const isFirstTry = missesThisPrompt === 0;
      const streak = correct && isFirstTry ? session.streak + 1 : 0;
      set({
        feedback: { answer, isCorrect: correct },
        missesThisPrompt: correct ? missesThisPrompt : missesThisPrompt + 1,
        session: { solved: session.solved + (correct ? 1 : 0), attempts: session.attempts + 1, streak },
      });
      set({ lifetime: await config.recordAttempt({ correct, isFirstTry, currentStreak: streak }) });
    },

    nextPrompt: () => {
      const { settings, rng, prompt } = get();
      set({ prompt: config.makePrompt(settings, rng, prompt), feedback: null, missesThisPrompt: 0 });
    },

    setSettings: settings => {
      set({ settings });
      get().nextPrompt();
    },
  }));
}
