// Playback for synthesized ear-training audio. Renders each prompt to a WAV
// in the cache directory (offline, no bundled assets) and plays it with
// expo-audio. Kept separate from toneSynth.ts so synthesis stays pure and
// unit-testable without native modules.

import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { EarIntervalPrompt } from '@/domain/earInterval';
import { EarChordPrompt } from '@/domain/earChord';
import {
  encodeWavPcm16, keepAliveTone, renderChordWav, renderIntervalWav, renderMelodyWav, renderNoteWav,
} from './toneSynth';

let player: AudioPlayer | null = null;
let keepAlivePlayer: AudioPlayer | null = null;
let audioModeReady = false;

// Bump when the rendered audio format changes so stale cached WAVs are bypassed.
const SYNTH_VERSION = 3;

function promptFileName(prompt: EarIntervalPrompt): string {
  return `ear-v${SYNTH_VERSION}-${prompt.rootMidi}-${prompt.interval}-${prompt.direction}.wav`;
}

// Returns a readable cached WAV, (re)rendering when the file is missing or was
// left empty/truncated (e.g. the app was killed mid-write, or the OS purged it).
function ensureWavFile(name: string, render: () => Uint8Array): File {
  const file = new File(Paths.cache, name);
  if (file.exists && file.size > 0) return file;
  if (file.exists) file.delete();
  file.create();
  file.write(render());
  return file;
}

function ensureCachedWav(prompt: EarIntervalPrompt): File {
  return ensureWavFile(promptFileName(prompt), () => renderIntervalWav(prompt));
}

async function ensureAudioMode(): Promise<void> {
  if (audioModeReady) return;
  // Drill audio should sound even with the iPhone ring/silent switch on silent.
  await setAudioModeAsync({ playsInSilentMode: true });
  audioModeReady = true;
}

/**
 * Loops a sub-audible tone while the drill screen is open. Speaker and
 * Bluetooth output stages power down on digital silence (zero-volume or
 * silent buffers don't hold them awake) and clip the attack of the next
 * sound while waking back up; an inaudible non-silent signal keeps them
 * rendering so prompt playback always starts intact.
 */
export async function startAudioKeepAlive(): Promise<void> {
  if (keepAlivePlayer) return;
  await ensureAudioMode();
  const file = ensureWavFile(
    `ear-v${SYNTH_VERSION}-keepalive.wav`,
    () => encodeWavPcm16(keepAliveTone()),
  );
  keepAlivePlayer = createAudioPlayer({ uri: file.uri });
  keepAlivePlayer.loop = true;
  keepAlivePlayer.play();
}

export async function playIntervalPrompt(prompt: EarIntervalPrompt): Promise<void> {
  await ensureAudioMode();
  const file = ensureCachedWav(prompt);

  // Recreate the player per play: pausing the old one first prevents replays
  // from layering, and a fresh player always starts at sample zero (seekTo on
  // iOS is tolerance-based and not guaranteed to land exactly at the start).
  player?.pause();
  player?.remove();
  player = createAudioPlayer({ uri: file.uri });
  player.play();
}

export async function playNotePrompt(midi: number): Promise<void> {
  await ensureAudioMode();
  const file = ensureWavFile(`ear-note-v${SYNTH_VERSION}-${midi}.wav`, () => renderNoteWav(midi));

  player?.pause();
  player?.remove();
  player = createAudioPlayer({ uri: file.uri });
  player.play();
}

export async function playChordPrompt(prompt: EarChordPrompt): Promise<void> {
  await ensureAudioMode();
  const file = ensureWavFile(
    `ear-chord-v${SYNTH_VERSION}-${prompt.rootMidi}-${prompt.quality}-${prompt.style}.wav`,
    () => renderChordWav(prompt),
  );

  player?.pause();
  player?.remove();
  player = createAudioPlayer({ uri: file.uri });
  player.play();
}

export async function playMelody(midis: number[]): Promise<void> {
  await ensureAudioMode();
  const file = ensureWavFile(`ear-melody-v${SYNTH_VERSION}-${midis.join('_')}.wav`, () => renderMelodyWav(midis));

  player?.pause();
  player?.remove();
  player = createAudioPlayer({ uri: file.uri });
  player.play();
}

export function stopIntervalAudio(): void {
  player?.pause();
  player?.remove();
  player = null;
  keepAlivePlayer?.pause();
  keepAlivePlayer?.remove();
  keepAlivePlayer = null;
}
