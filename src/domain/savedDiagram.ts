import { Barre } from './chordShapes';
import { NoteRole, TriadShape, TriadStringSetId, TRIAD_STRING_SETS } from './triadShapes';
import { CagedBox, KeyMode } from './cagedShapes';
import { TRIAD_LABEL, TRIAD_QUALITIES, TriadQuality } from './triad';
import { pitchDisplayName } from './chordDetect';

/**
 * Self-contained snapshots of the reference diagrams the user can star
 * (chord charts, triad shapes, CAGED boxes). A snapshot carries everything
 * needed to redraw the diagram, so a saved shape survives later changes to
 * the reference tables.
 */

export interface ChordDiagramSnapshot {
  kind: 'chord';
  /** Chord symbol, e.g. 'G' or 'Bbm7'. */
  name: string;
  sublabel?: string;
  /** Per string low E → high e: -1 muted, 0 open, n = absolute fret. */
  frets: number[];
  fingers?: number[];
  barre?: Barre;
  baseFret: number;
  rootPc: number;
}

export interface TriadDiagramSnapshot {
  kind: 'triad';
  quality: TriadQuality;
  stringSetId: TriadStringSetId;
  shape: TriadShape;
  /** Root pitch class when the shape was saved in a specific key. */
  rootPc?: number;
  /** Fret the shape starts on when saved in a specific key. */
  baseFret?: number;
}

export type ScaleBoxFamily = 'pentatonic' | 'scale';

export interface ScaleBoxDiagramSnapshot {
  kind: 'scaleBox';
  family: ScaleBoxFamily;
  mode: KeyMode;
  box: CagedBox;
  /** 1-based CAGED position number up the neck. */
  position: number;
}

export type DiagramSnapshot =
  | ChordDiagramSnapshot
  | TriadDiagramSnapshot
  | ScaleBoxDiagramSnapshot;

export interface SavedShape {
  key: string;
  diagram: DiagramSnapshot;
  savedAt: number;
}

const FAMILY_LABEL: Record<ScaleBoxFamily, string> = {
  pentatonic: 'pentatonic',
  scale: 'scale',
};

/** Stable identity used to tell whether a diagram is already saved. */
export function diagramKey(d: DiagramSnapshot): string {
  switch (d.kind) {
    case 'chord':
      return `chord:${d.name}:${d.frets.join(',')}`;
    case 'triad':
      return `triad:${d.stringSetId}:${d.quality}:${d.shape.label}:${d.rootPc ?? ''}`;
    case 'scaleBox':
      return `scaleBox:${d.family}:${d.mode}:${d.box.majorShape}`;
  }
}

export function triadStringSetLabel(id: TriadStringSetId): string {
  return TRIAD_STRING_SETS.find(s => s.id === id)?.label ?? id;
}

export function diagramTitle(d: DiagramSnapshot): string {
  switch (d.kind) {
    case 'chord':
      return d.name;
    case 'triad':
      return d.rootPc === undefined
        ? `${TRIAD_LABEL[d.quality]} triad`
        : `${pitchDisplayName(d.rootPc)} ${TRIAD_LABEL[d.quality].toLowerCase()} triad`;
    case 'scaleBox': {
      const shape = d.mode === 'major' ? d.box.majorShape : d.box.minorShape;
      return `${shape} shape ${FAMILY_LABEL[d.family]}`;
    }
  }
}

export function diagramSubtitle(d: DiagramSnapshot): string {
  switch (d.kind) {
    case 'chord':
      return d.sublabel ?? (d.baseFret > 1 ? `Fret ${d.baseFret}` : 'Open position');
    case 'triad':
      return `${d.shape.label} · ${triadStringSetLabel(d.stringSetId)}`;
    case 'scaleBox':
      return `Position ${d.position} · ${d.mode === 'major' ? 'C major' : 'A minor'}`;
  }
}

/** Library section a diagram belongs to. */
export function diagramCategory(d: DiagramSnapshot): 'chord' | 'scale' {
  return d.kind === 'scaleBox' ? 'scale' : 'chord';
}

/** Adds the diagram if it isn't saved, removes it if it is. Newest first. */
export function toggleSavedShape(
  list: SavedShape[],
  diagram: DiagramSnapshot,
  now: number,
): SavedShape[] {
  const key = diagramKey(diagram);
  if (list.some(s => s.key === key)) return list.filter(s => s.key !== key);
  return [{ key, diagram, savedAt: now }, ...list];
}

