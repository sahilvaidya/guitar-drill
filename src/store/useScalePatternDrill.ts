import { KeyMode } from '@/domain/cagedShapes';
import { ScaleDegreeDrillPrompt, generateScaleDegreeDrillPrompt } from '@/domain/scaleDegreeDrill';
import { loadScalePatternStats, recordScalePatternAttempt } from '@/services/statsStore';
import { createAnswerDrill } from './useAnswerDrill';

export const useScalePatternDrill = createAnswerDrill<ScaleDegreeDrillPrompt, { mode: KeyMode }>({
  defaultSettings: { mode: 'major' },
  makePrompt: (settings, rng, previous) => generateScaleDegreeDrillPrompt(settings.mode, rng, previous ?? undefined),
  answerOf: p => p.target.degree,
  loadStats: loadScalePatternStats,
  recordAttempt: recordScalePatternAttempt,
});
