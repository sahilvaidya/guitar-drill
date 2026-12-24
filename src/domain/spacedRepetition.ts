// Spaced repetition review: an SM-2 style schedule over things the player is
// learning (fret positions, triads, chord shapes). Pure TS, no RN deps.

import { GUITAR_STRINGS } from './guitarString';
import { pitchDisplayName } from './chordDetect';
import { TRIAD_LABEL, TRIAD_QUALITIES, TriadQuality } from './triad';
import { triadPromptNotes } from './triadPractice';
import { ChordDiagramSnapshot, diagramKey, parseDiagram } from './savedDiagram';

// ── Items ────────────────────────────────────────────────────────────────────

export type ReviewPayload =
  | { kind: 'note'; stringIndex: number; fret: number }
  | { kind: 'triad'; rootPc: number; quality: TriadQuality }
  | { kind: 'chord'; diagram: ChordDiagramSnapshot };

export interface ReviewItem {
  id: string;
  payload: ReviewPayload;
  /** SM-2 ease factor, starts at 2.5, never below 1.3. */
  ease: number;
  /** Days until the next review after the last one. */
  intervalDays: number;
  /** Successful reviews in a row. */
  reps: number;
  lapses: number;
  /** Local day number the item is next due. */
  dueDay: number;
  addedDay: number;
}

export function reviewItemId(p: ReviewPayload): string {
  switch (p.kind) {
    case 'note': return `note:${p.stringIndex}-${p.fret}`;
    case 'triad': return `triad:${p.rootPc}:${p.quality}`;
    case 'chord': return `chord:${diagramKey(p.diagram)}`;
  }
}

export function newReviewItem(payload: ReviewPayload, today: number): ReviewItem {
  return {
    id: reviewItemId(payload),
    payload,
    ease: 2.5,
    intervalDays: 0,
    reps: 0,
    lapses: 0,
    dueDay: today,
    addedDay: today,
  };
}

/** Adds payloads that aren't in the deck yet (due today). Existing items keep their schedule. */
export function addToDeck(deck: ReviewItem[], payloads: ReviewPayload[], today: number): ReviewItem[] {
  const ids = new Set(deck.map(i => i.id));
  const added: ReviewItem[] = [];
  for (const p of payloads) {
    const id = reviewItemId(p);
    if (ids.has(id)) continue;
    ids.add(id);
    added.push(newReviewItem(p, today));
  }
  return [...deck, ...added];
}

// ── Days ─────────────────────────────────────────────────────────────────────

const DAY_MS = 86_400_000;

/** Local calendar day number for a timestamp, so "due today" follows the phone's clock. */
export function localDay(timestamp: number, timezoneOffsetMinutes = new Date(timestamp).getTimezoneOffset()): number {
  return Math.floor((timestamp - timezoneOffsetMinutes * 60_000) / DAY_MS);
}

// ── Scheduling (SM-2) ────────────────────────────────────────────────────────

/** Answer quality 0–5 as in SM-2; the review screen uses 1 (missed), 4 (right) and 5 (right, quick). */
export type ReviewGrade = 0 | 1 | 2 | 3 | 4 | 5;

export const MIN_EASE = 1.3;

export function scheduleReview(item: ReviewItem, grade: ReviewGrade, today: number): ReviewItem {
  const ease = Math.max(MIN_EASE, item.ease + 0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02));
  if (grade < 3) {
    return { ...item, ease, reps: 0, lapses: item.lapses + 1, intervalDays: 1, dueDay: today + 1 };
  }
  const intervalDays = item.reps === 0 ? 1 : item.reps === 1 ? 6 : Math.round(item.intervalDays * ease);
  return { ...item, ease, reps: item.reps + 1, intervalDays, dueDay: today + intervalDays };
}

export function isDue(item: ReviewItem, today: number): boolean {
  return item.dueDay <= today;
}

export const REVIEW_SESSION_MAX = 20;

/** Items due today, most overdue first, capped for one sitting. */
export function dueQueue(deck: ReviewItem[], today: number, max = REVIEW_SESSION_MAX): ReviewItem[] {
  return deck
    .filter(i => isDue(i, today))
    .sort((a, b) => a.dueDay - b.dueDay || a.addedDay - b.addedDay)
    .slice(0, max);
}

