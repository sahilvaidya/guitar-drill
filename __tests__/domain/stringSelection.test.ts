import {
  ALL_STRINGS, normalizeStringSelection, toggleString, stringSelectionLabel,
} from '../../src/domain/stringSelection';

describe('stringSelection', () => {
  test('toggle removes and re-adds in string order', () => {
    const without = toggleString(ALL_STRINGS, 2);
    expect(without).toEqual([0, 1, 3, 4, 5]);
    expect(toggleString(without, 2)).toEqual(ALL_STRINGS);
  });

  test('cannot remove the last string', () => {
    expect(toggleString([3], 3)).toEqual([3]);
  });

  test('normalize falls back to all strings on bad data', () => {
    expect(normalizeStringSelection('x')).toEqual(ALL_STRINGS);
    expect(normalizeStringSelection([])).toEqual(ALL_STRINGS);
    expect(normalizeStringSelection([9])).toEqual(ALL_STRINGS);
    expect(normalizeStringSelection([4, 1, 1])).toEqual([1, 4]);
  });

  test('labels', () => {
    expect(stringSelectionLabel(ALL_STRINGS)).toBe('All strings');
    expect(stringSelectionLabel([5])).toBe('e string');
    expect(stringSelectionLabel([1, 2])).toBe('Strings A D');
  });
});
