import AsyncStorage from '@react-native-async-storage/async-storage';
import { NotePracticeMode, DEFAULT_PRACTICE_MODE } from '@/domain/notePracticeMode';
import {
  EarDirectionSetting, EarLevel,
  DIRECTION_SETTINGS, EAR_LEVELS,
  DEFAULT_EAR_DIRECTION, DEFAULT_EAR_LEVEL,
  ALL_INTERVALS, IntervalAccuracy,
} from '@/domain/earInterval';
import { EarNoteSet, DEFAULT_EAR_NOTE_SET } from '@/domain/earNote';
import { FretRange, DEFAULT_FRET_RANGE } from '@/domain/fretRange';
import { StringSelection, ALL_STRINGS, normalizeStringSelection } from '@/domain/stringSelection';
import { NoteName } from '@/domain/noteName';
import { FretPosition } from '@/domain/fretPosition';
import type { FretIntervalMode, FretIntervalSet } from '@/domain/interval';
import type { TriadPracticeSet } from '@/domain/triadPractice';
import { ReviewItem, parseReviewItem } from '@/domain/spacedRepetition';
import {
  DEFAULT_EAR_CHORD_SETTINGS, EAR_CHORD_STYLES, EarChordSettings, EarChordStyle,
} from '@/domain/earChord';
import {
  DEFAULT_EAR_MELODY_SETTINGS, EarMelodySettings, MELODY_LENGTHS, MelodyLength,
} from '@/domain/earMelody';

const KEYS = {
  lifetimeStats: 'lifetimeStats',
  practiceMode: 'practiceMode',
  fretRange: 'fretRange',
  stringSelection: 'stringSelection',
  recentMisses: 'recentMisses',
  timingStats: 'timingStats',
  inverseLifetimeStats: 'inverseLifetimeStats',
  inverseMissedNotes: 'inverseMissedNotes',
  speedGameBestScore: 'speedGameBestScore',
  earIntervalStats: 'earIntervalStats',
  earTrainingSettings: 'earTrainingSettings',
  earNoteStats: 'earNoteStats',
  earNoteSettings: 'earNoteSettings',
  fretIntervalStats: 'fretIntervalStats',
  earChordStats: 'earChordStats',
  earChordSettings: 'earChordSettings',
  earMelodyStats: 'earMelodyStats',
  earMelodySettings: 'earMelodySettings',
  earIntervalAccuracy: 'earIntervalAccuracy',
  triadPracticeStats: 'triadPracticeStats',
  triadPracticeMisses: 'triadPracticeMisses',
  triadPracticeSet: 'triadPracticeSet',
  reviewDeck: 'reviewDeck',
  scalePatternStats: 'scalePatternStats',
  chordNamingStats: 'chordNamingStats',
  chordBuilderStats: 'chordBuilderStats',
  fretIntervalSettings: 'fretIntervalSettings',
  storageVersion: 'storageVersion',
} as const;

// Bump when a persisted shape changes incompatibly, and add a migration step
// to `ensureStorageVersion` so existing users' data is upgraded, not lost.
export const STORAGE_VERSION = 1;

// Lifetime stats, history and best scores. Settings (mode, fret range, ear
// options) are deliberately left out so a reset doesn't change preferences.
const STAT_KEYS = [
  KEYS.lifetimeStats,
  KEYS.recentMisses,
  KEYS.timingStats,
  KEYS.inverseLifetimeStats,
  KEYS.inverseMissedNotes,
  KEYS.speedGameBestScore,
  KEYS.earIntervalStats,
  KEYS.earNoteStats,
  KEYS.fretIntervalStats,
  KEYS.earChordStats,
  KEYS.earMelodyStats,
  KEYS.earIntervalAccuracy,
  KEYS.triadPracticeStats,
  KEYS.triadPracticeMisses,
  KEYS.reviewDeck,
  KEYS.scalePatternStats,
  KEYS.chordNamingStats,
  KEYS.chordBuilderStats,
];

// ── Types ──────────────────────────────────────────────────────────────────

export interface LifetimeStats {
  totalAnswers: number;
  correctAnswers: number;
  bestStreak: number;
  solvedPrompts: number;
  firstTryCorrectAnswers: number;
  incorrectGuesses: number;
}

