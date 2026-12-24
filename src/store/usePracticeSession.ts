import { create } from 'zustand';
import { QuizPrompt } from '@/domain/quizPrompt';
import { NoteName } from '@/domain/noteName';
import { NotePracticeMode, DEFAULT_PRACTICE_MODE } from '@/domain/notePracticeMode';
import { FretRange, DEFAULT_FRET_RANGE } from '@/domain/fretRange';
import {
  AccidentalDisplay, naturalNotes, displayChromaticChoices, normalizeToCanonical,
} from '@/domain/noteName';
import { StringSelection, ALL_STRINGS } from '@/domain/stringSelection';
import { evaluate, hasPlayablePositions, QuizEngineConfig } from '@/services/quizEngine';
import { makeWeightedPrompt } from '@/services/adaptiveEngine';
import {
  LifetimeStats,
  EMPTY_LIFETIME_STATS,
  PromptTimingStats,
  RecentMiss,
  loadLifetimeStats,
  loadPracticeMode,
  loadFretRange,
  loadStringSelection,
  loadRecentMisses,
  loadTimingStats,
  recordAttempt,
  recordMiss,
  recordCorrectAnswerDuration,
  savePracticeMode,
  saveFretRange,
  saveStringSelection,
} from '@/services/statsStore';

export type Feedback = { answer: string; isCorrect: boolean };

interface SessionStats {
  solvedPrompts: number;
  attempts: number;
  streak: number;
  incorrectThisPrompt: number;
}

interface PracticeSessionState {
  // session state
  prompt: QuizPrompt | null;
  feedback: Feedback | null;
  sessionStats: SessionStats;
  accidentalDisplay: AccidentalDisplay;
  // lifetime / persisted
  lifetimeStats: LifetimeStats;
  mode: NotePracticeMode;
  fretRange: FretRange;
  strings: StringSelection;
  /** True when the current settings leave no notes to quiz. */
  noPlayableNotes: boolean;
  timingStats: PromptTimingStats;
  recentMisses: RecentMiss[];
  // timing
  promptPresentedAt: number | null;
  lastCorrectDuration: number | null;
  // injectable for tests
  now: () => number;
}

interface PracticeSessionActions {
  initialize: () => Promise<void>;
  submit: (answer: string) => Promise<void>;
  nextPrompt: () => void;
  setMode: (mode: NotePracticeMode) => Promise<void>;
  setFretRange: (range: FretRange) => Promise<void>;
  setStrings: (strings: StringSelection) => Promise<void>;
}

const initialSessionStats: SessionStats = {
  solvedPrompts: 0,
  attempts: 0,
  streak: 0,
  incorrectThisPrompt: 0,
};

function engineConfig(state: Pick<PracticeSessionState, 'mode' | 'fretRange' | 'strings'>): QuizEngineConfig {
  return { mode: state.mode, fretRange: state.fretRange, strings: state.strings };
}

/** A weighted prompt, or null when the settings leave no playable positions. */
function promptFor(config: QuizEngineConfig, misses: RecentMiss[], exclude?: QuizPrompt): QuizPrompt | null {
  return hasPlayablePositions(config) ? makeWeightedPrompt(config, misses, exclude) : null;
}

function randomAccidentalDisplay(): AccidentalDisplay {
  return Math.random() < 0.5 ? 'sharp' : 'flat';
}

