import { create } from 'zustand';
import { ScaleId } from '@/domain/musicTheory';
import { FretRange, DEFAULT_FRET_RANGE } from '@/domain/fretRange';
import { ScaleDegreePrompt, generateScaleDegreePrompt } from '@/domain/fretboardScale';
import { loadFretRange } from '@/services/statsStore';

export type DegreeFeedback = { answer: string; isCorrect: boolean };

interface DrillStats {
  solved: number;
  firstTry: number;
  attempts: number;
  streak: number;
  bestStreak: number;
}

const EMPTY_STATS: DrillStats = { solved: 0, firstTry: 0, attempts: 0, streak: 0, bestStreak: 0 };

interface ScaleDegreeDrillState {
  root: string;
  scaleId: ScaleId;
  fretRange: FretRange;
  prompt: ScaleDegreePrompt | null;
  feedback: DegreeFeedback | null;
  missesThisPrompt: number;
  stats: DrillStats;
  // injectable for tests
  rng: () => number;

  /** Loads the active fret range from Settings and starts a fresh session. */
  initialize: (root: string, scaleId: ScaleId) => Promise<void>;
  /** Changes key or scale and restarts the session. */
  setKey: (root: string, scaleId: ScaleId) => void;
  submit: (answer: string) => void;
  nextPrompt: () => void;
}

export const useScaleDegreeDrill = create<ScaleDegreeDrillState>((set, get) => ({
  root: 'C',
  scaleId: 'major',
  fretRange: DEFAULT_FRET_RANGE,
  prompt: null,
  feedback: null,
  missesThisPrompt: 0,
  stats: EMPTY_STATS,
  rng: Math.random,

  initialize: async (root, scaleId) => {
    const fretRange = await loadFretRange();
    set({ fretRange });
    get().setKey(root, scaleId);
  },

  setKey: (root, scaleId) => {
    const prompt = generateScaleDegreePrompt(root, scaleId, get().fretRange, get().rng);
    set({ root, scaleId, prompt, feedback: null, missesThisPrompt: 0, stats: EMPTY_STATS });
  },

  submit: answer => {
    const { prompt, feedback, missesThisPrompt, stats } = get();
    if (!prompt || feedback?.isCorrect) return;
    const isCorrect = answer === prompt.tone.degree;
    if (isCorrect) {
      const streak = missesThisPrompt === 0 ? stats.streak + 1 : 0;
      set({
        feedback: { answer, isCorrect },
        stats: {
          solved: stats.solved + 1,
          firstTry: stats.firstTry + (missesThisPrompt === 0 ? 1 : 0),
          attempts: stats.attempts + 1,
          streak,
          bestStreak: Math.max(stats.bestStreak, streak),
        },
      });
    } else {
      set({
        feedback: { answer, isCorrect },
        missesThisPrompt: missesThisPrompt + 1,
        stats: { ...stats, attempts: stats.attempts + 1, streak: 0 },
      });
    }
  },

  nextPrompt: () => {
    const { root, scaleId, fretRange, rng, prompt } = get();
    set({
      prompt: generateScaleDegreePrompt(root, scaleId, fretRange, rng, prompt),
      feedback: null,
      missesThisPrompt: 0,
    });
  },
}));
