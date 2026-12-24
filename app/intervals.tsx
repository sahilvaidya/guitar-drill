import React, { useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, StyleSheet, useWindowDimensions, Pressable, SafeAreaView,
} from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useFretIntervalDrill, revealPositions } from '@/store/useFretIntervalDrill';
import FretboardView from '@/components/FretboardView';
import AnswerGrid from '@/components/AnswerGrid';
import { StatChip, ChipRow } from '@/components/StatsChips';
import { fretRangeLabel } from '@/domain/fretRange';
import { INTERVAL_FULL_NAMES, IntervalName } from '@/domain/earInterval';
import {
  FRET_INTERVAL_SETS, FRET_INTERVAL_SET_LABEL, FretIntervalMode, FretIntervalSet,
} from '@/domain/interval';

const FRETBOARD_HEIGHT = 220;
const AUTO_ADVANCE_MS = 1500;
const ROOT_COLOR = '#FF9500';
const TARGET_COLOR = '#007AFF';
const CORRECT_COLOR = '#28A745';
const WRONG_COLOR = '#DC3545';

const MODE_LABEL: Record<FretIntervalMode, string> = { name: 'Name it', find: 'Find it' };

function Segmented<T extends string>({
  options, value, label, onChange,
}: { options: T[]; value: T; label: (v: T) => string; onChange: (v: T) => void }) {
  return (
    <View style={styles.segmented}>
      {options.map(o => (
        <Pressable
          key={o}
          style={[styles.segment, value === o && styles.segmentActive]}
          onPress={() => onChange(o)}
        >
          <Text style={[styles.segmentText, value === o && styles.segmentTextActive]}>{label(o)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export default function IntervalsScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const {
    settings, fretRange, prompt, solved, wrongAnswer, wrongTaps, session, lifetime, initialized,
    initialize, setMode, setIntervalSet, answer, tap, nextPrompt,
  } = useFretIntervalDrill();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { initialize(); }, [initialize]);

  useEffect(() => {
    if (solved) timer.current = setTimeout(nextPrompt, AUTO_ADVANCE_MS);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [solved, nextPrompt]);

  const header = (
    <Stack.Screen
      options={{
        title: 'Fretboard Intervals',
        headerBackTitle: 'Home',
        headerRight: () => (
          <Pressable onPress={() => router.push('/settings')} hitSlop={8}>
            <Text style={styles.settingsIcon}>⚙️</Text>
          </Pressable>
        ),
      }}
    />
  );

  const controls = (
    <View style={styles.controls}>
      <Segmented
        options={['name', 'find'] as FretIntervalMode[]}
        value={settings.mode}
        label={m => MODE_LABEL[m]}
        onChange={setMode}
      />
      <Segmented
        options={['major', 'all'] as FretIntervalSet[]}
        value={settings.set}
        label={s => FRET_INTERVAL_SET_LABEL[s]}
        onChange={setIntervalSet}
      />
    </View>
  );

  if (!initialized) {
    return (
      <SafeAreaView style={styles.container}>
        {header}
        <View style={styles.loading}><Text style={styles.loadingText}>Loading…</Text></View>
      </SafeAreaView>
    );
  }

  if (!prompt) {
    return (
      <SafeAreaView style={styles.container}>
        {header}
        <ScrollView contentContainerStyle={styles.scroll}>
          {controls}
          <View style={styles.card}>
            <Text style={styles.body}>
              Your fret range ({fretRangeLabel(fretRange)}) is too narrow for these intervals.
              Widen it in Settings.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const isName = settings.mode === 'name';
  const highlighted = [
    { pos: prompt.root, color: ROOT_COLOR, label: 'R' },
    ...(isName
      ? [{ pos: prompt.target, color: solved ? CORRECT_COLOR : TARGET_COLOR }]
      : [
          ...wrongTaps.map(pos => ({ pos, color: WRONG_COLOR })),
          ...(solved
            ? revealPositions(prompt, fretRange).map(pos => ({ pos, color: CORRECT_COLOR, label: prompt.interval }))
            : []),
        ]),
  ];

  const feedback = solved
    ? { answer: prompt.interval, isCorrect: true }
    : wrongAnswer
      ? { answer: wrongAnswer, isCorrect: false }
      : null;
  const missed = isName ? !!wrongAnswer : wrongTaps.length > 0;

  return (
    <SafeAreaView style={styles.container}>
      {header}
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {controls}
        <ChipRow>
          <StatChip label="Solved" value={session.solved} />
          <StatChip label="Attempts" value={session.attempts} />
          <StatChip label="Streak" value={session.streak} />
        </ChipRow>

        <View style={styles.card}>
          {isName ? (
            <>
              <Text style={styles.instruction}>How far is the blue note above the root?</Text>
              <Text style={styles.prompt}>Name the interval</Text>
            </>
          ) : (
            <>
              <Text style={styles.instruction}>Tap a note this far above the orange root</Text>
              <Text style={styles.prompt}>{INTERVAL_FULL_NAMES[prompt.interval]}</Text>
            </>
          )}
          <Text style={styles.body}>{fretRangeLabel(fretRange)}</Text>
        </View>

        <FretboardView
          width={width - 32}
          height={FRETBOARD_HEIGHT}
          highlightedPositions={highlighted}
          onPositionTap={!isName && !solved ? tap : undefined}
        />

        {(solved || missed) && (
          <View style={[styles.card, solved ? styles.correct : styles.incorrect]}>
            <Text style={[styles.feedbackText, { color: solved ? '#155724' : '#721C24' }]}>
              {solved
                ? `✓ ${INTERVAL_FULL_NAMES[prompt.interval]}${isName ? '' : ' — every match shown in green'}`
                : '✗ Not that one — try again'}
            </Text>
          </View>
        )}

        {isName && (
          <AnswerGrid
            choices={FRET_INTERVAL_SETS[settings.set]}
            feedback={feedback}
            onSelect={a => answer(a as IntervalName)}
          />
        )}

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
  settingsIcon: { fontSize: 20 },
  controls: { gap: 8 },
  segmented: { flexDirection: 'row', backgroundColor: '#E5E5EA', borderRadius: 10, padding: 3, gap: 3 },
  segment: { flex: 1, paddingVertical: 7, borderRadius: 8, alignItems: 'center' },
  segmentActive: { backgroundColor: '#fff' },
  segmentText: { fontSize: 13, fontWeight: '600', color: '#8E8E93' },
  segmentTextActive: { color: '#1C1C1E' },
  card: {
    backgroundColor: '#fff', borderRadius: 14, padding: 16, gap: 2,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
  },
  instruction: { fontSize: 13, color: '#8E8E93' },
  prompt: { fontSize: 22, fontWeight: '700', color: '#1C1C1E' },
  body: { fontSize: 13, color: '#8E8E93', lineHeight: 19 },
  correct: { backgroundColor: '#D4EDDA', borderWidth: 1, borderColor: '#28A745' },
  incorrect: { backgroundColor: '#F8D7DA', borderWidth: 1, borderColor: '#DC3545' },
  feedbackText: { fontSize: 16, fontWeight: '600' },
});
