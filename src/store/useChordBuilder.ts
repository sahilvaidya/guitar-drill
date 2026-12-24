import { create } from 'zustand';
import { FretPosition } from '@/domain/fretPosition';
import {
  BuildResult, ChordBuilderLevel, ChordBuilderTarget, checkBuild, generateChordBuilderTarget,
} from '@/domain/chordBuilder';
import {
  DrillLifetimeStats, loadChordBuilderStats, recordChordBuilderAttempt,
} from '@/services/statsStore';
import { selectionPositions } from './useProgressionTrainer';
import { AnswerDrillSession } from './useAnswerDrill';

const EMPTY_SESSION: AnswerDrillSession = { solved: 0, attempts: 0, streak: 0 };
const EMPTY_LIFETIME: DrillLifetimeStats = { totalAnswers: 0, correctAnswers: 0, solvedFirstTry: 0, bestStreak: 0 };

interface ChordBuilderState {
  level: ChordBuilderLevel;
  target: ChordBuilderTarget | null;
  /** string index → fret, one note per string */
  selection: Record<number, number>;
  result: BuildResult | null;
  missesThisPrompt: number;
  shownExample: boolean;
  session: AnswerDrillSession;
  lifetime: DrillLifetimeStats;
  rng: () => number;

  initialize: () => Promise<void>;
  setLevel: (level: ChordBuilderLevel) => void;
  tapPosition: (pos: FretPosition) => void;
  clear: () => void;
  check: () => Promise<void>;
  showExample: () => void;
  next: () => void;
}

export const useChordBuilder = create<ChordBuilderState>((set, get) => ({
  level: 'triads',
  target: null,
  selection: {},
  result: null,
  missesThisPrompt: 0,
  shownExample: false,
  session: EMPTY_SESSION,
  lifetime: EMPTY_LIFETIME,
  rng: Math.random,

  initialize: async () => {
    set({ lifetime: await loadChordBuilderStats(), session: EMPTY_SESSION, target: null });
    get().next();
  },

  setLevel: level => {
    set({ level });
    get().next();
  },

  tapPosition: pos => {
    if (get().result?.ok) return;
    const next = { ...get().selection };
    if (next[pos.string.index] === pos.fret) delete next[pos.string.index];
    else next[pos.string.index] = pos.fret;
    set({ selection: next, result: null });
  },

  clear: () => set({ selection: {}, result: null }),

  check: async () => {
    const { target, selection, missesThisPrompt, session, result: prev, shownExample } = get();
    if (!target || prev?.ok) return;
    const result = checkBuild(target, selectionPositions(selection));
    // Looking at the example first doesn't count as a first-try solve
    const isFirstTry = missesThisPrompt === 0 && !shownExample;
    const streak = result.ok && isFirstTry ? session.streak + 1 : 0;
    set({
      result,
      missesThisPrompt: result.ok ? missesThisPrompt : missesThisPrompt + 1,
      session: { solved: session.solved + (result.ok ? 1 : 0), attempts: session.attempts + 1, streak },
    });
    set({ lifetime: await recordChordBuilderAttempt({ correct: result.ok, isFirstTry, currentStreak: streak }) });
  },

  showExample: () => set({ shownExample: true }),

  next: () => {
    const { level, rng, target } = get();
    set({
      target: generateChordBuilderTarget(level, rng, target),
      selection: {}, result: null, missesThisPrompt: 0, shownExample: false,
    });
  },
}));