export const EMPTY_LIFETIME_STATS: LifetimeStats = {
  totalAnswers: 0,
  correctAnswers: 0,
  bestStreak: 0,
  solvedPrompts: 0,
  firstTryCorrectAnswers: 0,
  incorrectGuesses: 0,
};

export interface RecentMiss {
  position: { stringIndex: number; fret: number };
  correct: NoteName;
  selected: NoteName;
}

export interface InverseLifetimeStats {
  totalAttempts: number;
  solvedPrompts: number;
  bestStreak: number;
}

export const EMPTY_INVERSE_LIFETIME_STATS: InverseLifetimeStats = {
  totalAttempts: 0,
  solvedPrompts: 0,
  bestStreak: 0,
};

export interface PromptTimingStats {
  recentDurations: number[];
  averageDuration: number | null;
}

// ── Helpers ────────────────────────────────────────────────────────────────

function average(durations: number[]): number | null {
  if (durations.length === 0) return null;
  return durations.reduce((a, b) => a + b, 0) / durations.length;
}

function parseLifetimeStats(raw: unknown): LifetimeStats {
  if (typeof raw !== 'object' || raw === null) return EMPTY_LIFETIME_STATS;
  const r = raw as Record<string, unknown>;
  return {
    totalAnswers:          typeof r.totalAnswers === 'number'          ? r.totalAnswers          : 0,
    correctAnswers:        typeof r.correctAnswers === 'number'        ? r.correctAnswers        : 0,
    bestStreak:            typeof r.bestStreak === 'number'            ? r.bestStreak            : 0,
    solvedPrompts:         typeof r.solvedPrompts === 'number'         ? r.solvedPrompts         : 0,
    firstTryCorrectAnswers:typeof r.firstTryCorrectAnswers === 'number'? r.firstTryCorrectAnswers: 0,
    incorrectGuesses:      typeof r.incorrectGuesses === 'number'      ? r.incorrectGuesses      : 0,
  };
}

// ── StatsStore ─────────────────────────────────────────────────────────────

export async function loadLifetimeStats(): Promise<LifetimeStats> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.lifetimeStats);
    if (!raw) return EMPTY_LIFETIME_STATS;
    return parseLifetimeStats(JSON.parse(raw));
  } catch {
    return EMPTY_LIFETIME_STATS;
  }
}

export async function recordAttempt(params: {
  correct: boolean;
  currentStreak: number;
  isFirstTry: boolean;
  isSolvedPrompt: boolean;
}): Promise<void> {
  const stats = await loadLifetimeStats();
  const updated: LifetimeStats = {
    totalAnswers:           stats.totalAnswers + 1,
    correctAnswers:         params.correct ? stats.correctAnswers + 1 : stats.correctAnswers,
    bestStreak:             Math.max(stats.bestStreak, params.currentStreak),
    solvedPrompts:          params.isSolvedPrompt ? stats.solvedPrompts + 1 : stats.solvedPrompts,
    firstTryCorrectAnswers: params.isFirstTry && params.correct ? stats.firstTryCorrectAnswers + 1 : stats.firstTryCorrectAnswers,
    incorrectGuesses:       !params.correct ? stats.incorrectGuesses + 1 : stats.incorrectGuesses,
  };
  await AsyncStorage.setItem(KEYS.lifetimeStats, JSON.stringify(updated));
}

export async function loadPracticeMode(): Promise<NotePracticeMode> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.practiceMode);
    if (raw === 'natural' || raw === 'chromatic') return raw;
    return DEFAULT_PRACTICE_MODE;
  } catch {
    return DEFAULT_PRACTICE_MODE;
  }
}

export async function savePracticeMode(mode: NotePracticeMode): Promise<void> {
  await AsyncStorage.setItem(KEYS.practiceMode, mode);
}

export async function loadFretRange(): Promise<FretRange> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.fretRange);
    if (!raw) return DEFAULT_FRET_RANGE;
    const parsed = JSON.parse(raw);
    if (typeof parsed.start === 'number' && typeof parsed.end === 'number') {
      return { start: parsed.start, end: parsed.end };
    }
    return DEFAULT_FRET_RANGE;
  } catch {
    return DEFAULT_FRET_RANGE;
  }
}

