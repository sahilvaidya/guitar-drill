import React, { useEffect, useRef } from 'react';
import { View, Text, ScrollView, StyleSheet, SafeAreaView, Pressable } from 'react-native';
import AnswerGrid from './AnswerGrid';
import { StatChip, ChipRow } from './StatsChips';
import { AnswerDrillSession } from '@/store/useAnswerDrill';
import { DrillLifetimeStats } from '@/services/statsStore';

const AUTO_ADVANCE_MS = 1500;

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

/**
 * Shared screen layout for pick-the-answer drills: settings segment,
 * session stats, the prompt, feedback, answer buttons and lifetime stats.
 * Correct answers auto-advance after 1.5s, like every other drill.
 */
export default function AnswerDrillLayout<T extends string>({
  segment,
  session,
  lifetime,
  feedback,
  choices,
  onSelect,
  onNext,
  correctText,
  children,
}: {
  segment?: { options: SegmentOption<T>[]; value: T; onChange: (v: T) => void };
  session: AnswerDrillSession;
  lifetime: DrillLifetimeStats;
  feedback: { answer: string; isCorrect: boolean } | null;
  choices: string[];
  onSelect: (answer: string) => void;
  onNext: () => void;
  correctText: string;
  children: React.ReactNode;
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (feedback?.isCorrect) timer.current = setTimeout(onNext, AUTO_ADVANCE_MS);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [feedback, onNext]);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {segment && (
          <View style={styles.segmented}>
            {segment.options.map(o => (
              <Pressable
                key={o.value}
                style={[styles.segment, segment.value === o.value && styles.segmentActive]}
                onPress={() => segment.onChange(o.value)}
              >
                <Text style={[styles.segmentText, segment.value === o.value && styles.segmentTextActive]}>
                  {o.label}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
        <ChipRow>
          <StatChip label="Solved" value={session.solved} />
          <StatChip label="Attempts" value={session.attempts} />
          <StatChip label="Streak" value={session.streak} />
        </ChipRow>
        {children}
        {feedback && (
          <View style={[styles.card, feedback.isCorrect ? styles.correct : styles.incorrect]}>
            <Text style={[styles.feedbackText, { color: feedback.isCorrect ? '#155724' : '#721C24' }]}>
              {feedback.isCorrect ? `✓ ${correctText}` : '✗ Not that one — try again'}
            </Text>
          </View>
        )}
        <AnswerGrid choices={choices} feedback={feedback} onSelect={onSelect} />
        <ChipRow>
          <StatChip label="Total" value={lifetime.totalAnswers} />
          <StatChip label="First try" value={lifetime.solvedFirstTry} />
          <StatChip label="Best streak" value={lifetime.bestStreak} />
        </ChipRow>
      </ScrollView>
    </SafeAreaView>
  );
}

export const drillStyles = StyleSheet.create({
  card: {
    backgroundColor: '#fff', borderRadius: 14, padding: 16, gap: 4,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
  },
  instruction: { fontSize: 13, color: '#8E8E93' },
  prompt: { fontSize: 22, fontWeight: '700', color: '#1C1C1E' },
  body: { fontSize: 13, color: '#8E8E93', lineHeight: 19 },
  center: { alignItems: 'center' },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F2F7' },
  scroll: { padding: 16, gap: 16, paddingBottom: 40 },
  segmented: { flexDirection: 'row', backgroundColor: '#E5E5EA', borderRadius: 10, padding: 3, gap: 3 },
  segment: { flex: 1, paddingVertical: 7, borderRadius: 8, alignItems: 'center' },
  segmentActive: { backgroundColor: '#fff' },
  segmentText: { fontSize: 13, fontWeight: '600', color: '#8E8E93' },
  segmentTextActive: { color: '#1C1C1E' },
  card: drillStyles.card,
  correct: { backgroundColor: '#D4EDDA', borderWidth: 1, borderColor: '#28A745' },
  incorrect: { backgroundColor: '#F8D7DA', borderWidth: 1, borderColor: '#DC3545' },
  feedbackText: { fontSize: 16, fontWeight: '600' },
});
