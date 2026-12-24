import React from 'react';
import { View, Text, Pressable, StyleSheet, SafeAreaView, ScrollView, Platform, Linking, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useSongs } from '@/store/useSongs';
import { useReview, dueCount } from '@/store/useReview';
import { loadReviewDeck } from '@/services/statsStore';
import { ReviewItem } from '@/domain/spacedRepetition';
import { useFocusEffect } from 'expo-router';

interface DrillCardProps {
  title: string;
  description: string;
  onPress: () => void;
  available?: boolean;
}

function DrillCard({ title, description, onPress, available = true }: DrillCardProps) {
  return (
    <Pressable
      style={[styles.card, !available && styles.cardDisabled]}
      onPress={available ? onPress : undefined}
      disabled={!available}
    >
      <Text style={[styles.cardTitle, !available && styles.textDisabled]}>{title}</Text>
      <Text style={[styles.cardDescription, !available && styles.textDisabled]}>{description}</Text>
      {!available && <Text style={styles.comingSoon}>Coming soon</Text>}
    </Pressable>
  );
}

export default function PracticeTab() {
  const router = useRouter();
  const songCount = useSongs(s => s.songs.length);
  const loadSongs = useSongs(s => s.load);
  const pickForPractice = useSongs(s => s.pickForPractice);
  const lastPicked = useSongs(s => s.songs.find(song => song.id === s.lastPickedId));
  // The random pick's "log it" prompt shows until it's used or dismissed
  const [logPromptFor, setLogPromptFor] = React.useState<string | null>(null);

  React.useEffect(() => { loadSongs(); }, [loadSongs]);

  // Due count refreshes whenever the tab comes back into view (e.g. after a review)
  const now = useReview(s => s.now);
  const [reviewDeck, setReviewDeck] = React.useState<ReviewItem[] | null>(null);
  useFocusEffect(React.useCallback(() => {
    loadReviewDeck().then(setReviewDeck).catch(() => {});
  }, []));
  const due = reviewDeck ? dueCount(reviewDeck, now()) : 0;

  const practiceRandomSong = async () => {
    const song = await pickForPractice();
    if (song) setLogPromptFor(song.id);
    if (!song) {
      router.push('/songs');
      return;
    }
    Linking.openURL(song.url).catch(() => Alert.alert('Could not open link', song.url));
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.sectionHeader}>Review</Text>
        <DrillCard
          title={due > 0 ? `Review · ${due} due today` : 'Review'}
          description={
            reviewDeck && reviewDeck.length > 0
              ? 'Spaced repetition: notes, triads and chords you’ve missed or saved, timed so they stick.'
              : 'Spaced repetition for what you’re learning. Start with the bass-string notes.'
          }
          onPress={() => router.push('/review')}
        />
        <Text style={styles.sectionHeader}>Drills</Text>
        <DrillCard
          title="Note Identification"
          description="Name notes on the fretboard — train at your own pace or race the clock."
          onPress={() => router.push('/note-identification')}
        />
        <DrillCard
          title="Chord Detector"
          description="Tap notes on the fretboard and see what chord you've built."
          onPress={() => router.push('/chord-detector')}
        />
        <DrillCard
          title="Inverse Note Finder"
          description="Tap the correct fret position for a given note name."
          onPress={() => router.push('/inverse-drill')}
        />
        <DrillCard
          title="Fretboard Intervals"
          description="Name the interval between two notes on the neck, or find one from a root."
          onPress={() => router.push('/intervals')}
        />
        <DrillCard
          title="Scale Degrees"
          description="A scale position in some key with one note picked out — name its degree."
          onPress={() => router.push('/scale-degrees')}
        />
        <DrillCard
          title="Name That Chord"
          description="See a chord chart and name it — open shapes first, then barre chords in every key."
          onPress={() => router.push('/chord-naming')}
        />
        <DrillCard
          title="Chord Builder"
          description="Get a chord name and place its notes on the fretboard, any voicing you like."
          onPress={() => router.push('/chord-builder')}
        />
        <DrillCard
          title="Progression Trainer"
          description="Play common progressions (ii–V–I, I–V–vi–IV …) in any key, chord by chord on the neck."
          onPress={() => router.push('/progression-trainer')}
        />
        <DrillCard
          title="Chord Numbers"
          description="Get a key and a numbered progression (1–7) — find each chord on the neck."
          onPress={() => router.push('/chord-number-practice')}
        />
        <Text style={styles.sectionHeader}>Songs</Text>
        {lastPicked && logPromptFor === lastPicked.id && (
          <View style={styles.logPrompt}>
            <Text style={styles.logPromptText} numberOfLines={2}>
              Played {lastPicked.title}?
            </Text>
            <Pressable
              style={styles.logPromptButton}
              onPress={() => {
                setLogPromptFor(null);
                router.push({ pathname: '/practice-log-edit', params: { songId: lastPicked.id } });
              }}
            >
              <Text style={styles.logPromptButtonText}>Log it</Text>
            </Pressable>
            <Pressable onPress={() => setLogPromptFor(null)} hitSlop={8}>
              <Text style={styles.logPromptDismiss}>✕</Text>
            </Pressable>
          </View>
        )}
        <DrillCard
          title="Practice a Random Song"
          description={
            songCount === 0
              ? 'Save songs first, then get a random pick weighted toward what needs work.'
              : 'Opens a saved tab, favoring songs you know least or haven\'t played lately.'
          }
          onPress={practiceRandomSong}
        />
        <DrillCard
          title="My Songs"
          description="Save tab links with a mastery level and notes on what to practice."
          onPress={() => router.push('/songs')}
        />
        <Text style={styles.sectionHeader}>Practice Log</Text>
        <DrillCard
          title="Log Practice"
          description="Record what you just practiced and for how long."
          onPress={() => router.push('/practice-log-edit')}
        />
        <DrillCard
          title="Practice Log"
          description="Your sessions, day by day."
          onPress={() => router.push('/practice-log')}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F2F7' },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  sectionHeader: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8E8E93',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
    marginLeft: 4,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    ...Platform.select({
      web: { boxShadow: '0 1px 4px rgba(0,0,0,0.06)' } as object,
      default: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 4,
        elevation: 2,
      },
    }),
  },
  cardDisabled: { opacity: 0.5 },
  logPrompt: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#EAF2FF', borderRadius: 14, padding: 12,
  },
  logPromptText: { flex: 1, fontSize: 15, color: '#1C1C1E', fontWeight: '500' },
  logPromptButton: { backgroundColor: '#007AFF', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
  logPromptButtonText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  logPromptDismiss: { fontSize: 16, color: '#8E8E93', paddingHorizontal: 4 },
  cardTitle: { fontSize: 17, fontWeight: '600', color: '#1C1C1E', marginBottom: 4 },
  cardDescription: { fontSize: 14, color: '#8E8E93', lineHeight: 20 },
  textDisabled: { color: '#AEAEB2' },
  comingSoon: {
    fontSize: 11,
    color: '#007AFF',
    fontWeight: '600',
    marginTop: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
});
