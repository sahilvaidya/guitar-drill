// Practice log: sessions the player records themselves (not auto-tracked).
// Pure TS, no RN deps.

export type PracticeCategory =
  | 'fretboard' | 'ear' | 'chords' | 'scales' | 'songs' | 'technique' | 'theory';

export const PRACTICE_CATEGORIES: PracticeCategory[] = [
  'fretboard', 'ear', 'chords', 'scales', 'songs', 'technique', 'theory',
];

export const PRACTICE_CATEGORY_LABEL: Record<PracticeCategory, string> = {
  fretboard: 'Fretboard notes',
  ear: 'Ear training',
  chords: 'Chords',
  scales: 'Scales',
  songs: 'Songs',
  technique: 'Technique',
  theory: 'Theory',
};

export const PRACTICE_CATEGORY_COLOR: Record<PracticeCategory, string> = {
  fretboard: '#007AFF',
  ear: '#5856D6',
  chords: '#FF9500',
  scales: '#34C759',
  songs: '#FF2D55',
  technique: '#AF52DE',
  theory: '#8E8E93',
};

export const MINUTE_PRESETS = [5, 10, 15, 20, 30, 45, 60, 90];
export const MAX_SESSION_MINUTES = 600;

export interface PracticeEntryInput {
  /** Local calendar day number (see spacedRepetition.localDay). */
  day: number;
  minutes: number;
  category: PracticeCategory;
  /** Saved song this session was for, if any. */
  songId: string | null;
  notes: string;
}

export interface PracticeEntry extends PracticeEntryInput {
  id: string;
  createdAt: number;
}

export function isPracticeCategory(v: unknown): v is PracticeCategory {
  return PRACTICE_CATEGORIES.includes(v as PracticeCategory);
}

/** Trims notes, rounds minutes; null when minutes are out of range. */
export function cleanPracticeInput(input: PracticeEntryInput): PracticeEntryInput | null {
  const minutes = Math.round(input.minutes);
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > MAX_SESSION_MINUTES) return null;
  return {
    day: Math.floor(input.day),
    minutes,
    category: input.category,
    songId: input.songId || null,
    notes: input.notes.trim(),
  };
}

/** Newest day first; within a day, newest entry first. */
export function sortEntries(entries: PracticeEntry[]): PracticeEntry[] {
  return [...entries].sort((a, b) => b.day - a.day || b.createdAt - a.createdAt);
}

export interface DayGroup {
  day: number;
  minutes: number;
  entries: PracticeEntry[];
}

export function groupByDay(entries: PracticeEntry[]): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const e of sortEntries(entries)) {
    const last = groups[groups.length - 1];
    if (last && last.day === e.day) {
      last.entries.push(e);
      last.minutes += e.minutes;
    } else {
      groups.push({ day: e.day, minutes: e.minutes, entries: [e] });
    }
  }
  return groups;
}

/** "45 min" or "1 h 30 min". */
export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

const DAY_MS = 86_400_000;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** UTC date for a local day number (the day number already folds in the time zone). */
export function dayToDate(day: number): Date {
  return new Date(day * DAY_MS);
}

/** "Today", "Yesterday", or "Mon, Dec 21". */
export function dayLabel(day: number, today: number): string {
  if (day === today) return 'Today';
  if (day === today - 1) return 'Yesterday';
  const d = dayToDate(day);
  return `${WEEKDAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

export function parsePracticeEntry(raw: unknown): PracticeEntry | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || typeof r.day !== 'number' || typeof r.minutes !== 'number') return null;
  const clean = cleanPracticeInput({
    day: r.day,
    minutes: r.minutes,
    category: isPracticeCategory(r.category) ? r.category : 'technique',
    songId: typeof r.songId === 'string' ? r.songId : null,
    notes: typeof r.notes === 'string' ? r.notes : '',
  });
  if (!clean) return null;
  return { id: r.id, ...clean, createdAt: typeof r.createdAt === 'number' ? r.createdAt : 0 };
}
