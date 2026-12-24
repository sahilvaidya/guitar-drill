import { create } from 'zustand';
import {
  TriadPracticeSet, TriadPrompt, addTriadMiss, generateTriadPrompt, triadPitchClasses,
} from '@/domain/triadPractice';
import {
  EMPTY_FRET_INTERVAL_STATS, TriadPracticeStats,
  loadTriadPracticeMisses, loadTriadPracticeSet, loadTriadPracticeStats,
  saveTriadPracticeMisses, saveTriadPracticeSet, saveTriadPracticeStats,
} from '@/services/statsStore';

interface SessionStats {
  solved: number;
  firstTry: number;
  streak: number;
}

const EMPTY_SESSION: SessionStats = { solved: 0, firstTry: 0, streak: 0 };

interface TriadPracticeState {
  practiceSet: TriadPracticeSet;
  prompt: TriadPrompt | null;
  /** Pitch classes found so far for the current prompt. */
  found: number[];
  /** Last wrong pitch class tapped, flashed red. */
  wrongPc: number | null;
  missesThisPrompt: number;
  recentMisses: string[];
  session: SessionStats;
  lifetime: TriadPracticeStats;
  // injectable for tests
  rng: () => number;

  initialize: () => Promise<void>;
  tap: (pc: number) => Promise<void>;
  nextPrompt: () => void;
  setPracticeSet: (set: TriadPracticeSet) => Promise<void>;
}

export function isTriadSolved(s: Pick<TriadPracticeState, 'found'>): boolean {
  return s.found.length === 3;
}

export const useTriadPractice = create<TriadPracticeState>((set, get) => ({
  practiceSet: 'majorMinor',
  prompt: null,
  found: [],
  wrongPc: null,
  missesThisPrompt: 0,
  recentMisses: [],
  session: EMPTY_SESSION,
  lifetime: EMPTY_FRET_INTERVAL_STATS,
  rng: Math.random,

  initialize: async () => {
    const [practiceSet, recentMisses, lifetime] = await Promise.all([
      loadTriadPracticeSet(), loadTriadPracticeMisses(), loadTriadPracticeStats(),
    ]);
    set({ practiceSet, recentMisses, lifetime, session: EMPTY_SESSION, prompt: null });
    get().nextPrompt();
  },

  tap: async pc => {
    const { prompt, found, missesThisPrompt, recentMisses, session, lifetime } = get();
    if (!prompt || found.length === 3 || found.includes(pc)) return;
    const correct = triadPitchClasses(prompt).includes(pc);

    if (!correct) {
      const misses = missesThisPrompt === 0 ? addTriadMiss(recentMisses, prompt) : recentMisses;
      const updated = { ...lifetime, totalAnswers: lifetime.totalAnswers + 1 };
      set({
        wrongPc: pc,
        missesThisPrompt: missesThisPrompt + 1,
        recentMisses: misses,
        lifetime: updated,
        session: { ...session, streak: 0 },
      });
      await Promise.all([saveTriadPracticeMisses(misses), saveTriadPracticeStats(updated)]);
      return;
    }

    const nextFound = [...found, pc];
    const solved = nextFound.length === 3;
    const clean = missesThisPrompt === 0;
    const streak = solved ? (clean ? session.streak + 1 : 0) : session.streak;
    const updated: TriadPracticeStats = {
      totalAnswers: lifetime.totalAnswers + 1,
      correctAnswers: lifetime.correctAnswers + 1,
      solvedFirstTry: lifetime.solvedFirstTry + (solved && clean ? 1 : 0),
      bestStreak: Math.max(lifetime.bestStreak, streak),
    };
    set({
      found: nextFound,
      wrongPc: null,
      lifetime: updated,
      session: solved
        ? { solved: session.solved + 1, firstTry: session.firstTry + (clean ? 1 : 0), streak }
        : session,
    });
    await saveTriadPracticeStats(updated);
  },

  nextPrompt: () => {
    const { practiceSet, recentMisses, rng, prompt } = get();
    set({
      prompt: generateTriadPrompt(practiceSet, recentMisses, rng, prompt ?? undefined),
      found: [],
      wrongPc: null,
      missesThisPrompt: 0,
    });
  },

  setPracticeSet: async practiceSet => {
    set({ practiceSet });
    get().nextPrompt();
    await saveTriadPracticeSet(practiceSet);
  },
}));
