import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
} from 'react-native';
import {
  TRIAD_QUALITIES,
  TRIAD_LABEL,
  TRIAD_FORMULA,
  TRIAD_DESCRIPTION,
  TRIAD_COLOR,
  spellTriad,
  TriadQuality,
} from '@/domain/triad';
import {
  TRIAD_SHAPES, TRIAD_STRING_SETS, TriadStringSetId, baseFretForShape,
} from '@/domain/triadShapes';
import { pitchDisplayName } from '@/domain/chordDetect';
import TriadDiagramView from '@/components/TriadDiagramView';
import SaveShapeButton from '@/components/SaveShapeButton';
import TriadPracticeView from '@/components/TriadPracticeView';

const ALL_ROOTS = Array.from({ length: 12 }, (_, pc) => pc);
const DEFAULT_ROOT = 0; // C

function TriadCard({
  quality,
  stringSetId,
  rootPc,
}: {
  quality: TriadQuality;
  stringSetId: TriadStringSetId;
  rootPc: number;
}) {
  const color = TRIAD_COLOR[quality];
  const rootName = pitchDisplayName(rootPc);
  const notes = spellTriad(rootName, quality);
  const stringSet = TRIAD_STRING_SETS.find(s => s.id === stringSetId)!;
  const shapes = TRIAD_SHAPES[stringSetId][quality];

  return (
    <View style={styles.triadCard}>
      {/* Quality badge */}
      <View style={[styles.qualityBadge, { backgroundColor: color + '1A' }]}>
        <Text style={[styles.qualityLabel, { color }]}>{TRIAD_LABEL[quality]}</Text>
      </View>

      {/* Formula */}
      <Text style={styles.formula}>{TRIAD_FORMULA[quality]}</Text>

      {/* Description */}
      <Text style={styles.description}>{TRIAD_DESCRIPTION[quality]}</Text>

      {/* Example notes in C */}
      <View style={styles.exampleRow}>
        <Text style={styles.exampleLabel}>Example ({rootName}):</Text>
        <View style={styles.notePills}>
          {notes.map((note, i) => (
            <View key={i} style={[styles.notePill, { backgroundColor: color + '1A' }]}>
              <Text style={[styles.notePillText, { color }]}>{note}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Shape diagrams */}
      <View style={[styles.shapesDivider, { backgroundColor: color + '30' }]} />
      <Text style={[styles.shapesHeader, { color }]}>Strings {stringSet.label}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.diagramsRow}
      >
        {shapes.map((shape, i) => {
          const baseFret = baseFretForShape(shape, stringSetId, rootPc);
          return (
            <View key={i} style={styles.savableDiagram}>
              <TriadDiagramView
                shape={shape}
                color={color}
                strings={stringSet.strings}
                baseFret={baseFret}
              />
              <SaveShapeButton
                diagram={{ kind: 'triad', quality, stringSetId, shape, rootPc, baseFret }}
                size={18}
              />
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

export default function TriadsScreen() {
  const [stringSetId, setStringSetId] = useState<TriadStringSetId>('strings123');
  const [rootPc, setRootPc] = useState(DEFAULT_ROOT);
  const [section, setSection] = useState<'reference' | 'practice'>('reference');

  const sectionPicker = (
    <View style={styles.sectionWrapper}>
      <View style={styles.sectionSegmented}>
        {(['reference', 'practice'] as const).map(sct => (
          <Pressable
            key={sct}
            style={[styles.sectionSegment, section === sct && styles.sectionSegmentActive]}
            onPress={() => setSection(sct)}
          >
            <Text style={[styles.sectionSegmentText, section === sct && styles.sectionSegmentTextActive]}>
              {sct === 'reference' ? 'Reference' : 'Practice'}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );

  if (section === 'practice') {
    return (
      <View style={styles.container}>
        {sectionPicker}
        <ScrollView contentContainerStyle={[styles.scrollContent, styles.practiceContent]}>
          <TriadPracticeView />
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {sectionPicker}
      {/* Root-note picker */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.stringSetWrapper}
        contentContainerStyle={styles.rootRow}
      >
        {ALL_ROOTS.map(pc => (
          <Pressable
            key={pc}
            style={[styles.rootChip, rootPc === pc && styles.rootChipActive]}
            onPress={() => setRootPc(pc)}
          >
            <Text style={[styles.rootChipText, rootPc === pc && styles.rootChipTextActive]}>
              {pitchDisplayName(pc)}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* String-set picker */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.stringSetWrapper}
        contentContainerStyle={styles.stringSetRow}
      >
        {TRIAD_STRING_SETS.map(set => (
          <Pressable
            key={set.id}
            style={[styles.stringSetChip, stringSetId === set.id && styles.stringSetChipActive]}
            onPress={() => setStringSetId(set.id)}
          >
            <Text
              style={[
                styles.stringSetChipText,
                stringSetId === set.id && styles.stringSetChipTextActive,
              ]}
            >
              {set.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {TRIAD_QUALITIES.map(quality => (
          <TriadCard key={quality} quality={quality} stringSetId={stringSetId} rootPc={rootPc} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F2F7' },

  // Reference / Practice
  sectionWrapper: { paddingHorizontal: 16, paddingTop: 12 },
  sectionSegmented: { flexDirection: 'row', backgroundColor: '#E5E5EA', borderRadius: 10, padding: 3, gap: 3 },
  sectionSegment: { flex: 1, paddingVertical: 7, borderRadius: 8, alignItems: 'center' },
  sectionSegmentActive: { backgroundColor: '#fff' },
  sectionSegmentText: { fontSize: 13, fontWeight: '600', color: '#8E8E93' },
  sectionSegmentTextActive: { color: '#1C1C1E' },

  // Root picker
  rootRow: { paddingHorizontal: 16, paddingTop: 12, gap: 6 },
  rootChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: '#fff' },
  rootChipActive: { backgroundColor: '#007AFF' },
  rootChipText: { fontSize: 14, fontWeight: '600', color: '#1C1C1E' },
  rootChipTextActive: { color: '#fff' },

  // String-set picker
  stringSetWrapper: { flexGrow: 0 },
  stringSetRow: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, gap: 8 },
  stringSetChip: {
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16,
    backgroundColor: '#E5E5EA',
  },
  stringSetChipActive: { backgroundColor: '#1C1C1E' },
  stringSetChipText: { fontSize: 13, fontWeight: '600', color: '#1C1C1E' },
  stringSetChipTextActive: { color: '#fff' },

  // Triad cards
  scrollContent: { padding: 16, paddingTop: 0, gap: 14, paddingBottom: 40 },
  practiceContent: { paddingTop: 12 },
  triadCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
    gap: 8,
  },
  qualityBadge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  qualityLabel: { fontSize: 13, fontWeight: '700', letterSpacing: 0.2 },
  formula: { fontSize: 20, fontWeight: '700', color: '#1C1C1E', letterSpacing: 0.5 },
  description: { fontSize: 14, color: '#8E8E93', lineHeight: 20 },
  exampleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  exampleLabel: { fontSize: 13, color: '#8E8E93' },
  notePills: { flexDirection: 'row', gap: 6 },
  notePill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  notePillText: { fontSize: 13, fontWeight: '600' },

  // Shapes section
  shapesDivider: { height: 1, marginHorizontal: -16 },
  shapesHeader: {
    fontSize: 11, fontWeight: '700', letterSpacing: 0.5,
    textTransform: 'uppercase', marginTop: 2,
  },
  savableDiagram: { alignItems: 'center', gap: 2 },
  diagramsRow: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 4,
    paddingRight: 4,
  },

});
