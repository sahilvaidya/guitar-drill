import React, { useEffect } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useSavedShapes } from '@/store/useSavedShapes';
import { SavedShape, diagramSubtitle, diagramTitle } from '@/domain/savedDiagram';
import DiagramSnapshotView from '@/components/DiagramSnapshotView';
import SaveShapeButton from '@/components/SaveShapeButton';

const GROUPS: { kind: SavedShape['diagram']['kind']; title: string }[] = [
  { kind: 'chord', title: 'Chords' },
  { kind: 'triad', title: 'Triads' },
  { kind: 'scaleBox', title: 'Scale boxes' },
];

function SavedShapeCard({ item }: { item: SavedShape }) {
  const router = useRouter();
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.cardText}>
          <Text style={styles.cardTitle}>{diagramTitle(item.diagram)}</Text>
          <Text style={styles.cardSubtitle}>{diagramSubtitle(item.diagram)}</Text>
        </View>
        <SaveShapeButton diagram={item.diagram} />
      </View>
      <View style={styles.diagram}>
        <DiagramSnapshotView diagram={item.diagram} />
      </View>
      <Pressable
        onPress={() => router.push({ pathname: '/study/library-edit', params: { diagramKey: item.key } })}
        hitSlop={8}
      >
        <Text style={styles.addLink}>Save to My Library with notes</Text>
      </Pressable>
    </View>
  );
}

export default function SavedShapesScreen() {
  const saved = useSavedShapes(s => s.saved);
  const loaded = useSavedShapes(s => s.loaded);
  const ensureLoaded = useSavedShapes(s => s.ensureLoaded);

  useEffect(() => { ensureLoaded(); }, [ensureLoaded]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {loaded && saved.length === 0 && (
        <Text style={styles.empty}>
          Nothing saved yet. Tap the ☆ on any chord chart, triad shape, or CAGED box
          in Study to keep it here for quick review.
        </Text>
      )}
      {GROUPS.map(group => {
        const items = saved.filter(s => s.diagram.kind === group.kind);
        if (items.length === 0) return null;
        return (
          <View key={group.kind} style={styles.group}>
            <Text style={styles.sectionHeader}>{group.title}</Text>
            {items.map(item => <SavedShapeCard key={item.key} item={item} />)}
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F2F7' },
  content: { padding: 16, paddingBottom: 40, gap: 8 },
  empty: { fontSize: 15, color: '#8E8E93', lineHeight: 22 },
  group: { gap: 8 },
  sectionHeader: {
    fontSize: 13, fontWeight: '600', color: '#8E8E93',
    textTransform: 'uppercase', letterSpacing: 0.5,
    marginTop: 8, marginBottom: 4, marginLeft: 4,
  },
  card: {
    backgroundColor: '#fff', borderRadius: 14, padding: 14, gap: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardText: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#1C1C1E' },
  cardSubtitle: { fontSize: 13, color: '#8E8E93', marginTop: 2 },
  diagram: { alignItems: 'center' },
  addLink: { fontSize: 14, color: '#007AFF', fontWeight: '600' },
});
