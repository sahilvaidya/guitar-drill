# Guitar Drill

A fretboard trainer for guitar players, built for iPhone. Fully offline — no
account, no network, no backend. Drill note names until they're automatic,
then use the study references to connect them into chords and scales.

Built with Expo / React Native / TypeScript. See [`roadmap.md`](roadmap.md)
for product direction and what's coming next — this feature list is updated
as roadmap items are completed.

## Features

### Practice

- **Review (spaced repetition)**: a daily review of what you're learning,
  scheduled with an SM-2 style algorithm so each item comes back just
  before you'd forget it — 1 day, then 6, then longer as you keep getting
  it right; a miss brings it back tomorrow (and once more at the end of the
  session). Notes you miss in Note Finder, triads you miss in Triads
  practice and chord charts you star in Study join the deck by themselves;
  a new deck starts with the natural notes on the two bass strings. The
  Practice tab shows how many are due today.
- **Note Identification — Training**: a fretboard position is highlighted;
  name the note. Immediate feedback, retry on a miss, auto-advance on a hit.
  An adaptive engine weights recently-missed positions 5× so your weak spots
  come up more often.
- **Note Identification — Speed Game**: the same drill under time pressure.
  Three answer choices, wrong taps cost 6 seconds, and when your rolling
  5-prompt average response time crosses 5 seconds it's game over. A live
  stock-style chart tracks your times against the red line; best score is
  saved.
- **Inverse Note Finder**: the reverse drill — given a note name, tap a fret
  position that plays it.
