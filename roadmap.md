# Guitar Drill — Roadmap

## Product Direction

Guitar Drill is an iPhone app for memorizing guitar notes on a standard-tuned fretboard. The app has a complete offline note-finder drill: it shows a highlighted fretboard position, asks the user to choose the note name, gives immediate feedback, and advances automatically after a correct answer.

Future work should build on that working loop instead of treating the app like a greenfield scaffold. Keep each change small, testable, and useful on-device.

## Current Product

- Portrait-first iPhone app (Expo React Native, fully offline)
- Standard-tuned six-string fretboard, frets 0–12
- Natural-note practice by default; optional chromatic mode with combined accidentals (C#/Db)
- Practice tab: Note Identification (Training drill + Speed Game), Inverse Note Finder, and the Chord Detector tool, plus a Songs section (saved tab links + random song pick)
- Ear tab: Interval Training, Note Identification, Chord Identification and Melodic Dictation drills with on-device tone synthesis
- Study tab: Chord Shapes library, Triads reference, and CAGED system (pentatonics, scale positions, thirds/sixths)
- Note Finder drill screen with fretboard visualization, answer grid, and auto-advance
- Settings screen: mode toggle, fret range steppers, string selection, recent misses list
- Session and lifetime stats persisted locally
- No backend, sync, login, or network dependency

## Stack

See `CLAUDE.md` for the full stack, architecture, and key commands.

## Iteration Principles

- Preserve offline-first behavior
- Prefer incremental improvements over broad rewrites
- Keep the note-finder loop fast: answer → feedback → retry → auto-advance
- Keep future drill modes isolated so note-finder stays stable
- Add or update tests with each behavior change
- Update this plan whenever the next implementation target changes

## Completed Capabilities

- Original SwiftUI iPhone app (removed from the repo after the Expo migration; see git history)
- Migrated to Expo SDK 56 / React Native / TypeScript
- Standard-tuned six-string fretboard renders frets 0–12 with one active prompt dot
- Natural-note quiz loop (A–G answers)
- Chromatic mode with sharp/flat alternation: each prompt randomly shows all-sharp (A#) or all-flat (Bb) spellings so the user learns both; `normalizeToCanonical()` maps display spellings back to canonical NoteName for evaluation and stats
- Wrong answers show feedback and keep the current prompt active for retry
- Correct answers auto-advance after 1.5s delay
- Session and lifetime stats: attempts, solved prompts, first-try correct, incorrect guesses, best streak
- Correct-answer timing: last solve time + running average of last 5, color-coded green/red
- Settings: mode toggle, persisted fret range, recent misses list
- String selection: Settings toggles which of the six strings are quizzed (persisted; at least one stays on); applies to Note Finder and Speed Game via optional `strings` in `QuizEngineConfig`
- Prompt generation respects active fret range and practice mode
- Fretboard: marker dots at frets 3, 5, 7, 9; nut rendered at left edge
- Unit tests: note mapping, quiz engine, stats persistence, adaptive engine, triad domain (56 tests)
- Adaptive practice algorithm: `missCountStrategy` weights missed positions 5× higher; `WeightingStrategy` interface makes the algorithm pluggable
- **Songs**: save tab links (Ultimate Guitar or anywhere) with title, artist, mastery level (Learning / Working on it / Solid / Mastered) and notes on parts to practice. "Practice a Random Song" on the Practice tab picks a saved song — weighted toward lower mastery and songs not practiced recently, never repeating the last pick — and opens its link externally. Domain `src/domain/song.ts`, persistence `src/services/songStore.ts`, store `src/store/useSongs.ts`, screens `app/songs.tsx` and `app/song-edit.tsx`
- Home screen scaffold with Note Finder entry and disabled placeholders for future modes
- Expo Router navigation: Home → Drill → Settings
- EAS Build pipeline with TestFlight distribution
- **Bottom tab navigation**: Practice tab (existing drills) + Study tab (new reference section)
- **Study section framework**: Study home with topic cards (Chord Shapes, Triads, CAGED, Scales & Keys theory page, and the fretboard Scales module); Triads screen has Reference and Practice segments
- **Triad domain** (`src/domain/triad.ts`): `TriadQuality` type, interval tables, formula/description/color lookup maps, `triadNotes()` pure function; all four qualities (major/minor/diminished/augmented) covered
- **Triad shapes** (`src/domain/triadShapes.ts`): all 3 closed-position voicings (root pos / 1st inv / 2nd inv) for all 4 qualities on strings G·B·e; `NoteRole` type with display labels; full musical verification via 96 unit tests (interval relationships + spot-checks for C major/minor/dim/aug)
- **TriadDiagramView** (`src/components/TriadDiagramView.tsx`): SVG chord diagram showing 3 strings × 4 fret spaces with role-labelled dots (R solid, others tinted); quality-color-coded; inversion label below
- Triads reference screen: "coming soon" placeholder replaced with horizontally-scrollable row of 3 `TriadDiagramView` instances per quality card; all 4 qualities fully diagrammed
- **Triads on all string sets**: `TRIAD_SHAPES` restructured in `src/domain/triadShapes.ts` to `Record<TriadStringSetId, Record<TriadQuality, TriadShape[]>>` covering all four adjacent 3-string sets (`strings123` e·B·G, `strings234` D·G·B, `strings345` A·D·G, `strings456` E·A·D); offsets derived via mod-12 pitch-class arithmetic against each set's open-string tuning (verified to exactly reproduce the original hand-checked e·B·G table, plus new unit tests per set). `strings345`/`strings456` share identical offsets since both string pairs are tuned a fourth apart. `TriadDiagramView` takes a `strings` prop instead of hardcoded e/B/G labels. Triads screen gained a horizontally-scrollable string-set picker above the quality cards (default e·B·G, unchanged)
- **Inverse Note Finder drill** (`app/inverse-drill.tsx`): note name shown as prompt; user taps a matching fret position; correct tap reveals all valid positions in green with 1.5s auto-advance; wrong tap flashes red and retries; chromatic mode alternates sharp/flat prompt spellings; separate stats (attempts, solved prompts, best streak) persisted in AsyncStorage; adaptive weighting boosts notes the user has missed; `FretboardView` extended with optional `onPositionTap` and `highlightedPositions` props; `getAllPositionsForNote` domain helper added to `fretPosition.ts`; `generateInversePrompt` service function in `quizEngine.ts`; 15 new unit tests
- **Chord Detector** (`app/chord-detector.tsx`): interactive tool on the Practice tab — tap fretboard positions (one note per string, open strings supported, tap again to mute) and the app names the chord live. Detection in `src/domain/chordDetect.ts` covers the essentials: major, minor, dim, sus2, sus4, dominant 7th, major 7th, minor 7th, dim7, plus shell voicings (omitted 5th) for 7th chords and slash naming (e.g. C/E, D/F#) when the lowest sounding note isn't the root. Ambiguous sets (sus2/sus4, symmetric dim7) resolve to the bass-rooted reading with alternates listed. Root notes highlighted orange, other tones blue, note names inside the dots (`FretboardView` gained an optional highlight `label`); conventional accidental spellings (C#, Eb, F#, Ab, Bb); 17 unit tests including real open-shape voicings
- **Speed Game** (`app/speed-game.tsx`): time-pressure Note Identification mode. Home's Note Finder card became a "Note Identification" submenu (`app/note-identification.tsx`) with Training (existing drill, unchanged) and Speed Game entries. 3 answer buttons (correct + 2 distractors from nearby fretboard positions / adjacent half-steps, `src/domain/speedGameDistractors.ts`); correct answers advance immediately, wrong taps add a 6s penalty; game over when the rolling 5-prompt average response time exceeds 5s (`src/domain/speedGame.ts`). Live stock chart of response times (`src/components/ResponseTimeChart.tsx`) with a red 5s danger line and line color shifting green → amber → red as the average climbs. Game state in `src/store/useSpeedGame.ts` (zustand, injectable clock/rng for tests); `speedGameBestScore` persisted via `statsStore.ts`; respects practice mode (natural/chromatic incl. sharp/flat alternation) and active fret range; 34 new unit tests (distractors, rolling average, game-over trigger, store flow, best-score persistence)
- **Chord Shapes library** (`app/(tabs)/study/chords.tsx`): a "Chord Shapes" topic card in the Study section with classic vertical chord charts (`src/components/ChordDiagramView.tsx`: nut/base-fret, X/O markers, barre bar, finger numbers, orange roots). Sections: open chords (C A G E D Am Em Dm), open 7th chords (G7 C7 D7 A7 E7 B7), suspended chords (Asus2/4, Dsus2/4, Esus4), barre chords with root on the 6th string (E-family: major, minor, 7, m7, plus the moveable 6th-root maj7 voicing), barre chords with root on the 5th string (A-family: major, minor, 7, m7, maj7), and power chords (6th- and 5th-string root). A root-note picker transposes all moveable shapes to any key, showing real fret positions and chord names. Shape data in `src/domain/chordShapes.ts`; every voicing (including all 12 transpositions of each moveable shape) is verified against the chord detector in unit tests
- **CAGED study section** (`app/(tabs)/study/caged.tsx`): four segments — Pentatonic boxes, full Scale positions, two-string 3rds, and two-string 6ths. Pentatonic and Scale segments show all five CAGED boxes up the neck with a Major/Minor toggle that relabels every dot's scale degree and root (same fingerings, relative-key framing: C major / A minor). Thirds harmonize one octave on each adjacent pair of the first four strings (e+B, B+G, G+D); sixths skip a string (e+G, B+D), with M/m interval quality labelled per pair. Domain data in `src/domain/cagedShapes.ts` (boxes as moveable fret offsets, degree labels derived from pitch classes, `buildDiatonicRun` generator); diagrams via `ScaleBoxDiagramView` (6-string box) and `IntervalRunView` (scrollable two-string run); musical correctness verified by unit tests

- **Study: Scales & Keys theory page** (`app/(tabs)/study/theory.tsx`) replaces the "coming soon" Intervals and Pentatonic cards (both dropped as redundant with CAGED's pentatonic/3rds/6ths). Three segments: Major / Minor (the ♭3 split, relative vs parallel keys, diatonic chord numerals), Circle of 5ths (tappable `CircleOfFifthsView` SVG with key signature and neighbours, sharp/flat order and how to read a signature), and Build Scales (root picker + recipes for major, natural/harmonic/melodic minor, dorian, mixolydian, pentatonics, blues showing W/H pattern, degree formula and spelled notes). Domain in `src/domain/musicTheory.ts` (letter-stepped spelling, formulas derived from semitones); tests in `__tests__/domain/musicTheory.test.ts` incl. signature counts checked against spelled scales

- **Ear Training section** (new "Ear" bottom tab): section home (`app/(tabs)/ear/index.tsx`) with topic cards mirroring the Study framework — Interval Training live; Note Identification, Chord Identification, and Melodic Dictation as coming-soon cards. **Interval Training drill** (`app/(tabs)/ear/intervals.tsx`): hear two notes, name the interval; wrong answers retry with replay, correct answers reveal the full interval name + a reference-song hint (e.g. P5 → Star Wars) and auto-advance after 1.5s. Direction setting (ascending / descending / harmonic / mixed) and three difficulty levels (beginner 5 / intermediate 9 / advanced 12 intervals), both persisted. Audio is fully offline: Karplus-Strong plucked-string synthesis in pure TS (`src/services/toneSynth.ts`) renders each prompt to a 16-bit WAV cached via `expo-file-system` and played with `expo-audio` (`src/services/earAudio.ts`, plays in iPhone silent mode). Domain logic in `src/domain/earInterval.ts` (interval tables, prompt generation within the guitar register E2–E5, no immediate interval repeats); session flow in `src/store/useEarTraining.ts`; lifetime stats + settings in `statsStore.ts`. 40 new unit tests (interval domain, WAV synthesis incl. periodicity check, store flow, persistence). Note: adds native modules — requires a new EAS build, not just an OTA update

- **Chord Numbers practice** (`app/chord-number-practice.tsx`): a Practice-tab generator for the Nashville number system. Each "New progression" picks a random key (major or minor, all 12 roots) and a random 2–5 chord progression expressed as scale-degree numbers 1–7 (always anchored to the tonic 1; no immediate repeats), showing only the key and the numbers so the player links each number to its chord and finds it on the neck. A Reveal toggle spells each number's diatonic chord and shows the full 1–7 set for the key (progression degrees highlighted). Domain logic in `src/domain/chordNumberPractice.ts`: diatonic triad qualities per degree for major (I ii iii IV V vi vii°) and natural minor (i ii° III iv v VI VII), plus a letter-stepped speller that keeps every key to single accidentals with conventional spellings (e.g. F# in G major, E# as vii° of F# major, Bb in F major) — verified by 40 unit tests (spelling per degree, no double accidentals / seven distinct letters across all 24 keys, progression length and range, injectable-rng generation). Pure TS with an injectable rng, no persistence (stateless drill). **Top-string triads reveal**: after revealing chords, a second button shows the G·B·e triad voicing for each chord in the progression. `src/domain/triadNeighbors.ts` holds a static relative mapping (`NEAREST_TRIAD_SHAPES[keyQuality][tonicInversion][degree]` → quality, inversion, fret delta from the tonic shape) so each chord uses the voicing nearest the tonic shape; `placeDiatonicTriads` turns it into real frets for a key. The user picks the tonic's inversion; diagrams (`TriadDiagramView` gained an optional `baseFret` label) show role dots and the starting fret. 8 unit tests re-derive every entry from pitch-class arithmetic

- **Note Identification drill** (`app/(tabs)/ear/notes.tsx`): hear a single synthesized plucked note and name it. Pitch range C3–C5 (MIDI 48–72). Note set setting: Natural (A–G, default) or Chromatic (all 12); answer grid always shows every note in the active set. Auto-plays each new prompt; Replay button available until solved. On a correct answer the note plays again immediately (confirmation replay), feedback shows "✓ Correct — {note}{octave}" (e.g. "C4"), then auto-advances after 1.5s. Wrong answers show "✗ Incorrect — listen again" and allow retry with the Replay button still active. No immediate pitch-class repeat between consecutive prompts. Domain logic in `src/domain/earNote.ts`; session flow in `src/store/useEarNoteId.ts`; lifetime stats + settings persisted in `statsStore.ts` under separate keys. Single-note WAV renderer (`renderNoteWav`) added to `toneSynth.ts`; `playNotePrompt` added to `earAudio.ts`. Unit tests cover domain (pitch class constraints, no-repeat, noteOctaveLabel spot checks), WAV synthesis, store flow, and persistence.

- **Saved Shapes (favorites)**: a ☆ button on every Chord Shapes chart, Triad shape, and CAGED pentatonic/scale box saves a self-contained snapshot of that diagram (`src/domain/savedDiagram.ts`: `DiagramSnapshot` union for chord / triad / scaleBox, stable `diagramKey`, titles, defensive `parseDiagram`). Persisted under `savedShapes` in AsyncStorage (`src/services/libraryStore.ts`), state in `src/store/useSavedShapes.ts` (single shared load so a toggle never overwrites unloaded saves), star in `src/components/SaveShapeButton.tsx`, any snapshot redrawn by `src/components/DiagramSnapshotView.tsx`. Study tab gained a "My Library" section with the Saved Shapes screen (`app/(tabs)/study/saved.tsx`), grouped Chords / Triads / Scale boxes

- **My Library** (`app/(tabs)/study/library.tsx`, `app/(tabs)/study/library-edit.tsx`): user-written entries with a type (chord / scale / note), label, free-text notes, and an optional diagram copied from Saved Shapes (picked in the editor, or via "Save to My Library with notes" on a Saved Shapes card, which pre-fills type and label). List has search (every word must match label, notes or diagram name) and type filter chips with counts; newest edit first. Domain `src/domain/libraryEntry.ts` (clean/validate, `entryInputForDiagram`, `filterLibrary`, defensive parse), persistence under `libraryEntries` in `src/services/libraryStore.ts`, store `src/store/useLibrary.ts`. Study's "My Library" section now holds both My Library and Saved Shapes. Goal 3 (add new info in one place) is complete

- **Scales module** (`app/(tabs)/study/scales.tsx`, Study › Theory › Scales): root picker (12 tonics, spelled) and scale picker (major, natural minor, major/minor pentatonic, blues). *Reference* highlights every scale tone on frets 0–12 with the root orange and a Degrees / Notes label toggle (notes spelled for the key, e.g. E♭ in C minor). *Drill* highlights one scale tone inside the Settings fret range and asks for its degree from the scale's own formula (e.g. 1 ♭3 4 5 ♭7); miss → retry, hit → reveal degree + note and auto-advance after 1.5s; session stats (solved, first try, streak); no immediate position repeats; friendly message when the range holds no scale tones. Domain `src/domain/fretboardScale.ts` (`scaleTones`, `scaleDegreeIndexAt`, `generateScaleDegreePrompt`, reusing `musicTheory.ts` scale definitions and spelling), store `src/store/useScaleDegreeDrill.ts`

- **CAGED chord-tone overlays**: a "Highlight chord tones" switch on the CAGED Pentatonic and Scale segments. Each box's root, 3rd (♭3 in minor) and 5th stay coloured while the other scale tones fade, and a full-neck map (frets 0–12, `FretboardView` with the new `compactDots` prop so neighbouring-fret notes don't overlap) shows the tonic chord tones across the five connected shapes. Domain `chordToneRole` + `neckChordToneMap` in `src/domain/cagedShapes.ts`; `ScaleBoxDiagramView` gained a `chordTones` prop; tests check every box holds a complete tonic triad

- **Fretboard Intervals drill** (`app/intervals.tsx`, Practice tab): *Name it* — an orange root and a blue target (same or higher string, at most `MAX_SPAN` = 4 frets apart, both inside the Settings fret range) and an answer grid of interval names; *Find it* — root plus a spelled-out interval name, tap any position sounding exactly that interval above (octave-exact via MIDI pitch); wrong taps flash red, a hit reveals every correct position in green; 1.5s auto-advance. Interval sets: major-scale (M2 M3 P4 P5 M6 M7 P8) or all 12; no immediate interval repeats. Domain `src/domain/interval.ts` (reuses `earInterval.ts` names/sizes; `midiAt`, `intervalBetween`, `positionsForInterval`, `generateFretIntervalPrompt`), store `src/store/useFretIntervalDrill.ts`, lifetime stats + settings in `statsStore.ts` (`fretIntervalStats` resets with the other stats). Practice tab is now scrollable

- **Triads root-note picker**: a row of 12 root chips above the string-set picker on the Triads screen (default C). Every shape diagram moves to its real position (`baseFretForShape` / `triadFrets` in `src/domain/triadShapes.ts`, with `TRIAD_STRING_INDEXES`; "open pos." or "from fret N" under each diagram), the "Example (X):" pills show the triad spelled for the key (`spellTriad` in `triad.ts`, via the new `spellNotes` in `musicTheory.ts`, e.g. C# E# G#), and starring a shape saves it in that key. Tests verify every set × quality × inversion × root sounds the right triad with the root on the expected string

- **Chord Identification** (`app/(tabs)/ear/chords.tsx`, Ear tab card): hear a chord, name its quality. Levels: major/minor → + dim, aug, sus2, sus4 → + dom7, maj7, min7. Voicing: close position from a root in A2–A3, triads with the root doubled an octave up; playback strummed (35ms low-to-high stagger) or arpeggiated (320ms steps, notes ring together), both persisted with the level. Wrong answers retry with Replay; correct answers show a "what to listen for" hint and auto-advance after 1.5s; no immediate quality repeats. Domain `src/domain/earChord.ts`; synthesis `mixPlucks` / `renderChordTone` / `renderChordWav` in `toneSynth.ts`; playback `playChordPrompt` in `earAudio.ts` (cached WAV per root/quality/style); store `src/store/useEarChordId.ts`; stats (`earChordStats`, reset with the others) and settings in `statsStore.ts`. Uses only existing native modules, so it ships over the air

- **Melodic Dictation** (`app/(tabs)/ear/melody.tsx`, Ear tab card): hear a 3/4/5-note phrase (persisted setting) in a stated major key, tap it back on a full `FretboardView`. Phrases start on the tonic (C3–B3), move only by scale step, stay within degrees −3…9; no immediate exact repeat. Grading is per note by pitch class (any octave or string); a right note turns green with its number and the progress row shows its spelled name, a wrong tap flashes red and keeps the same note; a finished phrase is spelled out, replayed, and auto-advances after 2.5s. Domain `src/domain/earMelody.ts`; synthesis `renderMelodyTone` (0.5s steps) in `toneSynth.ts`; playback `playMelody` in `earAudio.ts`; store `src/store/useEarMelody.ts`; stats (`earMelodyStats`: taps, phrases, clean phrases, best streak; reset with the others) and settings in `statsStore.ts`

- **Interval Training enhancements**: adaptive weighting — first answers are tallied per interval (`earIntervalAccuracy`, reset with the other stats) and `generateEarIntervalPrompt` takes the tally, weighting each interval `1 + 4 × misses / (prompts + 1)` (`intervalWeight`, `tallyFirstAnswer`, `weakestInterval` in `earInterval.ts`); an "Accuracy by interval" card with a bar per interval in the current level and the weakest one named; and a persisted "Show answers on the fretboard" switch (`showOnFretboard` in `EarTrainingSettings`, old saved settings default to off) that draws the heard pair as a compact two-string shape after a correct answer (`shapeForPitches` in `interval.ts`, tested for every interval from E2 to E4). Goal 4 (ear training expansion) is complete

- **Triad practice drill** (Triads › Practice, `src/components/TriadPracticeView.tsx`): names a triad (root + quality, colour-coded, with its formula) and you tap its three notes in any order on a 12-button chromatic grid (accidentals show both spellings, C♯/D♭); found notes fill three slots, a wrong note flashes red and keeps the prompt; a solve shows the triad spelled for its key and auto-advances after 1.5s. Sets: major & minor (24) or all four qualities (48), persisted. Adaptive weighting mirrors the Note Finder: each recent miss (last 20, one per prompt) adds 4 to a triad's base weight of 1; never the same triad twice in a row. Domain `src/domain/triadPractice.ts`, store `src/store/useTriadPractice.ts`, stats/misses/set in `statsStore.ts` (stats and misses reset with the others)

## Quality Bar

- App launches with no network connection
- Note-finder behavior is unchanged by additions to other screens or modes
- Prompt generation respects selected note set and active fret range
- Persisted stats and settings survive app relaunch
- UI is usable on phone-sized portrait screens
- Unit tests cover domain, prompt, stats, and persistence behavior

## Near-Term Roadmap

### Goal 1 — Practice / remember what you know

- **Spaced repetition / review sessions** — a "Review" entry point (on the Home or Practice tab) that surfaces items due today based on a lightweight SRS schedule (e.g. SM-2 variant). Each item is a fret position, chord shape, or scale pattern. Review history stored in AsyncStorage alongside existing stats. Complements the existing adaptive engine (which weights by miss frequency) with a time-based forgetting curve.

### Goal 5 — Practice log and recommendations

- **Practice log** — a user-entered record of what was practiced (not auto-recorded). Each entry: date, duration (minutes), a category (e.g. fretboard notes, ear training, chords, scales, songs, technique, theory), an optional link to a saved song, and free-text notes. Quick-add from the Practice tab; songs picked via "Practice a Random Song" could offer a one-tap "log it" prompt. Persisted in AsyncStorage; new pure domain file `src/domain/practiceLog.ts` plus a store and screen.
- **Aggregations** — weekly/monthly totals by category, streak of practice days, and time-per-song, all computed from the log in pure functions with unit tests.
- **Recommendations** — surface what deserves more time based on the log and existing data: categories with little recent time, songs at low mastery that haven't been practiced lately, and drill areas with weak accuracy. Rule-based first (simple thresholds over the aggregations); no network or ML.

## Later Roadmap

### Bonus

- **Scale degree drills** — given a highlighted scale pattern on the fretboard, the user identifies the scale degree of a highlighted note (e.g. "what degree is this in G major?"). Bridges music theory vocabulary to physical fretboard positions.

- **Chord progression trainer** — show a progression (e.g. ii–V–I in G) and let the user practice finding the chord voicings up the neck in sequence. Teaches functional harmony and common movement patterns.

- **Chord naming quiz** — show a chord shape on the fretboard, ask the user to name it (the reverse of the Chord Detector tool; detection logic in `src/domain/chordDetect.ts` can generate and validate prompts).
- Chord builder mode: give a chord name, ask the user to place the notes

## Next Agent Task

Build **Spaced repetition review** (Goal 1): a Review entry on the Practice tab that surfaces items due today on an SM-2-style schedule (fret positions, chord shapes, triads), with review history in AsyncStorage. Add tests, then update this file and `README.md`.
