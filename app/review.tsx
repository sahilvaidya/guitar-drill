import React, { useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, Pressable, SafeAreaView, useWindowDimensions,
} from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useReview, nextReviewDay } from '@/store/useReview';
import { localDay } from '@/domain/spacedRepetition';
import { GUITAR_STRINGS } from '@/domain/guitarString';
import FretboardView from '@/components/FretboardView';
import DiagramSnapshotView from '@/components/DiagramSnapshotView';
import { StatChip, ChipRow } from '@/components/StatsChips';

const show = (s: string) => s.replace(/#/g, '♯').replace(/([A-G])b/g, '$1♭');

function dayLabel(day: number, today: number): string {
  const diff = day - today;
  if (diff <= 0) return 'today';
  if (diff === 1) return 'tomorrow';
  return `in ${diff} days`;
}

export default function ReviewScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const {
    deck, loaded, queue, position, question, feedback, reviewed, correctFirstTry, now,
    initialize, answer, next,
  } = useReview();

  useEffect(() => { initialize(); }, [initialize]);

  const header = <Stack.Screen options={{ title: 'Review', headerBackTitle: 'Home' }} />;

  if (!loaded) {
    return (
      <SafeAreaView style={styles.container}>
        {header}
        <View style={styles.center}><Text style={styles.muted}>Loading…</Text></View>
      </SafeAreaView>
    );
  }

  const today = localDay(now());
  const item = deck.find(i => i.id === queue[position]);

  if (!item || !question) {
    const nextDay = nextReviewDay(deck, now());
    return (
      <SafeAreaView style={styles.container}>
        {header}
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.card}>
            <Text style={styles.title}>{reviewed > 0 ? 'Review done for today' : 'Nothing due today'}</Text>
            {reviewed > 0 && (
              <Text style={styles.body}>
                {correctFirstTry} of {reviewed} right the first time. Anything you missed comes back tomorrow.
              </Text>
            )}
            <Text style={styles.body}>
              {nextDay === null
                ? 'Your review deck is empty.'
                : `${deck.length} items in your deck. Next review ${dayLabel(nextDay, today)}.`}
            </Text>
            <Text style={styles.body}>
              Notes you miss in Note Finder, triads you miss in Triads › Practice, and chord charts you
              star in Study join the deck automatically.
            </Text>
          </View>
          <Pressable style={styles.primary} onPress={() => router.back()}>
            <Text style={styles.primaryText}>Done</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const p = item.payload;
  const remaining = queue.length - position;

  return (
    <SafeAreaView style={styles.container}>
      {header}
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <ChipRow>
          <StatChip label="Left" value={remaining} />
          <StatChip label="Reviewed" value={reviewed} />
          <StatChip label="First try" value={correctFirstTry} />
        </ChipRow>

        <View style={styles.card}>
          <Text style={styles.muted}>
            {p.kind === 'note' ? 'What note is this?' : p.kind === 'triad' ? 'Which notes make this triad?' : 'What chord is this?'}
          </Text>
          <Text style={styles.title}>{show(question.prompt)}</Text>
          {p.kind === 'chord' && (
            <View style={styles.diagram}><DiagramSnapshotView diagram={p.diagram} /></View>
          )}
        </View>

        {p.kind === 'note' && (
          <FretboardView
            width={width - 32}
            height={200}
            highlightedPositions={[{
              pos: { string: GUITAR_STRINGS[p.stringIndex], fret: p.fret },
              color: feedback?.isCorrect ? '#28A745' : '#007AFF',
              label: feedback?.isCorrect ? show(question.answer) : undefined,
            }]}
          />
        )}

        {feedback && (
          <View style={[styles.card, feedback.isCorrect ? styles.correct : styles.incorrect]}>
            <Text style={[styles.feedbackText, { color: feedback.isCorrect ? '#155724' : '#721C24' }]}>
              {feedback.isCorrect ? `✓ ${show(question.answer)}` : '✗ Not quite — try again'}
            </Text>
          </View>
        )}

        <View style={styles.choices}>
          {question.choices.map(choice => {
            const picked = feedback?.answer === choice;
            const right = feedback?.isCorrect && picked;
            const wrong = picked && !feedback?.isCorrect;
            return (
              <Pressable
                key={choice}
                style={[
                  styles.choice,
                  p.kind === 'note' && styles.choiceSmall,
                  right && styles.choiceRight,
                  wrong && styles.choiceWrong,
                  feedback?.isCorrect && !picked && styles.choiceDim,
                ]}
                onPress={() => answer(choice)}
                disabled={feedback?.isCorrect}
              >
                <Text style={styles.choiceText}>{show(choice)}</Text>
              </Pressable>
            );
          })}
        </View>

        {feedback?.isCorrect && (
          <Pressable style={styles.primary} onPress={next}>
            <Text style={styles.primaryText}>{remaining > 1 ? 'Next' : 'Finish'}</Text>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F2F7' },
  scroll: { padding: 16, gap: 16, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  muted: { fontSize: 13, color: '#8E8E93' },
  card: {
    backgroundColor: '#fff', borderRadius: 14, padding: 16, gap: 6,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
  },
  title: { fontSize: 22, fontWeight: '700', color: '#1C1C1E' },
  body: { fontSize: 14, color: '#3C3C43', lineHeight: 20 },
  diagram: { alignItems: 'center', marginTop: 6 },
  correct: { backgroundColor: '#D4EDDA', borderWidth: 1, borderColor: '#28A745' },
  incorrect: { backgroundColor: '#F8D7DA', borderWidth: 1, borderColor: '#DC3545' },
  feedbackText: { fontSize: 16, fontWeight: '600' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    flexBasis: '48%', flexGrow: 1, paddingVertical: 14, borderRadius: 10, borderWidth: 1,
    borderColor: '#E5E5EA', backgroundColor: '#fff', alignItems: 'center',
  },
  choiceSmall: { flexBasis: '22%' },
  choiceRight: { backgroundColor: '#D4EDDA', borderColor: '#28A745' },
  choiceWrong: { backgroundColor: '#F8D7DA', borderColor: '#DC3545' },
  choiceDim: { opacity: 0.4 },
  choiceText: { fontSize: 15, fontWeight: '700', color: '#1C1C1E' },
  primary: { backgroundColor: '#007AFF', borderRadius: 12, padding: 14, alignItems: 'center' },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '600' },
});