- **Chord Detector**: an interactive tool — tap out any shape on the
  fretboard (one note per string, open strings included) and it names the
  chord live. Recognizes major, minor, dim, dim7, 7, maj7, m7, sus2 and sus4,
  including shell voicings (omitted 5th) and slash chords (C/E, D/F#) when
  the bass isn't the root.
- **Fretboard Intervals**: two ways to learn interval shapes on the neck.
  *Name it* shows an orange root and a blue note within a four-fret stretch
  and asks for the interval (M3, P5, m7 …). *Find it* shows a root and an
  interval name; tap any fret that sounds that interval above the root, and
  every correct spot lights up. Choose the major-scale intervals or all 12;
  uses your Settings fret range.
- **Scale Degrees**: one of the five CAGED scale positions is drawn in a
  random key, roots in orange, with one note picked out in purple; name its
  degree (1–7, or 1 2 ♭3 4 5 ♭6 ♭7 in minor keys). Bridges theory words
  to places on the neck.
- **Name That Chord**: a chord chart appears (roots in orange) and you
  pick its name from four, which mixes in the same root with other
  qualities so you learn to read the shape. Start with the open chords,
  then add every barre and power chord shape in all 12 keys. Star a chart
  after answering to keep it in Saved Shapes.
- **Chord Builder**: the reverse of Name That Chord — you get a chord name
  and its formula (say, Bm7: 1 · ♭3 · 5 · ♭7) and tap out any voicing on
  the fretboard. The Chord Detector checks it, accepts inversions and 7ths
  without the 5th, and tells you what you actually built if it's wrong.
  "Show me a shape" offers a chart from the library when there is one.
- **Progression Trainer**: get a common progression in a random key —
  I–IV–V, ii–V–I, I–V–vi–IV, I–vi–IV–V, vi–IV–I–V, or minor-key loops like
  i–VI–III–VII — and play it chord by chord: tap a voicing on the neck
  (one note per string) and Check. Your last chord stays in grey so you can
  look for a nearby shape; stuck, and it shows the chord names and a
  top-string triad to try.
- **Chord Numbers**: get a random key (major or minor) and a short numbered
  progression — 2 to 5 chords drawn from the scale degrees 1–7, always
  anchored to the root (1) — then find each chord on the neck. Reveal the
  actual chord spellings (correct for the key, e.g. F# in G major, Bb in F
  major) to check yourself, or view the whole diatonic set at once. A second
  reveal shows top-string (G·B·e) triads for each chord in the progression:
  pick which inversion of the 1 chord you're starting on and every other
  chord shows the closest triad shape (and fret) to it.

- **Songs**: keep a list of songs you want to play, each with a link to its
  tab (Ultimate Guitar, Songsterr, anything), a mastery level and notes on
  which parts still need work. "Practice a Random Song" picks one for you —
  weighted toward songs you know least and haven't played lately — and opens
  the tab in its own app or browser. Nothing is downloaded or scraped; the
  app just stores the links.

- **Practice Log**: write down what you practiced — the day, how many
  minutes, a category (fretboard notes, ear training, chords, scales,
  songs, technique, theory), an optional saved song and notes. Quick-add
  from the Practice tab; after "Practice a Random Song" a one-tap "Log it"
  prompt fills in the song for you. Sessions are listed day by day with
  daily totals. Above the list: your current and best streak of
  practice days, this week's or this month's minutes by category, the last
  eight weeks at a glance, and time per song. A "Worth your time" card suggests
  what to do next from simple rules: review items due today, weak spots
  in Note Finder or Interval Training, a song you're still learning but
  haven't played in a week, and categories you haven't touched in two
  weeks. Tap one to jump straight there.

### Ear Training

- **Interval Training**: hear two plucked notes and name the interval — from
  minor 2nd to octave. Ascending, descending, harmonic, or mixed playback;
  three difficulty levels (5, 9, or all 12 intervals); replay anytime. Each
  correct answer shows a classic reference melody (Star Wars for a perfect
  5th, Here Comes the Bride for a perfect 4th, …). Tones are synthesized
  on-device with a Karplus-Strong plucked-string model, so it works fully
  offline with no bundled samples. The drill adapts: intervals you miss
  come up more often, an "Accuracy by interval" chart shows first-try
  accuracy for each one, and an optional switch shows every answer as a
  shape on the fretboard so you connect the sound to the neck.
- **Note Identification**: hear a single plucked note and name it — A through
  G in natural mode, or all 12 pitch classes in chromatic mode. Range is C3
  to C5 (the guitar's middle register). Each correct answer plays the note
  again for confirmation before auto-advancing. Replay anytime before
  answering.
- **Chord Identification**: hear a chord and name its quality. Start with
  major vs minor, add diminished, augmented, sus2 and sus4, then dominant 7,
  major 7 and minor 7. Play it strummed (low string first, like a guitar)
  or arpeggiated, replay anytime, and get a one-line "what to listen for"
  hint after each correct answer.
- **Melodic Dictation**: hear a short phrase (3, 4 or 5 notes) in a stated
  major key and tap it back on the fretboard. Phrases start on the root and
  move by step through the scale; any octave counts. Each right note turns
  green and numbered, a wrong one flashes red so you can listen again, and
  the finished phrase is spelled out and played once more.

### Study

- **Saved Shapes**: tap the ☆ on any chord chart, triad shape, or CAGED box
  to save it. Study › My Library › Saved Shapes keeps them in one list,
  grouped by kind and drawn the same way, for quick review. Tap the star
  again to remove one.
- **My Library**: one place for things you learn anywhere — a voicing from
  a lesson, a scale pattern from a video, or a free-text note. Each entry
  has a type (chord, scale, or note), your own label, notes, and optionally
  a diagram attached from Saved Shapes ("Save to My Library with notes").
  Search and filter by type.
- **Chord Shapes library**: classic chord charts for the open-position
  staples, open 7th chords, sus chords, E-family and A-family barre shapes
  (major, minor, 7, m7, maj7), and power chords. A root-note picker
  transposes every moveable shape to any key with real fret numbers.
- **Triads**: theory and all closed-position voicings (root position, 1st
  and 2nd inversion) for major, minor, diminished, and augmented triads,
  browsable across all four adjacent 3-string sets (e·B·G, B·G·D, A·D·G,
  E·A·D). Pick any root note and every shape moves to its real place on
  the neck, with the starting fret shown and the notes spelled for the key.
  The Practice tab quizzes you: it names a triad (say, D minor) and you
  tap its three notes in any order. Choose major and minor only or all four
  qualities; triads you miss come back more often.
- **CAGED System**: the five pentatonic boxes and five full scale positions
  up the neck, with a Major/Minor toggle that relabels every scale degree
  for the relative key — plus harmonized two-string thirds and sixths runs.
  A "Highlight chord tones" switch colours the tonic chord's root, 3rd and
  5th in every box (other scale notes fade back) and adds a full-neck map
  showing how the five chord shapes join up.
- **Scales**: pick a root and a scale (major, natural minor, major or
  minor pentatonic, blues) and see every note of it from the nut to the
  12th fret, labelled by degree or by note name, roots in orange. The Drill
  tab highlights one note of the scale inside your Settings fret range and
  asks which degree it is; miss and retry, hit and it moves on.
- **Scales & Keys**: music theory reference in three parts — the major vs
  minor split (relative vs parallel keys, diatonic chords), an interactive
  circle of fifths (tap a key for its signature and neighbours, plus how to
  read sharps/flats), and how to build major, minor, harmonic/melodic minor,
  dorian, mixolydian, pentatonic and blues scales in any of 12 roots from
  their whole/half-step recipes.

### Settings & Stats

- Natural-notes or full chromatic mode (prompts alternate sharp/flat
  spellings so you learn both)
- Configurable fret range (0–12) respected by every drill
- Choose which strings are tested (Settings → Strings) in Note Finder and the Speed Game
- Session and lifetime stats, response timing, recent misses — all persisted
  locally on device
- Reset all stats from Settings (settings like mode and fret range are kept)

## Privacy

Guitar Drill collects no data. There is no account, analytics, or network
access; stats and settings live only on your device. See
[`docs/privacy-policy.md`](docs/privacy-policy.md).

## Development

```bash
npm install
npx expo start                                  # dev server (press i for iOS Simulator)
npm test                                        # run unit tests
npx tsc --noEmit                                # typecheck (also run in CI)
eas build --platform ios --profile production   # cloud build
eas update --branch production --message "..."  # OTA update (JS-only changes)
```

The codebase keeps music theory as pure TypeScript in `src/domain/` (no
React Native imports), services and stores on top, and screens in `app/`
via Expo Router. Every chord voicing and scale shape in the study sections
is verified by unit tests against the domain logic.

## License

See [LICENSE](LICENSE).
