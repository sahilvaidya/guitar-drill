// Ear training: melodic dictation. Hear a short stepwise phrase in a major key,
// then tap it back on the fretboard. Pure TS, no RN deps.

import { FretPosition } from './fretPosition';
import { pitchDisplayName } from './chordDetect';
import { scaleById, spellScale } from './musicTheory';

export type MelodyLength = 3 | 4 | 5;
export const MELODY_LENGTHS: MelodyLength[] = [3, 4, 5];

export interface EarMelodySettings {
  length: MelodyLength;
}

export const DEFAULT_EAR_MELODY_SETTINGS: EarMelodySettings = { length: 3 };

const MAJOR = [0, 2, 4, 5, 7, 9, 11];

/** Lowest / highest scale degree (relative to the tonic, 0 = tonic) a phrase may reach. */
export const MELODY_MIN_DEGREE = -3;
export const MELODY_MAX_DEGREE = 9;

/** Tonic range: C3 to B3, so every phrase sits in the guitar's middle register. */
export const MELODY_TONIC_MIN = 48;
export const MELODY_TONIC_MAX = 59;

/** Semitones above the tonic for a (possibly negative or > 6) major-scale degree. */
export function degreeSemitones(degree: number): number {
  const octave = Math.floor(degree / 7);
  const idx = ((degree % 7) + 7) % 7;
  return octave * 12 + MAJOR[idx];
}

export interface EarMelodyPrompt {
  tonicMidi: number;
  /** Scale degrees relative to the tonic; always starts on 0 and moves by steps. */
  degrees: number[];
}

export function melodyMidis(prompt: EarMelodyPrompt): number[] {
  return prompt.degrees.map(d => prompt.tonicMidi + degreeSemitones(d));
}

/** Key name as shown to the player, e.g. 'Eb major'. */
export function melodyKeyName(prompt: EarMelodyPrompt): string {
  return `${pitchDisplayName(prompt.tonicMidi % 12)} major`;
}

/** Each note spelled for the key, e.g. F# in D major. */
export function melodyNoteNames(prompt: EarMelodyPrompt): string[] {
  const spelled = spellScale(pitchDisplayName(prompt.tonicMidi % 12), scaleById('major'));
  return prompt.degrees.map(d => spelled[((d % 7) + 7) % 7]);
}

export function generateEarMelodyPrompt(
  settings: EarMelodySettings,
  rng: () => number = Math.random,
  previous?: EarMelodyPrompt,
): EarMelodyPrompt {
  const span = MELODY_TONIC_MAX - MELODY_TONIC_MIN + 1;
  for (let attempt = 0; attempt < 20; attempt++) {
    const tonicMidi = MELODY_TONIC_MIN + (Math.floor(rng() * span) % span);
    const degrees = [0];
    while (degrees.length < settings.length) {
      const last = degrees[degrees.length - 1];
      let step = rng() < 0.5 ? -1 : 1;
      if (last + step < MELODY_MIN_DEGREE || last + step > MELODY_MAX_DEGREE) step = -step;
      degrees.push(last + step);
    }
    const sameAsBefore = previous
      && previous.tonicMidi === tonicMidi
      && previous.degrees.join() === degrees.join();
    if (!sameAsBefore) return { tonicMidi, degrees };
  }
  // Fall back to a fixed rising phrase (rng that always repeats itself)
  return { tonicMidi: MELODY_TONIC_MIN, degrees: Array.from({ length: settings.length }, (_, i) => i) };
}

/** A tap is right when it sounds the expected note's pitch class (any octave, any string). */
export function isMelodyNoteCorrect(prompt: EarMelodyPrompt, index: number, tapped: FretPosition): boolean {
  const expected = melodyMidis(prompt)[index] % 12;
  return (tapped.string.openPitchClass + tapped.fret) % 12 === expected;
}
