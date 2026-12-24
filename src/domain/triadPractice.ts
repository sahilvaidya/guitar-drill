// Triad practice drill: given a root and a quality, find the triad's notes.
// Pure TS, no RN deps.

import { TRIAD_INTERVALS, TriadQuality, spellTriad } from './triad';
import { pitchDisplayName } from './chordDetect';

export type TriadPracticeSet = 'majorMinor' | 'all';

export const TRIAD_PRACTICE_SETS: Record<TriadPracticeSet, TriadQuality[]> = {
  majorMinor: ['major', 'minor'],
  all: ['major', 'minor', 'diminished', 'augmented'],
};

export const TRIAD_PRACTICE_SET_LABEL: Record<TriadPracticeSet, string> = {
  majorMinor: 'Major & minor',
  all: 'All four',
};

export interface TriadPrompt {
  rootPc: number;
  quality: TriadQuality;
}

export function triadPromptId(p: TriadPrompt): string {
  return `${p.rootPc}:${p.quality}`;
}

/** Pitch classes of the prompt's triad, root first. */
export function triadPitchClasses(p: TriadPrompt): number[] {
  return TRIAD_INTERVALS[p.quality].map(i => (p.rootPc + i) % 12);
}

/** The triad spelled for its root, e.g. F# A C#. */
export function triadPromptNotes(p: TriadPrompt): [string, string, string] {
  return spellTriad(pitchDisplayName(p.rootPc), p.quality);
}

/** Recently missed prompts boost their weight, the same way the Note Finder treats missed positions. */
export const TRIAD_MISS_BOOST = 4;
export const TRIAD_RECENT_MISSES = 20;

export function triadWeights(prompts: TriadPrompt[], recentMisses: string[]): number[] {
  const counts = new Map<string, number>();
  for (const id of recentMisses) counts.set(id, (counts.get(id) ?? 0) + 1);
  return prompts.map(p => 1 + TRIAD_MISS_BOOST * (counts.get(triadPromptId(p)) ?? 0));
}

/** Keeps the newest misses, at most TRIAD_RECENT_MISSES. */
export function addTriadMiss(recentMisses: string[], prompt: TriadPrompt): string[] {
  return [triadPromptId(prompt), ...recentMisses].slice(0, TRIAD_RECENT_MISSES);
}

export function allTriadPrompts(set: TriadPracticeSet): TriadPrompt[] {
  const out: TriadPrompt[] = [];
  for (const quality of TRIAD_PRACTICE_SETS[set]) {
    for (let rootPc = 0; rootPc < 12; rootPc++) out.push({ rootPc, quality });
  }
  return out;
}

/** Weighted pick that never repeats the previous prompt. */
export function generateTriadPrompt(
  set: TriadPracticeSet,
  recentMisses: string[],
  rng: () => number,
  previous?: TriadPrompt,
): TriadPrompt {
  const prompts = allTriadPrompts(set);
  const weights = triadWeights(prompts, recentMisses);
  if (previous) {
    const i = prompts.findIndex(p => triadPromptId(p) === triadPromptId(previous));
    if (i >= 0) weights[i] = 0;
  }
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < prompts.length; i++) {
    r -= weights[i];
    if (r < 0 && weights[i] > 0) return prompts[i];
  }
  return prompts.filter((_, i) => weights[i] > 0).pop()!;
}
