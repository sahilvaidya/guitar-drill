const storage: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(storage[key] ?? null)),
  setItem: jest.fn((key: string, value: string) => { storage[key] = value; return Promise.resolve(); }),
}));

import { useScaleDegreeDrill } from '@/store/useScaleDegreeDrill';
import { degreeChoices } from '@/domain/fretboardScale';

beforeEach(() => {
  Object.keys(storage).forEach(k => delete storage[k]);
  useScaleDegreeDrill.setState({ rng: () => 0.5, prompt: null, feedback: null });
});

describe('useScaleDegreeDrill', () => {
  it('starts with a prompt from the chosen key', async () => {
    await useScaleDegreeDrill.getState().initialize('A', 'naturalMinor');
    const { prompt, root, scaleId } = useScaleDegreeDrill.getState();
    expect(root).toBe('A');
    expect(scaleId).toBe('naturalMinor');
    expect(degreeChoices('naturalMinor')).toContain(prompt!.tone.degree);
  });

  it('keeps the prompt on a miss and counts first-try solves', async () => {
    await useScaleDegreeDrill.getState().initialize('C', 'major');
    const correct = useScaleDegreeDrill.getState().prompt!.tone.degree;
    const wrong = degreeChoices('major').find(d => d !== correct)!;
    useScaleDegreeDrill.getState().submit(wrong);
    expect(useScaleDegreeDrill.getState().feedback).toEqual({ answer: wrong, isCorrect: false });
    useScaleDegreeDrill.getState().submit(correct);
    expect(useScaleDegreeDrill.getState().stats).toMatchObject({ solved: 1, firstTry: 0, attempts: 2, streak: 0 });

    useScaleDegreeDrill.getState().nextPrompt();
    const next = useScaleDegreeDrill.getState().prompt!.tone.degree;
    useScaleDegreeDrill.getState().submit(next);
    expect(useScaleDegreeDrill.getState().stats).toMatchObject({ solved: 2, firstTry: 1, streak: 1, bestStreak: 1 });
  });

  it('ignores answers after a correct one until the next prompt', async () => {
    await useScaleDegreeDrill.getState().initialize('C', 'major');
    const correct = useScaleDegreeDrill.getState().prompt!.tone.degree;
    useScaleDegreeDrill.getState().submit(correct);
    useScaleDegreeDrill.getState().submit('x');
    expect(useScaleDegreeDrill.getState().stats.attempts).toBe(1);
  });

  it('uses the fret range from Settings', async () => {
    storage.fretRange = JSON.stringify({ start: 5, end: 7 });
    await useScaleDegreeDrill.getState().initialize('C', 'major');
    const fret = useScaleDegreeDrill.getState().prompt!.tone.pos.fret;
    expect(fret).toBeGreaterThanOrEqual(5);
    expect(fret).toBeLessThanOrEqual(7);
  });
});
