const storage: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(storage[key] ?? null)),
  setItem: jest.fn((key: string, value: string) => { storage[key] = value; return Promise.resolve(); }),
  removeItem: jest.fn((key: string) => { delete storage[key]; return Promise.resolve(); }),
}));

import { useReview, dueCount } from '@/store/useReview';
import { localDay } from '@/domain/spacedRepetition';
import { loadReviewDeck, resetAllStats } from '@/services/statsStore';

const DAY = 86_400_000;
let t = Date.UTC(2026, 11, 24, 12);
const st = () => useReview.getState();
const wrong = () => st().question!.choices.find(c => c !== st().question!.answer)!;

beforeEach(() => {
  Object.keys(storage).forEach(k => delete storage[k]);
  t = Date.UTC(2026, 11, 24, 12);
  useReview.setState({ now: () => t, rng: () => 0.5 });
});

describe('useReview', () => {
  it('starts an empty deck with the starter notes, all due today', async () => {
    await st().initialize();
    expect(st().deck).toHaveLength(14);
    expect(st().queue).toHaveLength(14);
    expect(st().question).not.toBeNull();
    expect(dueCount(st().deck, t)).toBe(14);
  });

  it('seeds from misses in other drills and from saved chord charts', async () => {
    storage.recentMisses = JSON.stringify([{ position: { stringIndex: 3, fret: 7 }, correct: 'D', selected: 'E' }]);
    storage.triadPracticeMisses = JSON.stringify(['9:minor', 'junk']);
    storage.savedShapes = JSON.stringify([{
      key: 'x', savedAt: 1,
      diagram: { kind: 'chord', name: 'Am', frets: [-1, 0, 2, 2, 1, 0], baseFret: 1, rootPc: 9 },
    }]);
    await st().initialize();
    expect(st().deck.map(i => i.id).sort()).toEqual(['chord:chord:Am:-1,0,2,2,1,0', 'note:3-7', 'triad:9:minor']);
  });

  it('schedules a correct answer and brings a missed one back at the end', async () => {
    await st().initialize();
    const first = st().queue[0];
    await st().answer(st().question!.answer);
    expect(st().deck.find(i => i.id === first)!.dueDay).toBe(localDay(t) + 1);
    st().next();

    const second = st().queue[1];
    await st().answer(wrong());
    expect(st().queue[st().queue.length - 1]).toBe(second);
    expect(st().deck.find(i => i.id === second)).toMatchObject({ lapses: 1, reps: 0 });
    await st().answer(st().question!.answer); // retry to continue
    expect(st()).toMatchObject({ reviewed: 2, correctFirstTry: 1 });
    expect(st().queue).toHaveLength(15);

    const saved = await loadReviewDeck();
    expect(saved.find(i => i.id === first)!.reps).toBe(1);
  });

  it('nothing is due again until tomorrow after a full review', async () => {
    await st().initialize();
    while (st().question) {
      await st().answer(st().question!.answer);
      st().next();
    }
    expect(dueCount(st().deck, t)).toBe(0);
    t += DAY;
    expect(dueCount(st().deck, t)).toBe(14);
  });

  it('resets with the other stats', async () => {
    await st().initialize();
    await resetAllStats();
    expect(await loadReviewDeck()).toEqual([]);
  });
});
