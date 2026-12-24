import {
  MAX_RECOMMENDATIONS, lastPracticedByCategory, recommendPractice,
} from '@/domain/practiceRecommendations';
import { PracticeEntry } from '@/domain/practiceLog';
import { Song } from '@/domain/song';

const DAY = 86_400_000;
const TODAY = 20_000;
const NOW = TODAY * DAY + 12 * 3_600_000;
let n = 0;
const e = (daysAgo: number, over: Partial<PracticeEntry> = {}): PracticeEntry => ({
  id: `e${n++}`, day: TODAY - daysAgo, minutes: 20, category: 'fretboard', songId: null, notes: '', createdAt: 0, ...over,
});
const song = (over: Partial<Song>): Song => ({
  id: 's', title: 'Wonderwall', artist: '', url: 'https://x.com', mastery: 'learning', notes: '',
  createdAt: 0, lastPracticedAt: null, practiceCount: 0, ...over,
});

describe('recommendPractice', () => {
  it('suggests nothing for a fresh, healthy setup', () => {
    expect(recommendPractice({ entries: [], songs: [], today: TODAY, now: NOW })).toEqual([]);
  });

  it('puts due reviews first', () => {
    const recs = recommendPractice({ entries: [], songs: [], today: TODAY, now: NOW, signals: { reviewDue: 3 } });
    expect(recs[0]).toMatchObject({ kind: 'review', title: '3 review items due today', route: '/review' });
  });

  it('flags weak Note Finder accuracy only with enough answers', () => {
    const weak = { noteFinder: { totalAnswers: 50, correctAnswers: 35 } };
    expect(recommendPractice({ entries: [], songs: [], today: TODAY, now: NOW, signals: weak })[0].detail)
      .toContain('70%');
    const few = { noteFinder: { totalAnswers: 5, correctAnswers: 1 } };
    expect(recommendPractice({ entries: [], songs: [], today: TODAY, now: NOW, signals: few })).toEqual([]);
    const good = { noteFinder: { totalAnswers: 50, correctAnswers: 45 } };
    expect(recommendPractice({ entries: [], songs: [], today: TODAY, now: NOW, signals: good })).toEqual([]);
  });

  it('names a weak interval', () => {
    const recs = recommendPractice({
      entries: [], songs: [], today: TODAY, now: NOW,
      signals: { weakInterval: { interval: 'TT', rate: 0.4, prompts: 10 } },
    });
    expect(recs[0].title).toBe('Tritone is your weakest interval');
  });

  it('suggests the stalest song still being learned, using the log and the random pick', () => {
    const songs = [
      song({ id: 'a', title: 'A', lastPracticedAt: NOW - 3 * DAY }),
      song({ id: 'b', title: 'B', lastPracticedAt: NOW - 20 * DAY }),
      song({ id: 'c', title: 'C', mastery: 'mastered', lastPracticedAt: null }),
      song({ id: 'd', title: 'D', lastPracticedAt: NOW - 30 * DAY }),
    ];
    // D was logged two days ago even though the random pick hasn't chosen it lately
    const entries = [e(2, { category: 'songs', songId: 'd' })];
    const recs = recommendPractice({ entries, songs, today: TODAY, now: NOW });
    expect(recs.filter(r => r.kind === 'song').map(r => r.id)).toEqual(['song:b']);
    expect(recs[0].detail).toContain('20 days ago');
  });

  it('notices categories that have lapsed, stalest first', () => {
    const entries = [e(1), e(30, { category: 'ear' }), e(16, { category: 'theory' }), e(3, { category: 'scales' })];
    const recs = recommendPractice({ entries, songs: [], today: TODAY, now: NOW });
    expect(recs.map(r => r.id)).toEqual(['category:ear', 'category:theory']);
    expect(recs[0]).toMatchObject({ title: 'No ear training lately', detail: 'Last logged 30 days ago.', route: '/ear' });
  });

  it('caps the list', () => {
    const recs = recommendPractice({
      entries: [e(40, { category: 'ear' }), e(50, { category: 'theory' }), e(60, { category: 'chords' })],
      songs: [song({})],
      today: TODAY, now: NOW,
      signals: { reviewDue: 1, noteFinder: { totalAnswers: 40, correctAnswers: 10 }, weakInterval: { interval: 'm2', rate: 0.1, prompts: 9 } },
    });
    expect(recs).toHaveLength(MAX_RECOMMENDATIONS);
    expect(recs.map(r => r.kind)).toEqual(['review', 'drill', 'drill', 'song']);
  });
});

describe('lastPracticedByCategory', () => {
  it('finds the latest day per category', () => {
    const last = lastPracticedByCategory([e(5), e(2), e(9, { category: 'ear' })]);
    expect(last.fretboard).toBe(TODAY - 2);
    expect(last.ear).toBe(TODAY - 9);
    expect(last.songs).toBeNull();
  });
});