export async function saveFretRange(range: FretRange): Promise<void> {
  await AsyncStorage.setItem(KEYS.fretRange, JSON.stringify(range));
}

export async function loadStringSelection(): Promise<StringSelection> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.stringSelection);
    if (!raw) return ALL_STRINGS;
    return normalizeStringSelection(JSON.parse(raw));
  } catch {
    return ALL_STRINGS;
  }
}

export async function saveStringSelection(strings: StringSelection): Promise<void> {
  await AsyncStorage.setItem(KEYS.stringSelection, JSON.stringify(strings));
}

export async function loadRecentMisses(): Promise<RecentMiss[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.recentMisses);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function recordMiss(miss: RecentMiss): Promise<void> {
  const misses = await loadRecentMisses();
  const updated = [miss, ...misses].slice(0, 5);
  await AsyncStorage.setItem(KEYS.recentMisses, JSON.stringify(updated));
}

export async function loadTimingStats(): Promise<PromptTimingStats> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.timingStats);
    if (!raw) return { recentDurations: [], averageDuration: null };
    const durations = JSON.parse(raw);
    if (!Array.isArray(durations)) return { recentDurations: [], averageDuration: null };
    return { recentDurations: durations, averageDuration: average(durations) };
  } catch {
    return { recentDurations: [], averageDuration: null };
  }
}

export async function recordCorrectAnswerDuration(duration: number): Promise<void> {
  const { recentDurations } = await loadTimingStats();
  const updated = [duration, ...recentDurations].slice(0, 5);
  await AsyncStorage.setItem(KEYS.timingStats, JSON.stringify(updated));
}

// ── Inverse Note Finder stats ──────────────────────────────────────────────

export async function loadInverseLifetimeStats(): Promise<InverseLifetimeStats> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.inverseLifetimeStats);
    if (!raw) return EMPTY_INVERSE_LIFETIME_STATS;
    const r = JSON.parse(raw) as Record<string, unknown>;
    return {
      totalAttempts: typeof r.totalAttempts === 'number' ? r.totalAttempts : 0,
      solvedPrompts: typeof r.solvedPrompts === 'number' ? r.solvedPrompts : 0,
      bestStreak:    typeof r.bestStreak === 'number' ? r.bestStreak : 0,
    };
  } catch {
    return EMPTY_INVERSE_LIFETIME_STATS;
  }
}

export async function recordInverseAttempt(params: {
  solved: boolean;
  currentStreak: number;
}): Promise<void> {
  const stats = await loadInverseLifetimeStats();
  const updated: InverseLifetimeStats = {
    totalAttempts: stats.totalAttempts + 1,
    solvedPrompts: params.solved ? stats.solvedPrompts + 1 : stats.solvedPrompts,
    bestStreak:    Math.max(stats.bestStreak, params.currentStreak),
  };
  await AsyncStorage.setItem(KEYS.inverseLifetimeStats, JSON.stringify(updated));
}

export async function loadInverseMissedNotes(): Promise<NoteName[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.inverseMissedNotes);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function recordInverseMiss(note: NoteName): Promise<void> {
  const notes = await loadInverseMissedNotes();
  const updated = [note, ...notes].slice(0, 10);
  await AsyncStorage.setItem(KEYS.inverseMissedNotes, JSON.stringify(updated));
}

// ── Speed Game ─────────────────────────────────────────────────────────────

export async function loadSpeedGameBestScore(): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.speedGameBestScore);
    const parsed = raw === null ? NaN : Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

/** Persist the score if it beats the stored best; returns the current best. */
export async function recordSpeedGameScore(score: number): Promise<number> {
  const best = await loadSpeedGameBestScore();
  const newBest = Math.max(best, score);
  await AsyncStorage.setItem(KEYS.speedGameBestScore, String(newBest));
  return newBest;
}

// ── Ear Training (interval drill) ──────────────────────────────────────────

export interface EarLifetimeStats {
  totalAnswers: number;
  correctAnswers: number;
  solvedPrompts: number;
  firstTryCorrectAnswers: number;
  bestStreak: number;
}

