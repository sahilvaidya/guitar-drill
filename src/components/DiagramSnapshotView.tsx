import React from 'react';
import { DiagramSnapshot } from '@/domain/savedDiagram';
import { TRIAD_STRING_SETS } from '@/domain/triadShapes';
import { TRIAD_COLOR } from '@/domain/triad';
import ChordDiagramView from './ChordDiagramView';
import TriadDiagramView from './TriadDiagramView';
import ScaleBoxDiagramView from './ScaleBoxDiagramView';

export const SCALE_MODE_COLOR = { major: '#007AFF', minor: '#5856D6' } as const;

/** Redraws any saved diagram snapshot with the same view the reference screen uses. */
export default function DiagramSnapshotView({ diagram }: { diagram: DiagramSnapshot }) {
  switch (diagram.kind) {
    case 'chord':
      return (
        <ChordDiagramView
          frets={diagram.frets}
          fingers={diagram.fingers}
          barre={diagram.barre}
          baseFret={diagram.baseFret}
          rootPc={diagram.rootPc}
          name={diagram.name}
          sublabel={diagram.sublabel}
        />
      );
    case 'triad': {
      // parseDiagram only accepts known string-set ids
      const strings = TRIAD_STRING_SETS.find(s => s.id === diagram.stringSetId)!.strings;
      return (
        <TriadDiagramView
          shape={diagram.shape}
          color={TRIAD_COLOR[diagram.quality]}
          strings={strings}
          baseFret={diagram.baseFret}
        />
      );
    }
    case 'scaleBox':
      return (
        <ScaleBoxDiagramView
          box={diagram.box}
          mode={diagram.mode}
          color={SCALE_MODE_COLOR[diagram.mode]}
        />
      );
  }
}
