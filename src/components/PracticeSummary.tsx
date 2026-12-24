import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import {
  PRACTICE_CATEGORY_COLOR, PRACTICE_CATEGORY_LABEL, PracticeEntry, formatMinutes,
} from '@/domain/practiceLog';
import {
  currentStreak, longestStreak, rankedCategories, thisMonthTotals, thisWeekTotals, timePerSong, weeklyTotals,
} from '@/domain/practiceStats';
import { Song } from '@/domain/song';
import { StatChip, ChipRow } from './StatsChips';

type Period = 'week' | 'month';

export default function PracticeSummary({
  entries, today, songs,
}: { entries: PracticeEntry[]; today: number; songs: Song[] }) {
  const [period, setPeriod] = useState<Period>('week');
  const totals = period === 'week' ? thisWeekTotals(entries, today) : thisMonthTotals(entries, today);
  const ranked = rankedCategories(totals);
  const top = ranked[0]?.minutes ?? 1;
  const weeks = weeklyTotals(entries, today);
  const weekMax = Math.max(1, ...weeks.map(w => w.minutes));
  const songTimes = timePerSong(entries).slice(0, 5);

  return (
    <View style={styles.wrapper}>
      <ChipRow>
        <StatChip label="Day streak" value={currentStreak(entries, today)} />
        <StatChip label="Best streak" value={longestStreak(entries)} />
        <StatChip label="This week" value={formatMinutes(thisWeekTotals(entries, today).total)} />
      </ChipRow>

      <View style={styles.card}>
        <View style={styles.periodRow}>
          {(['week', 'month'] as Period[]).map(p => (
            <Pressable
              key={p}
              style={[styles.period, period === p && styles.periodActive]}
              onPress={() => setPeriod(p)}
            >
              <Text style={[styles.periodText, period === p && styles.periodTextActive]}>
                {p === 'week' ? 'This week' : 'This month'}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.total}>{formatMinutes(totals.total)}</Text>
        {ranked.length === 0 && <Text style={styles.muted}>Nothing logged yet in this period.</Text>}
        {ranked.map(({ category, minutes }) => (
          <View key={category} style={styles.barRow}>
            <Text style={styles.barLabel}>{PRACTICE_CATEGORY_LABEL[category]}</Text>
            <View style={styles.barTrack}>
              <View
                style={[styles.bar, { width: `${(minutes / top) * 100}%`, backgroundColor: PRACTICE_CATEGORY_COLOR[category] }]}
              />
            </View>
            <Text style={styles.barValue}>{formatMinutes(minutes)}</Text>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Last 8 weeks</Text>
        <View style={styles.weeks}>
          {weeks.map(w => (
            <View key={w.weekStart} style={styles.weekCol}>
              <View style={styles.weekTrack}>
                <View style={[styles.weekBar, { height: `${(w.minutes / weekMax) * 100}%` }]} />
              </View>
            </View>
          ))}
        </View>
        <Text style={styles.muted}>Peak week: {formatMinutes(Math.max(...weeks.map(w => w.minutes)))}</Text>
      </View>

      {songTimes.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Time per song</Text>
          {songTimes.map(t => (
            <View key={t.songId} style={styles.songRow}>
              <Text style={styles.songTitle} numberOfLines={1}>
                {songs.find(s => s.id === t.songId)?.title ?? 'Deleted song'}
              </Text>
              <Text style={styles.songValue}>
                {formatMinutes(t.minutes)} · {t.sessions} session{t.sessions === 1 ? '' : 's'}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 12 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#1C1C1E' },
  muted: { fontSize: 13, color: '#8E8E93' },
  periodRow: { flexDirection: 'row', backgroundColor: '#F2F2F7', borderRadius: 9, padding: 2, gap: 2 },
  period: { flex: 1, paddingVertical: 6, borderRadius: 7, alignItems: 'center' },
  periodActive: { backgroundColor: '#fff' },
  periodText: { fontSize: 13, color: '#8E8E93', fontWeight: '500' },
  periodTextActive: { color: '#1C1C1E', fontWeight: '600' },
  total: { fontSize: 26, fontWeight: '800', color: '#1C1C1E' },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barLabel: { width: 108, fontSize: 13, color: '#3C3C43' },
  barTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: '#F2F2F7', overflow: 'hidden' },
  bar: { height: 10, borderRadius: 5 },
  barValue: { width: 70, fontSize: 12, color: '#8E8E93', textAlign: 'right' },
  weeks: { flexDirection: 'row', gap: 6, height: 70, alignItems: 'flex-end' },
  weekCol: { flex: 1, height: '100%' },
  weekTrack: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#F2F2F7', borderRadius: 4, overflow: 'hidden' },
  weekBar: { backgroundColor: '#007AFF', borderRadius: 4 },
  songRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  songTitle: { flex: 1, fontSize: 14, color: '#1C1C1E', fontWeight: '500' },
  songValue: { fontSize: 12, color: '#8E8E93' },
});
