import React, { useEffect, useRef } from 'react';
import { View, Text, ScrollView, StyleSheet, Pressable, SafeAreaView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useEarChordId, EarChordFeedback } from '@/store/useEarChordId';
import { EAR_LEVELS, EarLevel } from '@/domain/earInterval';
import {
  EAR_CHORD_HINT, EAR_CHORD_LABEL, EAR_CHORD_LEVELS, EAR_CHORD_STYLES, EAR_CHORD_SYMBOL,
  EarChordQuality, EarChordStyle,
} from '@/domain/earChord';
import { playChordPrompt, startAudioKeepAlive, stopIntervalAudio } from '@/services/earAudio';
import { StatChip, ChipRow } from '@/components/StatsChips';

const AUTO_ADVANCE_MS = 1500;

const LEVEL_LABELS: Record<EarLevel, string> = {
  beginner: 'Maj / min',
  intermediate: '+ dim aug sus',
  advanced: '+ 7ths',
};
const STYLE_LABELS: Record<EarChordStyle, string> = { strum: 'Strummed', arpeggio: 'Arpeggiated' };

type ButtonState = 'idle' | 'correct' | 'incorrect' | 'disabled';

function buttonState(q: EarChordQuality, feedback: EarChordFeedback | null): ButtonState {
  if (!feedback) return 'idle';
  if (feedback.isCorrect) return feedback.answer === q ? 'correct' : 'disabled';
  return feedback.answer === q ? 'incorrect' : 'idle';
}

const STATE_STYLES: Record<ButtonState, { bg: string; border: string; text: string }> = {
  idle:      { bg: '#F2F2F7', border: '#E5E5EA', text: '#1C1C1E' },
  correct:   { bg: '#D4EDDA', border: '#28A745', text: '#155724' },
  incorrect: { bg: '#F8D7DA', border: '#DC3545', text: '#721C24' },
  disabled:  { bg: '#F2F2F7', border: '#E5E5EA', text: '#AEAEB2' },
};