export const EMPTY_EAR_LIFETIME_STATS: EarLifetimeStats = {
  totalAnswers: 0,
  correctAnswers: 0,
  solvedPrompts: 0,
  firstTryCorrectAnswers: 0,
  bestStreak: 0,
};

export interface EarTrainingSettings {
  direction: EarDirectionSetting;
  level: EarLevel;
  /** After a correct answer, show the interval as a shape on the fretboard. */
  showOnFretboard: boolean;
}

export const DEFAULT_EAR_TRAINING_SETTINGS: EarTrainingSettings = {
  direction: DEFAULT_EAR_DIRECTION,
  level: DEFAULT_EAR_LEVEL,
  showOnFretboard: false,
};

export async function loadEarLifetimeStats(): Promise<EarLifetimeStats> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.earIntervalStats);
    if (!raw) return EMPTY_EAR_LIFETIME_STATS;
    const r = JSON.parse(raw) as Record<string, unknown>;
    return {
      totalAnswers:           typeof r.totalAnswers === 'number'           ? r.totalAnswers           : 0,
      correctAnswers:         typeof r.correctAnswers === 'number'         ? r.correctAnswers         : 0,
      solvedPrompts:          typeof r.solvedPrompts === 'number'          ? r.solvedPrompts          : 0,
      firstTryCorrectAnswers: typeof r.firstTryCorrectAnswers === 'number' ? r.firstTryCorrectAnswers : 0,
      bestStreak:             typeof r.bestStreak === 'number'             ? r.bestStreak             : 0,
    };
  } catch {
    return EMPTY_EAR_LIFETIME_STATS;
  }
}

export async function recordEarIntervalAttempt(params: {
  correct: boolean;
  currentStreak: number;
  isFirstTry: boolean;
  isSolvedPrompt: boolean;
}): Promise<void> {
  const stats = await loadEarLifetimeStats();
  const updated: EarLifetimeStats = {
    totalAnswers:           stats.totalAnswers + 1,
    correctAnswers:         params.correct ? stats.correctAnswers + 1 : stats.correctAnswers,
    solvedPrompts:          params.isSolvedPrompt ? stats.solvedPrompts + 1 : stats.solvedPrompts,
    firstTryCorrectAnswers: params.isFirstTry && params.correct ? stats.firstTryCorrectAnswers + 1 : stats.firstTryCorrectAnswers,
    bestStreak:             Math.max(stats.bestStreak, params.currentStreak),
  };
  await AsyncStorage.setItem(KEYS.earIntervalStats, JSON.stringify(updated));
}

export async function loadEarTrainingSettings(): Promise<EarTrainingSettings> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.earTrainingSettings);
    if (!raw) return DEFAULT_EAR_TRAINING_SETTINGS;
    const r = JSON.parse(raw) as Record<string, unknown>;
    return {
      direction: DIRECTION_SETTINGS.includes(r.direction as EarDirectionSetting)
        ? (r.direction as EarDirectionSetting)
        : DEFAULT_EAR_DIRECTION,
      level: EAR_LEVELS.includes(r.level as EarLevel)
        ? (r.level as EarLevel)
        : DEFAULT_EAR_LEVEL,
      showOnFretboard: r.showOnFretboard === true,
    };
  } catch {
    return DEFAULT_EAR_TRAINING_SETTINGS;
  }
}

export async function saveEarTrainingSettings(settings: EarTrainingSettings): Promise<void> {
  await AsyncStorage.setItem(KEYS.earTrainingSettings, JSON.stringify(settings));
}

// ── Ear Note ID ────────────────────────────────────────────────────────────

export interface EarNoteLifetimeStats {
  totalAnswers: number;
  correctAnswers: number;
  solvedPrompts: number;
  firstTryCorrectAnswers: number;
  bestStreak: number;
}

export const EMPTY_EAR_NOTE_LIFETIME_STATS: EarNoteLifetimeStats = {
  totalAnswers: 0,
  correctAnswers: 0,
  solvedPrompts: 0,
  firstTryCorrectAnswers: 0,
  bestStreak: 0,
};

