import {
  PracticeEntry, cleanPracticeInput, dayLabel, formatMinutes, groupByDay, parsePracticeEntry, sortEntries,
} from '@/domain/practiceLog';
import { localDay } from '@/domain/spacedRepetition';

const e = (over: Partial<PracticeEntry>): PracticeEntry => ({
  id: 'x', day: 100, minutes: 20, category: 'fretboard', songId: null, notes: '', createdAt: 0, ...over,
});

describe('cleanPracticeInput', () => {
  it('rounds minutes, trims notes and drops a song from non-song input', () => {
    expect(cleanPracticeInput({ day: 5.7, minutes: 14.6, category: 'ear', songId: '', notes: ' ok ' }))
      .toEqual({ day: 5, minutes: 15, category: 'ear', songId: null, notes: 'ok' });
  });
  it('rejects zero, negative, huge and non-numeric minutes', () => {
    for (const minutes of [0, -5, 601, NaN]) {
      expect(cleanPracticeInput({ day: 1, minutes, category: 'ear', songId: null, notes: '' })).toBeNull();
    }
  });
});

describe('grouping and labels', () => {
  it('groups by day with totals, newest first', () => {
    const groups = groupByDay([
      e({ id: 'a', day: 99, minutes: 10, createdAt: 1 }),
      e({ id: 'b', day: 100, minutes: 15, createdAt: 2 }),
      e({ id: 'c', day: 100, minutes: 30, createdAt: 3 }),
    ]);
    expect(groups.map(g => [g.day, g.minutes, g.entries.map(x => x.id)])).toEqual([
      [100, 45, ['c', 'b']],
      [99, 10, ['a']],
    ]);
    expect(sortEntries([e({ id: 'a', day: 1 }), e({ id: 'b', day: 2 })]).map(x => x.id)).toEqual(['b', 'a']);
  });

  it('formats minutes and days', () => {
    expect(formatMinutes(45)).toBe('45 min');
    expect(formatMinutes(60)).toBe('1 h');
    expect(formatMinutes(95)).toBe('1 h 35 min');
    const today = localDay(Date.UTC(2026, 11, 24, 12), 0);
    expect(dayLabel(today, today)).toBe('Today');
    expect(dayLabel(today - 1, today)).toBe('Yesterday');
    expect(dayLabel(today - 3, today)).toBe('Mon, Dec 21');
  });
});

describe('parsePracticeEntry', () => {
  it('round-trips and repairs', () => {
    const x = e({ id: 'z', category: 'songs', songId: 's1', notes: 'solo', createdAt: 9 });
    expect(parsePracticeEntry(JSON.parse(JSON.stringify(x)))).toEqual(x);
    expect(parsePracticeEntry({ id: 'a', day: 3, minutes: 10, category: 'nope' })!.category).toBe('technique');
    expect(parsePracticeEntry({ id: 'a', day: 3, minutes: 0 })).toBeNull();
    expect(parsePracticeEntry({ day: 3, minutes: 10 })).toBeNull();
  });
});
