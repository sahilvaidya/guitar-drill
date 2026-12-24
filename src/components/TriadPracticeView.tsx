import React, { useEffect, useRef } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useTriadPractice, isTriadSolved } from '@/store/useTriadPractice';
import {
  TRIAD_PRACTICE_SETS, TRIAD_PRACTICE_SET_LABEL, TriadPracticeSet, triadPitchClasses, triadPromptNotes,
} from '@/domain/triadPractice';
import { TRIAD_COLOR, TRIAD_FORMULA, TRIAD_LABEL } from '@/domain/triad';
import { pitchDisplayName } from '@/domain/chordDetect';
import { StatChip, ChipRow } from './StatsChips';

const AUTO_ADVANCE_MS = 1500;
const SETS: TriadPracticeSet[] = ['majorMinor', 'all'];

/** Both spellings for accidentals so any key reads naturally: C♯/D♭. */
const BUTTON_LABEL = ['C', 'C♯/D♭', 'D', 'D♯/E♭', 'E', 'F', 'F♯/G♭', 'G', 'G♯/A♭', 'A', 'A♯/B♭', 'B'];

const show = (note: string) => note.replace(/#/g, '♯').replace(/([A-G])b/g, '$1♭');

export default function TriadPracticeView() {
  const state = useTriadPractice();
  const { prompt, found, wrongPc, session, lifetime, practiceSet, initialize, tap, nextPrompt, setPracticeSet } = state;
  const solved = isTriadSolved(state);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { initialize(); }, [initialize]);

  useEffect(() => {
    if (solved) timer.current = setTimeout(nextPrompt, AUTO_ADVANCE_MS);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [solved, nextPrompt]);

  if (!prompt) return null;

  const color = TRIAD_COLOR[prompt.quality];
  const triad = triadPitchClasses(prompt);
  const rows = [0, 4, 8].map(start => Array.from({ length: 4 }, (_, i) => start + i));

  return (
    <View style={styles.wrapper}>
      <View style={styles.segmented}>
        {SETS.map(s => (
          <Pressable
            key={s}
            style={[styles.segment, practiceSet === s && styles.segmentActive]}
            onPress={() => setPracticeSet(s)}
          >
            <Text style={[styles.segmentText, practiceSet === s && styles.segmentTextActive]}>
              {TRIAD_PRACTICE_SET_LABEL[s]}
            </Text>
          </Pressable>
        ))}
      </View>

      <ChipRow>
        <StatChip label="Solved" value={session.solved} />
        <StatChip label="First try" value={session.firstTry} />
        <StatChip label="Streak" value={session.streak} />
      </ChipRow>

      <View style={styles.card}>
        <Text style={styles.instruction}>Tap the three notes of</Text>
        <Text style={[styles.prompt, { color }]}>
          {show(pitchDisplayName(prompt.rootPc))} {TRIAD_LABEL[prompt.quality].toLowerCase()}
        </Text>
        <Text style={styles.formula}>{TRIAD_FORMULA[prompt.quality]}</Text>
        <View style={styles.slots}>
          {[0, 1, 2].map(i => (
            <View key={i} style={[styles.slot, found[i] !== undefined && { backgroundColor: color }]}>
              <Text style={[styles.slotText, found[i] !== undefined && styles.slotTextFound]}>
                {found[i] !== undefined ? BUTTON_LABEL[found[i]].split('/')[0] : '?'}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {(solved || wrongPc !== null) && (
        <View style={[styles.card, solved ? styles.correct : styles.incorrect]}>
          <Text style={[styles.feedbackText, { color: solved ? '#155724' : '#721C24' }]}>
            {solved
              ? `✓ ${triadPromptNotes(prompt).map(show).join(' · ')}`
              : `✗ ${BUTTON_LABEL[wrongPc!]} isn't in this triad`}
          </Text>
        </View>
      )}

      <View style={styles.grid}>
        {rows.map((row, ri) => (
          <View key={ri} style={styles.gridRow}>
            {row.map(pc => {
              const isFound = found.includes(pc);
              const isWrong = wrongPc === pc;
              const disabled = solved || isFound;
              return (
                <Pressable
                  key={pc}
                  style={[
                    styles.noteButton,
                    isFound && { backgroundColor: color + '22', borderColor: color },
                    isWrong && styles.noteWrong,
                    solved && !triad.includes(pc) && styles.noteDim,
                  ]}
                  onPress={() => tap(pc)}
                  disabled={disabled}
                >
                  <Text style={[styles.noteText, isFound && { color }, isWrong && styles.noteWrongText]}>
                    {BUTTON_LABEL[pc]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <ChipRow>
        <StatChip label="Taps" value={lifetime.totalAnswers} />
        <StatChip label="Clean solves" value={lifetime.solvedFirstTry} />
        <StatChip label="Best streak" value={lifetime.bestStreak} />
      </ChipRow>
      <Text style={styles.footnote}>
        Triads you miss come back more often. {TRIAD_PRACTICE_SETS[practiceSet].length * 12} triads in this set.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 14 },
  segmented: { flexDirection: 'row', backgroundColor: '#E5E5EA', borderRadius: 10, padding: 3, gap: 3 },
  segment: { flex: 1, paddingVertical: 7, borderRadius: 8, alignItems: 'center' },
  segmentActive: { backgroundColor: '#fff' },
  segmentText: { fontSize: 13, fontWeight: '600', color: '#8E8E93' },
  segmentTextActive: { color: '#1C1C1E' },
  card: {
    backgroundColor: '#fff', borderRadius: 14, padding: 16, gap: 4,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
  },
  instruction: { fontSize: 13, color: '#8E8E93' },
  prompt: { fontSize: 26, fontWeight: '800' },
  formula: { fontSize: 14, color: '#8E8E93', fontWeight: '600' },
  slots: { flexDirection: 'row', gap: 8, marginTop: 8 },
  slot: {
    width: 48, height: 40, borderRadius: 10, backgroundColor: '#F2F2F7',
    alignItems: 'center', justifyContent: 'center',
  },
  slotText: { fontSize: 16, fontWeight: '700', color: '#AEAEB2' },
  slotTextFound: { color: '#fff' },
  correct: { backgroundColor: '#D4EDDA', borderWidth: 1, borderColor: '#28A745' },
  incorrect: { backgroundColor: '#F8D7DA', borderWidth: 1, borderColor: '#DC3545' },
  feedbackText: { fontSize: 16, fontWeight: '600' },
  grid: { gap: 8 },
  gridRow: { flexDirection: 'row', gap: 8 },
  noteButton: {
    flex: 1, paddingVertical: 12, borderRadius: 10, borderWidth: 1,
    borderColor: '#E5E5EA', backgroundColor: '#fff', alignItems: 'center',
  },
  noteText: { fontSize: 13, fontWeight: '700', color: '#1C1C1E' },
  noteWrong: { backgroundColor: '#F8D7DA', borderColor: '#DC3545' },
  noteWrongText: { color: '#721C24' },
  noteDim: { opacity: 0.4 },
  footnote: { fontSize: 12, color: '#8E8E93', textAlign: 'center' },
});