export interface EarNoteSettings {
  noteSet: EarNoteSet;
}

export const DEFAULT_EAR_NOTE_SETTINGS: EarNoteSettings = {
  noteSet: DEFAULT_EAR_NOTE_SET,
};

export async function loadEarNoteLifetimeStats(): Promise<EarNoteLifetimeStats> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.earNoteStats);
    if (!raw) return EMPTY_EAR_NOTE_LIFETIME_STATS;
    const r = JSON.parse(raw) as Record<string, unknown>;
    return {
      totalAnswers:           typeof r.totalAnswers === 'number'           ? r.totalAnswers           : 0,
      correctAnswers:         typeof r.correctAnswers === 'number'         ? r.correctAnswers         : 0,
      solvedPrompts:          typeof r.solvedPrompts === 'number'          ? r.solvedPrompts          : 0,
      firstTryCorrectAnswers: typeof r.firstTryCorrectAnswers === 'number' ? r.firstTryCorrectAnswers : 0,
      bestStreak:             typeof r.bestStreak === 'number'             ? r.bestStreak             : 0,
    };
  } catch {
    return EMPTY_EAR_NOTE_LIFETIME_STATS;
  }
}

export async function recordEarNoteAttempt(params: {
  correct: boolean;
  currentStreak: number;
  isFirstTry: boolean;
  isSolvedPrompt: boolean;
}): Promise<void> {
  const stats = await loadEarNoteLifetimeStats();
  const updated: EarNoteLifetimeStats = {
    totalAnswers:           stats.totalAnswers + 1,
    correctAnswers:         params.correct ? stats.correctAnswers + 1 : stats.correctAnswers,
    solvedPrompts:          params.isSolvedPrompt ? stats.solvedPrompts + 1 : stats.solvedPrompts,
    firstTryCorrectAnswers: params.isFirstTry && params.correct ? stats.firstTryCorrectAnswers + 1 : stats.firstTryCorrectAnswers,
    bestStreak:             Math.max(stats.bestStreak, params.currentStreak),
  };
  await AsyncStorage.setItem(KEYS.earNoteStats, JSON.stringify(updated));
}

export async function loadEarNoteSettings(): Promise<EarNoteSettings> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.earNoteSettings);
    if (!raw) return DEFAULT_EAR_NOTE_SETTINGS;
    const r = JSON.parse(raw) as Record<string, unknown>;
    return {
      noteSet: (r.noteSet === 'natural' || r.noteSet === 'chromatic')
        ? (r.noteSet as EarNoteSet)
        : DEFAULT_EAR_NOTE_SET,
    };
  } catch {
    return DEFAULT_EAR_NOTE_SETTINGS;
  }
}

export async function saveEarNoteSettings(settings: EarNoteSettings): Promise<void> {
  await AsyncStorage.setItem(KEYS.earNoteSettings, JSON.stringify(settings));
}

// ── Versioning & reset ─────────────────────────────────────────────────────

/** Stamps the storage version on first run; future migrations hook in here. */
export async function ensureStorageVersion(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.storageVersion);
    const stored = raw === null ? 0 : Number(raw);
    if (stored === STORAGE_VERSION) return;
    // v0 -> v1: no data changes; loaders already tolerate missing fields.
    await AsyncStorage.setItem(KEYS.storageVersion, String(STORAGE_VERSION));
  } catch {
    // Storage unavailable: loaders fall back to defaults, nothing to migrate.
  }
}

/** Clears all lifetime stats and history, keeping settings. */
export async function resetAllStats(): Promise<void> {
  await Promise.all(STAT_KEYS.map(key => AsyncStorage.removeItem(key)));
}

// ── Fretboard intervals ────────────────────────────────────────────────────

export interface FretIntervalLifetimeStats {
  totalAnswers: number;
  correctAnswers: number;
  solvedFirstTry: number;
  bestStreak: number;
}

export const EMPTY_FRET_INTERVAL_STATS: FretIntervalLifetimeStats = {
  totalAnswers: 0,
  correctAnswers: 0,
  solvedFirstTry: 0,
  bestStreak: 0,
};

export interface FretIntervalSettings {
  mode: FretIntervalMode;
  set: FretIntervalSet;
}