export const usePracticeSession = create<PracticeSessionState & PracticeSessionActions>(
  (set, get) => ({
    prompt: null,
    feedback: null,
    sessionStats: initialSessionStats,
    accidentalDisplay: 'sharp',
    lifetimeStats: EMPTY_LIFETIME_STATS,
    mode: DEFAULT_PRACTICE_MODE,
    fretRange: DEFAULT_FRET_RANGE,
    strings: ALL_STRINGS,
    noPlayableNotes: false,
    timingStats: { recentDurations: [], averageDuration: null },
    recentMisses: [],
    promptPresentedAt: null,
    lastCorrectDuration: null,
    now: () => Date.now(),

    initialize: async () => {
      const [lifetimeStats, mode, fretRange, strings, recentMisses, timingStats] = await Promise.all([
        loadLifetimeStats(),
        loadPracticeMode(),
        loadFretRange(),
        loadStringSelection(),
        loadRecentMisses(),
        loadTimingStats(),
      ]);
      const config: QuizEngineConfig = { mode, fretRange, strings };
      const prompt = promptFor(config, recentMisses);
      set({
        lifetimeStats,
        mode,
        fretRange,
        strings,
        noPlayableNotes: prompt === null,
        recentMisses,
        timingStats,
        prompt,
        accidentalDisplay: randomAccidentalDisplay(),
        promptPresentedAt: Date.now(),
      });
    },

    submit: async (answer: string) => {
      const state = get();
      if (!state.prompt || state.feedback?.isCorrect) return;

      const canonical = normalizeToCanonical(answer);
      const correct = evaluate(canonical, state.prompt);
      const duration = state.promptPresentedAt ? (state.now() - state.promptPresentedAt) / 1000 : null;
      const isFirstTry = state.sessionStats.incorrectThisPrompt === 0;

      const newStreak = correct ? state.sessionStats.streak + 1 : 0;
      const newAttempts = state.sessionStats.attempts + 1;
      const newIncorrectThisPrompt = correct ? state.sessionStats.incorrectThisPrompt : state.sessionStats.incorrectThisPrompt + 1;

      set(s => ({
        feedback: { answer, isCorrect: correct },
        sessionStats: {
          ...s.sessionStats,
          attempts: newAttempts,
          streak: newStreak,
          incorrectThisPrompt: newIncorrectThisPrompt,
        },
        lastCorrectDuration: correct && duration !== null ? duration : null,
      }));

      // persist
      await recordAttempt({
        correct,
        currentStreak: newStreak,
        isFirstTry,
        isSolvedPrompt: correct && isFirstTry,
      });

      if (!correct && state.prompt) {
        const miss: RecentMiss = {
          position: { stringIndex: state.prompt.position.string.index, fret: state.prompt.position.fret },
          correct: state.prompt.correctAnswer,
          selected: canonical,
        };
        await recordMiss(miss);
        const misses = await loadRecentMisses();
        set({ recentMisses: misses });
      }

      if (correct && duration !== null) {
        await recordCorrectAnswerDuration(duration);
        const timingStats = await loadTimingStats();
        set({ timingStats });
      }

      const lifetime = await loadLifetimeStats();
      set({ lifetimeStats: lifetime });
    },

    nextPrompt: () => {
      const state = get();
      const config = engineConfig(state);
      const next = promptFor(config, state.recentMisses, state.prompt ?? undefined);
      if (!next) return;
      set(s => ({
        prompt: next,
        feedback: null,
        accidentalDisplay: randomAccidentalDisplay(),
        promptPresentedAt: s.now(),
        lastCorrectDuration: null,
        sessionStats: {
          ...s.sessionStats,
          solvedPrompts: s.feedback?.isCorrect ? s.sessionStats.solvedPrompts + 1 : s.sessionStats.solvedPrompts,
          incorrectThisPrompt: 0,
        },
      }));
    },

    setMode: async (mode: NotePracticeMode) => {
      await savePracticeMode(mode);
      const config = engineConfig({ mode, fretRange: get().fretRange, strings: get().strings });
      const prompt = promptFor(config, get().recentMisses);
      set({ mode, prompt, noPlayableNotes: prompt === null, feedback: null, accidentalDisplay: randomAccidentalDisplay(), promptPresentedAt: get().now() });
    },

    setFretRange: async (range: FretRange) => {
      await saveFretRange(range);
      const config = engineConfig({ mode: get().mode, fretRange: range, strings: get().strings });
      const prompt = promptFor(config, get().recentMisses);
      set({ fretRange: range, prompt, noPlayableNotes: prompt === null, feedback: null, accidentalDisplay: randomAccidentalDisplay(), promptPresentedAt: get().now() });
    },

    setStrings: async (strings: StringSelection) => {
      await saveStringSelection(strings);
      const config = engineConfig({ mode: get().mode, fretRange: get().fretRange, strings });
      const prompt = promptFor(config, get().recentMisses);
      set({ strings, prompt, noPlayableNotes: prompt === null, feedback: null, accidentalDisplay: randomAccidentalDisplay(), promptPresentedAt: get().now() });
    },
  })
);

export function useAnswerChoices(): string[] {
  const mode = usePracticeSession(s => s.mode);
  const accidentalDisplay = usePracticeSession(s => s.accidentalDisplay);
  if (mode === 'chromatic') return displayChromaticChoices(accidentalDisplay);
  return naturalNotes;
}
