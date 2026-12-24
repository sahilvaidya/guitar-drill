import React, { useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, StyleSheet, Pressable, SafeAreaView, useWindowDimensions,
} from 'react-native';
import { Stack } from 'expo-router';
import { useChordBuilder } from '@/store/useChordBuilder';
import { selectionPositions } from '@/store/useProgressionTrainer';
import {
  CHORD_BUILDER_LEVEL_LABEL, CHORD_FORMULA, ChordBuilderLevel, exampleShape, targetLabel, targetSymbol,
} from '@/domain/chordBuilder';
import { pitchDisplayName } from '@/domain/chordDetect';
import FretboardView from '@/components/FretboardView';
import DiagramSnapshotView from '@/components/DiagramSnapshotView';
import { StatChip, ChipRow } from '@/components/StatsChips';

const AUTO_ADVANCE_MS = 2000;
const show = (s: string) => s.replace(/#/g, '♯').replace(/([A-G])b/g, '$1♭');

export default function ChordBuilderScreen() {
  const { width } = useWindowDimensions();
  const {
    level, target, selection, result, shownExample, session, lifetime,
    initialize, setLevel, tapPosition, clear, check, showExample, next,
  } = useChordBuilder();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { initialize(); }, [initialize]);
  useEffect(() => {
    if (result?.ok) timer.current = setTimeout(next, AUTO_ADVANCE_MS);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [result, next]);

  const header = <Stack.Screen options={{ title: 'Chord Builder', headerBackTitle: 'Home' }} />;
  if (!target) return header;

  const positions = selectionPositions(selection);
  const solved = result?.ok === true;
  const example = exampleShape(target);
  const rootPc = target.rootPc;

  return (
    <SafeAreaView style={styles.container}>
      {header}
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.segmented}>
          {(['triads', 'sevenths'] as ChordBuilderLevel[]).map(l => (
            <Pressable key={l} style={[styles.segment, level === l && styles.segmentActive]} onPress={() => setLevel(l)}>
              <Text style={[styles.segmentText, level === l && styles.segmentTextActive]}>
                {CHORD_BUILDER_LEVEL_LABEL[l]}
              </Text>
            </Pressable>
          ))}
        </View>

        <ChipRow>
          <StatChip label="Built" value={session.solved} />
          <StatChip label="Checks" value={session.attempts} />
          <StatChip label="Streak" value={session.streak} />
        </ChipRow>

        <View style={styles.card}>
          <Text style={styles.muted}>Build this chord: one note per string, any voicing</Text>
          <Text style={styles.title}>{show(targetSymbol(target))}</Text>
          <Text style={styles.body}>{show(targetLabel(target))} · {CHORD_FORMULA[target.quality]}</Text>
        </View>

        <FretboardView
          width={width - 32}
          height={220}
          onPositionTap={solved ? undefined : tapPosition}
          highlightedPositions={positions.map(pos => {
            const pc = (pos.string.openPitchClass + pos.fret) % 12;
            return {
              pos,
              color: solved ? '#28A745' : pc === rootPc ? '#FF9500' : '#007AFF',
              label: pitchDisplayName(pc),
            };
          })}
        />

        {result && (
          <View style={[styles.card, result.ok ? styles.correct : styles.incorrect]}>
            <Text style={[styles.feedbackText, { color: result.ok ? '#155724' : '#721C24' }]}>
              {result.ok
                ? `✓ ${show(result.symbol)}${result.inversion ? ' — an inversion' : ''}${result.shell ? ', 5th left out' : ''}`
                : result.heard
                  ? `✗ That's ${show(result.heard)}, not ${show(targetSymbol(target))}`
                  : '✗ That isn’t a chord yet — it needs at least three different notes'}
            </Text>
          </View>
        )}

        {!solved && (
          <View style={styles.buttonRow}>
            <Pressable style={[styles.secondary, positions.length === 0 && styles.disabled]} onPress={clear} disabled={positions.length === 0}>
              <Text style={styles.secondaryText}>Clear</Text>
            </Pressable>
            <Pressable style={[styles.primary, positions.length === 0 && styles.disabled]} onPress={check} disabled={positions.length === 0}>
              <Text style={styles.primaryText}>Check</Text>
            </Pressable>
          </View>
        )}

        {example && !solved && (shownExample ? (
          <View style={[styles.card, styles.center]}>
            <Text style={styles.muted}>One shape from the Chord Shapes library</Text>
            <DiagramSnapshotView diagram={example} />
          </View>
        ) : (
          <Pressable onPress={showExample} hitSlop={8}>
            <Text style={styles.link}>Show me a shape</Text>
          </Pressable>
        ))}

        <ChipRow>
          <StatChip label="Checks" value={lifetime.totalAnswers} />
          <StatChip label="First try" value={lifetime.solvedFirstTry} />
          <StatChip label="Best streak" value={lifetime.bestStreak} />
        </ChipRow>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F2F7' },
  scroll: { padding: 16, gap: 14, paddingBottom: 40 },
  segmented: { flexDirection: 'row', backgroundColor: '#E5E5EA', borderRadius: 10, padding: 3, gap: 3 },
  segment: { flex: 1, paddingVertical: 7, borderRadius: 8, alignItems: 'center' },
  segmentActive: { backgroundColor: '#fff' },
  segmentText: { fontSize: 13, fontWeight: '600', color: '#8E8E93' },
  segmentTextActive: { color: '#1C1C1E' },
  card: {
    backgroundColor: '#fff', borderRadius: 14, padding: 16, gap: 6,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
  },
  center: { alignItems: 'center' },
  muted: { fontSize: 13, color: '#8E8E93' },
  title: { fontSize: 32, fontWeight: '800', color: '#1C1C1E' },
  body: { fontSize: 14, color: '#3C3C43' },
  correct: { backgroundColor: '#D4EDDA', borderWidth: 1, borderColor: '#28A745' },
  incorrect: { backgroundColor: '#F8D7DA', borderWidth: 1, borderColor: '#DC3545' },
  feedbackText: { fontSize: 16, fontWeight: '600' },
  buttonRow: { flexDirection: 'row', gap: 10 },
  primary: { flex: 1, backgroundColor: '#007AFF', borderRadius: 12, padding: 14, alignItems: 'center' },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  secondary: { backgroundColor: '#fff', borderRadius: 12, padding: 14, paddingHorizontal: 20, alignItems: 'center' },
  secondaryText: { color: '#007AFF', fontSize: 16, fontWeight: '600' },
  disabled: { opacity: 0.4 },
  link: { fontSize: 14, color: '#007AFF', fontWeight: '600', textAlign: 'center' },
});
