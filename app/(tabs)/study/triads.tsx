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
  triadNotes,
  TriadQuality,
} from '@/domain/triad';
import { TRIAD_SHAPES, TRIAD_STRING_SETS, TriadStringSetId } from '@/domain/triadShapes';
import TriadDiagramView from '@/components/TriadDiagramView';
import SaveShapeButton from '@/components/SaveShapeButton';

// C (pitch class 0) is used for the example notes row
const EXAMPLE_ROOT = 0;

function TriadCard({ quality, stringSetId }: { quality: TriadQuality; stringSetId: TriadStringSetId }) {
  const color = TRIAD_COLOR[quality];
  const notes = triadNotes(EXAMPLE_ROOT, quality);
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
        <Text style={styles.exampleLabel}>Example (C):</Text>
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
        {shapes.map((shape, i) => (
          <View key={i} style={styles.savableDiagram}>
            <TriadDiagramView shape={shape} color={color} strings={stringSet.strings} />
            <SaveShapeButton
              diagram={{ kind: 'triad', quality, stringSetId, shape }}
              size={18}
            />
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

export default function TriadsScreen() {
  const [stringSetId, setStringSetId] = useState<TriadStringSetId>('strings123');

  return (
    <View style={styles.container}>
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
          <TriadCard key={quality} quality={quality} stringSetId={stringSetId} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F2F7' },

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