export const DEFAULT_FRET_INTERVAL_SETTINGS: FretIntervalSettings = { mode: 'name', set: 'major' };

function num(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

export async function loadFretIntervalStats(): Promise<FretIntervalLifetimeStats> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.fretIntervalStats);
    if (!raw) return EMPTY_FRET_INTERVAL_STATS;
    const r = JSON.parse(raw) as Record<string, unknown>;
    return {
      totalAnswers: num(r.totalAnswers),
      correctAnswers: num(r.correctAnswers),
      solvedFirstTry: num(r.solvedFirstTry),
      bestStreak: num(r.bestStreak),
    };
  } catch {
    return EMPTY_FRET_INTERVAL_STATS;
  }
}

export async function recordFretIntervalAttempt(params: {
  correct: boolean;
  isFirstTry: boolean;
  currentStreak: number;
}): Promise<FretIntervalLifetimeStats> {
  const s = await loadFretIntervalStats();
  const updated: FretIntervalLifetimeStats = {
    totalAnswers: s.totalAnswers + 1,
    correctAnswers: s.correctAnswers + (params.correct ? 1 : 0),
    solvedFirstTry: s.solvedFirstTry + (params.correct && params.isFirstTry ? 1 : 0),
    bestStreak: Math.max(s.bestStreak, params.currentStreak),
  };
  await AsyncStorage.setItem(KEYS.fretIntervalStats, JSON.stringify(updated));
  return updated;
}

export async function loadFretIntervalSettings(): Promise<FretIntervalSettings> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.fretIntervalSettings);
    if (!raw) return DEFAULT_FRET_INTERVAL_SETTINGS;
    const r = JSON.parse(raw) as Record<string, unknown>;
    return {
      mode: r.mode === 'find' ? 'find' : 'name',
      set: r.set === 'all' ? 'all' : 'major',
    };
  } catch {
    return DEFAULT_FRET_INTERVAL_SETTINGS;
  }
}

export async function saveFretIntervalSettings(settings: FretIntervalSettings): Promise<void> {
  await AsyncStorage.setItem(KEYS.fretIntervalSettings, JSON.stringify(settings));
}

// ── Ear chord identification ───────────────────────────────────────────────

/** Same shape as the fretboard-interval stats: answers, correct, first-try solves, best streak. */
export type EarChordLifetimeStats = FretIntervalLifetimeStats;

export async function loadEarChordStats(): Promise<EarChordLifetimeStats> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.earChordStats);
    if (!raw) return EMPTY_FRET_INTERVAL_STATS;
    const r = JSON.parse(raw) as Record<string, unknown>;
    return {
      totalAnswers: num(r.totalAnswers),
      correctAnswers: num(r.correctAnswers),
      solvedFirstTry: num(r.solvedFirstTry),
      bestStreak: num(r.bestStreak),
    };
  } catch {
    return EMPTY_FRET_INTERVAL_STATS;
  }
}

export async function recordEarChordAttempt(params: {
  correct: boolean;
  isFirstTry: boolean;
  currentStreak: number;
}): Promise<EarChordLifetimeStats> {
  const s = await loadEarChordStats();
  const updated: EarChordLifetimeStats = {
    totalAnswers: s.totalAnswers + 1,
    correctAnswers: s.correctAnswers + (params.correct ? 1 : 0),
    solvedFirstTry: s.solvedFirstTry + (params.correct && params.isFirstTry ? 1 : 0),
    bestStreak: Math.max(s.bestStreak, params.currentStreak),
  };
  await AsyncStorage.setItem(KEYS.earChordStats, JSON.stringify(updated));
  return updated;
}

export async function loadEarChordSettings(): Promise<EarChordSettings> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.earChordSettings);
    if (!raw) return DEFAULT_EAR_CHORD_SETTINGS;
    const r = JSON.parse(raw) as Record<string, unknown>;
    return {
      level: EAR_LEVELS.includes(r.level as EarLevel) ? (r.level as EarLevel) : DEFAULT_EAR_CHORD_SETTINGS.level,
      style: EAR_CHORD_STYLES.includes(r.style as EarChordStyle)
        ? (r.style as EarChordStyle)
        : DEFAULT_EAR_CHORD_SETTINGS.style,
    };
  } catch {
    return DEFAULT_EAR_CHORD_SETTINGS;
  }
}

