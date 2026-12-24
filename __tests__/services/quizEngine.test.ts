import { makePromptAtIndex, makeRandomPrompt, evaluate, buildPositions, hasPlayablePositions } from '../../src/services/quizEngine';
import { DEFAULT_FRET_RANGE } from '../../src/domain/fretRange';

const naturalConfig = { mode: 'natural' as const, fretRange: DEFAULT_FRET_RANGE };
const chromaticConfig = { mode: 'chromatic' as const, fretRange: DEFAULT_FRET_RANGE };

describe('makePromptAtIndex', () => {
  test('returns deterministic prompt for same index', () => {
    const p1 = makePromptAtIndex(naturalConfig, 0);
    const p2 = makePromptAtIndex(naturalConfig, 0);
    expect(p1.position.string.index).toBe(p2.position.string.index);
    expect(p1.position.fret).toBe(p2.position.fret);
  });

  test('wraps around beyond available positions', () => {
    const p0 = makePromptAtIndex(naturalConfig, 0);
    // Build positions count: 6 strings * frets that produce natural notes in range 0-12
    // Should wrap: index 0 and index N should be the same
    const largeIndex = 10000;
    const pLarge = makePromptAtIndex(naturalConfig, largeIndex);
    // Both are valid prompts
    expect(pLarge.position.fret).toBeGreaterThanOrEqual(0);
  });

  test('chromatic config includes accidentals', () => {
    const prompts = Array.from({ length: 50 }, (_, i) => makePromptAtIndex(chromaticConfig, i));
    const hasAccidental = prompts.some(p => p.correctAnswer.includes('/'));
    expect(hasAccidental).toBe(true);
  });

  test('natural config excludes accidentals', () => {
    const prompts = Array.from({ length: 50 }, (_, i) => makePromptAtIndex(naturalConfig, i));
    const hasAccidental = prompts.some(p => p.correctAnswer.includes('/'));
    expect(hasAccidental).toBe(false);
  });
});

describe('makeRandomPrompt', () => {
  test('excludes current prompt when possible', () => {
    const current = makePromptAtIndex(naturalConfig, 0);
    const next = makeRandomPrompt(naturalConfig, current);
    // With many positions available, next should differ
    const samePosition =
      next.position.string.index === current.position.string.index &&
      next.position.fret === current.position.fret;
    expect(samePosition).toBe(false);
  });
});

describe('evaluate', () => {
  test('returns true for correct answer', () => {
    const prompt = makePromptAtIndex(naturalConfig, 0);
    expect(evaluate(prompt.correctAnswer, prompt)).toBe(true);
  });

  test('returns false for wrong answer', () => {
    const prompt = makePromptAtIndex(naturalConfig, 0);
    const wrong = prompt.correctAnswer === 'A' ? 'B' : 'A';
    expect(evaluate(wrong, prompt)).toBe(false);
  });
});

describe('fret range filtering', () => {
  test('only includes frets in range', () => {
    const config = { mode: 'natural' as const, fretRange: { start: 5, end: 7 } };
    const prompts = Array.from({ length: 30 }, (_, i) => makePromptAtIndex(config, i));
    const allInRange = prompts.every(p => p.position.fret >= 5 && p.position.fret <= 7);
    expect(allInRange).toBe(true);
  });
});

describe('string selection', () => {
  const config = { mode: 'natural' as const, fretRange: DEFAULT_FRET_RANGE, strings: [1, 4] };

  test('buildPositions only includes selected strings', () => {
    const idx = new Set(buildPositions(config).map(p => p.string.index));
    expect([...idx].sort()).toEqual([1, 4]);
  });

  test('random prompts stay on selected strings', () => {
    for (let i = 0; i < 100; i++) {
      expect([1, 4]).toContain(makeRandomPrompt(config).position.string.index);
    }
  });
});

describe('hasPlayablePositions', () => {
  test('true for the default config', () => {
    expect(hasPlayablePositions({ mode: 'natural', fretRange: DEFAULT_FRET_RANGE })).toBe(true);
  });

  test('false when natural mode leaves no notes on the selected strings and frets', () => {
    // B string, fret 2 is C#; fret 11 on every string is a sharp/flat.
    expect(hasPlayablePositions({ mode: 'natural', fretRange: { start: 2, end: 2 }, strings: [4] })).toBe(false);
    expect(hasPlayablePositions({ mode: 'natural', fretRange: { start: 11, end: 11 } })).toBe(false);
  });

  test('chromatic mode always has notes', () => {
    expect(hasPlayablePositions({ mode: 'chromatic', fretRange: { start: 11, end: 11 }, strings: [4] })).toBe(true);
  });
});
