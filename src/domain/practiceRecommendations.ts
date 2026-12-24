// Rule-based practice suggestions from the log and the drills' own stats.
// Pure TS, no RN deps; no network or ML.

import { PRACTICE_CATEGORIES, PRACTICE_CATEGORY_LABEL, PracticeCategory, PracticeEntry } from './practiceLog';
import { INTERVAL_FULL_NAMES, IntervalName } from './earInterval';
import { Song } from './song';

export type RecommendationKind = 'review' | 'category' | 'song' | 'drill';

export interface Recommendation {
  id: string;
  kind: RecommendationKind;
  title: string;
  detail: string;
  /** App route that helps act on it. */
  route?: string;
}

export interface DrillSignals {
  /** Note Finder lifetime answers. */
  noteFinder?: { totalAnswers: number; correctAnswers: number };
  /** Weakest ear-training interval with its first-try rate (0–1) and number of prompts. */
  weakInterval?: { interval: IntervalName; rate: number; prompts: number };
  /** Spaced-repetition items due today. */
  reviewDue?: number;
}

/** A category counts as neglected after this many days without logged time. */
export const NEGLECT_DAYS = 14;
/** A learning / working-on-it song is due some love after this many days. */
export const SONG_STALE_DAYS = 7;
export const NOTE_FINDER_MIN_ANSWERS = 20;
export const NOTE_FINDER_TARGET = 0.8;
export const INTERVAL_MIN_PROMPTS = 5;
export const INTERVAL_TARGET = 0.6;
export const MAX_RECOMMENDATIONS = 4;

const DAY_MS = 86_400_000;

const CATEGORY_ROUTE: Partial<Record<PracticeCategory, string>> = {
  fretboard: '/note-identification',
  ear: '/ear',
  chords: '/study/chords',
  scales: '/study/scales',
  songs: '/songs',
  theory: '/study/theory',
};

function daysAgoText(days: number): string {
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

/** Last day each category had logged time, or null when never. */
export function lastPracticedByCategory(entries: PracticeEntry[]): Record<PracticeCategory, number | null> {
  const out = Object.fromEntries(PRACTICE_CATEGORIES.map(c => [c, null])) as Record<PracticeCategory, number | null>;
  for (const e of entries) {
    const prev = out[e.category];
    if (prev === null || e.day > prev) out[e.category] = e.day;
  }
  return out;
}

/**
 * Up to MAX_RECOMMENDATIONS suggestions, most useful first: reviews due,
 * weak drill areas, songs that need time, then neglected categories.
 * `today` is a local day number; `now` a timestamp for song recency.
 */
export function recommendPractice(params: {
  entries: PracticeEntry[];
  songs: Song[];
  today: number;
  now: number;
  signals?: DrillSignals;
}): Recommendation[] {
  const { entries, songs, today, now, signals = {} } = params;
  const out: Recommendation[] = [];

  if (signals.reviewDue && signals.reviewDue > 0) {
    out.push({
      id: 'review',
      kind: 'review',
      title: `${signals.reviewDue} review item${signals.reviewDue === 1 ? '' : 's'} due today`,
      detail: 'A few minutes now keeps them from slipping.',
      route: '/review',
    });
  }

  const nf = signals.noteFinder;
  if (nf && nf.totalAnswers >= NOTE_FINDER_MIN_ANSWERS) {
    const rate = nf.correctAnswers / nf.totalAnswers;
    if (rate < NOTE_FINDER_TARGET) {
      out.push({
        id: 'drill:noteFinder',
        kind: 'drill',
        title: 'Fretboard notes need work',
        detail: `Note Finder accuracy is ${Math.round(rate * 100)}%. Short daily sessions bring it up fastest.`,
        route: '/note-identification',
      });
    }
  }

  const wi = signals.weakInterval;
  if (wi && wi.prompts >= INTERVAL_MIN_PROMPTS && wi.rate < INTERVAL_TARGET) {
    out.push({
      id: `drill:interval:${wi.interval}`,
      kind: 'drill',
      title: `${INTERVAL_FULL_NAMES[wi.interval]} is your weakest interval`,
      detail: `You name it right ${Math.round(wi.rate * 100)}% of the time on the first try.`,
      route: '/ear/intervals',
    });
  }

  // Songs still being learned that haven't been played in a while
  const lastSongDay = new Map<string, number>();
  for (const e of entries) {
    if (e.songId) lastSongDay.set(e.songId, Math.max(lastSongDay.get(e.songId) ?? -Infinity, e.day));
  }
  const staleSongs = songs
    .filter(s => s.mastery === 'learning' || s.mastery === 'working')
    .map(s => {
      const fromPick = s.lastPracticedAt === null ? null : Math.floor((now - s.lastPracticedAt) / DAY_MS);
      const logged = lastSongDay.get(s.id);
      const fromLog = logged === undefined ? null : today - logged;
      const candidates = [fromPick, fromLog].filter((d): d is number => d !== null);
      return { song: s, days: candidates.length ? Math.min(...candidates) : null };
    })
    .filter(x => x.days === null || x.days >= SONG_STALE_DAYS)
    .sort((a, b) => (b.days ?? Infinity) - (a.days ?? Infinity));
  for (const { song, days } of staleSongs.slice(0, 1)) {
    out.push({
      id: `song:${song.id}`,
      kind: 'song',
      title: `Give "${song.title}" some time`,
      detail: days === null
        ? 'You saved it but haven’t practiced it yet.'
        : `Last practiced ${daysAgoText(days)}, and you’re still learning it.`,
      route: '/songs',
    });
  }

  // Categories you used to practice but haven't lately, stalest first
  if (entries.length > 0) {
    const last = lastPracticedByCategory(entries);
    const lapsed = PRACTICE_CATEGORIES
      .filter(c => last[c] !== null && today - (last[c] as number) >= NEGLECT_DAYS)
      .sort((a, b) => (last[a] as number) - (last[b] as number));
    for (const c of lapsed.slice(0, 2)) {
      out.push({
        id: `category:${c}`,
        kind: 'category',
        title: `No ${PRACTICE_CATEGORY_LABEL[c].toLowerCase()} lately`,
        detail: `Last logged ${daysAgoText(today - (last[c] as number))}.`,
        route: CATEGORY_ROUTE[c],
      });
    }
  }

  return out.slice(0, MAX_RECOMMENDATIONS);
}
