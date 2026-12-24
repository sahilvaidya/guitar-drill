import { create } from 'zustand';
import { FretPosition, fretPositionId } from '@/domain/fretPosition';
import { FretRange, DEFAULT_FRET_RANGE } from '@/domain/fretRange';
import { IntervalName } from '@/domain/earInterval';
import {
  FRET_INTERVAL_SETS, FretIntervalMode, FretIntervalPrompt, FretIntervalSet,
  generateFretIntervalPrompt, isCorrectTarget, positionsForInterval,
} from '@/domain/interval';
import {
  DEFAULT_FRET_INTERVAL_SETTINGS, EMPTY_FRET_INTERVAL_STATS,
  FretIntervalLifetimeStats, FretIntervalSettings,
  loadFretIntervalSettings, loadFretIntervalStats, loadFretRange,
  recordFretIntervalAttempt, saveFretIntervalSettings,
} from '@/services/statsStore';

interface SessionStats {
  solved: number;
  attempts: number;
  streak: number;
}

const EMPTY_SESSION: SessionStats = { solved: 0, attempts: 0, streak: 0 };

interface FretIntervalDrillState {
  settings: FretIntervalSettings;
  fretRange: FretRange;
  prompt: FretIntervalPrompt | null;
  /** True once the current prompt is solved (waiting to auto-advance). */
  solved: boolean;
  /** Name mode: the last wrong answer, for button feedback. */
  wrongAnswer: IntervalName | null;
  /** Find mode: wrong taps on the current prompt. */
  wrongTaps: FretPosition[];
  missesThisPrompt: number;
  session: SessionStats;
  lifetime: FretIntervalLifetimeStats;
  initialized: boolean;
  // injectable for tests
  rng: () => number;

  initialize: () => Promise<void>;
  setMode: (mode: FretIntervalMode) => Promise<void>;
  setIntervalSet: (set: FretIntervalSet) => Promise<void>;
  answer: (interval: IntervalName) => Promise<void>;
  tap: (pos: FretPosition) => Promise<void>;
  nextPrompt: () => void;
}

export const useFretIntervalDrill = create<FretIntervalDrillState>((set, get) => {
  const freshPrompt = (previous: FretIntervalPrompt | null) => {
    const { settings, fretRange, rng } = get();
    return generateFretIntervalPrompt(FRET_INTERVAL_SETS[settings.set], fretRange, rng, previous);
  };

  const record = async (correct: boolean) => {
    const { missesThisPrompt, session } = get();
    const isFirstTry = missesThisPrompt === 0;
    const streak = correct ? (isFirstTry ? session.streak + 1 : 0) : 0;
    set({
      session: {
        solved: session.solved + (correct ? 1 : 0),
        attempts: session.attempts + 1,
        streak,
      },
      missesThisPrompt: correct ? missesThisPrompt : missesThisPrompt + 1,
      solved: correct,
    });
    const lifetime = await recordFretIntervalAttempt({ correct, isFirstTry, currentStreak: streak });
    set({ lifetime });
  };

  return {
    settings: DEFAULT_FRET_INTERVAL_SETTINGS,
    fretRange: DEFAULT_FRET_RANGE,
    prompt: null,
    solved: false,
    wrongAnswer: null,
    wrongTaps: [],
    missesThisPrompt: 0,
    session: EMPTY_SESSION,
    lifetime: EMPTY_FRET_INTERVAL_STATS,
    initialized: false,
    rng: Math.random,

    initialize: async () => {
      const [settings, fretRange, lifetime] = await Promise.all([
        loadFretIntervalSettings(), loadFretRange(), loadFretIntervalStats(),
      ]);
      set({ settings, fretRange, lifetime, session: EMPTY_SESSION, initialized: true });
      get().nextPrompt();
    },

    setMode: async mode => {
      const settings = { ...get().settings, mode };
      set({ settings });
      get().nextPrompt();
      await saveFretIntervalSettings(settings);
    },

    setIntervalSet: async intervalSet => {
      const settings = { ...get().settings, set: intervalSet };
      set({ settings });
      get().nextPrompt();
      await saveFretIntervalSettings(settings);
    },

    answer: async interval => {
      const { prompt, solved } = get();
      if (!prompt || solved) return;
      const correct = interval === prompt.interval;
      set({ wrongAnswer: correct ? null : interval });
      await record(correct);
    },

    tap: async pos => {
      const { prompt, solved, wrongTaps } = get();
      if (!prompt || solved) return;
      if (fretPositionId(pos) === fretPositionId(prompt.root)) return; // tapping the root does nothing
      const correct = isCorrectTarget(prompt, pos);
      if (!correct && !wrongTaps.some(p => fretPositionId(p) === fretPositionId(pos))) {
        set({ wrongTaps: [...wrongTaps, pos] });
      }
      await record(correct);
    },

    nextPrompt: () => {
      set({
        prompt: freshPrompt(get().prompt),
        solved: false,
        wrongAnswer: null,
        wrongTaps: [],
        missesThisPrompt: 0,
      });
    },
  };
});

/** Every position that would have been a correct answer, for the reveal. */
export function revealPositions(prompt: FretIntervalPrompt, range: FretRange): FretPosition[] {
  return positionsForInterval(prompt.root, prompt.interval, range)
    .filter(p => fretPositionId(p) !== fretPositionId(prompt.root));
}
