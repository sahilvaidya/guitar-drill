import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useLibrary } from '@/store/useLibrary';
import {
  LIBRARY_ENTRY_TYPES, LIBRARY_ENTRY_TYPE_LABEL, LibraryEntry, LibraryFilter,
  countByType, filterLibrary,
} from '@/domain/libraryEntry';
import DiagramSnapshotView from '@/components/DiagramSnapshotView';

const FILTERS: LibraryFilter[] = ['all', ...LIBRARY_ENTRY_TYPES];
const FILTER_LABEL: Record<LibraryFilter, string> = {
  all: 'All',
  chord: 'Chords',
  scale: 'Scales',
  note: 'Notes',
};
const TYPE_COLOR: Record<LibraryEntry['type'], string> = {
  chord: '#007AFF',
  scale: '#5856D6',
  note: '#34C759',
};

function EntryCard({ entry, onPress }: { entry: LibraryEntry; onPress: () => void }) {
  const color = TYPE_COLOR[entry.type];
  return (
    <Pressable style={styles.card} onPress={onPress}>
      <View style={[styles.typeBadge, { backgroundColor: color + '1A' }]}>
        <Text style={[styles.typeBadgeText, { color }]}>{LIBRARY_ENTRY_TYPE_LABEL[entry.type]}</Text>
      </View>
      <Text style={styles.cardTitle}>{entry.label}</Text>
      {!!entry.text && <Text style={styles.cardText} numberOfLines={4}>{entry.text}</Text>}
      {entry.diagram && (
        <View style={styles.diagram}>
          <DiagramSnapshotView diagram={entry.diagram} />
        </View>
      )}
    </Pressable>
  );
}

export default function LibraryScreen() {
  const router = useRouter();
  const entries = useLibrary(s => s.entries);
  const loaded = useLibrary(s => s.loaded);
  const ensureLoaded = useLibrary(s => s.ensureLoaded);
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [query, setQuery] = useState('');

  useEffect(() => { ensureLoaded(); }, [ensureLoaded]);

  const counts = useMemo(() => countByType(entries), [entries]);
  const visible = useMemo(() => filterLibrary(entries, filter, query), [entries, filter, query]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    >
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable onPress={() => router.push('/study/library-edit')} hitSlop={8}>
              <Text style={styles.headerButton}>Add</Text>
            </Pressable>
          ),
        }}
      />

      {loaded && entries.length === 0 ? (
        <Text style={styles.empty}>
          Your place for things you pick up outside the app: a chord voicing from a lesson,
          a scale pattern from a video, or a note to yourself. Tap Add to write one, or
          save a shape from Study › Saved Shapes.
        </Text>
      ) : (
        <>
          <TextInput
            style={styles.search}
            value={query}
            onChangeText={setQuery}
            placeholder="Search your library"
            clearButtonMode="while-editing"
            autoCorrect={false}
          />
          <View style={styles.filters}>
            {FILTERS.map(f => (
              <Pressable
                key={f}
                style={[styles.chip, filter === f && styles.chipActive]}
                onPress={() => setFilter(f)}
              >
                <Text style={[styles.chipText, filter === f && styles.chipTextActive]}>
                  {FILTER_LABEL[f]} {counts[f]}
                </Text>
              </Pressable>
            ))}
          </View>
          {visible.length === 0 && (
            <Text style={styles.empty}>Nothing matches. Try another search or filter.</Text>
          )}
          {visible.map(entry => (
            <EntryCard
              key={entry.id}
              entry={entry}
              onPress={() => router.push({ pathname: '/study/library-edit', params: { id: entry.id } })}
            />
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F2F7' },
  content: { padding: 16, paddingBottom: 40, gap: 10 },
  headerButton: { fontSize: 17, color: '#007AFF', fontWeight: '600' },
  empty: { fontSize: 15, color: '#8E8E93', lineHeight: 22 },
  search: { backgroundColor: '#fff', borderRadius: 10, padding: 10, fontSize: 16, color: '#1C1C1E' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: '#E5E5EA', borderRadius: 16, paddingVertical: 6, paddingHorizontal: 12 },
  chipActive: { backgroundColor: '#1C1C1E' },
  chipText: { fontSize: 13, fontWeight: '600', color: '#1C1C1E' },
  chipTextActive: { color: '#fff' },
  card: {
    backgroundColor: '#fff', borderRadius: 14, padding: 14, gap: 6,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
  },
  typeBadge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  typeBadgeText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#1C1C1E' },
  cardText: { fontSize: 14, color: '#3C3C43', lineHeight: 20 },
  diagram: { alignItems: 'center', marginTop: 4 },
});
