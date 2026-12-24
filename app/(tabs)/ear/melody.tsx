import React, { useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, StyleSheet, Pressable, SafeAreaView, useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useEarMelody } from '@/store/useEarMelody';
import {
  MELODY_LENGTHS, MelodyLength, melodyKeyName, melodyMidis, melodyNoteNames,
} from '@/domain/earMelody';
import { playMelody, startAudioKeepAlive, stopIntervalAudio } from '@/services/earAudio';
import FretboardView from '@/components/FretboardView';
import { StatChip, ChipRow } from '@/components/StatsChips';

const AUTO_ADVANCE_MS = 2500;
const FRETBOARD_HEIGHT = 220;
const FOUND_COLOR = '#28A745';
const WRONG_COLOR = '#DC3545';

const show = (note: string) => note.replace(/#/g, '♯').replace(/([A-G])b/g, '$1♭');

export default function MelodicDictationScreen() {
  const { width } = useWindowDimensions();
  const {
    prompt, index, found, wrongTap, session, lifetime, settings,
    initialize, tap, nextPrompt, setLength,
  } = useEarMelody();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    initialize();
    startAudioKeepAlive().catch(() => {});
    return () => stopIntervalAudio();
  }, [initialize]);

  useEffect(() => {
    if (prompt) playMelody(melodyMidis(prompt)).catch(() => {});
  }, [prompt]);

  const solved = !!prompt && index === prompt.degrees.length;

  useEffect(() => {
    if (!solved || !prompt) return;
    // Play the phrase again so the answer is heard, then move on
    playMelody(melodyMidis(prompt)).catch(() => {});
    timer.current = setTimeout(nextPrompt, AUTO_ADVANCE_MS);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [solved, prompt, nextPrompt]);

  if (!prompt) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loading}><Text style={styles.loadingText}>Loading…</Text></View>
      </SafeAreaView>
    );
  }

  const names = melodyNoteNames(prompt);
  // A note tapped twice in one phrase keeps its first number
  const highlighted = [
    ...found.map((pos, i) => ({ pos, color: FOUND_COLOR, label: String(i + 1) })),
    ...(wrongTap ? [{ pos: wrongTap, color: WRONG_COLOR }] : []),
  ].filter((h, i, all) =>
    all.findIndex(o => o.pos.string.index === h.pos.string.index && o.pos.fret === h.pos.fret) === i);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <ChipRow>
          <StatChip label="Phrases" value={session.phrases} />
          <StatChip label="No misses" value={session.clean} />
          <StatChip label="Streak" value={session.streak} />
        </ChipRow>

        <View style={styles.card}>
          <Text style={styles.instruction}>Tap the phrase back on the fretboard</Text>
          <Text style={styles.prompt}>{melodyKeyName(prompt)} · {prompt.degrees.length} notes</Text>
          <Text style={styles.body}>
            It starts on the root, {show(names[0])}, and moves by step through the scale.
            Any octave counts.
          </Text>
          <View style={styles.progressRow}>
            {prompt.degrees.map((_, i) => (
              <View
                key={i}
                style={[styles.progressDot, i < index && styles.progressDotDone, i === index && styles.progressDotCurrent]}
              >
                <Text style={[styles.progressText, i < index && styles.progressTextDone]}>
                  {i < index ? show(names[i]) : i + 1}
                </Text>
              </View>
            ))}
          </View>
          <Pressable
            style={[styles.playButton, solved && styles.playButtonDisabled]}
            onPress={() => playMelody(melodyMidis(prompt)).catch(() => {})}
            disabled={solved}
          >
            <Ionicons name="play" size={20} color="#fff" />
            <Text style={styles.playButtonText}>Replay</Text>
          </Pressable>
        </View>

        <FretboardView
          width={width - 32}
          height={FRETBOARD_HEIGHT}
          highlightedPositions={highlighted}
          onPositionTap={solved ? undefined : tap}
        />

        {(solved || wrongTap) && (
          <View style={[styles.card, solved ? styles.correct : styles.incorrect]}>
            <Text style={[styles.feedbackText, { color: solved ? '#155724' : '#721C24' }]}>
              {solved
                ? `✓ ${names.map(show).join(' · ')}`
                : `✗ Not note ${index + 1} — listen again`}
            </Text>
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.segmentLabel}>Phrase length</Text>
          <View style={styles.segmentRow}>
            {MELODY_LENGTHS.map((n: MelodyLength) => (
              <Pressable
                key={n}
                style={[styles.segment, settings.length === n && styles.segmentActive]}
                onPress={() => setLength(n)}
              >
                <Text style={[styles.segmentText, settings.length === n && styles.segmentTextActive]}>
                  {n} notes
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <ChipRow>
          <StatChip label="Phrases" value={lifetime.phrasesSolved} />
          <StatChip label="No misses" value={lifetime.cleanPhrases} />
          <StatChip label="Best streak" value={lifetime.bestStreak} />
        </ChipRow>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F2F7' },
  scroll: { padding: 16, gap: 16, paddingBottom: 40 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: '#8E8E93', fontSize: 16 },
  card: {
    backgroundColor: '#fff', borderRadius: 14, padding: 16, gap: 8,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
  },
  instruction: { fontSize: 13, color: '#8E8E93' },
  prompt: { fontSize: 17, fontWeight: '700', color: '#1C1C1E' },
  body: { fontSize: 13, color: '#8E8E93', lineHeight: 19 },
  progressRow: { flexDirection: 'row', gap: 8, marginVertical: 4 },
  progressDot: {
    minWidth: 36, height: 36, borderRadius: 18, paddingHorizontal: 6,
    backgroundColor: '#F2F2F7', alignItems: 'center', justifyContent: 'center',
  },
  progressDotCurrent: { borderWidth: 2, borderColor: '#007AFF' },
  progressDotDone: { backgroundColor: '#28A745' },
  progressText: { fontSize: 14, fontWeight: '700', color: '#8E8E93' },
  progressTextDone: { color: '#fff' },
  playButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: '#007AFF', borderRadius: 10, paddingVertical: 12,
  },
  playButtonDisabled: { backgroundColor: '#AEC9EA' },
  playButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  correct: { backgroundColor: '#D4EDDA', borderWidth: 1, borderColor: '#28A745' },
  incorrect: { backgroundColor: '#F8D7DA', borderWidth: 1, borderColor: '#DC3545' },
  feedbackText: { fontSize: 16, fontWeight: '600' },
  segmentLabel: { fontSize: 11, color: '#8E8E93', textTransform: 'uppercase', letterSpacing: 0.4 },
  segmentRow: { flexDirection: 'row', backgroundColor: '#F2F2F7', borderRadius: 9, padding: 2, gap: 2 },
  segment: { flex: 1, paddingVertical: 7, borderRadius: 7, alignItems: 'center' },
  segmentActive: { backgroundColor: '#fff' },
  segmentText: { fontSize: 13, color: '#8E8E93', fontWeight: '500' },
  segmentTextActive: { color: '#1C1C1E', fontWeight: '600' },
});
