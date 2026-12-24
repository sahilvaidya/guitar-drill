// Aggregations over the practice log. Pure TS, no RN deps.

import { PRACTICE_CATEGORIES, PracticeCategory, PracticeEntry, dayToDate } from './practiceLog';

/** Monday that starts the week containing `day` (day 0 = Thu 1 Jan 1970). */
export function weekStart(day: number): number {
  return day - (((day + 3) % 7) + 7) % 7;
}

/** First day of the calendar month containing `day`. */
export function monthStart(day: number): number {
  const d = dayToDate(day);
  return Math.round(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 86_400_000);
}

export type CategoryTotals = Record<PracticeCategory, number> & { total: number };

/** Minutes per category for entries with fromDay ≤ day ≤ toDay. */
export function totalsByCategory(entries: PracticeEntry[], fromDay: number, toDay: number): CategoryTotals {
  const totals = Object.fromEntries(PRACTICE_CATEGORIES.map(c => [c, 0])) as CategoryTotals;
  totals.total = 0;
  for (const e of entries) {
    if (e.day < fromDay || e.day > toDay) continue;
    totals[e.category] += e.minutes;
    totals.total += e.minutes;
  }
  return totals;
}

export function thisWeekTotals(entries: PracticeEntry[], today: number): CategoryTotals {
  return totalsByCategory(entries, weekStart(today), today);
}

export function thisMonthTotals(entries: PracticeEntry[], today: number): CategoryTotals {
  return totalsByCategory(entries, monthStart(today), today);
}

/** Categories with time, largest first. */
export function rankedCategories(totals: CategoryTotals): { category: PracticeCategory; minutes: number }[] {
  return PRACTICE_CATEGORIES
    .map(category => ({ category, minutes: totals[category] }))
    .filter(x => x.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes);
}

/** Minutes per week for the last `weeks` weeks, oldest first, ending with this week. */
export function weeklyTotals(entries: PracticeEntry[], today: number, weeks = 8): { weekStart: number; minutes: number }[] {
  const current = weekStart(today);
  const out = Array.from({ length: weeks }, (_, i) => ({ weekStart: current - 7 * (weeks - 1 - i), minutes: 0 }));
  for (const e of entries) {
    const idx = out.findIndex(w => w.weekStart === weekStart(e.day));
    if (idx >= 0 && e.day <= today) out[idx].minutes += e.minutes;
  }
  return out;
}

function practiceDays(entries: PracticeEntry[]): number[] {
  return [...new Set(entries.map(e => e.day))].sort((a, b) => a - b);
}

/**
 * Days in a row with practice, ending today — or ending yesterday when
 * nothing is logged yet today, so the streak isn't shown as broken mid-day.
 */
export function currentStreak(entries: PracticeEntry[], today: number): number {
  const days = new Set(entries.map(e => e.day));
  let day = days.has(today) ? today : today - 1;
  let streak = 0;
  while (days.has(day)) {
    streak++;
    day--;
  }
  return streak;
}

export function longestStreak(entries: PracticeEntry[]): number {
  const days = practiceDays(entries);
  let best = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && days[i] === days[i - 1] + 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

export interface SongTime {
  songId: string;
  minutes: number;
  sessions: number;
  lastDay: number;
}

/** Logged time per song, most time first. */
export function timePerSong(entries: PracticeEntry[]): SongTime[] {
  const map = new Map<string, SongTime>();
  for (const e of entries) {
    if (!e.songId) continue;
    const t = map.get(e.songId) ?? { songId: e.songId, minutes: 0, sessions: 0, lastDay: e.day };
    t.minutes += e.minutes;
    t.sessions += 1;
    t.lastDay = Math.max(t.lastDay, e.day);
    map.set(e.songId, t);
  }
  return [...map.values()].sort((a, b) => b.minutes - a.minutes || b.lastDay - a.lastDay);
}
