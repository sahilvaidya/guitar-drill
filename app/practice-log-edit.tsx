import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, ScrollView, Alert } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { usePracticeLog } from '@/store/usePracticeLog';
import { useSongs } from '@/store/useSongs';
import {
  MINUTE_PRESETS, PRACTICE_CATEGORIES, PRACTICE_CATEGORY_LABEL, PracticeCategory,
  cleanPracticeInput, dayLabel, isPracticeCategory,
} from '@/domain/practiceLog';
import { localDay } from '@/domain/spacedRepetition';

const DEFAULT_MINUTES = 20;

export default function PracticeLogEditScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; songId?: string; category?: string }>();
  const entries = usePracticeLog(s => s.entries);
  const ensureLoaded = usePracticeLog(s => s.ensureLoaded);
  const add = usePracticeLog(s => s.add);
  const update = usePracticeLog(s => s.update);
  const remove = usePracticeLog(s => s.remove);
  const now = usePracticeLog(s => s.now);
  const songs = useSongs(s => s.songs);
  const loadSongs = useSongs(s => s.load);

  const today = localDay(now());
  const existing = params.id ? entries.find(e => e.id === params.id) : undefined;

  const [day, setDay] = useState(today);
  const [minutesText, setMinutesText] = useState(String(DEFAULT_MINUTES));
  const [category, setCategory] = useState<PracticeCategory>(
    params.songId ? 'songs' : isPracticeCategory(params.category) ? params.category : 'fretboard',
  );
  const [songId, setSongId] = useState<string | null>(params.songId ?? null);
  const [notes, setNotes] = useState('');

  useEffect(() => { ensureLoaded(); loadSongs(); }, [ensureLoaded, loadSongs]);
  useEffect(() => {
    if (!existing) return;
    setDay(existing.day);
    setMinutesText(String(existing.minutes));
    setCategory(existing.category);
    setSongId(existing.songId);
    setNotes(existing.notes);
    // populate once when the entry loads
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existing?.id]);

  const minutes = Number(minutesText);
  const input = { day, minutes, category, songId: category === 'songs' ? songId : null, notes };
  const canSave = cleanPracticeInput(input) !== null;

  const save = async () => {
    if (!canSave) return;
    if (existing) await update(existing.id, input);
    else await add(input);
    router.back();
  };

  const confirmDelete = () => {
    if (!existing) return;
    Alert.alert('Delete this session?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await remove(existing.id); router.back(); } },
    ]);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      automaticallyAdjustKeyboardInsets
    >
      <Stack.Screen options={{ title: existing ? 'Edit Session' : 'Log Practice' }} />

      <Text style={styles.label}>Day</Text>
      <View style={styles.dayRow}>
        <Pressable style={styles.stepper} onPress={() => setDay(d => d - 1)} hitSlop={8}>
          <Text style={styles.stepperText}>‹</Text>
        </Pressable>
        <Text style={styles.dayText}>{dayLabel(day, today)}</Text>
        <Pressable
          style={[styles.stepper, day >= today && styles.stepperDisabled]}
          onPress={() => setDay(d => Math.min(today, d + 1))}
          disabled={day >= today}
          hitSlop={8}
        >
          <Text style={styles.stepperText}>›</Text>
        </Pressable>
      </View>

      <Text style={styles.label}>Minutes</Text>
      <View style={styles.chips}>
        {MINUTE_PRESETS.map(m => (
          <Pressable
            key={m}
            style={[styles.chip, minutes === m && styles.chipActive]}
            onPress={() => setMinutesText(String(m))}
          >
            <Text style={[styles.chipText, minutes === m && styles.chipTextActive]}>{m}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput
        style={styles.input}
        value={minutesText}
        onChangeText={t => setMinutesText(t.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
        placeholder="Minutes"
      />

      <Text style={styles.label}>What you practiced</Text>
      <View style={styles.chips}>
        {PRACTICE_CATEGORIES.map(c => (
          <Pressable
            key={c}
            style={[styles.chip, category === c && styles.chipActive]}
            onPress={() => setCategory(c)}
          >
            <Text style={[styles.chipText, category === c && styles.chipTextActive]}>
              {PRACTICE_CATEGORY_LABEL[c]}
            </Text>
          </Pressable>
        ))}
      </View>

      {category === 'songs' && (
        <>
          <Text style={styles.label}>Song</Text>
          {songs.length === 0 ? (
            <Text style={styles.hint}>Save songs in My Songs to link sessions to them.</Text>
          ) : (
            <View style={styles.chips}>
              <Pressable style={[styles.chip, songId === null && styles.chipActive]} onPress={() => setSongId(null)}>
                <Text style={[styles.chipText, songId === null && styles.chipTextActive]}>None</Text>
              </Pressable>
              {songs.map(s => (
                <Pressable
                  key={s.id}
                  style={[styles.chip, songId === s.id && styles.chipActive]}
                  onPress={() => setSongId(s.id)}
                >
                  <Text style={[styles.chipText, songId === s.id && styles.chipTextActive]}>{s.title}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </>
      )}

      <Text style={styles.label}>Notes</Text>
      <TextInput
        style={[styles.input, styles.notes]}
        value={notes}
        onChangeText={setNotes}
        placeholder="What went well, what to work on next…"
        multiline
      />

      <Pressable style={[styles.save, !canSave && styles.saveDisabled]} onPress={save} disabled={!canSave}>
        <Text style={styles.saveText}>Save</Text>
      </Pressable>
      {existing && (
        <Pressable onPress={confirmDelete}>
          <Text style={styles.delete}>Delete session</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F2F7' },
  content: { padding: 16, paddingBottom: 48, gap: 8 },
  label: { fontSize: 13, fontWeight: '600', color: '#8E8E93', textTransform: 'uppercase', marginTop: 8 },
  input: { backgroundColor: '#fff', borderRadius: 10, padding: 12, fontSize: 16, color: '#1C1C1E' },
  notes: { minHeight: 80, textAlignVertical: 'top' },
  hint: { fontSize: 14, color: '#8E8E93' },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepper: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff',
    alignItems: 'center', justifyContent: 'center',
  },
  stepperDisabled: { opacity: 0.3 },
  stepperText: { fontSize: 24, color: '#007AFF', fontWeight: '600', marginTop: -2 },
  dayText: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600', color: '#1C1C1E' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: '#fff', borderRadius: 16, paddingVertical: 8, paddingHorizontal: 14 },
  chipActive: { backgroundColor: '#007AFF' },
  chipText: { fontSize: 14, color: '#1C1C1E' },
  chipTextActive: { color: '#fff', fontWeight: '600' },
  save: { backgroundColor: '#007AFF', borderRadius: 12, padding: 14, alignItems: 'center', marginTop: 16 },
  saveDisabled: { opacity: 0.4 },
  saveText: { color: '#fff', fontSize: 17, fontWeight: '600' },
  delete: { color: '#FF3B30', fontSize: 15, textAlign: 'center', marginTop: 16 },
});
