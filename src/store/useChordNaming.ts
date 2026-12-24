import { ChordNamingPrompt, ChordNamingSet, generateChordNamingPrompt } from '@/domain/chordNaming';
import { loadChordNamingStats, recordChordNamingAttempt } from '@/services/statsStore';
import { createAnswerDrill } from './useAnswerDrill';

export const useChordNaming = createAnswerDrill<ChordNamingPrompt, { set: ChordNamingSet }>({
  defaultSettings: { set: 'open' },
  makePrompt: (settings, rng, previous) => generateChordNamingPrompt(settings.set, rng, previous),
  answerOf: p => p.diagram.name,
  loadStats: loadChordNamingStats,
  recordAttempt: recordChordNamingAttempt,
});