/** Next day anything is due after today, or null for an empty deck. */
export function nextDueDay(deck: ReviewItem[], today: number): number | null {
  const later = deck.map(i => i.dueDay).filter(d => d > today);
  if (deck.some(i => isDue(i, today))) return today;
  return later.length ? Math.min(...later) : null;
}

// ── Questions ────────────────────────────────────────────────────────────────

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export interface ReviewQuestion {
  prompt: string;
  choices: string[];
  answer: string;
}

function shuffle<T>(xs: T[], rng: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1)) % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function notePitchClass(p: { stringIndex: number; fret: number }): number {
  return (GUITAR_STRINGS[p.stringIndex].openPitchClass + p.fret) % 12;
}

/**
 * The question for an item. `chordNames` supplies distractor names for chord
 * items (any chord symbols the app knows).
 */
export function reviewQuestion(item: ReviewItem, rng: () => number, chordNames: string[]): ReviewQuestion {
  const p = item.payload;
  switch (p.kind) {
    case 'note': {
      const s = GUITAR_STRINGS[p.stringIndex];
      return {
        prompt: `${s.label.toUpperCase()} string, ${p.fret === 0 ? 'open' : `fret ${p.fret}`}`,
        choices: SHARP_NAMES,
        answer: SHARP_NAMES[notePitchClass(p)],
      };
    }
    case 'triad': {
      const answer = triadPromptNotes(p).join(' ');
      const others = TRIAD_QUALITIES.filter(q => q !== p.quality)
        .map(q => triadPromptNotes({ rootPc: p.rootPc, quality: q }).join(' '));
      return {
        prompt: `${pitchDisplayName(p.rootPc)} ${TRIAD_LABEL[p.quality].toLowerCase()}`,
        choices: shuffle([answer, ...others], rng),
        answer,
      };
    }
    case 'chord': {
      const answer = p.diagram.name;
      const pool = [...new Set(chordNames.filter(n => n !== answer))];
      const distractors = shuffle(pool, rng).slice(0, 3);
      return { prompt: 'Name this chord', choices: shuffle([answer, ...distractors], rng), answer };
    }
  }
}

// ── Seeding ──────────────────────────────────────────────────────────────────

/** A first deck when there's nothing to review yet: the natural notes on the two bass strings. */
export function starterPayloads(): ReviewPayload[] {
  const out: ReviewPayload[] = [];
  for (const stringIndex of [0, 1]) {
    for (let fret = 0; fret <= 12; fret++) {
      const name = SHARP_NAMES[notePitchClass({ stringIndex, fret })];
      if (!name.includes('#') && fret !== 12) out.push({ kind: 'note', stringIndex, fret });
    }
  }
  return out;
}

// ── Parsing ──────────────────────────────────────────────────────────────────

function parsePayload(raw: unknown): ReviewPayload | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (r.kind === 'note') {
    const { stringIndex, fret } = r;
    if (typeof stringIndex !== 'number' || typeof fret !== 'number') return null;
    if (stringIndex < 0 || stringIndex > 5 || fret < 0 || fret > 24) return null;
    return { kind: 'note', stringIndex, fret };
  }
  if (r.kind === 'triad') {
    if (typeof r.rootPc !== 'number' || !TRIAD_QUALITIES.includes(r.quality as TriadQuality)) return null;
    return { kind: 'triad', rootPc: ((r.rootPc % 12) + 12) % 12, quality: r.quality as TriadQuality };
  }
  if (r.kind === 'chord') {
    const d = parseDiagram(r.diagram);
    return d && d.kind === 'chord' ? { kind: 'chord', diagram: d } : null;
  }
  return null;
}

export function parseReviewItem(raw: unknown): ReviewItem | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const payload = parsePayload(r.payload);
  if (!payload) return null;
  const n = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  return {
    id: reviewItemId(payload),
    payload,
    ease: Math.max(MIN_EASE, n(r.ease, 2.5)),
    intervalDays: n(r.intervalDays, 0),
    reps: n(r.reps, 0),
    lapses: n(r.lapses, 0),
    dueDay: n(r.dueDay, 0),
    addedDay: n(r.addedDay, 0),
  };
}
