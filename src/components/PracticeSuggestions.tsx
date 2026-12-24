import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useRouter, Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { PracticeEntry } from '@/domain/practiceLog';
import { Song } from '@/domain/song';
import {
  DrillSignals, INTERVAL_MIN_PROMPTS, Recommendation, RecommendationKind, recommendPractice,
} from '@/domain/practiceRecommendations';
import { ALL_INTERVALS, intervalAccuracyRate, weakestInterval } from '@/domain/earInterval';
import { loadEarIntervalAccuracy, loadLifetimeStats, loadReviewDeck } from '@/services/statsStore';
import { dueCount } from '@/store/useReview';

const ICON: Record<RecommendationKind, React.ComponentProps<typeof Ionicons>['name']> = {
  review: 'refresh',
  drill: 'trending-up',
  song: 'musical-notes',
  category: 'time',
};

async function loadSignals(now: number): Promise<DrillSignals> {
  const [lifetime, accuracy, deck] = await Promise.all([
    loadLifetimeStats(), loadEarIntervalAccuracy(), loadReviewDeck(),
  ]);
  const weak = weakestInterval(accuracy, ALL_INTERVALS, INTERVAL_MIN_PROMPTS);
  return {
    noteFinder: { totalAnswers: lifetime.totalAnswers, correctAnswers: lifetime.correctAnswers },
    weakInterval: weak
      ? { interval: weak, rate: intervalAccuracyRate(accuracy[weak]) ?? 1, prompts: accuracy[weak]!.prompts }
      : undefined,
    reviewDue: dueCount(deck, now),
  };
}

export default function PracticeSuggestions({
  entries, songs, today, now,
}: { entries: PracticeEntry[]; songs: Song[]; today: number; now: number }) {
  const router = useRouter();
  const [signals, setSignals] = useState<DrillSignals | null>(null);

  useEffect(() => { loadSignals(now).then(setSignals).catch(() => setSignals({})); }, [now]);

  if (!signals) return null;
  const recs: Recommendation[] = recommendPractice({ entries, songs, today, now, signals });
  if (recs.length === 0) return null;

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Worth your time</Text>
      {recs.map(r => (
        <Pressable
          key={r.id}
          style={styles.row}
          onPress={r.route ? () => router.push(r.route as Href) : undefined}
          disabled={!r.route}
        >
          <View style={styles.icon}>
            <Ionicons name={ICON[r.kind]} size={16} color="#007AFF" />
          </View>
          <View style={styles.text}>
            <Text style={styles.recTitle}>{r.title}</Text>
            <Text style={styles.recDetail}>{r.detail}</Text>
          </View>
          {r.route && <Ionicons name="chevron-forward" size={16} color="#C7C7CC" />}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, gap: 10 },
  title: { fontSize: 15, fontWeight: '700', color: '#1C1C1E' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: {
    width: 30, height: 30, borderRadius: 8, backgroundColor: '#EAF2FF',
    alignItems: 'center', justifyContent: 'center',
  },
  text: { flex: 1 },
  recTitle: { fontSize: 14, fontWeight: '600', color: '#1C1C1E' },
  recDetail: { fontSize: 13, color: '#8E8E93', marginTop: 1, lineHeight: 18 },
});