// ── Parsing (persisted data is untrusted) ────────────────────────────────────

function isNumArray(v: unknown, len?: number): v is number[] {
  return (
    Array.isArray(v) &&
    v.every(n => typeof n === 'number' && Number.isFinite(n)) &&
    (len === undefined || v.length === len)
  );
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

const NOTE_ROLES: NoteRole[] = ['R', 'M3', 'm3', 'P5', 'd5', 'A5'];
const STRING_SET_IDS = TRIAD_STRING_SETS.map(s => s.id);

function parseBarre(v: unknown): Barre | undefined {
  if (!isRecord(v)) return undefined;
  const { fret, fromString, toString } = v;
  if (typeof fret !== 'number' || typeof fromString !== 'number' || typeof toString !== 'number') {
    return undefined;
  }
  return { fret, fromString, toString };
}

function parseTriadShape(v: unknown): TriadShape | null {
  if (!isRecord(v)) return null;
  const { offsets, roles, label } = v;
  if (!isNumArray(offsets, 3) || typeof label !== 'string') return null;
  if (!Array.isArray(roles) || roles.length !== 3) return null;
  if (!roles.every(r => NOTE_ROLES.includes(r as NoteRole))) return null;
  return {
    offsets: [offsets[0], offsets[1], offsets[2]],
    roles: [roles[0], roles[1], roles[2]] as [NoteRole, NoteRole, NoteRole],
    label,
  };
}

function parseBox(v: unknown): CagedBox | null {
  if (!isRecord(v)) return null;
  const { majorShape, minorShape, baseFret, frets } = v;
  if (typeof majorShape !== 'string' || typeof minorShape !== 'string') return null;
  if (typeof baseFret !== 'number') return null;
  if (!Array.isArray(frets) || frets.length !== 6 || !frets.every(f => isNumArray(f))) return null;
  return { majorShape, minorShape, baseFret, frets: frets as number[][] };
}

export function parseDiagram(raw: unknown): DiagramSnapshot | null {
  if (!isRecord(raw)) return null;
  switch (raw.kind) {
    case 'chord': {
      const { name, frets, baseFret, rootPc } = raw;
      if (typeof name !== 'string' || !isNumArray(frets, 6)) return null;
      if (typeof baseFret !== 'number' || typeof rootPc !== 'number') return null;
      const d: ChordDiagramSnapshot = { kind: 'chord', name, frets, baseFret, rootPc };
      if (typeof raw.sublabel === 'string') d.sublabel = raw.sublabel;
      if (isNumArray(raw.fingers, 6)) d.fingers = raw.fingers;
      const barre = parseBarre(raw.barre);
      if (barre) d.barre = barre;
      return d;
    }
    case 'triad': {
      const quality = raw.quality as TriadQuality;
      const stringSetId = raw.stringSetId as TriadStringSetId;
      if (!TRIAD_QUALITIES.includes(quality) || !STRING_SET_IDS.includes(stringSetId)) return null;
      const shape = parseTriadShape(raw.shape);
      if (!shape) return null;
      const d: TriadDiagramSnapshot = { kind: 'triad', quality, stringSetId, shape };
      if (typeof raw.rootPc === 'number') d.rootPc = raw.rootPc;
      if (typeof raw.baseFret === 'number') d.baseFret = raw.baseFret;
      return d;
    }
    case 'scaleBox': {
      const { family, mode, position } = raw;
      if (family !== 'pentatonic' && family !== 'scale') return null;
      if (mode !== 'major' && mode !== 'minor') return null;
      const box = parseBox(raw.box);
      if (!box) return null;
      return {
        kind: 'scaleBox', family, mode, box,
        position: typeof position === 'number' ? position : 1,
      };
    }
    default:
      return null;
  }
}

export function parseSavedShape(raw: unknown): SavedShape | null {
  if (!isRecord(raw)) return null;
  const diagram = parseDiagram(raw.diagram);
  if (!diagram) return null;
  return {
    key: diagramKey(diagram),
    diagram,
    savedAt: typeof raw.savedAt === 'number' ? raw.savedAt : 0,
  };
}
