import {
  DiagramSnapshot, diagramCategory, diagramSubtitle, diagramTitle, parseDiagram,
} from './savedDiagram';

/**
 * Personal Library ("My Library"): things the user wants to remember —
 * chord shapes, scale patterns, or free-form notes from lessons, videos, etc.
 * An entry may carry a copy of a diagram from Saved Shapes.
 */

export type LibraryEntryType = 'chord' | 'scale' | 'note';

export const LIBRARY_ENTRY_TYPES: LibraryEntryType[] = ['chord', 'scale', 'note'];

export const LIBRARY_ENTRY_TYPE_LABEL: Record<LibraryEntryType, string> = {
  chord: 'Chord',
  scale: 'Scale',
  note: 'Note',
};

export interface LibraryEntryInput {
  type: LibraryEntryType;
  label: string;
  text: string;
  diagram: DiagramSnapshot | null;
}

export interface LibraryEntry extends LibraryEntryInput {
  id: string;
  createdAt: number;
  updatedAt: number;
}

export type LibraryFilter = LibraryEntryType | 'all';

export function isLibraryEntryType(v: unknown): v is LibraryEntryType {
  return LIBRARY_ENTRY_TYPES.includes(v as LibraryEntryType);
}

/** Trims fields; returns null when the entry has no label. */
export function cleanEntryInput(input: LibraryEntryInput): LibraryEntryInput | null {
  const label = input.label.trim();
  if (!label) return null;
  return { type: input.type, label, text: input.text.trim(), diagram: input.diagram };
}

/** A sensible starting entry for a diagram saved from Study. */
export function entryInputForDiagram(d: DiagramSnapshot): LibraryEntryInput {
  return {
    type: diagramCategory(d),
    label: `${diagramTitle(d)} · ${diagramSubtitle(d)}`,
    text: '',
    diagram: d,
  };
}

function searchableText(e: LibraryEntry): string {
  const parts = [e.label, e.text];
  if (e.diagram) parts.push(diagramTitle(e.diagram), diagramSubtitle(e.diagram));
  return parts.join(' ').toLowerCase();
}

/** Entries of the chosen type matching every word of the query, most recently edited first. */
export function filterLibrary(
  entries: LibraryEntry[],
  filter: LibraryFilter,
  query: string,
): LibraryEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return entries
    .filter(e => filter === 'all' || e.type === filter)
    .filter(e => {
      if (words.length === 0) return true;
      const hay = searchableText(e);
      return words.every(w => hay.includes(w));
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function countByType(entries: LibraryEntry[]): Record<LibraryFilter, number> {
  const counts: Record<LibraryFilter, number> = { all: entries.length, chord: 0, scale: 0, note: 0 };
  for (const e of entries) counts[e.type] += 1;
  return counts;
}

export function parseLibraryEntry(raw: unknown): LibraryEntry | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || typeof r.label !== 'string' || !r.label.trim()) return null;
  const createdAt = typeof r.createdAt === 'number' ? r.createdAt : 0;
  return {
    id: r.id,
    type: isLibraryEntryType(r.type) ? r.type : 'note',
    label: r.label,
    text: typeof r.text === 'string' ? r.text : '',
    diagram: r.diagram == null ? null : parseDiagram(r.diagram),
    createdAt,
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : createdAt,
  };
}
