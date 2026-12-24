import {
  DiagramSnapshot, diagramKey, diagramTitle, diagramSubtitle, diagramCategory,
  toggleSavedShape, parseDiagram, parseSavedShape,
} from '@/domain/savedDiagram';
import { OPEN_CHORDS } from '@/domain/chordShapes';
import { TRIAD_SHAPES } from '@/domain/triadShapes';
import { PENTATONIC_BOXES } from '@/domain/cagedShapes';

const c = OPEN_CHORDS[0];
const chord: DiagramSnapshot = {
  kind: 'chord', name: c.label, frets: c.frets, fingers: c.fingers, baseFret: 1, rootPc: c.rootPc,
};
const barreF: DiagramSnapshot = {
  kind: 'chord', name: 'F', sublabel: 'E shape', frets: [1, 3, 3, 2, 1, 1],
  fingers: [1, 3, 4, 2, 1, 1], barre: { fret: 1, fromString: 0, toString: 5 }, baseFret: 1, rootPc: 5,
};
const triad: DiagramSnapshot = {
  kind: 'triad', quality: 'minor', stringSetId: 'strings234', shape: TRIAD_SHAPES.strings234.minor[1],
};
const box: DiagramSnapshot = {
  kind: 'scaleBox', family: 'pentatonic', mode: 'minor', box: PENTATONIC_BOXES[0], position: 1,
};

describe('diagram identity and labels', () => {
  it('gives every diagram kind a distinct, stable key', () => {
    const keys = [chord, barreF, triad, box].map(diagramKey);
    expect(new Set(keys).size).toBe(4);
    expect(diagramKey({ ...chord })).toBe(diagramKey(chord));
  });

  it('keys the same chord at different frets separately', () => {
    const g: DiagramSnapshot = { ...barreF, name: 'G', frets: [3, 5, 5, 4, 3, 3], baseFret: 3, rootPc: 7 };
    expect(diagramKey(g)).not.toBe(diagramKey(barreF));
  });

  it('separates pentatonic and full-scale boxes and major/minor framings', () => {
    const scale = { ...box, family: 'scale' } as DiagramSnapshot;
    const major = { ...box, mode: 'major' } as DiagramSnapshot;
    expect(diagramKey(scale)).not.toBe(diagramKey(box));
    expect(diagramKey(major)).not.toBe(diagramKey(box));
  });

  it('titles and subtitles read naturally', () => {
    expect(diagramTitle(chord)).toBe('C');
    expect(diagramSubtitle(chord)).toBe('Open position');
    expect(diagramSubtitle(barreF)).toBe('E shape');
    expect(diagramTitle(triad)).toBe('Minor triad');
    expect(diagramSubtitle(triad)).toContain('D · G · B');
    expect(diagramTitle(box)).toBe(`${PENTATONIC_BOXES[0].minorShape} shape pentatonic`);
    expect(diagramSubtitle(box)).toBe('Position 1 · A minor');
  });

  it('names a triad saved in a key', () => {
    const g = { ...triad, rootPc: 7, baseFret: 7 } as DiagramSnapshot;
    expect(diagramTitle(g)).toBe('G minor triad');
    expect(diagramKey(g)).not.toBe(diagramKey(triad));
    expect(parseDiagram(JSON.parse(JSON.stringify(g)))).toEqual(g);
  });

  it('files triads with chords and boxes with scales', () => {
    expect(diagramCategory(chord)).toBe('chord');
    expect(diagramCategory(triad)).toBe('chord');
    expect(diagramCategory(box)).toBe('scale');
  });
});

describe('toggleSavedShape', () => {
  it('adds newest first, then removes on a second toggle', () => {
    let list = toggleSavedShape([], chord, 1);
    list = toggleSavedShape(list, triad, 2);
    expect(list.map(s => s.diagram)).toEqual([triad, chord]);
    expect(list[0].savedAt).toBe(2);
    list = toggleSavedShape(list, chord, 3);
    expect(list.map(s => s.diagram)).toEqual([triad]);
  });
});

describe('parsing persisted diagrams', () => {
  it('round-trips every kind through JSON', () => {
    for (const d of [chord, barreF, triad, box]) {
      expect(parseDiagram(JSON.parse(JSON.stringify(d)))).toEqual(d);
    }
  });

  it('rejects malformed data', () => {
    expect(parseDiagram(null)).toBeNull();
    expect(parseDiagram({ kind: 'nope' })).toBeNull();
    expect(parseDiagram({ ...chord, frets: [1, 2] })).toBeNull();
    expect(parseDiagram({ ...triad, quality: 'sus' })).toBeNull();
    expect(parseDiagram({ ...triad, stringSetId: 'strings999' })).toBeNull();
    expect(parseDiagram({ ...triad, shape: { offsets: [0, 1, 2], roles: ['R', 'X', 'P5'], label: 'x' } })).toBeNull();
    expect(parseDiagram({ ...box, box: { ...PENTATONIC_BOXES[0], frets: [[0]] } })).toBeNull();
  });

  it('drops a broken barre but keeps the chord', () => {
    const d = parseDiagram({ ...barreF, barre: { fret: 'x' } });
    expect(d).not.toBeNull();
    expect(d && d.kind === 'chord' && d.barre).toBeUndefined();
  });

  it('recomputes the key of a saved shape from its diagram', () => {
    expect(parseSavedShape({ key: 'tampered', diagram: chord, savedAt: 5 }))
      .toEqual({ key: diagramKey(chord), diagram: chord, savedAt: 5 });
    expect(parseSavedShape({ key: 'x', diagram: { kind: 'chord' } })).toBeNull();
  });
});
