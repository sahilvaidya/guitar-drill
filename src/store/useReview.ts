import { create } from 'zustand';
import {
  REVIEW_SESSION_MAX, ReviewItem, ReviewPayload, ReviewQuestion,
  addToDeck, dueQueue, localDay, nextDueDay, reviewQuestion, scheduleReview, starterPayloads,
} from '@/domain/spacedRepetition';
import { TRIAD_QUALITIES, TriadQuality } from '@/domain/triad';
import {
  OPEN_CHORDS, OPEN_SEVENTH_CHORDS, SUS_CHORDS,
} from '@/domain/chordShapes';
import {
  loadRecentMisses, loadReviewDeck, loadTriadPracticeMisses, saveReviewDeck,
} from '@/services/statsStore';
import { loadSavedShapes } from '@/services/libraryStore';

const KNOWN_CHORD_NAMES = [...OPEN_CHORDS, ...OPEN_SEVENTH_CHORDS, ...SUS_CHORDS].map(c => c.label);

/** Payloads for things missed in the other drills and chord shapes the player saved. */
export async function gatherReviewSeeds(): Promise<ReviewPayload[]> {
  const [noteMisses, triadMisses, saved] = await Promise.all([
    loadRecentMisses(), loadTriadPracticeMisses(), loadSavedShapes(),
  ]);
  const seeds: ReviewPayload[] = [];
  for (const m of noteMisses) {
    seeds.push({ kind: 'note', stringIndex: m.position.stringIndex, fret: m.position.fret });
  }
  for (const id of triadMisses) {
    const [pc, quality] = id.split(':');
    const rootPc = Number(pc);
    if (Number.isInteger(rootPc) && TRIAD_QUALITIES.includes(quality as TriadQuality)) {
      seeds.push({ kind: 'triad', rootPc: ((rootPc % 12) + 12) % 12, quality: quality as TriadQuality });
    }
  }
  for (const s of saved) {
    if (s.diagram.kind === 'chord') seeds.push({ kind: 'chord', diagram: s.diagram });
  }
  return seeds;
}

export type ReviewFeedback = { answer: string; isCorrect: boolean };

interface ReviewState {
  deck: ReviewItem[];
  loaded: boolean;
  /** Ids to review this sitting, in order. Missed items come back once at the end. */
  queue: string[];
  position: number;
  question: ReviewQuestion | null;
  feedback: ReviewFeedback | null;
  missedCurrent: boolean;
  /** Length of the first pass; positions past it are second looks at missed items. */
  firstPass: number;
  reviewed: number;
  correctFirstTry: number;
  // injectable for tests
  now: () => number;
  rng: () => number;

  initialize: () => Promise<void>;
  answer: (choice: string) => Promise<void>;
  next: () => void;
}

function today(get: () => ReviewState): number {
  return localDay(get().now());
}

export function dueCount(deck: ReviewItem[], now: number): number {
  return Math.min(REVIEW_SESSION_MAX, dueQueue(deck, localDay(now)).length);
}

export function nextReviewDay(deck: ReviewItem[], now: number): number | null {
  return nextDueDay(deck, localDay(now));
}

export const useReview = create<ReviewState>((set, get) => {
  const questionFor = (id: string | undefined): ReviewQuestion | null => {
    const item = get().deck.find(i => i.id === id);
    if (!item) return null;
    const names = [...KNOWN_CHORD_NAMES, ...get().deck.flatMap(i => (i.payload.kind === 'chord' ? [i.payload.diagram.name] : []))];
    return reviewQuestion(item, get().rng, names);
  };

  return {
    deck: [],
    loaded: false,
    queue: [],
    position: 0,
    question: null,
    feedback: null,
    missedCurrent: false,
    firstPass: 0,
    reviewed: 0,
    correctFirstTry: 0,
    now: () => Date.now(),
    rng: Math.random,

    initialize: async () => {
      const t = today(get);
      let deck = await loadReviewDeck();
      deck = addToDeck(deck, await gatherReviewSeeds(), t);
      if (deck.length === 0) deck = addToDeck(deck, starterPayloads(), t);
      await saveReviewDeck(deck);
      const queue = dueQueue(deck, t).map(i => i.id);
      set({
        deck, loaded: true, queue, position: 0, feedback: null, missedCurrent: false,
        firstPass: queue.length, reviewed: 0, correctFirstTry: 0,
      });
      set({ question: questionFor(queue[0]) });
    },

    answer: async choice => {
      const { question, feedback, missedCurrent, queue, position, deck, firstPass } = get();
      if (!question || feedback?.isCorrect) return;
      const id = queue[position];
      const isCorrect = choice === question.answer;
      set({ feedback: { answer: choice, isCorrect } });

      const t = today(get);
      const isRepeat = position >= firstPass;
      if (!isCorrect) {
        if (missedCurrent || isRepeat) {
          set({ missedCurrent: true });
          return;
        }
        // First miss on this item: it lapses and comes back once at the end of this sitting
        const updated = deck.map(i => (i.id === id ? scheduleReview(i, 1, t) : i));
        set({ deck: updated, missedCurrent: true, queue: [...queue, id] });
        await saveReviewDeck(updated);
        return;
      }
      const firstTry = !missedCurrent;
      set({
        reviewed: get().reviewed + (isRepeat ? 0 : 1),
        correctFirstTry: get().correctFirstTry + (firstTry && !isRepeat ? 1 : 0),
      });
      if (firstTry && !isRepeat) {
        const updated = get().deck.map(i => (i.id === id ? scheduleReview(i, 4, t) : i));
        set({ deck: updated });
        await saveReviewDeck(updated);
      }
    },

    next: () => {
      const position = get().position + 1;
      set({ position, feedback: null, missedCurrent: false, question: questionFor(get().queue[position]) });
    },
  };
});
