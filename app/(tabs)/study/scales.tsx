import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, ScrollView, Pressable, StyleSheet, useWindowDimensions,
} from 'react-native';
import { THEORY_ROOTS, ScaleId, scaleById, spellScale, degreeFormula } from '@/domain/musicTheory';
import { FRETBOARD_SCALE_IDS, degreeChoices, scaleTones } from '@/domain/fretboardScale';
import { DEFAULT_FRET_RANGE, fretRangeLabel } from '@/domain/fretRange';
import { useScaleDegreeDrill } from '@/store/useScaleDegreeDrill';
import FretboardView from '@/components/FretboardView';
import AnswerGrid from '@/components/AnswerGrid';
import { StatChip, ChipRow } from '@/components/StatsChips';

type Section = 'reference' | 'drill';
type LabelMode = 'degrees' | 'notes';

const FRETBOARD_HEIGHT = 220;
const AUTO_ADVANCE_MS = 1500;
const ROOT_COLOR = '#FF9500';
const TONE_COLOR = '#007AFF';
const PROMPT_COLOR = '#5856D6';

/** Display a spelled note with real accidentals: Eb → E♭. */
const show = (note: string) => note.replace(/#/g, '♯').replace(/([A-G])b/g, '$1♭');

function Chips<T extends string>({
  options,
  value,
  label,
  onChange,
}: {
  options: T[];
  value: T;
  label: (v: T) => string;
  onChange: (v: T) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View style={styles.chipRow}>
        {options.map(o => (
          <Pressable
            key={o}
            style={[styles.chip, value === o && styles.chipActive]}
            onPress={() => onChange(o)}
          >
            <Text style={[styles.chipText, value === o && styles.chipTextActive]}>{label(o)}</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

function KeyPicker({
  root, scaleId, onRoot, onScale,
}: {
  root: string;
  scaleId: ScaleId;
  onRoot: (r: string) => void;
  onScale: (s: ScaleId) => void;
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.pickerLabel}>Root</Text>
      <Chips options={THEORY_ROOTS} value={root} label={show} onChange={onRoot} />
      <Text style={styles.pickerLabel}>Scale</Text>
      <Chips
        options={FRETBOARD_SCALE_IDS}
        value={scaleId}
        label={id => scaleById(id).label}
        onChange={onScale}
      />
    </View>
  );
}

function ReferenceSection({ root, scaleId, width }: { root: string; scaleId: ScaleId; width: number }) {
  const [labelMode, setLabelMode] = useState<LabelMode>('degrees');
  const scale = scaleById(scaleId);
  const tones = scaleTones(root, scaleId, DEFAULT_FRET_RANGE);

  return (
    <>
      <View style={styles.card}>
        <Text style={styles.title}>{show(root)} {scale.label.toLowerCase()}</Text>
        <Text style={styles.formula}>{degreeFormula(scale).join(' · ')}</Text>
        <Text style={styles.notes}>{spellScale(root, scale).map(show).join('  ')}</Text>
        <Text style={styles.body}>
          Every note of the scale from the nut to the 12th fret. Roots are orange.
        </Text>
      </View>
      <View style={styles.toggle}>
        {(['degrees', 'notes'] as LabelMode[]).map(m => (
          <Pressable
            key={m}
            style={[styles.toggleOption, labelMode === m && styles.toggleOptionActive]}
            onPress={() => setLabelMode(m)}
          >
            <Text style={[styles.toggleText, labelMode === m && styles.toggleTextActive]}>
              {m === 'degrees' ? 'Degrees' : 'Notes'}
            </Text>
          </Pressable>
        ))}
      </View>
      <FretboardView
        width={width}
        height={FRETBOARD_HEIGHT}
        compactDots
        highlightedPositions={tones.map(t => ({
          pos: t.pos,
          color: t.degreeIndex === 0 ? ROOT_COLOR : TONE_COLOR,
          label: labelMode === 'degrees' ? t.degree : show(t.note),
        }))}
      />
    </>
  );
}

function DrillSection({ root, scaleId, width }: { root: string; scaleId: ScaleId; width: number }) {
  const { prompt, feedback, stats, fretRange, initialize, setKey, submit, nextPrompt } =
    useScaleDegreeDrill();
  const started = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!started.current) {
      started.current = true;
      initialize(root, scaleId);
    } else {
      setKey(root, scaleId);
    }
    // restart the session whenever the key changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root, scaleId]);

  useEffect(() => {
    if (feedback?.isCorrect) timer.current = setTimeout(nextPrompt, AUTO_ADVANCE_MS);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [feedback, nextPrompt]);

  const scale = scaleById(scaleId);

  if (!prompt) {
    return (
      <View style={styles.card}>
        <Text style={styles.body}>
          {show(root)} {scale.label.toLowerCase()} has no notes in your fret range
          ({fretRangeLabel(fretRange)}). Widen it in Practice › Settings.
        </Text>
      </View>
    );
  }

  const { tone } = prompt;
  const solved = feedback?.isCorrect;

  return (
    <>
      <ChipRow>
        <StatChip label="Solved" value={stats.solved} />
        <StatChip label="First try" value={stats.firstTry} />
        <StatChip label="Streak" value={stats.streak} />
      </ChipRow>
      <View style={styles.card}>
        <Text style={styles.pickerLabel}>Which degree is this?</Text>
        <Text style={styles.title}>{show(root)} {scale.label.toLowerCase()}</Text>
        <Text style={styles.body}>
          {tone.pos.string.label.toUpperCase()} string · {tone.pos.fret === 0 ? 'open' : `fret ${tone.pos.fret}`}
          {' · '}{fretRangeLabel(fretRange)}
        </Text>
      </View>
      <FretboardView
        width={width}
        height={FRETBOARD_HEIGHT}
        highlightedPositions={[{
          pos: tone.pos,
          color: solved ? '#28A745' : PROMPT_COLOR,
          label: solved ? tone.degree : undefined,
        }]}
      />
      {feedback && (
        <View style={[styles.card, feedback.isCorrect ? styles.correct : styles.incorrect]}>
          <Text style={[styles.feedbackText, { color: feedback.isCorrect ? '#155724' : '#721C24' }]}>
            {feedback.isCorrect
              ? `✓ ${tone.degree} — ${show(tone.note)}`
              : '✗ Not that one — try again'}
          </Text>
        </View>
      )}
      <AnswerGrid choices={degreeChoices(scaleId)} feedback={feedback} onSelect={submit} />
    </>
  );
}

export default function ScalesScreen() {
  const { width } = useWindowDimensions();
  const fretboardWidth = width - 32;
  const [section, setSection] = useState<Section>('reference');
  const [root, setRoot] = useState('C');
  const [scaleId, setScaleId] = useState<ScaleId>('major');

  return (
    <View style={styles.container}>
      <View style={styles.segmentedWrapper}>
        <View style={styles.segmented}>
          {(['reference', 'drill'] as Section[]).map(s => (
            <Pressable
              key={s}
              style={[styles.segment, section === s && styles.segmentActive]}
              onPress={() => setSection(s)}
            >
              <Text style={[styles.segmentText, section === s && styles.segmentTextActive]}>
                {s === 'reference' ? 'Reference' : 'Drill'}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <KeyPicker root={root} scaleId={scaleId} onRoot={setRoot} onScale={setScaleId} />
        {section === 'reference'
          ? <ReferenceSection root={root} scaleId={scaleId} width={fretboardWidth} />
          : <DrillSection root={root} scaleId={scaleId} width={fretboardWidth} />}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F2F7' },
  segmentedWrapper: { paddingHorizontal: 16, paddingVertical: 12 },
  segmented: { flexDirection: 'row', backgroundColor: '#E5E5EA', borderRadius: 10, padding: 3, gap: 3 },
  segment: { flex: 1, paddingVertical: 7, borderRadius: 8, alignItems: 'center' },
  segmentActive: { backgroundColor: '#fff' },
  segmentText: { fontSize: 13, fontWeight: '600', color: '#8E8E93' },
  segmentTextActive: { color: '#1C1C1E' },
  scrollContent: { padding: 16, paddingTop: 0, gap: 14, paddingBottom: 40 },
  card: {
    backgroundColor: '#fff', borderRadius: 14, padding: 14, gap: 8,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
  },
  pickerLabel: {
    fontSize: 11, fontWeight: '700', color: '#8E8E93',
    textTransform: 'uppercase', letterSpacing: 0.5,
  },
  chipRow: { flexDirection: 'row', gap: 6 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: '#F2F2F7' },
  chipActive: { backgroundColor: '#007AFF' },
  chipText: { fontSize: 14, fontWeight: '600', color: '#1C1C1E' },
  chipTextActive: { color: '#fff' },
  title: { fontSize: 18, fontWeight: '700', color: '#1C1C1E' },
  formula: { fontSize: 15, fontWeight: '600', color: '#007AFF', letterSpacing: 0.4 },
  notes: { fontSize: 15, fontWeight: '600', color: '#1C1C1E', letterSpacing: 0.4 },
  body: { fontSize: 13, color: '#8E8E93', lineHeight: 19 },
  toggle: { flexDirection: 'row', alignSelf: 'center', backgroundColor: '#E5E5EA', borderRadius: 10, padding: 3 },
  toggleOption: { paddingHorizontal: 16, paddingVertical: 6, borderRadius: 8 },
  toggleOptionActive: { backgroundColor: '#fff' },
  toggleText: { fontSize: 13, fontWeight: '600', color: '#8E8E93' },
  toggleTextActive: { color: '#1C1C1E' },
  correct: { backgroundColor: '#D4EDDA', borderWidth: 1, borderColor: '#28A745' },
  incorrect: { backgroundColor: '#F8D7DA', borderWidth: 1, borderColor: '#DC3545' },
  feedbackText: { fontSize: 16, fontWeight: '600' },
});