export async function saveEarChordSettings(settings: EarChordSettings): Promise<void> {
  await AsyncStorage.setItem(KEYS.earChordSettings, JSON.stringify(settings));
}

// ── Melodic dictation ──────────────────────────────────────────────────────

export interface EarMelodyLifetimeStats {
  /** Notes tapped, right or wrong. */
  totalTaps: number;
  correctTaps: number;
  phrasesSolved: number;
  /** Phrases tapped back with no wrong notes. */
  cleanPhrases: number;
  bestStreak: number;
}

export const EMPTY_EAR_MELODY_STATS: EarMelodyLifetimeStats = {
  totalTaps: 0, correctTaps: 0, phrasesSolved: 0, cleanPhrases: 0, bestStreak: 0,
};

export async function loadEarMelodyStats(): Promise<EarMelodyLifetimeStats> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.earMelodyStats);
    if (!raw) return EMPTY_EAR_MELODY_STATS;
    const r = JSON.parse(raw) as Record<string, unknown>;
    return {
      totalTaps: num(r.totalTaps),
      correctTaps: num(r.correctTaps),
      phrasesSolved: num(r.phrasesSolved),
      cleanPhrases: num(r.cleanPhrases),
      bestStreak: num(r.bestStreak),
    };
  } catch {
    return EMPTY_EAR_MELODY_STATS;
  }
}

export async function recordEarMelodyTap(params: {
  correct: boolean;
  /** Set when this tap finished the phrase. */
  finishedPhrase?: { clean: boolean; streak: number };
}): Promise<EarMelodyLifetimeStats> {
  const s = await loadEarMelodyStats();
  const f = params.finishedPhrase;
  const updated: EarMelodyLifetimeStats = {
    totalTaps: s.totalTaps + 1,
    correctTaps: s.correctTaps + (params.correct ? 1 : 0),
    phrasesSolved: s.phrasesSolved + (f ? 1 : 0),
    cleanPhrases: s.cleanPhrases + (f?.clean ? 1 : 0),
    bestStreak: Math.max(s.bestStreak, f?.streak ?? 0),
  };
  await AsyncStorage.setItem(KEYS.earMelodyStats, JSON.stringify(updated));
  return updated;
}

export async function loadEarMelodySettings(): Promise<EarMelodySettings> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.earMelodySettings);
    if (!raw) return DEFAULT_EAR_MELODY_SETTINGS;
    const r = JSON.parse(raw) as Record<string, unknown>;
    return {
      length: MELODY_LENGTHS.includes(r.length as MelodyLength)
        ? (r.length as MelodyLength)
        : DEFAULT_EAR_MELODY_SETTINGS.length,
    };
  } catch {
    return DEFAULT_EAR_MELODY_SETTINGS;
  }
}

export async function saveEarMelodySettings(settings: EarMelodySettings): Promise<void> {
  await AsyncStorage.setItem(KEYS.earMelodySettings, JSON.stringify(settings));
}

// ── Ear interval accuracy (per interval, first answers) ────────────────────

export async function loadEarIntervalAccuracy(): Promise<IntervalAccuracy> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.earIntervalAccuracy);
    if (!raw) return {};
    const r = JSON.parse(raw) as Record<string, unknown>;
    const out: IntervalAccuracy = {};
    for (const name of ALL_INTERVALS) {
      const t = r[name] as Record<string, unknown> | undefined;
      if (!t || typeof t !== 'object') continue;
      const prompts = num(t.prompts);
      const firstTry = Math.min(num(t.firstTry), prompts);
      if (prompts > 0) out[name] = { prompts, firstTry };
    }
    return out;
  } catch {
    return {};
  }
}

export async function saveEarIntervalAccuracy(accuracy: IntervalAccuracy): Promise<void> {
  await AsyncStorage.setItem(KEYS.earIntervalAccuracy, JSON.stringify(accuracy));
}

// ── Triad practice ─────────────────────────────────────────────────────────

