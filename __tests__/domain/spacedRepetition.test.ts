import {
  MIN_EASE, REVIEW_SESSION_MAX, ReviewItem, ReviewPayload,
  addToDeck, dueQueue, isDue, localDay, newReviewItem, nextDueDay, parseReviewItem,
  reviewItemId, reviewQuestion, scheduleReview, starterPayloads,
} from '@/domain/spacedRepetition';
import { OPEN_CHORDS } from '@/domain/chordShapes';

const note: ReviewPayload = { kind: 'note', stringIndex: 0, fret: 5 }; // A on low E
const triad: ReviewPayload = { kind: 'triad', rootPc: 2, quality: 'minor' };
const chord: ReviewPayload = {
  kind: 'chord',
  diagram: { kind: 'chord', name: 'G', frets: OPEN_CHORDS[2].frets, baseFret: 1, rootPc: 7 },
};

describe('localDay', () => {
  it('counts local calendar days', () => {
    const t = Date.UTC(2026, 11, 24, 23, 30); // 23:30 UTC
    expect(localDay(t, 0) + 1).toBe(localDay(t + 60 * 60_000, 0)); // past midnight UTC
    expect(localDay(t, 300)).toBe(localDay(t, 0)); // UTC-5: still Dec 24 (18:30)
    expect(localDay(t, -120)).toBe(localDay(t, 0) + 1); // UTC+2: already Dec 25
  });
});

describe('SM-2 scheduling', () => {
  const start = newReviewItem(note, 100);

  it('starts due today with ease 2.5', () => {
    expect(start).toMatchObject({ ease: 2.5, reps: 0, dueDay: 100, id: 'note:0-5' });
    expect(isDue(start, 100)).toBe(true);
  });

  it('grows the interval 1 → 6 → ×ease on correct answers', () => {
    const a = scheduleReview(start, 4, 100);
    expect(a).toMatchObject({ reps: 1, intervalDays: 1, dueDay: 101 });
    const b = scheduleReview(a, 4, 101);
    expect(b).toMatchObject({ reps: 2, intervalDays: 6, dueDay: 107 });
    const c = scheduleReview(b, 4, 107);
    expect(c.intervalDays).toBe(Math.round(6 * c.ease));
    expect(c.ease).toBeCloseTo(2.5); // grade 4 keeps ease the same
    expect(scheduleReview(b, 5, 107).ease).toBeCloseTo(2.6);
  });

  it('a miss resets the run, lowers ease and brings it back tomorrow', () => {
    const b = scheduleReview(scheduleReview(start, 4, 100), 4, 101);
    const miss = scheduleReview(b, 1, 107);
    expect(miss).toMatchObject({ reps: 0, lapses: 1, intervalDays: 1, dueDay: 108 });
    expect(miss.ease).toBeLessThan(b.ease);
    let worst = miss;
    for (let i = 0; i < 20; i++) worst = scheduleReview(worst, 0, 108);
    expect(worst.ease).toBe(MIN_EASE);
  });
});

describe('deck', () => {
  it('adds only new items and keeps existing schedules', () => {
    let deck = addToDeck([], [note, triad], 10);
    deck = deck.map(i => (i.id === reviewItemId(note) ? scheduleReview(i, 4, 10) : i));
    deck = addToDeck(deck, [note, chord, chord], 12);
    expect(deck.map(i => i.id)).toEqual([reviewItemId(note), reviewItemId(triad), reviewItemId(chord)]);
    expect(deck[0].dueDay).toBe(11);
    expect(deck[2].addedDay).toBe(12);
  });

  it('queues due items, most overdue first, capped per session', () => {
    const deck: ReviewItem[] = [
      { ...newReviewItem(note, 1), dueDay: 9 },
      { ...newReviewItem(triad, 1), dueDay: 5 },
      { ...newReviewItem(chord, 1), dueDay: 20 },
    ];
    expect(dueQueue(deck, 10).map(i => i.payload.kind)).toEqual(['triad', 'note']);
    expect(nextDueDay(deck, 10)).toBe(10);
    expect(nextDueDay([deck[2]], 10)).toBe(20);
    expect(nextDueDay([], 10)).toBeNull();
    const many = Array.from({ length: 30 }, (_, f) => newReviewItem({ kind: 'note', stringIndex: 1, fret: f % 13 + (f >= 13 ? 0 : 0) }, 1))
      .map((i, k) => ({ ...i, id: `${i.id}-${k}` }));
    expect(dueQueue(many, 1)).toHaveLength(REVIEW_SESSION_MAX);
  });

  it('starts new players on the natural notes of the two bass strings', () => {
    const starters = starterPayloads();
    expect(starters).toHaveLength(14);
    expect(starters.every(p => p.kind === 'note' && p.stringIndex <= 1)).toBe(true);
  });
});

describe('questions', () => {
  const rng = () => 0.3;
  it('asks a note by string and fret with 12 choices', () => {
    const q = reviewQuestion(newReviewItem(note, 0), rng, []);
    expect(q).toMatchObject({ prompt: 'E string, fret 5', answer: 'A' });
    expect(q.choices).toHaveLength(12);
  });

  it('asks a triad with its spelled notes among the other qualities', () => {
    const q = reviewQuestion(newReviewItem(triad, 0), rng, []);
    expect(q.prompt).toBe('D minor');
    expect(q.answer).toBe('D F A');
    expect(q.choices).toHaveLength(4);
    expect(q.choices).toContain('D F# A');
  });

  it('asks a chord with three other chord names', () => {
    const q = reviewQuestion(newReviewItem(chord, 0), rng, ['C', 'G', 'D', 'Em', 'Am']);
    expect(q.answer).toBe('G');
    expect(q.choices).toHaveLength(4);
    expect(new Set(q.choices).size).toBe(4);
    expect(q.choices).toContain('G');
  });
});

describe('parseReviewItem', () => {
  it('round-trips and rejects junk', () => {
    const item = scheduleReview(newReviewItem(chord, 3), 4, 3);
    expect(parseReviewItem(JSON.parse(JSON.stringify(item)))).toEqual(item);
    expect(parseReviewItem({ payload: { kind: 'note', stringIndex: 9, fret: 1 } })).toBeNull();
    expect(parseReviewItem({ payload: { kind: 'triad', rootPc: 1, quality: 'sus' } })).toBeNull();
    expect(parseReviewItem(null)).toBeNull();
    expect(parseReviewItem({ payload: note, ease: 0.2 })!.ease).toBe(MIN_EASE);
  });
});
