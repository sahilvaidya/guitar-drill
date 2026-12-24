import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet, Alert } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useLibrary } from '@/store/useLibrary';
import { useSavedShapes } from '@/store/useSavedShapes';
import {
  LIBRARY_ENTRY_TYPES, LIBRARY_ENTRY_TYPE_LABEL, LibraryEntryType,
  cleanEntryInput, entryInputForDiagram,
} from '@/domain/libraryEntry';
import { DiagramSnapshot, diagramCategory, diagramSubtitle, diagramTitle } from '@/domain/savedDiagram';
import DiagramSnapshotView from '@/components/DiagramSnapshotView';

export default function LibraryEditScreen() {
  const router = useRouter();
  const { id, diagramKey } = useLocalSearchParams<{ id?: string; diagramKey?: string }>();
  const entries = useLibrary(s => s.entries);
  const ensureLibraryLoaded = useLibrary(s => s.ensureLoaded);
  const add = useLibrary(s => s.add);
  const update = useLibrary(s => s.update);
  const remove = useLibrary(s => s.remove);
  const saved = useSavedShapes(s => s.saved);
  const ensureSavedLoaded = useSavedShapes(s => s.ensureLoaded);

  const existing = id ? entries.find(e => e.id === id) : undefined;
  const fromSaved = diagramKey ? saved.find(s => s.key === diagramKey) : undefined;

  const [type, setType] = useState<LibraryEntryType>('note');
  const [label, setLabel] = useState('');
  const [text, setText] = useState('');
  const [diagram, setDiagram] = useState<DiagramSnapshot | null>(null);
  const [pickingShape, setPickingShape] = useState(false);

  useEffect(() => { ensureLibraryLoaded(); ensureSavedLoaded(); }, [ensureLibraryLoaded, ensureSavedLoaded]);

  // Populate once when the entry (or the shape being saved) becomes available
  useEffect(() => {
    if (existing) {
      setType(existing.type);
      setLabel(existing.label);
      setText(existing.text);
      setDiagram(existing.diagram);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existing?.id]);
  useEffect(() => {
    if (!existing && fromSaved) {
      const input = entryInputForDiagram(fromSaved.diagram);
      setType(input.type);
      setLabel(input.label);
      setDiagram(input.diagram);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromSaved?.key]);

  const input = { type, label, text, diagram };
  const canSave = cleanEntryInput(input) !== null;

  const save = async () => {
    if (!canSave) return;
    if (existing) await update(existing.id, input);
    else await add(input);
    router.back();
  };

  const attach = (d: DiagramSnapshot) => {
    setDiagram(d);
    setPickingShape(false);
    if (type === 'note') setType(diagramCategory(d));
    if (!label.trim()) setLabel(`${diagramTitle(d)} · ${diagramSubtitle(d)}`);
  };

  const confirmDelete = () => {
    if (!existing) return;
    Alert.alert('Delete from My Library?', existing.label, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => { await remove(existing.id); router.back(); },
      },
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
      <Stack.Screen options={{ title: existing ? 'Edit Entry' : 'New Entry' }} />

      <Text style={styles.label}>Type</Text>
      <View style={styles.chips}>
        {LIBRARY_ENTRY_TYPES.map(t => (
          <Pressable
            key={t}
            style={[styles.chip, type === t && styles.chipActive]}
            onPress={() => setType(t)}
          >
            <Text style={[styles.chipText, type === t && styles.chipTextActive]}>
              {LIBRARY_ENTRY_TYPE_LABEL[t]}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Label</Text>
      <TextInput
        style={styles.input}
        value={label}
        onChangeText={setLabel}
        placeholder="e.g. Jazzy Cmaj9 from lesson 4"
      />

      <Text style={styles.label}>Notes</Text>
      <TextInput
        style={[styles.input, styles.notes]}
        value={text}
        onChangeText={setText}
        placeholder="Fingering tips, where you learned it, songs that use it…"
        multiline
      />

      <Text style={styles.label}>Diagram</Text>
      {diagram ? (
        <View style={styles.diagramCard}>
          <Text style={styles.diagramTitle}>
            {diagramTitle(diagram)} · {diagramSubtitle(diagram)}
          </Text>
          <DiagramSnapshotView diagram={diagram} />
          <Pressable onPress={() => setDiagram(null)} hitSlop={8}>
            <Text style={styles.link}>Remove diagram</Text>
          </Pressable>
        </View>
      ) : saved.length === 0 ? (
        <Text style={styles.hint}>
          To attach a diagram, star a shape in Study first. It will show up here.
        </Text>
      ) : (
        <View style={styles.diagramCard}>
          <Pressable onPress={() => setPickingShape(p => !p)} hitSlop={8}>
            <Text style={styles.link}>
              {pickingShape ? 'Hide saved shapes' : 'Attach a saved shape'}
            </Text>
          </Pressable>
          {pickingShape && saved.map(s => (
            <Pressable key={s.key} style={styles.shapeRow} onPress={() => attach(s.diagram)}>
              <Text style={styles.shapeRowTitle}>{diagramTitle(s.diagram)}</Text>
              <Text style={styles.shapeRowSubtitle}>{diagramSubtitle(s.diagram)}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <Pressable style={[styles.save, !canSave && styles.saveDisabled]} onPress={save} disabled={!canSave}>
        <Text style={styles.saveText}>Save</Text>
      </Pressable>
      {existing && (
        <Pressable onPress={confirmDelete}>
          <Text style={styles.delete}>Delete entry</Text>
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
  notes: { minHeight: 100, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: '#fff', borderRadius: 16, paddingVertical: 8, paddingHorizontal: 14 },
  chipActive: { backgroundColor: '#007AFF' },
  chipText: { fontSize: 14, color: '#1C1C1E' },
  chipTextActive: { color: '#fff', fontWeight: '600' },
  hint: { fontSize: 14, color: '#8E8E93', lineHeight: 20 },
  diagramCard: { backgroundColor: '#fff', borderRadius: 12, padding: 12, gap: 10, alignItems: 'center' },
  diagramTitle: { fontSize: 14, fontWeight: '600', color: '#1C1C1E', alignSelf: 'flex-start' },
  link: { fontSize: 15, color: '#007AFF', fontWeight: '600' },
  shapeRow: {
    alignSelf: 'stretch', paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E5E5EA',
  },
  shapeRowTitle: { fontSize: 15, color: '#1C1C1E', fontWeight: '500' },
  shapeRowSubtitle: { fontSize: 12, color: '#8E8E93', marginTop: 1 },
  save: { backgroundColor: '#007AFF', borderRadius: 12, padding: 14, alignItems: 'center', marginTop: 16 },
  saveDisabled: { opacity: 0.4 },
  saveText: { color: '#fff', fontSize: 17, fontWeight: '600' },
  delete: { color: '#FF3B30', fontSize: 15, textAlign: 'center', marginTop: 16 },
});
