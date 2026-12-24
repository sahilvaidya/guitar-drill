import {
  currentStreak, longestStreak, monthStart, rankedCategories, thisMonthTotals, thisWeekTotals,
  timePerSong, totalsByCategory, weekStart, weeklyTotals,
} from '@/domain/practiceStats';
import { PracticeEntry, dayToDate } from '@/domain/practiceLog';
import { localDay } from '@/domain/spacedRepetition';

const THU_DEC_24 = localDay(Date.UTC(2026, 11, 24, 12), 0);
let id = 0;
const e = (day: number, minutes: number, over: Partial<PracticeEntry> = {}): PracticeEntry => ({
  id: `e${id++}`, day, minutes, category: 'fretboard', songId: null, notes: '', createdAt: 0, ...over,
});

describe('calendar helpers', () => {
  it('weeks start on Monday', () => {
    const mon = weekStart(THU_DEC_24);
    expect(THU_DEC_24 - mon).toBe(3);
    expect(dayToDate(mon).getUTCDay()).toBe(1);
    expect(weekStart(mon)).toBe(mon);
    expect(weekStart(mon - 1)).toBe(mon - 7); // Sunday belongs to the previous week
  });

  it('months start on the 1st', () => {
    expect(dayToDate(monthStart(THU_DEC_24)).toISOString().slice(0, 10)).toBe('2026-12-01');
  });
});

describe('totals', () => {
  const entries = [
    e(THU_DEC_24, 30),
    e(THU_DEC_24 - 1, 20, { category: 'ear' }),
    e(THU_DEC_24 - 3, 15, { category: 'ear' }), // Monday, same week
    e(THU_DEC_24 - 4, 40, { category: 'songs' }), // Sunday, last week
    e(THU_DEC_24 - 30, 60, { category: 'theory' }), // November
  ];

  it('adds up minutes per category in a range', () => {
    const t = totalsByCategory(entries, THU_DEC_24 - 1, THU_DEC_24);
    expect(t).toMatchObject({ total: 50, fretboard: 30, ear: 20, songs: 0 });
  });

  it('computes this week and this month', () => {
    expect(thisWeekTotals(entries, THU_DEC_24)).toMatchObject({ total: 65, ear: 35 });
    expect(thisMonthTotals(entries, THU_DEC_24)).toMatchObject({ total: 105, theory: 0, songs: 40 });
  });

  it('ranks categories with time', () => {
    expect(rankedCategories(thisMonthTotals(entries, THU_DEC_24)).map(x => x.category))
      .toEqual(['songs', 'ear', 'fretboard']);
  });

  it('gives eight weekly totals ending this week', () => {
    const weeks = weeklyTotals(entries, THU_DEC_24);
    expect(weeks).toHaveLength(8);
    expect(weeks[7]).toEqual({ weekStart: weekStart(THU_DEC_24), minutes: 65 });
    expect(weeks[6].minutes).toBe(40);
    expect(weeks.reduce((a, w) => a + w.minutes, 0)).toBe(165);
  });
});

describe('streaks', () => {
  it('counts consecutive days ending today, or yesterday if today is empty', () => {
    const days = [0, 1, 2, 4].map(k => e(THU_DEC_24 - k, 10));
    expect(currentStreak(days, THU_DEC_24)).toBe(3);
    expect(currentStreak(days, THU_DEC_24 + 1)).toBe(3); // nothing yet tomorrow: still alive
    expect(currentStreak(days, THU_DEC_24 + 2)).toBe(0);
    expect(currentStreak([], THU_DEC_24)).toBe(0);
  });

  it('finds the longest run, counting a day once however many sessions it has', () => {
    const days = [10, 11, 11, 12, 13, 20, 21].map(d => e(d, 5));
    expect(longestStreak(days)).toBe(4);
    expect(longestStreak([])).toBe(0);
  });
});

describe('timePerSong', () => {
  it('sums minutes and sessions per song, most time first', () => {
    const t = timePerSong([
      e(1, 10, { songId: 'a' }), e(5, 30, { songId: 'b' }), e(3, 25, { songId: 'a' }), e(2, 99),
    ]);
    expect(t).toEqual([
      { songId: 'a', minutes: 35, sessions: 2, lastDay: 3 },
      { songId: 'b', minutes: 30, sessions: 1, lastDay: 5 },
    ]);
  });
});
