import { GUITAR_STRINGS } from './guitarString';

/** Indices (into GUITAR_STRINGS) of the strings included in practice. */
export type StringSelection = number[];

export const ALL_STRINGS: StringSelection = GUITAR_STRINGS.map(s => s.index);

export function normalizeStringSelection(input: unknown): StringSelection {
  if (!Array.isArray(input)) return ALL_STRINGS;
  const valid = ALL_STRINGS.filter(i => input.includes(i));
  return valid.length > 0 ? valid : ALL_STRINGS;
}

/** Toggles a string; the last remaining string can't be removed. */
export function toggleString(selection: StringSelection, index: number): StringSelection {
  if (!selection.includes(index)) {
    return ALL_STRINGS.filter(i => i === index || selection.includes(i));
  }
  if (selection.length <= 1) return selection;
  return selection.filter(i => i !== index);
}

export function stringSelectionLabel(selection: StringSelection): string {
  if (selection.length === ALL_STRINGS.length) return 'All strings';
  const labels = selection.map(i => GUITAR_STRINGS[i].label).join(' ');
  return selection.length === 1 ? `${labels} string` : `Strings ${labels}`;
}
