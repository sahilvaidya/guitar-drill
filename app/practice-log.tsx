import React, { useEffect } from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { usePracticeLog } from '@/store/usePracticeLog';
import { useSongs } from '@/store/useSongs';
import {
  PRACTICE_CATEGORY_COLOR, PRACTICE_CATEGORY_LABEL, dayLabel, formatMinutes, groupByDay,
} from '@/domain/practiceLog';
import { localDay } from '@/domain/spacedRepetition';
import PracticeSummary from '@/components/PracticeSummary';
import PracticeSuggestions from '@/components/PracticeSuggestions';

export default function PracticeLogScreen() {
  const router = useRouter();
  const entries = usePracticeLog(s => s.entries);
  const loaded = usePracticeLog(s => s.loaded);
  const ensureLoaded = usePracticeLog(s => s.ensureLoaded);
  const now = usePracticeLog(s => s.now);
  const songs = useSongs(s => s.songs);
  const loadSongs = useSongs(s => s.load);

  useEffect(() => { ensureLoaded(); loadSongs(); }, [ensureLoaded, loadSongs]);

  // One timestamp per mount so suggestions don't reload on every render
  const [nowTs] = React.useState(() => now());
  const today = localDay(nowTs);
  const songTitle = (id: string | null) => (id ? songs.find(s => s.id === id)?.title : undefined);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Stack.Screen
        options={{
          title: 'Practice Log',
          headerRight: () => (
            <Pressable onPress={() => router.push('/practice-log-edit')} hitSlop={8}>
              <Text style={styles.headerButton}>Add</Text>
            </Pressable>
          ),
        }}
      />

      {loaded && entries.length === 0 && (
        <Text style={styles.empty}>
          Nothing logged yet. Tap Add after you practice: how long, what you worked on, and any notes.
        </Text>
      )}

      {loaded && <PracticeSuggestions entries={entries} songs={songs} today={today} now={nowTs} />}
      {entries.length > 0 && <PracticeSummary entries={entries} today={today} songs={songs} />}

      {groupByDay(entries).map(group => (
        <View key={group.day} style={styles.group}>
          <View style={styles.groupHeader}>
            <Text style={styles.groupTitle}>{dayLabel(group.day, today)}</Text>
            <Text style={styles.groupTotal}>{formatMinutes(group.minutes)}</Text>
          </View>
          {group.entries.map(e => {
            const color = PRACTICE_CATEGORY_COLOR[e.category];
            const title = songTitle(e.songId);
            return (
              <Pressable
                key={e.id}
                style={styles.card}
                onPress={() => router.push({ pathname: '/practice-log-edit', params: { id: e.id } })}
              >
                <View style={styles.cardRow}>
                  <View style={[styles.dot, { backgroundColor: color }]} />
                  <Text style={styles.category}>{PRACTICE_CATEGORY_LABEL[e.category]}</Text>
                  <Text style={styles.minutes}>{formatMinutes(e.minutes)}</Text>
                </View>
                {!!title && <Text style={styles.song}>{title}</Text>}
                {!!e.notes && <Text style={styles.notes}>{e.notes}</Text>}
              </Pressable>
            );
          })}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F2F7' },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  headerButton: { fontSize: 17, color: '#007AFF', fontWeight: '600' },
  empty: { fontSize: 15, color: '#8E8E93', lineHeight: 22 },
  group: { gap: 8 },
  groupHeader: { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: 4 },
  groupTitle: { fontSize: 13, fontWeight: '700', color: '#8E8E93', textTransform: 'uppercase', letterSpacing: 0.4 },
  groupTotal: { fontSize: 13, fontWeight: '600', color: '#8E8E93' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, gap: 4 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  category: { flex: 1, fontSize: 16, fontWeight: '600', color: '#1C1C1E' },
  minutes: { fontSize: 15, fontWeight: '600', color: '#3C3C43' },
  song: { fontSize: 14, color: '#3C3C43', marginLeft: 18 },
  notes: { fontSize: 14, color: '#8E8E93', marginLeft: 18, lineHeight: 20 },
});
