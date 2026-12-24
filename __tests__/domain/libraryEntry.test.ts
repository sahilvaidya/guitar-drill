import {
  LibraryEntry, cleanEntryInput, countByType, entryInputForDiagram, filterLibrary, parseLibraryEntry,
} from '@/domain/libraryEntry';
import { DiagramSnapshot } from '@/domain/savedDiagram';
import { TRIAD_SHAPES } from '@/domain/triadShapes';
import { SCALE_BOXES } from '@/domain/cagedShapes';

const triad: DiagramSnapshot = {
  kind: 'triad', quality: 'major', stringSetId: 'strings123', shape: TRIAD_SHAPES.strings123.major[0],
};
const box: DiagramSnapshot = { kind: 'scaleBox', family: 'scale', mode: 'major', box: SCALE_BOXES[2], position: 3 };

function entry(over: Partial<LibraryEntry>): LibraryEntry {
  return {
    id: 'x', type: 'note', label: 'Label', text: '', diagram: null, createdAt: 0, updatedAt: 0, ...over,
  };
}

describe('cleanEntryInput', () => {
  it('trims and requires a label', () => {
    expect(cleanEntryInput({ type: 'note', label: '  ', text: 'x', diagram: null })).toBeNull();
    expect(cleanEntryInput({ type: 'chord', label: ' Cmaj9 ', text: ' from lesson ', diagram: null }))
      .toEqual({ type: 'chord', label: 'Cmaj9', text: 'from lesson', diagram: null });
  });
});

describe('entryInputForDiagram', () => {
  it('files a triad as a chord and a CAGED box as a scale, labelled from the diagram', () => {
    expect(entryInputForDiagram(triad)).toMatchObject({ type: 'chord', diagram: triad, text: '' });
    expect(entryInputForDiagram(triad).label).toContain('Major triad');
    const b = entryInputForDiagram(box);
    expect(b.type).toBe('scale');
    expect(b.label).toContain('Position 3');
  });
});

describe('filterLibrary', () => {
  const entries = [
    entry({ id: 'a', type: 'chord', label: 'Jazzy Cmaj9', text: 'Lesson 4', updatedAt: 1 }),
    entry({ id: 'b', type: 'scale', label: 'Dorian run', text: 'from YouTube', updatedAt: 3 }),
    entry({ id: 'c', type: 'note', label: 'Practice idea', text: 'Use a metronome at 60', updatedAt: 2 }),
    entry({ id: 'd', type: 'chord', label: 'Shape', diagram: triad, updatedAt: 0 }),
  ];

  it('sorts newest edit first and filters by type', () => {
    expect(filterLibrary(entries, 'all', '').map(e => e.id)).toEqual(['b', 'c', 'a', 'd']);
    expect(filterLibrary(entries, 'chord', '').map(e => e.id)).toEqual(['a', 'd']);
    expect(filterLibrary(entries, 'note', '').map(e => e.id)).toEqual(['c']);
  });

  it('matches every query word across label, notes and diagram, ignoring case', () => {
    expect(filterLibrary(entries, 'all', 'LESSON cmaj9').map(e => e.id)).toEqual(['a']);
    expect(filterLibrary(entries, 'all', 'metronome').map(e => e.id)).toEqual(['c']);
    expect(filterLibrary(entries, 'all', 'major triad').map(e => e.id)).toEqual(['d']);
    expect(filterLibrary(entries, 'scale', 'metronome')).toEqual([]);
  });

  it('counts by type', () => {
    expect(countByType(entries)).toEqual({ all: 4, chord: 2, scale: 1, note: 1 });
  });
});

describe('parseLibraryEntry', () => {
  it('round-trips an entry with a diagram', () => {
    const e = entry({ id: 'z', type: 'chord', diagram: triad, createdAt: 5, updatedAt: 9 });
    expect(parseLibraryEntry(JSON.parse(JSON.stringify(e)))).toEqual(e);
  });

  it('repairs missing fields and drops invalid entries', () => {
    expect(parseLibraryEntry({ id: 'a', label: 'Hi', type: 'bogus', createdAt: 4 }))
      .toEqual(entry({ id: 'a', label: 'Hi', createdAt: 4, updatedAt: 4 }));
    expect(parseLibraryEntry({ id: 'a', label: '' })).toBeNull();
    expect(parseLibraryEntry({ label: 'no id' })).toBeNull();
    expect(parseLibraryEntry(null)).toBeNull();
  });

  it('keeps the entry but drops a corrupt diagram', () => {
    expect(parseLibraryEntry({ id: 'a', label: 'Hi', diagram: { kind: 'chord' } })?.diagram).toBeNull();
  });
});
