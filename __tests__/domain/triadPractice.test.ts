import {
  TRIAD_RECENT_MISSES, addTriadMiss, allTriadPrompts, generateTriadPrompt, triadPitchClasses,
  triadPromptId, triadPromptNotes, triadWeights, TriadPrompt,
} from '@/domain/triadPractice';

function lcg(seed: number) {
  let s = seed;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

describe('triad practice prompts', () => {
  it('lists 24 or 48 triads', () => {
    expect(allTriadPrompts('majorMinor')).toHaveLength(24);
    expect(allTriadPrompts('all')).toHaveLength(48);
  });

  it('knows each triad’s notes', () => {
    expect(triadPitchClasses({ rootPc: 2, quality: 'minor' })).toEqual([2, 5, 9]);   // D F A
    expect(triadPitchClasses({ rootPc: 11, quality: 'diminished' })).toEqual([11, 2, 5]); // B D F
    expect(triadPromptNotes({ rootPc: 6, quality: 'major' })).toEqual(['F#', 'A#', 'C#']);
    expect(triadPromptNotes({ rootPc: 3, quality: 'minor' })).toEqual(['Eb', 'Gb', 'Bb']);
  });

  it('weights recently missed triads higher and caps the miss list', () => {
    const prompts: TriadPrompt[] = [{ rootPc: 0, quality: 'major' }, { rootPc: 0, quality: 'minor' }];
    const misses = addTriadMiss(addTriadMiss([], prompts[1]), prompts[1]);
    expect(triadWeights(prompts, misses)).toEqual([1, 9]);
    let many: string[] = [];
    for (let i = 0; i < 30; i++) many = addTriadMiss(many, prompts[0]);
    expect(many).toHaveLength(TRIAD_RECENT_MISSES);
  });

  it('never repeats the last triad and favours missed ones', () => {
    const rng = lcg(4);
    const target: TriadPrompt = { rootPc: 9, quality: 'minor' };
    const misses = Array.from({ length: 5 }, () => triadPromptId(target));
    let prev: TriadPrompt | undefined;
    let hits = 0;
    for (let i = 0; i < 1000; i++) {
      const p = generateTriadPrompt('majorMinor', misses, rng, prev);
      if (prev) expect(triadPromptId(p)).not.toBe(triadPromptId(prev));
      if (triadPromptId(p) === triadPromptId(target)) hits++;
      prev = p;
    }
    // weight 21 of 44 when available: far above the 1-in-24 uniform rate
    expect(hits).toBeGreaterThan(200);
  });

  it('only picks qualities from the chosen set', () => {
    const rng = lcg(8);
    for (let i = 0; i < 100; i++) {
      expect(['major', 'minor']).toContain(generateTriadPrompt('majorMinor', [], rng).quality);
    }
  });
});