/** Same shape as the other drills: answers, correct, first-try solves, best streak. */
export type TriadPracticeStats = FretIntervalLifetimeStats;

export async function loadTriadPracticeStats(): Promise<TriadPracticeStats> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.triadPracticeStats);
    if (!raw) return EMPTY_FRET_INTERVAL_STATS;
    const r = JSON.parse(raw) as Record<string, unknown>;
    return {
      totalAnswers: num(r.totalAnswers),
      correctAnswers: num(r.correctAnswers),
      solvedFirstTry: num(r.solvedFirstTry),
      bestStreak: num(r.bestStreak),
    };
  } catch {
    return EMPTY_FRET_INTERVAL_STATS;
  }
}

export async function saveTriadPracticeStats(stats: TriadPracticeStats): Promise<void> {
  await AsyncStorage.setItem(KEYS.triadPracticeStats, JSON.stringify(stats));
}

export async function loadTriadPracticeMisses(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.triadPracticeMisses);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export async function saveTriadPracticeMisses(misses: string[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.triadPracticeMisses, JSON.stringify(misses));
}

export async function loadTriadPracticeSet(): Promise<TriadPracticeSet> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.triadPracticeSet);
    return raw === 'all' ? 'all' : 'majorMinor';
  } catch {
    return 'majorMinor';
  }
}

export async function saveTriadPracticeSet(set: TriadPracticeSet): Promise<void> {
  await AsyncStorage.setItem(KEYS.triadPracticeSet, set);
}

// ── Spaced repetition review ───────────────────────────────────────────────

export async function loadReviewDeck(): Promise<ReviewItem[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.reviewDeck);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: ReviewItem[] = [];
    for (const r of parsed) {
      const item = parseReviewItem(r);
      if (item && !seen.has(item.id)) { seen.add(item.id); out.push(item); }
    }
    return out;
  } catch {
    return [];
  }
}

export async function saveReviewDeck(deck: ReviewItem[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.reviewDeck, JSON.stringify(deck));
}

// ── Shared simple drill stats (answers, correct, first-try solves, best streak) ──

export type DrillLifetimeStats = FretIntervalLifetimeStats;

async function loadDrillStats(key: string): Promise<DrillLifetimeStats> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return EMPTY_FRET_INTERVAL_STATS;
    const r = JSON.parse(raw) as Record<string, unknown>;
    return {
      totalAnswers: num(r.totalAnswers),
      correctAnswers: num(r.correctAnswers),
      solvedFirstTry: num(r.solvedFirstTry),
      bestStreak: num(r.bestStreak),
    };
  } catch {
    return EMPTY_FRET_INTERVAL_STATS;
  }
}

async function recordDrillAttempt(
  key: string,
  params: { correct: boolean; isFirstTry: boolean; currentStreak: number },
): Promise<DrillLifetimeStats> {
  const s = await loadDrillStats(key);
  const updated: DrillLifetimeStats = {
    totalAnswers: s.totalAnswers + 1,
    correctAnswers: s.correctAnswers + (params.correct ? 1 : 0),
    solvedFirstTry: s.solvedFirstTry + (params.correct && params.isFirstTry ? 1 : 0),
    bestStreak: Math.max(s.bestStreak, params.currentStreak),
  };
  await AsyncStorage.setItem(key, JSON.stringify(updated));
  return updated;
}

export const loadScalePatternStats = () => loadDrillStats(KEYS.scalePatternStats);
export const recordScalePatternAttempt = (p: { correct: boolean; isFirstTry: boolean; currentStreak: number }) =>
  recordDrillAttempt(KEYS.scalePatternStats, p);

export const loadChordNamingStats = () => loadDrillStats(KEYS.chordNamingStats);
export const recordChordNamingAttempt = (p: { correct: boolean; isFirstTry: boolean; currentStreak: number }) =>
  recordDrillAttempt(KEYS.chordNamingStats, p);

export const loadChordBuilderStats = () => loadDrillStats(KEYS.chordBuilderStats);
export const recordChordBuilderAttempt = (p: { correct: boolean; isFirstTry: boolean; currentStreak: number }) =>
  recordDrillAttempt(KEYS.chordBuilderStats, p);