function Segmented<T extends string>({
  label, options, labels, value, onChange,
}: { label: string; options: T[]; labels: Record<T, string>; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.segmentBlock}>
      <Text style={styles.segmentLabel}>{label}</Text>
      <View style={styles.segmentRow}>
        {options.map(o => (
          <Pressable
            key={o}
            style={[styles.segment, value === o && styles.segmentActive]}
            onPress={() => onChange(o)}
          >
            <Text style={[styles.segmentText, value === o && styles.segmentTextActive]}>{labels[o]}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export default function ChordIdentificationScreen() {
  const {
    prompt, feedback, session, lifetime, settings,
    initialize, submit, nextPrompt, setLevel, setStyle,
  } = useEarChordId();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    initialize();
    startAudioKeepAlive().catch(() => {});
    return () => stopIntervalAudio();
  }, [initialize]);

  useEffect(() => {
    if (prompt) playChordPrompt(prompt).catch(() => {});
  }, [prompt]);

  useEffect(() => {
    if (feedback?.isCorrect) timer.current = setTimeout(nextPrompt, AUTO_ADVANCE_MS);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [feedback, nextPrompt]);

  if (!prompt) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loading}><Text style={styles.loadingText}>Loading…</Text></View>
      </SafeAreaView>
    );
  }

  const choices = EAR_CHORD_LEVELS[settings.level];
  const rows: EarChordQuality[][] = [];
  for (let i = 0; i < choices.length; i += 3) rows.push(choices.slice(i, i + 3));

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <ChipRow>
          <StatChip label="Solved" value={session.solved} />
          <StatChip label="Attempts" value={session.attempts} />
          <StatChip label="Streak" value={session.streak} />
        </ChipRow>

        <View style={styles.card}>
          <Text style={styles.instruction}>What kind of chord is this?</Text>
          <Text style={styles.prompt}>{STYLE_LABELS[prompt.style]} chord</Text>
          <Pressable
            style={[styles.playButton, feedback?.isCorrect && styles.playButtonDisabled]}
            onPress={() => playChordPrompt(prompt).catch(() => {})}
            disabled={feedback?.isCorrect === true}
          >
            <Ionicons name="play" size={20} color="#fff" />
            <Text style={styles.playButtonText}>Replay</Text>
          </Pressable>
        </View>

        {feedback && (
          <View style={[styles.card, feedback.isCorrect ? styles.correct : styles.incorrect]}>
            <Text style={[styles.feedbackText, { color: feedback.isCorrect ? '#155724' : '#721C24' }]}>
              {feedback.isCorrect
                ? `✓ Correct — ${EAR_CHORD_LABEL[prompt.quality]}`
                : '✗ Incorrect — listen again'}
            </Text>
            {feedback.isCorrect && <Text style={styles.hint}>{EAR_CHORD_HINT[prompt.quality]}</Text>}
          </View>
        )}

        <View style={styles.grid}>
          {rows.map((row, ri) => (
            <View key={ri} style={styles.gridRow}>
              {row.map(q => {
                const state = buttonState(q, feedback);
                const c = STATE_STYLES[state];
                return (
                  <Pressable
                    key={q}
                    style={[styles.answer, { backgroundColor: c.bg, borderColor: c.border }]}
                    onPress={() => submit(q)}
                    disabled={state === 'disabled'}
                  >
                    <Text style={[styles.answerShort, { color: c.text }]}>{EAR_CHORD_SYMBOL[q]}</Text>
                    <Text style={[styles.answerFull, { color: c.text }]}>{EAR_CHORD_LABEL[q]}</Text>
                  </Pressable>
                );
              })}
              {row.length < 3 && Array.from({ length: 3 - row.length }).map((_, i) => (
                <View key={`pad-${i}`} style={styles.answerPad} />
              ))}
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <Segmented label="Chords" options={EAR_LEVELS} labels={LEVEL_LABELS} value={settings.level} onChange={setLevel} />
          <Segmented label="Playback" options={EAR_CHORD_STYLES} labels={STYLE_LABELS} value={settings.style} onChange={setStyle} />
        </View>

        <ChipRow>
          <StatChip label="Total" value={lifetime.totalAnswers} />
          <StatChip label="First try" value={lifetime.solvedFirstTry} />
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
    backgroundColor: '#fff', borderRadius: 14, padding: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
  },
  instruction: { fontSize: 13, color: '#8E8E93', marginBottom: 4 },
  prompt: { fontSize: 17, fontWeight: '700', color: '#1C1C1E', marginBottom: 12 },
  playButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: '#007AFF', borderRadius: 10, paddingVertical: 12,
  },
  playButtonDisabled: { backgroundColor: '#AEC9EA' },
  playButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  correct: { backgroundColor: '#D4EDDA', borderWidth: 1, borderColor: '#28A745' },
  incorrect: { backgroundColor: '#F8D7DA', borderWidth: 1, borderColor: '#DC3545' },
  feedbackText: { fontSize: 16, fontWeight: '600' },
  hint: { fontSize: 13, color: '#155724', marginTop: 2 },
  grid: { gap: 8 },
  gridRow: { flexDirection: 'row', gap: 8 },
  answer: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  answerShort: { fontSize: 16, fontWeight: '700' },
  answerFull: { fontSize: 10, marginTop: 1 },
  answerPad: { flex: 1 },
  segmentBlock: { marginBottom: 12 },
  segmentLabel: {
    fontSize: 11, color: '#8E8E93', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6,
  },
  segmentRow: { flexDirection: 'row', backgroundColor: '#F2F2F7', borderRadius: 9, padding: 2, gap: 2 },
  segment: { flex: 1, paddingVertical: 7, borderRadius: 7, alignItems: 'center' },
  segmentActive: {
    backgroundColor: '#fff', shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08, shadowRadius: 2, elevation: 1,
  },
  segmentText: { fontSize: 13, color: '#8E8E93', fontWeight: '500' },
  segmentTextActive: { color: '#1C1C1E', fontWeight: '600' },
});
