import React, { useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, Pressable, SafeAreaView, useWindowDimensions,
} from 'react-native';
import { Stack } from 'expo-router';
import { useProgressionTrainer, selectionPositions } from '@/store/useProgressionTrainer';
import {
  handPosition, progressionChords, promptKeyLabel, suggestedTopStringTriads,
} from '@/domain/progressionTrainer';
import { pitchDisplayName } from '@/domain/chordDetect';
import { TRIAD_STRING_SETS } from '@/domain/triadShapes';
import { TRIAD_COLOR } from '@/domain/triad';
import FretboardView from '@/components/FretboardView';
import TriadDiagramView from '@/components/TriadDiagramView';
import { StatChip, ChipRow } from '@/components/StatsChips';

const show = (s: string) => s.replace(/#/g, '♯').replace(/([A-G])b/g, '$1♭');
const SELECT_COLOR = '#007AFF';
const PREVIOUS_COLOR = '#C7C7CC';

export default function ProgressionTrainerScreen() {
  const { width } = useWindowDimensions();
  const {
    keyQuality, prompt, index, selection, found, lastCheck, hintShown, progressionsDone, chordsFound,
    start, setKeyQuality, tapPosition, clearSelection, check, showHint,
  } = useProgressionTrainer();

  useEffect(() => { if (!prompt) start(); }, [prompt, start]);

  const header = <Stack.Screen options={{ title: 'Progression Trainer', headerBackTitle: 'Home' }} />;
  if (!prompt) return header;

  const chords = progressionChords(prompt.keyPc, prompt.def);
  const finished = index >= chords.length;
  const current = chords[Math.min(index, chords.length - 1)];
  const selected = selectionPositions(selection);
  const previous = found[found.length - 1];

  const highlighted = [
    ...(!finished && previous
      ? previous
          .filter(p => selection[p.string.index] !== p.fret)
          .map(pos => ({ pos, color: PREVIOUS_COLOR }))
      : []),
    ...(finished ? (previous ?? []) : selected).map(pos => ({
      pos,
      color: finished ? '#28A745' : SELECT_COLOR,
      label: pitchDisplayName((pos.string.openPitchClass + pos.fret) % 12),
    })),
  ];

  const moved = !finished && previous && selected.length > 0
    ? Math.abs(handPosition(selected) - handPosition(previous))
    : null;

  let checkMessage: string | null = null;
  if (lastCheck && !lastCheck.ok) {
    if (lastCheck.reason === 'tooFew') checkMessage = 'Play at least three strings.';
    else if (lastCheck.reason === 'wrongNotes') {
      checkMessage = `${lastCheck.wrong.map(pitchDisplayName).join(', ')} ${lastCheck.wrong.length === 1 ? "isn't" : "aren't"} in ${show(current.symbol)}.`;
    } else checkMessage = `Still missing ${lastCheck.missing.map(pitchDisplayName).join(', ')}.`;
  }

  const hint = hintShown ? suggestedTopStringTriads(prompt)[Math.min(index, chords.length - 1)] : null;
  const topSet = TRIAD_STRING_SETS.find(s => s.id === 'strings123')!;

  return (
    <SafeAreaView style={styles.container}>
      {header}
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.segmented}>
          {(['major', 'minor'] as const).map(q => (
            <Pressable
              key={q}
              style={[styles.segment, keyQuality === q && styles.segmentActive]}
              onPress={() => setKeyQuality(q)}
            >
              <Text style={[styles.segmentText, keyQuality === q && styles.segmentTextActive]}>
                {q === 'major' ? 'Major keys' : 'Minor keys'}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.muted}>{prompt.def.note}</Text>
          <Text style={styles.title}>{prompt.def.label} in {show(promptKeyLabel(prompt))}</Text>
          <View style={styles.chordRow}>
            {chords.map((c, i) => (
              <View
                key={i}
                style={[styles.chordPill, i < index && styles.chordDone, i === index && !finished && styles.chordCurrent]}
              >
                <Text style={[styles.roman, i < index && styles.doneText]}>{c.roman}</Text>
                <Text style={[styles.symbol, i < index && styles.doneText]}>
                  {i < index || hintShown || finished ? show(c.symbol) : '?'}
                </Text>
              </View>
            ))}
          </View>
          {!finished && (
            <Text style={styles.body}>
              Play the {current.roman} chord: tap one note per string (tap again to mute), then Check.
              {previous ? ' Try to stay close to your last chord, shown in grey.' : ''}
            </Text>
          )}
        </View>

        <FretboardView
          width={width - 32}
          height={220}
          highlightedPositions={highlighted}
          onPositionTap={finished ? undefined : tapPosition}
        />

        {finished ? (
          <View style={[styles.card, styles.correct]}>
            <Text style={styles.correctText}>✓ {chords.map(c => show(c.symbol)).join(' → ')}</Text>
            <Pressable style={styles.primary} onPress={start}>
              <Text style={styles.primaryText}>New progression</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {checkMessage && (
              <View style={[styles.card, styles.incorrect]}>
                <Text style={styles.incorrectText}>✗ {checkMessage}</Text>
              </View>
            )}
            {moved !== null && moved > 4 && (
              <Text style={styles.muted}>That's about {Math.round(moved)} frets from your last chord. A closer voicing makes the change smoother.</Text>
            )}
            <View style={styles.buttonRow}>
              <Pressable style={[styles.secondary, selected.length === 0 && styles.disabled]} onPress={clearSelection} disabled={selected.length === 0}>
                <Text style={styles.secondaryText}>Clear</Text>
              </Pressable>
              <Pressable style={[styles.primary, styles.flex, selected.length === 0 && styles.disabled]} onPress={check} disabled={selected.length === 0}>
                <Text style={styles.primaryText}>Check</Text>
              </Pressable>
            </View>
            {!hintShown ? (
              <Pressable onPress={showHint} hitSlop={8}>
                <Text style={styles.link}>Show chord names and a top-string shape</Text>
              </Pressable>
            ) : hint && (
              <View style={[styles.card, styles.hintCard]}>
                <Text style={styles.muted}>One way: {show(hint.symbol)} on the top three strings</Text>
                <TriadDiagramView
                  shape={hint.shape}
                  color={TRIAD_COLOR[hint.quality]}
                  strings={topSet.strings}
                  baseFret={hint.baseFret}
                />
              </View>
            )}
          </>
        )}

        <ChipRow>
          <StatChip label="Chords found" value={chordsFound} />
          <StatChip label="Progressions" value={progressionsDone} />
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
    backgroundColor: '#fff', borderRadius: 14, padding: 16, gap: 8,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
  },
  muted: { fontSize: 13, color: '#8E8E93', lineHeight: 18 },
  title: { fontSize: 20, fontWeight: '700', color: '#1C1C1E' },
  body: { fontSize: 13, color: '#3C3C43', lineHeight: 19 },
  chordRow: { flexDirection: 'row', gap: 8 },
  chordPill: { flex: 1, borderRadius: 10, backgroundColor: '#F2F2F7', paddingVertical: 8, alignItems: 'center' },
  chordCurrent: { borderWidth: 2, borderColor: '#007AFF' },
  chordDone: { backgroundColor: '#28A745' },
  roman: { fontSize: 15, fontWeight: '800', color: '#1C1C1E' },
  symbol: { fontSize: 12, color: '#8E8E93', marginTop: 2 },
  doneText: { color: '#fff' },
  correct: { backgroundColor: '#D4EDDA', borderWidth: 1, borderColor: '#28A745' },
  correctText: { fontSize: 16, fontWeight: '600', color: '#155724' },
  incorrect: { backgroundColor: '#F8D7DA', borderWidth: 1, borderColor: '#DC3545' },
  incorrectText: { fontSize: 15, fontWeight: '600', color: '#721C24' },
  buttonRow: { flexDirection: 'row', gap: 10 },
  primary: { backgroundColor: '#007AFF', borderRadius: 12, padding: 14, alignItems: 'center' },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  secondary: { backgroundColor: '#fff', borderRadius: 12, padding: 14, paddingHorizontal: 20, alignItems: 'center' },
  secondaryText: { color: '#007AFF', fontSize: 16, fontWeight: '600' },
  flex: { flex: 1 },
  disabled: { opacity: 0.4 },
  link: { fontSize: 14, color: '#007AFF', fontWeight: '600', textAlign: 'center' },
  hintCard: { alignItems: 'center' },
});
