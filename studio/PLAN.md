# 52songs studio: a music program with Claude in it

What the studio is to become, who builds what, and what everybody can rely on. Read this and `studio/README.md` before you build a part.
Each part is built in a session of its own, all at the same time; nobody waits for anybody. The **lead session** wrote the base, brings the
parts together, updates the page and talks to the person about the whole.

Contents: 1 what the person wants · 2 the base (what is there) · 3 the song format · 4 the parts (who builds what) · 5 rules · 6 handing over · 7 facts worth knowing · 8 the bar: ten times better · 9 the third round

## 1. What the person wants, in their words

> The idea of this is to have both AI, where I am able to ask it "oh I don't like this section" and it would change this section, or like "can you see why this isn't working" etc. Basically Claude but integrated with FL Studio.
>
> - **Creates Beats & Melodies**: You can program drum patterns and draw musical notes on a digital grid without needing to play a physical instrument.
> - **Records Live Audio**: Plug in a microphone, guitar, or keyboard to record vocals and live instruments directly into your song.
> - **Generates Sounds**: It includes dozens of built-in virtual synthesizers and instrument libraries (pianos, basses, strings, synths) so you can make music right away.
> - **Mixes & Polishes Tracks**: You can balance volume levels, add effects like reverb or auto-tune, and export your finished song as a high-quality MP3 or WAV file.
>
> Core features: **Channel Rack & Step Sequencer** (a grid-based rack where you load your sounds and click buttons to instantly build drum beats and rhythmic loops) · **Piano Roll** (a visual note editor where you draw and edit melodies, chords, and complex pitch slides with precision) · **Playlist** (a free-form timeline where you arrange your drum patterns, melodies, vocal recordings, and volume fades to build a full song from start to finish) · **Mixer** (a virtual mixing board where you route sounds through effect slots, adding EQ, compression, delay, and distortion, to make your track sound clean and radio-ready) · **Stem Separation** (an AI tool that takes any existing stereo audio file or song and splits it into separate tracks for vocals, drums, bass, and instruments so you can remix or sample them) · **Built-In Instruments & Effects** (loaded with tools like FLEX, a massive library of ready-to-use synths and instruments; Gross Beat, for turntable scratches, stutters, and time effects; and NewTone, for pitch-correcting vocals).

> The shared layer: **Project Brain**. It tracks the key, tempo, chords, sections, mixer routing and your habits. Every tool reads from it and writes back to it, which is what makes them work together.
>
> | Tool | Cursor equivalent | What it does |
> |---|---|---|
> | **Ghostwriter** | Tab autocomplete | Shows the next bars as ghost notes in the piano roll, and you accept or skip |
> | **Sound Finder** | Codebase search | "Find a darker 808 that fits this kick," from your own samples and presets |
> | **Arranger** | Multi-file agent | Turns an 8-bar loop into an intro, verse, hook and outro |
> | **Mix Doctor** | Bug finder | "Your 808 and kick clash at 55 Hz," with a fix you can preview |
> | **Take Diff** | Diffs and undo | Plays before and after for every AI change, so you can keep or revert each one |
>
> How they'd work together: You play a rough melody, and Ghostwriter finishes it in key. Sound Finder picks a bass that fits those notes. Arranger builds the song around both. Mix Doctor knows the hook should hit hardest, so it mixes for that. Take Diff lets you approve each step by ear.

> **Live Jam** is the most exciting version, and also the hardest to build. The feeling to aim for is "they heard me." (Their whole description is in part 4, Live Jam.)

> Split up each work into their own session, so that it doesn't have to wait on one to finish.

The person makes music, is not a programmer, and judges by ear and by how it feels to use. They know FL Studio. The tools have exactly the
names above. What the page says is short, plain and concrete ("Bass and kick clash at 55 Hz in bars 35-51"): it names bars and
instruments and never mentions code, JSON, operations, models or file names. "FL Studio" and its logo are not used as our identity.

The studio exists and is in use: timeline, piano roll, live sound, saving, versions, export of MP3, MIDI and Sonic Pi, two finished songs.
**Everything that works today goes on working**, for these songs and for what people have saved.

## 2. The base

```
  index.html style.css main.js app.js shell.js tools.js      the page, the places for tools
  playlist.js  roll.js  view.js                               the timeline, the piano roll, their canvas
  ------------------------------------------------------------------------------------------------------
  brain/  takes/  sounds/          what the other tools stand on (loaded first, in this order)
  chat/  ghost/  arrange/  doctor/  rack/  mixer/  record/  split/  tune/  jam/
  ------------------------------------------------------------------------------------------------------
  model.js  score.js  ops.js                                  the song; its notes as text; operations with plain names   (pure)
  compile.js  session.js  engine.js  player.js  render.js     sound
  ask.js  blobs.js  dsp.js                                    asking Claude; the person's own recordings; measuring
```

"Pure" modules have no DOM and no page state, run in Node, never change a project in place and share unchanged parts between versions
(`===` finds changes). Keep the thinking part of every tool pure and separate from its panel: that is what can be tested.

**A tool** is a folder `src/NAME/` with `index.js` (`export function install(app)`, may return a promise), `style.css` (`tools.js` loads it with the tool) and, if it
needs them, more modules. `tools.js` loads all of them; one that fails is reported and does not take the page with it. Put your
selectors under `.NAME` (the class of your panel). A file `src/NAME/needs.json` `{"defs": ["fx_echo", "rhodey"], "samples": ["bd_haus"]}` brings
synths, effects and samples into the build. `src/NAME/README.md` (not published) documents the tool for whoever changes it next.

**Places** (`app.shell`):
- `side({id, name, short, icon, order, help, open(host) -> {shown?(), hidden?()}})`: a panel at the right edge; `help`: one or two sentences for the help window, or a function `(touch) -> text`, because fingers have no keys (a tool without a panel: `app.shell.helps.set(name, text)`); its button on the rail comes by itself. `open` is
  called once, at the first showing. The host scrolls, is 320 to 400 px wide on a desktop, a sheet over the panels below 1100 px, and fills the place
  below the tabs on a phone. `show(id)`, `hide()`, `toggle(id)`; `app.state.tool` = the open one or null.
  Order, groups and short names of the tools at the edge: `RAIL` in `shell.js`; a tool that is not named there comes last, by `order`. The groups are Claude, Make, Bring in, Shape, Finish. On an upright phone a tool goes down by itself when it has changed the song, so that the person sees the blocks: put nothing into the tool that must be read right then; a text that is being written keeps it open. The icons are in `ui.js`. The first sentence of a panel says what it does; its one main button has the class `main`; `h3`, `.dim` and these two look the same everywhere (`style.css`).
- `desk({id, name, order, help, open(host) -> view})`: a panel in the place of the piano roll, with a tab ("Notes | Channel Rack | Mixer"). `view` is a
  `View` (canvas) or extends `Board` in `shell.js`: it needs `fit() ask() lettering() key(event) zoom() stop() home() host scroll zx drag`: `fit` after it was shown or resized, `ask` when the playhead moved or sound started or stopped, `key` returns true when it took the key. `go(id)`;
  `app.state.desk` = the panel below, `app.state.panel` = which one has the keyboard: 'song' or the desk's id. Orders: notes 10, rack 20, mixer 30.
- `app.whole({first, quiet})`: call it when your tool has begun, opened or replaced a song: nobody should stand before a grid or an empty page then. `app.upright()`: an upright phone. A tool with a text field: after a press in it single letters are no commands of the page; give your own keys to its elements, not to `app.keys`.
- `stage({name, open(host) -> {closed?()}})`: the whole window, for a while; returns a function that closes it.

**Hooks** (`app`):
- `app.adds.{block, notes, section, track, more, export}`: arrays of functions that return more entries `{label, run, off?, key?}` for a menu: of the selected blocks
  `(touch)`, of notes `(touch)`, of a section `(its number)`, of an instrument `(track id)`, the "more" menu `()`, the export menu `()`.
- `app.adds.find`: functions `()` that return more entries `[{id, label, words?, key?, hint?, icon?, run}]` for "Find anything" (key F). What is in a menu or is a panel is there already; `words` are what people call it elsewhere.
- `app.keys`: functions `(event) -> true` when taken; asked before the page's own keys, never while someone types. Letters that have a meaning already: P N L M S Q (the page), F and / (find anything), B (Take Diff: before and after), G (slides), H (Ghostwriter plays its idea), Tab and Esc while ghost notes are visible. With the keys of FL Studio switched on (`TABLE` in `keys.js`) more are taken. Tell the lead before you take another one.
- `app.views.song.layers`, `app.views.notes.layers`: `push({paint(g, view), front(g, view), beats(view), hit(p, view), press, click, dbl, down, menu, cursor})`: draw over the timeline or the
  piano roll and take the pointer where `hit` returns an object. `view.x(beat) y(row) beatAt(x) rowAt(y) ask()` give the coordinates (see `view.js`).
- `app.on(fn(what: Set))`: something in `app.state` or the project changed; `app.model.on(fn(change))`: `{kind: 'edit'|'undo'|'load'|..., label, prev, whole, quiet}`; `app.player.on(fn(what))`.
- `app.edit(label, project => project, {merge?, quiet?})` is one undo step; `quiet` when your tool says itself what it did. `app.project`, `app.index` (maps of tracks, patterns, clips), `app.readOnly`
  (the original is shown: changing is impossible), `app.say(text, {label, run})` (what came of a press, in the line below the song), `app.warn` (the same, for what is about to be lost), `app.partner.say` (everything else: part 10), `ui.js`: `icon menu under dialog say announce esc`.
- `app.tools`: a promise, resolved when all tools are installed. A tool that uses another one looks for it when it is needed (`app.takes?.propose(...)`), not while loading, and copes when it is not there.

**What the tools share** (these work now, in a simple form; their owners make them better behind the same calls):
- `app.brain`: `facts` (`src/brain/facts.js`, pure `facts(project)`): `{key, bpm, meter, bar, bars, seconds, sections: [{i, name, kind: intro|verse|pre|hook|bridge|break|outro|other, from, to, bars: [a, b], hook, energy, plays: [track ids]}], tracks: [{id, name, role, kind, part, low, high, perBar, poly, plays: [[bar, bar]], vol, pan, mute, solo, effects, duck, sound}], chords, drums: {track, kick, snare, hat, open} | null}`.
  `src/brain/harmony.js`, pure: `chordsOf(p)` -> `[{at, len, name, root, kind, pcs, bass, sure}]`, `chordAt(p, beat)`, `readChord('F#m7')`, `chordName`. `notes`, `note(text, {by, kind})`, `unnote(i)`; `learn(event, data)`, `habits()`, `taste(what)`, `on(fn)`, `heard` (a Map for measurements).
- `app.takes.propose({tool, title, about?, versions: [{title?, note?, project}]})`: **every change an AI tool makes goes through this**, never straight into the song. Returns the take or null (nothing would change).
- `app.sounds`: `ready` (promise), `library()` -> `[{id, name, kind, tags, voice, f?}]`, `get(id)`, `find(text, {limit, ...})` -> `[{sound, why}]`, `put(project, trackId | null, soundId, {row?, name?})` -> `[project, trackId]`.
- `ask.js`: `await claude()` -> null or `{limits}`; `ask(turns, {json?, tools?, onText?, signal?, tier?})`; throws `AskError` with words for the person and `gone` (hide the tool), `stopped` (say nothing). Only from a click.
- `blobs.js`: `blobs.put(bytes, about)` -> `'own:<id>'`, `get(src)`, `about(src)`, `list()`, `drop(src)`: recordings and files of the person, in this browser.
- `dsp.js`: `fft spectrum power peak db wav`. `render.js`: `renderSong(project)` -> `{left, right, rate}`; `renderParts(project, {from, to, tracks, tail, onProgress, signal})` -> `{rate, from, to, mix: [l, r], tracks: {id: [l, r]}}`: a stretch with every instrument apart, as it leaves its channel; 25 s of a full song take 4 to 5 s.
  In Firefox it rejects with `NotSupportedError`: render in real time there or say that this browser cannot do it.
- `ops.js`: `apply(project, [{op, ...}])` -> `{project, done: [{n, op, text}], failed: [{n, op, why}], spans: [{from, to}], clips, moved}`: what Claude, and any tool, can do to a song in plain words. There are
  `write words clear copy move transpose level fade mute groove tempo key repeat_section remove_section move_section rename_section insert_bars remove_bars pan eq duck compress remove_track sound add_track`.
  A tool brings its own with `register(name, fn(project, input, kit) -> {p, text, spans, moved?}, help)`; `help` is the line that Claude reads. Places are written as people do (`"35-38"`, `"Chorus 1"`, `"choruses"`, `"all"`), instruments by name.
- `score.js`: `toText(p, track, [[from, to]])`, `fromText`, `sounding(p, track, from, to)` (every note the timeline plays there). One line per bar; positions and lengths in counts (quarters in 4/4, eighths in 6/8 and 12/8; the first is 1); pitches as they sound:

```
35: 1 E4 1 (day), 2 G#4 .5 (one,), 2.5 F#4 .5 80%        position, pitch, length, level if not usual, sung syllable
36-38,41: 1 E3+B3+E4 .5, 1.5 E3+B3+E4 .5                  a chord; bars with the same notes share a line
35-36: Kick x--- x--- x--- x--- / Snare ---- X--- ---- X---      drums: one sign per step, X loud, x usual, o soft
37: Tick at 1X 2.1 3.32o                                   hits beside the grid
```

## 3. The song format: what is new

`studio/README.md` has the format. All of this is optional, so old songs stay as they are; `checked()` in `model.js` knows it and refuses a song in which a field it knows has a wrong value; one it does not know is kept, through saving, too. A new field of a single NOTE also has to go into `pack()` and `unpack()`, or saving loses it without a word.

```
track.kind    'notes' | 'drums' | 'audio'
track.pan     -1..1
track.strip   {hp?: Hz, lp?: Hz, low?: [Hz, dB], a?: [Hz, dB, Q], b?: [Hz, dB, Q], high?: [Hz, dB], comp?: [threshold dB, ratio, attack ms, release ms, make-up dB], drive?: 0..1}
track.duck    {by: track id, row?: number of the drum row, also?: [track ids], db, ms}   steps back at every hit of the other instrument; `also`: a drum that was made an instrument of its own
track.send    0..1                                                            how much of it goes into the room that all share (mix.room)
track.rack    [{i, fx, a: {arguments}, off?: 1}]                              effect slots, in their order; i: a number that stays with the slot
track.lines   {vol | pan | tone | knob: [[beat, value], ...]}                 curves over the song; vol as the setting itself, pan (balance) and tone (filter) 0..2 with 1 in the middle; every other knob by its key (`fx3.mix`, `eq.a.db`, `comp.0`, `send` ...: `knobOf` in src/mixer/knobs.js) as its place on the page, 0..1. Groups and mix, too
track.moves   {knob: {by, every, form?} | {knob: {by, of, row?, also?, ms}}}  a knob that swings with the beat or follows another sound; groups and mix, too
pattern.part  'verse' | 'pre' | 'hook2' | 'last' ... (src/arrange/spare.js)    a loop that lies nowhere on the timeline: the Arranger puts it where it belongs
track.sound, track.sounds {row: id}                                           which library sound it is
track.long    -1..1                                                           how much longer or shorter its sounds were made (Sound Finder); the times in the voices are changed already
voice.up, voice.long                                                          pitch in semitones and length (-1..1) of one drum, worked into its layers like voice.vol and pan (src/rack/steps.js)
voice.loop    1                                                               a loop in step with the song: `setSong` changes its speed with the tempo
samples[name] {dur, players, src?, zones?}    src: 'own:<id>' (blobs.js) or a file of the page ('sounds/kit1.wav'); zones: instruments recorded note by note
note.p        -1..1                                                           where a single note or hit stands, on top of the side of its sound (Channel Rack). Its exact place in time is `t`
note.br       1                                                               a sung line begins here
note.sp       1 | 2                                                           the note is there only because a syllable needed it: split off the one before, or added behind it
samples[name].of  {src, dur, notes ...} | {src, dur, at, up, loop: {...}}     made from another recording: a voice in tune (src/tune), a loop in the song's tempo and key (src/loop). `due`: not made yet
project.mix   {vol?, strip?, rack?, lines?, moves?, room?: {size, dark, pre}} the whole mix, before the song's own level; room: the shared reverb. A rack slot `studio_end` (Final limiter) is the very last thing, behind Sonic Pi's own output
project.times, clip.e   [{id, t, len, k, ...}]                                 time effects (tape stop, stutter ...) of the song and of one block (src/times.js)
project.week  two digits, or 'o' and 6 to 12 letters or digits: a song the person made (`emptySong()` in model.js)
project.feel  {by: 0..3, style, own?}   track.exact 1                            how human the band plays (src/players): added when played, never in the notes
project.brain {notes: [{i, text, by, kind, at}], chords?: {bar: name}, ...}   what the Brain keeps with the song
```

- Path of the sound: note → the loops' own effects (`track.fx`) → rack → channel (`studio_strip`: low cut, high cut, shelves, bells, drive, compressor, ducking, balance, level) → the song's master effects → `mix.rack` → `mix.strip` → level.
  An instrument without any setting keeps Sonic Pi's plain mixer, so finished songs sound exactly as they were made.
- A **recording** is a block like any other: a track of kind `audio`, a sample with `src`, a loop with one note as long as the sound. `addAudio(p, {src, dur, channels, name, t, track?})` in `model.js` makes it; it can be moved, cut and entered midway, and plays at its own speed whatever the tempo is.
- `addTrack(p, {name, role, kind, voices, rows?, fx?, sound?, scale, samples})` -> `[project, id]`, `removeTrack(p, id)`, `emptySong({title, bpm, key, bar, bars})`.
- **The studio's own synths and effects**: write `studio/data/defs/studio_NAME.py` with `build(U, SynthDefBuilder, ParameterRate)` that returns a SynthDef called `studio_NAME` (`U`: the unit generators of the Python library supriya; see `studio_strip.py`; what several share is in `studio/data/defs/parts/`), run `python3 tools/studio_defs.py [NAME]`, commit both files. In a project it is `studio_NAME`, as an effect `fx_studio_NAME` (`defOf` in `compile.js`).
  Units the engine has: AllpassC/N, Amplitude, B* filters (BPeakEQ, BLowShelf, ...), BufRd/BufWr, PlayBuf, RecordBuf, BufDelayC, CombC, Compander, Limiter, Normalizer, CrossoverDistortion, DelayC, DelTapRd/Wr, DetectSilence, FreeVerb, GVerb, FreqShift, Formant, GrainBuf, GrainIn, TGrains, Warp1, Hilbert, LocalIn/Out, LocalBuf, MdaPiano, MoogFF, RLPF/RHPF, Pitch, PitchShift, Pluck, PartConv, FFT/IFFT/PV_*, SendPeakRMS, SendReply, ScopeOut2, EnvGen, Phasor, Sweep, VOsc, Vibrato and the usual oscillators and noises.
- Sonic Pi's synths and effects are described in `studio/data/synthinfo.json` (`scale`: arguments in beats that become seconds; `d`: defaults). The npm package `supersonic-scsynth-synthdefs` 0.107.0 (MIT) also has the newer ones (`rhodey organ_tonewheel kalimba bass_foundation bass_highend sc808_* gabberkick fx_autotuner ...`): copy the `.scsyndef` files you need into `studio/data/defs/`; the build takes them from there.

## 4. The parts

Each is a session with its own branch `claude/studio-NAME`. **Own** = you decide about these files. Everything else belongs to someone: change it only where you must, small and additive, and name it in your report.
The lead owns `index.html main.js app.js shell.js tools.js style.css ui.js`, the build, `README.md`, `CLAUDE.md`, this file and the page itself.
What follows is the lead's design for each part. It is a starting point thought through once, not a cage: where you find something better for the person, do that.

### Project Brain (`brain`)
Own: `src/brain/`. The panel "Project Brain" shows everything the studio believes about the song and the person, and every line can be corrected or forgotten.
- **Facts**: key, tempo, chords, sections, instruments, mixer routing (who has which effects, who ducks for whom). Make `chordsOf` fast (week 1 takes 290 ms, aim at 30; work out again only what changed) and right in flat keys (Gb major now says Bmaj7 where Cbmaj7 is meant). Corrections by the person win (`setChord(bar, name | null)`, key and section kinds too) and every tool sees them.
- **Habits**, across songs: `learn(event, data)` is called by the tools (ghost notes kept or skipped and how dense they were, takes kept or taken back, what was edited after an AI change, sounds chosen, grids, tempos, keys, swing). `habits()` turns it into plain sentences with the evidence ("Keeps sparse ideas: 8 of 9, busy ones 1 of 7"), surest first, only when there is enough evidence; `taste(what)` gives tools numbers to use. Kept in the browser and in the page's database under `data/users/<id>/` (private to the person). Never guesses about the person beyond music.
- **Aims and wishes** ("the hook should hit hardest"): typed by the person or written by Claude, stay with the song.
- `checks(p, spans?)` (pure): what a listener would hear as a mistake, for all tools: a melody note a semitone against a held chord on a strong beat, two bass notes at once, notes out of the key that are not passing. Quiet on the two finished songs.
- `heard`: a cache of measurements by content (filled by Mix Doctor), so the Brain can say how loud the hook is against the verses.

### Claude (`chat`)
Own: `src/chat/`, `ops.js`, `score.js`, `ask.js`. The panel at the side where the person talks to Claude about the song: "I don't like this section", "why isn't this working?", "make the drums less busy in verse 2", and it happens.
- `digest.js` (pure): `overview(project, brain)`: the song in 40 to 90 short lines (key, tempo, sections with bars and energy, instruments, chords, mixer routing, notes, habits); `exactNotes(project, {focus, tracks, limit})`: every note as text, what the person is looking at first, and what was left out.
- `prompt.js`: standing instructions (role, how notes are written, the operations with `HELP`, style: short, plain, names bars and sections; honest that it cannot hear, but can measure and read notes; two clearly different versions when the wish leaves the direction open; causes first when asked why). First user turn = the standing part, then the conversation, last turn = the song now, what is selected, what happened to the last take, the person's words.
- Tools for Claude, in this order: `look` (notes and settings of a place), `listen` (measures a stretch with `renderParts`), `change {title, version?, ops}` (→ `app.takes.propose`), `find_sounds`, `remember` (→ `app.brain.note`).
- The panel: a chip that shows what "this" is (selected section, blocks or notes), suggestions for the first question, "Thinking…" with words about what is going on, Stop, speaking instead of typing (`dictation`), follow-up suggestions, the conversation kept per song. "Ask Claude about this" in the menus of sections, blocks and instruments. Where `claude()` is null the whole tool hides.
- Prove it with trials: a command line stand-in (`test/tools/ask.mjs`) that prints exactly what Claude would get and takes the answers, so that agents can play the model on both songs; judge the results by `checks`, by reading the notes, and by whether the wish was met. Improve prompt, tools and error messages from what goes wrong.

### Ghostwriter (`ghost`)
Own: `src/ghost/`. Tab autocomplete for music: while a loop is open the next bars appear as ghost notes; Tab keeps them, Shift+Tab keeps one bar, Esc skips, and on touch there are buttons Keep, Skip, Other.
- `suggest(project, {track, clip, at, bars, idea}, {facts, taste})` (pure, at once, without Claude): continues melody, bass, chords and drums: repeats the motif with a variation, fits the chords of the Brain, the key, the range and the density of what is there, answers a question phrase with a closing one, leaves room to breathe; `idea` 0, 1, 2 … are really different. For a rough melody: finish it in key, and offer a tidied version.
- Drawn with a layer on the piano roll and drum grid (`beats()` makes room behind the end of the loop); heard on request. "Ask Claude for an idea" gives a deeper one in the same form. On and off with a button in the piano roll's tools; Tab is taken only while ghost notes are visible.
- Tells the Brain what was kept and skipped, and uses what it knows. Judge the ideas by numbers against the songs' own next bars (hide the second half of a loop and compare chord fit, range, rhythm, repetition), and by reading them.

### Sound Finder (`sounds`)
Own: `src/sounds/`, `tools/studio_sounds.py`, `data/defs/studio_sampler*`. "Find a darker 808 that fits this kick", from a big library and from the person's own samples.
- **The library** is the studio's FLEX: hundreds of sounds with good names, in kinds: 808, sub, bass, kick, snare, clap, hat, open hat, rim, tom, perc, cymbal, shaker, cowbell, keys, piano, pad, strings, pluck, bell, lead, brass, choir, guitar, wind, organ, fx, texture, loop. Made of Sonic Pi's synths (also the newer ones, part 3), layered and shaped; its 160 samples (`docs/samples.md`); and real instruments recorded note by note, from freely licensed collections (Ubuntu packages `musescore-general-soundfont` 0.2.1-1 (MIT), `fluid-soundfont-gm`, `freepats`; check and note each licence), cut into sound files (WAV or MP3, part 7) with `zones`, played by a synth `studio_sampler`. Budget: 40 MB and 150 files (part 7, "Files of the page"); files load only when a sound is used.
- **Measured**, with the real engine, not guessed: `f: {hz, bright, low, attack, decay, len, noise, width, ...}`; `gain` so that all sounds of a kind are equally loud.
- `find(text, {facts, project, track, row, like, limit})`: kinds, words, comparisons with what plays now ("darker", "shorter", "more punch"), "fits this kick / these notes" from the measurements (fundamental against the kick, room in the spectrum of the section), each result with a reason in plain words and Hz. At once, without Claude.
- **Own samples**: drop files or choose them; measured in the browser, kept with `blobs`, searchable like the rest, also as a pitched instrument. The panel: search field, kinds, results that play as you point or tap (in the song, over the loop), "Use it", for the selected instrument or drum row, or as a new instrument.

### Arranger (`arrange`)
Own: `src/arrange/`. Turns an 8-bar loop into a song: intro, verse, hook, outro.
- `plan(project, {take: [from, to], form, seconds}, facts)` -> `{take, sections: [{name, bars, play: [track ids], hook?, with: [tweaks]}]}` and `build(project, plan)` -> project; pure and immediate. Forms for different kinds of songs (pop, trap, house, ballad, a 30-second clip) and lengths. Energy by role: who plays where, thinner verses, fills and drops before a change, the hook fullest, an ending that ends. Variation, not copies: drums open up, bass simplifies, melody answers. Loops that already have sections are rearranged, not flattened.
- Operation `arrange {...}` with the same plan, so that Claude can write or refine one ("Ask Claude to arrange it").
- The panel: choose what to build from (the open loop, selected blocks, bars), a form, a length; see the plan as a coloured energy curve with the sections before it is made; change it by hand (drag lengths, switch instruments on and off); then a take.
- The two finished songs are the measure: take their hook as the 8 bars and compare what comes out with the real song (which instruments, where, energy).

### Mix Doctor (`doctor`)
Own: `src/doctor/`, `dsp.js`. "Your 808 and kick clash at 55 Hz", with a fix you can preview.
- Listens with `renderParts` to the hook and a verse, every instrument apart, and measures: `{rms, peak, crest, bands (third octaves), centre, width, bars (level bar by bar), peaks: [{hz, db}], f0?}`. `examine(project, heards, facts, notes)` (pure) -> `[{id, kind, title, text, tracks, bars, hz?, db?, weight, fix: {title, ops}, other?}]`, worst first: bass against kick, a masked lead (300 Hz to 5 kHz), a hook that does not lift above the verse, mud 250 to 500 Hz, harshness, dullness, an instrument nobody can hear, the limiter, rumble, a lopsided or hollow stereo picture. `CLAUDE.md`, "Mix", has targets that worked for the songs.
- Every finding says where (bars, instruments, Hz) and offers a fix (level, cut, low cut, ducking, balance, octave) that is **heard before and after** as a take and measured again: a fix that does not measurably help is not offered. "Fix everything" is one take with a piece per finding.
- Knows the aims in the Brain ("the hook should hit hardest") and stores what it heard there.
- Quiet on the two good mixes, loud on faults you put in on purpose (each kind of fault, several strengths): that is the proof. The panel shows the spectrum of the two that clash; load the `dataviz` skill before drawing charts.

### Take Diff (`takes`)
Own: `src/takes/`, `changes()` in `model.js`. Before and after for every AI change, to keep or take back piece by piece, by ear.
- `diff.js` (pure): `hunks(before, after)` -> `[{id, kind, track?, from?, to?, text}]`: single changes a person would name (the notes of one instrument in one stretch, one setting of an instrument, a sound, a new or removed instrument, tempo, key, a section); `mixed(before, after, off)`: `after`, but these pieces as in `before`; `graft(into, from, hunk)`. True for every operation in `ops.js` and in any combination: with all pieces off it is exactly `before`, with none off exactly `after`.
- `Takes`: `propose` (same call as now) opens the take: a bar over the timeline with Before / After (and versions 1, 2), the list of pieces with a switch each, Compare (repeats the changed part, before and after in turn, switching just before each round without a gap), Keep, Take back. Changed blocks and notes are marked in timeline and piano roll. Edits made meanwhile belong to the version that is shown and are never lost. All takes of a song stay in a list, can be heard again and taken back later, too. One undo step per take.
- Tells the Brain what was kept and what was taken back, and what the person changed in it afterwards.
- With the old call sites (`propose({tool, title, versions})`) unchanged. Until your version is merged the others see the simple one.

### Channel Rack (`rack`)
Own: `src/rack/`, `store.js`, `emptySong` and `addTrack` in `model.js`. The panel "Channel Rack" beside "Notes": every instrument of the open section as a row, drums as steps to click, other instruments as a small picture of their notes.
- Steps: click and drag to set, again to clear, right click to remove or for loud and soft, as the person chooses once, second tap for loud and soft; 16 or 32 steps, triplets in 6/8 and 12/8; per row volume, balance, mute, the sound's name (→ Sound Finder), swing; fill every 2nd, 4th, 8th step; move left and right, copy, a random groove that fits. It plays while you click. Works on the loop at the playhead or the open one; a new section starts with an empty pattern.
- Add an instrument or a drum row from the library, remove, rename, reorder, colour.
- **New songs**: "New song" in the song menu: tempo, key, meter and a style to start from (empty, trap, lo-fi, house, R&B, boom bap, Afrobeats, pop punk, ballad …) with a playable 8-bar beat and fitting sounds, all original. Own songs are saved like the others (`songs/<week>` in the database and the browser; there is no original to go back to), listed beside the 52, can be renamed, copied and deleted (with a way back). `store.js` assumes a composed original today.

### Mixer (`mixer`)
Own: `src/mixer/`, `compile.js session.js engine.js player.js render.js`, `data/defs/studio_strip.py`, `export/`. The panel "Mixer" beside "Notes": one channel per instrument and one for the whole mix.
- Channel: fader with a real level meter (left and right, peak), balance, mute, solo, effect slots (add, order, switch off, one or two main knobs each, all details on opening), equaliser drawn as a curve over the live spectrum, compressor with the reduction shown, "makes room for" (ducking) with a picture of it.
- Effects by names people know, with good ranges (`effects.js`: name → engine effect and arguments): reverb, delay, distortion, chorus, flanger, phaser, filter, compressor, bit crusher, tremolo, auto-tune (with the `tune` part), widening, limiter … Operation `effect {tracks, fx, amount?, off?}`.
- **Volume curves**: `track.lines`: drawn and dragged on the timeline (a layer; fade in, fade out in the block menu), played live and in files.
- Everything changes while the song plays, without a gap: also adding an effect or a new sound (today a new plan restarts playback: `plan()` in `player.js`), because Take Diff, Sound Finder and Claude switch versions while playing. **Please do this first and hand it over early.**
- Files: WAV (16 and 24 bit), every instrument as its own file (stems, in a zip), MP3 as now; loudness shown. MIDI and Sonic Pi exports know the new settings, or say plainly what they leave out.
- Finished songs without settings stay bit-identical (`test/sound.cjs`, and compare with a render from before).

### Recording (`record`)
Own: `src/record/`, `blobs.js`, `playlist.js`, `view.js`, `addAudio` in `model.js`. Plug in a microphone, guitar or keyboard and record into the song.
- **Audio**: choose the input, see its level before recording, count-in, metronome, hear the song in headphones while recording, several takes over a repeated part and choose the best, monitoring on and off. The recording lands on the beat (measure and take out the delay of input and output; let the person check it with a clap test). Clean input for instruments (no echo cancelling), a warning when the song leaks into the microphone. Drop or choose audio files (WAV, MP3, FLAC, M4A): they become blocks.
- **Blocks with a waveform** on the timeline: move, cut, trim both ends, fade in and out, louder and softer, gain to a common level. Recordings are kept in this browser (`blobs`) and with the page, so that they are there on another device: `assets` takes files up to 32 MB but has no audio type: wrap a FLAC as JSON (base64). A song whose recording is missing says so and offers to look for it.
- **Playing in**: computer keys as a piano, keys on the screen for touch, both quick enough to play (the page's sound context asks for `latencyHint: 'playback'`; for playing live you need `'interactive'`), chosen instrument, octave, velocity; record notes into the open loop with count-in, repeat and quantise by strength; "keep what I just played" even when nothing was recording. MIDI keyboards: see part 7.
- The microphone needs the capability `microphone` (part 7): tell the lead in your report.

### Stem separation (`split`)
Own: `src/split/`. Takes a stereo file and gives vocals, drums, bass and the rest as four recordings on the timeline, in the browser, on the person's own computer.
- Open models with a licence that allows it (Spleeter's 4-stem U-Net, MIT; look for better ones that are free to use and small enough: under 30 MB a file, about 80 MB in all, 16-bit or 8-bit weights are fine), run with onnxruntime-web (WebGPU where there is one, else WebAssembly with SIMD) in a worker, in pieces with overlap, with progress, a time estimate and Stop. Loaded only when used. The page may load scripts only from its own files or cdnjs, jsDelivr (npm) and unpkg, and nothing else from other hosts.
- Measure the quality (signal to distortion against known stems): render both songs' instruments apart with `renderParts`, mix them, split the mix, compare. Say honestly in the panel what to expect.
- After it: the four blocks lined up on the timeline, tempo and first beat found (offer to set the song to that tempo or to stretch it), key found, "Turn the bass / the melody into notes" as a bonus.
- Remind the person in one plain line that songs of others belong to others.

### Pitch and time (`tune`)
Own: `src/tune/`, `roll.js`. What NewTone and Gross Beat do, and pitch slides.
- **Pitch correction** of recordings: finds the sung notes (YIN or better), shows them as blobs over the piano roll, pull each to the right note, strength and speed (gentle to robot), keep vibrato, change the timing of a note; "Fix it to the key" in one click; formants stay natural (PSOLA or a phase vocoder; in a worker). The result is a new recording made from the old one, always reversible.
- **Time effects**, on a block or a stretch: stutter, half speed, tape stop, scratch, reverse, gate patterns; drawn or from a list of good ones, in time with the song, live and in files. Stretch a recording to the tempo without changing the pitch.
- **Pitch slides** in the piano roll: a note that glides into the next pitch, drawn with precision; the format already has changes within a note for composed sounds (`c: [{dt, a: {dn}}]` in a voice): give single notes their own (a new optional field, add it to `checked`, `print`, `pack`), live, in files, in the exports.
- Work with files as long as recordings are not merged: `blobs.put` and `addAudio` are there.

### Live Jam (`jam`)
Own: `src/jam/`. In their words:

> Live jam is the most exciting version, and also the hardest to build. The feeling to aim for is "they heard me."
>
> What a jam feels like:
> 1. You start: You play a loose riff on a keyboard or guitar, or hum one. There's no setup screen.
> 2. They find you: The drummer catches your tempo with a quiet hi-hat. The bassist waits until it's sure of the key, then slides in.
> 3. It builds: You dig in harder, and the drummer opens up. You play less, and the keys fill the space.
> 4. Someone takes a risk: The lead throws your riff back with a twist. You answer it, and now you're trading phrases.
> 5. You steer: You say "break it down," or hit a pedal, and everyone drops out except the bass.
> 6. You keep the best part: The app marks the strongest moments and exports them as separate tracks to FL Studio.
>
> How it could work: An AI that stops to think before every note will always be late. Each player needs two speeds:
> - Reflexes (instant): A small program on your computer keeps time and reacts to your volume and note density.
> - Brain (every few bars): A smarter model decides the bigger moves, such as "build here" or "the bass should rest."
>
> At 90 BPM, four bars last about 10.7 seconds, which gives the brain time to plan ahead. The band predicts where you're going, much as human players do.
>
> Features that make it special:
> - Eye contact: Each player's avatar looks up just before a change, so you can feel it coming.
> - The nod: One pedal tap means "that was good, stay here."
> - Happy accidents: Play a wrong note twice, and the band treats it as intentional.
> - Crowd mode: Stream it, and let viewers vote on the next move.
>
> What could kill it:
> - Lag: Even small timing delays make a band feel sloppy.
> - Too polite: If they only follow you, it's just a backing track. They need to lead sometimes.
> - Mishearing you: MIDI keyboards give exact notes, while guitar and humming are harder to read.

- The page itself is the small program on their computer: reflexes run in it, in audio time; Claude is the brain, asked every 8 to 16 bars, never waited for; its plan starts at the next phrase, and a band leader made of rules decides when it is late or missing. Every request counts towards the person's own usage: seldom, only while they play, never again by itself after a failure.
- Hearing: computer keys and keys on the screen first (exact), then microphone (onsets and pitch in an AudioWorklet; chords of a guitar as pitch classes). Tempo from loose playing with a measure of certainty; then it follows gently and never jumps. Key from a fading histogram, the bass enters when the lead over the next key is clear, on a downbeat. Riff length from self-similarity. Energy from level and density, up fast, down slowly.
- Playing: drums in about six degrees from quiet hi-hat to open; bass, keys, lead with real parts made from the riff and its chords; keys fill what the person leaves free; the lead answers with the riff and a twist, 2 or 4 bars each in turn. They lead sometimes: a build, a chord nobody asked for, a break, always announced by the look of the avatars 2 to 4 beats before.
- Steering by voice ("break it down", "build", "drop it", "just drums", "everybody", "take a solo", "stop"), one key or click each, and a pedal (pedals that act as a keyboard key work; others see part 7). The nod: one tap keeps the present groove and marks the moment. A wrong note played twice joins the band's notes.
- Keeping: everything is remembered while they play; moments are scored (nods, energy, trades); the best ones become a song in the studio (instruments, notes, the person's own recording) and a zip for FL Studio (MIDI with named tracks and a WAV per instrument).
- Its own scheduler straight on `Engine` and `Session`, in an `'interactive'` sound context, everything the band plays planned ahead and laid exactly on the predicted beat; only the person's own notes are immediate. Measure it with simulated players (drift, jitter, dynamics, mistakes) and synthesized guitar and humming through a fake microphone (`--use-fake-device-for-media-stream --use-file-for-fake-audio-capture=...`): time until the hi-hat is right, beat error in ms, key right or wrong, how soon a change is heard.
- Crowd mode uses the page's `room` capability; viewers need the page to be shared with them, which only the person can do.

## 5. Rules

**For the person.** Everything they read, in the page and in your messages, is in plain words: no jargon, no code, no file names; sentence case, no exclamation marks, no emoji; bars count from 1. A message says what happened and what can be done. Say honestly what does not work and what nobody could check (nobody here can listen: say "measured", not "sounds good").

**One word for one thing**, in everything the person reads:

| word | for | not |
|---|---|---|
| song | the whole | project, track |
| section | a stretch of the song with a name | part |
| block | what lies on the timeline | clip, place |
| loop | the notes that a block plays; several blocks can play one loop | pattern |
| instrument | a row of the timeline | track, channel |
| sound | what an instrument sounds like | preset, sample, patch |
| recording | sound from a microphone or a file | audio, sound file (only where a file is chosen) |
| note, hit, step | in the piano roll; of a drum; a field in the Channel Rack | event |
| change | what a tool did to the song, to keep or take back | take (only in the name Take Diff, and for takes of a recording) |
| hook | the section that people remember, whatever its name is; a section itself is called by its name, such as Chorus 2 | |
| level | how loud a note or block is; volume is for an instrument and the song | velocity, gain |

"Part" is what an instrument plays (a bass part). "Here" and "this one" need something that is visibly selected.

**Code.** Plain ES modules, no build step, no dependencies in the page beyond what the build fetches (pinned, with checksum, licence noted). Chrome 120, Firefox 120, Safari 17. The style of the files that are there: short names, dense lines. Comments follow "Commenting rules" in `CLAUDE.md`: only the *why*, never the *what*; so no header that says what a file is for and no lines above a function that say what it does. How a part works belongs in its `README.md`. Older files still have such comments: they go when the code beside them is changed. No name of a model or of a tool that wrote it in code, comments, commits or files. `CLAUDE.md` has the rules of the repository.

**The page** is served in a sandboxed frame: no `alert/confirm/prompt/print/window.open`, no `<a download>` (use `give()` in `main.js`), no service worker, no WebRTC, no requests to other hosts except Google Fonts (scripts also from cdnjs, jsDelivr npm, unpkg); web workers from own files or blobs. Sound, microphone and clipboard only from a click. Everything from files, the database or Claude goes in with `textContent`. localStorage and IndexedDB may throw. No sideways scrolling down to 360 px; touch targets about 44 px on touch screens; inputs 16 px on touch; text at least 13 px; visible focus; everything also with the keyboard; `prefers-reduced-motion`. One dark slate palette (variables in `style.css`).

**Tests.** `bash studio/test/all.sh` runs everything (`all.sh NAME ...` some of it), three browsers at a time. Yours: `studio/test/tools/NAME.test.mjs` (Node) and `NAME*.cjs` (browser, with `studio/test/page.cjs`; prints `FAIL ...` lines, ends with code 1). They are found by themselves. Each fails without your code, uses the two real songs, and finishes in under a minute. `claude-mock.js` stands in for the page's services; add what you need (`sample`, `microphone` ...).
Claims about sound or music are measured. Look at pictures of your panel in four sizes (1366×800, 900×700, 390×780 touch, 800×390 touch) before you hand over, and use it with the mouse, the keyboard and touch.

**Independent look.** Before you hand over, let someone with fresh eyes (a subagent that has not seen your reasoning) use the part and read the code for mistakes, and fix what is real.

**Machine.** Every session has its own container with 4 cores: at most three browsers at once, one Firefox, two sound tests. Set up once: `bash tools/setup_audio.sh` (Sonic Pi with its synths and samples; the build needs it), then `python3 tools/studio_build.py` (engine → `studio/vendor`, page → `studio/dist`; both git-ignored).

## 6. Handing over

1. Commit often on your branch, with the trailer of your session. Push your branch and nothing else. No pull request. Never touch the published page or its database, the songs (`week-XX/`), or other people's branches.
2. **A first usable version early**, then improvements, each handed over when it is worth having. Do not wait until everything is done.
3. To hand over: `git fetch origin claude/happy-goodall-seng3m && git merge --no-edit FETCH_HEAD`, solve conflicts, run `bash studio/test/all.sh` until it is clean, push, then send the lead session (id in your first message) a short message with `mcp__claude-code-remote__send_message`: `READY NAME: <commit>`, what the person can do now, which shared files you changed and why, capabilities the page has to declare, what is still missing or could not be checked.
4. The lead merges, tests the whole, updates the page and may write back what broke. Then go on with the next improvement, from the merged state.
5. A question to another part: message that session through the lead, or better: decide, note it, go on.
6. Tell the person who opens your session what is there, in plain words. They may give you wishes directly; what they say there counts.

## 7. Facts worth knowing

- **Asking Claude from the page** (`sample`): needs a click and the person's consent the first time; no memory between calls; at most 256 KB; up to 16 tools (description 1 KB, schema 4 KB with an object at the root and no `anyOf` there, result 32 KB); a handful of rounds; 5 to 60 s of silence before the first word; gives up after about 130 s; every round counts towards the person's usage. Never retry in a loop.
- **MIDI keyboards** cannot be read inside claude.ai: pages there do not get that permission, and there is nothing to declare for it. Keys of the computer, keys on the screen and the microphone work. A copy of the page that runs from the person's own computer (saved as files, opened in Chrome) could use Web MIDI, without Claude in it. Say so plainly where it matters; build the MIDI input so that it appears wherever `navigator.requestMIDIAccess` works.
- **Microphone** (`microphone` capability): `getUserMedia` only from a click; the first time claude.ai asks and loads the page again (hand over state with `window.claude.hot`, see `main.js`); works in browsers and in the desktop app's main window, not in the phone apps. `dictation` (`d.start()` from the click; `onPartial onFinal onState`; Chromium and the desktop app) and `speech` (the browser's own recognition; not in Firefox) turn speech into text. `room` (`emit on presence onPeers`, nothing is kept) connects people who have the page open. The lead declares capabilities; in the code: `const x = await claude.use('name')`, null means: hide the feature. It can take a minute to answer.
- **Files for the person**: `give()` in `main.js`. The page may save only certain kinds: of ours `mp3 m4a zip json txt csv md pdf png mp4 webm`. A `.wav .mid .flac .rb` goes in a zip (`export/zip.js`). No limit in size.
- **Files of the page**: at most 30 MB each; all together the build allows 900 files and 180 MB, of which 40 MB are for sounds and 80 MB for the separation model. Sound files as WAV (16 bit, mono where it does, a lower rate for dark sounds) or MP3: those two are named as safe when a page is shared with people outside the organisation; M4A is not, FLAC is uncertain.
- **Files that stay with the page** (`assets`): `const {id} = await assets.upload(blob, {type})`, up to 32 MB each, served at `/_blob/<id>`; images, video (mp4, webm), fonts, PDF and text (`application/json`, `text/plain`, ...), no audio: the store asks to wrap other data in one of these (a FLAC as base64 in JSON). Keep the id in the song or in the database.
- How page code uses each of these services: tool `mcp__claude-artifacts__describe_capabilities` with `slug` `c26164f8-627e-4948-9d98-982ac601ce17` and `capability` (`types: true` for the exact calls); reading is fine, declaring and publishing is the lead's. In tests: `window.mockMore = {sample: ...}` (`test/claude-mock.js`).
- **The engine** (SuperSonic, scsynth as WebAssembly): `Engine.create(ctx, {outs})`, `prepare(project)`, `send(messages, time)`, `now()`, `lead()`; microphone into the engine: `source.connect(engine.sc.node.input)`, read with `In.ar` behind the output buses; `loadSample(n, url | File | ArrayBuffer)`. FLAC and WAV are read in every browser. An `OfflineAudioContext` has at most 32 channels, so 15 instruments apart in one go.
- What only one browser does (Firefox, Safari): `studio/README.md`, "Modules". Tests with other browsers: `tools/setup_browsers.sh`, `studio/test/others.cjs`.
- Network in the container: GitHub (also raw files and releases), npm, PyPI, Ubuntu packages, Google Fonts are reachable; most other sites, Hugging Face among them, are not. Repositories other than this one: add them first (read access). Nothing about the person or this project goes to outside services.
- `python3 tools/studio_defs.py` fetches the Python library `supriya` for compiling synths.
- Measuring trap: with separate outputs the engine's private buses must begin behind them (`Engine.create({outs})` does it).
- A change that a sound should hear must come at least 7 ms after its start (`SOON`).

## 8. The bar: ten times better

> I want this to be 10x better than FL Studio x Cursor!

Having the same functions is the first round. The second round is what neither of them does. What it means here:

- **No waiting.** What is worked out on the person's computer is there in under 0.1 s, a whole song in under 1 s. Whatever takes longer shows something useful at once.
- **No dead end.** Every place offers a good next step. Nobody has to know music theory, mixing or this program; whoever does can still do all of it by hand.
- **Arrives finished.** What a tool adds is in tune, in time, at the right level and leaves room for the others. There is nothing to clean up after it.
- **By ear.** Every change is heard against what was before, with one key, while it plays, piece by piece.
- **It knows the song and the person.** Every tool asks the Brain first and tells it what happened. The tenth song goes faster than the first.
- **It feels like playing**, not like operating a program.

What we measure, on an ordinary laptop, in the page itself:

| job | limit | who |
|---|---|---|
| From opening the page to a beat of one's own that plays | 20 s, 3 clicks | Channel Rack |
| A hummed or tapped idea is notes on the grid, in key and in time | 5 s after the last note | Recording, Stem separation |
| The next bars stand there | 0.1 s | Ghostwriter |
| From two bars to a finished song with one key | 2 min | Ghostwriter ("Next") |
| "A darker 808 that fits this kick" is heard in the song | 1 s, no knob touched afterwards | Sound Finder |
| 8 bars become a song, three shapes to compare by ear | 1 s each | Arranger |
| What is wrong with the mix, with a fix to hear | 10 s | Mix Doctor |
| A simple wish in words ("bass louder in the chorus") is done | 0.2 s, without asking Claude | Claude |
| Any other wish is there to hear, before and after | 30 s | Claude, Take Diff |
| A song somebody loves: its tempo, key, shape and balance as a guide for one's own | 60 s | Project Brain, Stem separation |
| A sung verse sits in the song, best take, in tune | 1 min after singing | Recording, Pitch and time |
| The band has the beat after somebody begins to play | 5 s | Live Jam |
| Lost work | never | all, Take Diff first |

Every one of these also on a phone, where the device allows it.

### The second round

After the brief in part 4, in this order; each is handed over like the first round.

- **Ghostwriter: Next.** Tab for the whole song. One quiet line shows the best next step for this song, with a preview to hear: a bass under the melody, chords, a beat, "make it a song", a fill before the hook, the worst thing Mix Doctor finds, an ending. Tab takes it (as a take), Esc shows another. Worked out here, without Claude, from `app.brain` and what the other tools offer. It never nags, learns, and can be switched off. Tab keeps its usual meaning when nothing is offered and outside the panels.
- **Claude: at the spot, and at once.** Select something, press Ctrl or Cmd K, and say the wish right there. Simple wishes are carried out at once by the page itself, without a question to Claude: louder, quieter, faster, slower, mute, solo, octave, repeat, remove, sounds by name, in all plain ways of saying it; whatever is not certain goes to Claude.
- **Arranger: three at once.** Three clearly different shapes as versions of one take. "Shape like this song": the energy curve of a guide song (`app.brain.guide`).
- **Project Brain: guide songs.** Drop a song you love: tempo, key, energy section by section, tonal balance, loudness, how busy the drums are, kept with the project as `app.brain.guide` for all tools. Its qualities, never its melody, words or beat.
- **Mix Doctor: finished sound.** "Balance like this song" (the guide), and one button that makes the whole mix as loud and even as a record, measured and to compare at equal loudness.
- **Sound Finder: arrives finished.** A new sound has the right octave, level and place, and room is made for kick and voice, all measured. Arrow keys go through the results while the song plays. Four knobs that mean something for every sound: brighter, longer, dirtier, wider.
- **Channel Rack: play a beat.** Hear a style before you choose it. Pads on the screen and on the keys: tap a beat along with the song and it stands in the grid, in time, with the feel kept. "Groove like ..." another section or song.
- **Stem separation: into notes.** `toNotes(recording)` for a tune, a bass and drums, for every recording and for Recording's "Hum it". "Make a remix project": a song becomes parts, tempo, key and sections in one go.
- **Recording: Hum it.** Press, hum a tune or beatbox a beat, and it is notes in the open loop, for the chosen instrument.
- **Take Diff: two directions.** Two whole versions of a song beside each other, and "take this chorus from the other one".
- **Pitch and time: one click.** "Fix it to the key" straight on a recording that has just been made.
- **Mixer: by name.** Channel settings under names people use ("warm vocal", "tight kick", "far away"), each a starting point that fits what is measured.
- **Live Jam**: goes through its five steps; its best moments open as a song that all other tools understand.
- **Lead**: the chain from the first idea to the finished song, tried from beginning to end; the numbers above, measured again with every update.

## 9. The third round

Five testers tried the page of 2026-12-24 from five chairs (`studio/drafts/third/FINDINGS.md`, numbers such as `maker-2`; what is settled is taken out there), two judges put their findings in order (`JUDGES.md` beside it), and a critic measured the jobs of part 8 (12 of 13 kept).

**What the person's own ear decided** (24 December): the hooks as the page makes them and with all of the mixing engineer's changes "all sound like a real record": work on the sound ends with what is certain. "I dont like any of the voices": no computer voice sings in the studio; the only voice is the person's own or a friend's. (What was built until then is kept as `studio/drafts/computer-voices.patch.gz`, on top of cce3ef0; it is part of nothing.)

Of two sounds for the same four songs, without knowing which was which (24 December, evening): "I like B more". B is the new one: recorded kits, one shared room and a desk, players who are never exactly on the beat. New songs and beats get it; a song that is there already keeps its sound until somebody asks for the new one.

**What it has to be** (24 December, evening, to Mix Doctor's session): "I dont need to work on browsers I just need it to work as an application", on a Mac. So the installed program in the Claude desktop app is what counts, and its engine is Chromium's: no more work for Firefox and Safari, except that a friend's link has to open on a phone.

On the page (24 December, 06:00): the hook as a finished video (Clip); the words of the song (Words); five hooks to choose from; every knob over the song; FL Studio's keys; sounds, kits and settings from other songs; the hands of a beat maker; the whole screen for singing, heard 0.2 s after Stop; my tune in sixteen styles; Tab for the next edit; how it sounds on a phone; a link for a friend; a switch for each drum.

On the page since 09:44: words that outlive every tool; loops that fit and flip; Hum it; the words of a whole song; Make it a record; FL Studio projects; a sample folder of one's own; the first sound at once; no two songs alike; "Install as a program" and "What works here".

On the page since 12:18: The Year ("My 52 songs"); hum, then sixteen styles; the first sound for somebody who presses at once; a friend who is not signed in; a file that was lost on the way is asked for again; a song is asked for its name before it leaves.

On the page since 16:52: whole songs that go on (a second verse with a line of its own, bridges in three ways, a last hook that climbs, an ending with a gesture), one named loop per stretch; the page grows with a large screen; a search for sounds that takes whole sentences; better tunes, and one by Claude beside them; time that is right again half a second after dropped sound; memory given back, in Safari's engine, too.

On the page since 19:55: the new sound (B); a link that gives one song and nothing else, with rules of the database that keep visitors out of everything but `shared/` (tried on the real page with test notes); no more knobs of the whole band turned by the page itself; who made a tune stays with it; every drum as a file of its own; Ctrl+B and pasting as in FL; the 25 faults that fresh readers found in the day's code (most of them); real voices through tuning and "Make it a record".

On the page since 22:44: everybody's code read by somebody else (nine shares, more than forty faults, each seen going wrong before it was mended); a hummed tune becomes a whole song with one press; the song in sight after Build; words that no tune deletes, "I have words"; a song that breathes; changes called by their idea, one question instead of moves by itself; a section has a length; the first Play without a stumble; an owner is never taken for a guest.

On the page since 23:31: the program for the Mac, with "Install" beside Export, the keys of a Mac and a first minute with an empty studio; own samples and loops on a row of the rack; a film in the clip with the words off the face; a lyric line that nothing overwrites; old FL Studio projects with their list of effects.

On the page since 00:58, 25 December: eighteen songs written whole behind eleven styles, and several bands for four of them; a wall that is the person's own year, with covers, counted from their first song; a band that waits for hands that hesitate; a finish that makes no mix worse; knobs that take their curve along; "Then and now"; a course that differs from the last twelve songs; a computer that freezes for a moment no longer spoils a take; the sound thread steps back before it crackles; comments that only say why, in all code. Songs saved by the version before open, sound the same and stand in the right week (tried with five).

On the page since 01:44: "Install" stands in a browser, too, and says in three steps how it is done there, with the names of Claude's own help page (the person did not know how to install it: whatever is explained once has to be explained where they stand); a hummed or jammed song stands in its week on the wall.

On the page since 02:06: the first line somebody types for a clip stays when Claude's three arrive.

On the page since 03:29: a line of the words that was written by hand is never replaced by Claude's second reading (found by the readers of the next version; it had been online since the third round). Since 04:02: one part sung again inside a longer take leaves what is sung before and behind it whole (the same readers).

On the page since 08:47, the fifth round: "Mix it"; "As I sang it" and "In tune" as two equal buttons; two questions about one's own story before Claude writes the words; the person's tune and words are put back when a change of Claude's touches them unasked; last choruses that come home; ideas unlike the last songs; "Sing" beside Play, and one hum into all verses; one row "Your voice" for the recording and what is made from it, with one sentence about what was straightened; a change that plays by itself, before and after, once it is allowed; "Hear it once from the beginning?" before the first file; words about the person that make up no events, and never more than two questions; a clip whose words stay off the face before a wall of any colour, with first line and caption by hand; a loop from the disk that ends with the song; one line below the song in which everything speaks; a cover beside the name, and hook and rows of a new song in its colours; one gesture of its own into the last hook, a bridge only in some songs, seven ways to end; 36 whole songs, seven of them new hip-hop; "add a riser" in every song; whatever is done to "Your voice" is done to all that was made from it (src/sing/one.js, one rule); Claude's change of the person's own tune only with their own words for it.

On the page since 31 December, 05:53: five new songs in "New song" (Older Now, Come Home Wrong, Wait Up for Me, Last Bus Out, Nobody Moved the Bench); the Arranger panel ends a song in another way than the last two did; and what a song for a whole orchestra showed ("You Still Awake?", 44 rows, in the person's own songs): it has room online and on the way to the next version (`dense.js`), "Mix it" gets through it (`inLine` and `alone` in `render.js`: 171 seconds instead of giving up after five minutes), names of blocks stand in front of the volume curves; an old message no longer lies on the Sing button. Since 08:48: Project Brain says "What was corrected" instead of "What you corrected", because a song can bring such entries along (the second version of the orchestra song does).

The first real person, 25 December: the program is installed on a real Mac; sound, microphone and saving work there. Their first hum: every note was heard, but rounded one by one it belonged to no key, and where the voice crackled a note fell an octave. A hum is now read as it was meant (src/split/meant.js): the scale in which all notes together need the least excuse, and the drift with it. On nine old tunes hummed a quarter of a step beside the keys 96 % of the notes are right, 77 % before.

Known and left out: rendering in workers, three times as fast (claude/studio-mixer, ef83b31f): it needs the old way as a way out where no worker starts, and a test in which one dies. Reading by fresh eyes before an update found some 30 faults that no session had seen in its own part: do it before every large one, and hand each finding out at once instead of waiting for the doubters.

The weekly limit of the person's account is shared by all sessions, by their chat and by Claude in the studio. It stood at its warning level that night: no rounds of agents without need, one full test on the joined state (on one machine, a script), and helpers that are not needed stop.


| being built | session |
|---|---|
| Hum first: one tap, the tune keeps its own tempo and key | Recording |
| One press makes my voice a record | Pitch and time |
| The words of a whole song from one sentence | Words |
| Better tunes, judged in pairs | Ghostwriter |
| No two songs of a style alike; a hummed tune in the first hook | Arranger |
| "In another style" for a section or the song | Live Jam |
| "The first one was better, but keep the bass" | Take Diff |
| Somebody hears Claude's change before I do | Project Brain |
| The same evening for a third of the tokens | Claude |
| My sample folder | Sound Finder |
| FL Studio projects open as songs (the person has none, and wanted it tried on public examples) | Channel Rack |
| The Year: all 52 weeks with their ideas, begun with one press | Channel Rack |
| My own bars as a sample | Stem separation |
| The first sound within 0.4 s, a light channel, a phone's processor | Mixer |
| One shared room, places, a bass that a phone plays | Mix Doctor |
| The dial Machine to Loose, three recorded kits | Players |
| The person's voice first in the clip; would somebody post it | Clip |
| One thumb, and a strip at the side that fits | First minute and look |
| The studio as a program of its own, "What works here" | Desktop (was: Singer) |
| The whole evening after every joining (`studio/test/evening.cjs`), round 5 | Critic |

**What came of trying it** (24 December):

- **Claude with real answers.** Until then only prepared answers had gone through the panel. `studio/test/outside.cjs` puts a real model behind it; 15 wishes, three critics: did 7.2, taste 6.3, understandable 6.6 of 10 (`studio/drafts/real/FINDINGS.md`). The place and the idea are nearly always right; the page costs the rest: places Claude was not shown, replies of the tools that mislead, words for musicians. After every change of the instructions the same 15 run again.
- **512 files.** A page may not have more. The build joins and packs (`studio/README.md`, "Speed"); whatever is loaded later goes through `bring()`.
- **Two sounds to compare.** The desk, the recorded kits and the feel wait on `claude/studio-mixdoctor` until the person has said whether the new sound is the better one.

Not now: an own synth with a panel, the picture of a stage, basses, guitars and pianos recorded anew, several tempos in a song.

## 10. The fifth round: one partner

Somebody played the person this studio is for, a whole first evening long, and somebody else watched (`studio/drafts/fourth/OWNER.md`; read it first). They got their own tune as a whole song, and Claude did seven of seven wishes. They never opened Mixer, rack, Brain or Changes and missed nothing. Three things stood between that evening and "ten times better": five voices that contradict each other, a singing screen that hides, and ten songs of one style with the same nine instruments. No new tools, then: one partner, the person's voice in the middle, and a studio that knows them in week 20.

### One partner

- **One place, one sentence.** The line below the song, where Next stands today, is where the studio speaks: one sentence, at most three buttons, never two at a time. `src/partner.js` holds it. The question of the ear, Next, the week, Install, what a tool has done: all of them hand over their sentence and a weight, none of them draws a bar of its own. Before, ideas, Keep and Undo stay what they are: switches, not sentences.
- **Order.** 1 something is about to be lost (microphone, saving, connection). 2 what came of what was just pressed or asked, with its Undo. 3 the one question about an open change. 4 the next step. 5 a hint. A lower one waits; what was passed over once is not said again.
- **Silence** while somebody records, sings, jams, types or has a window open, and for a moment after each of their presses.
- **It remembers what it said.** The last twelve sentences, with what was pressed, go to Claude with the next wish. "Yes", "a bit more", "why?", "no, the other one" are answers to the line as much as to Claude.
- **How to say something** (`src/partner.js`, in the page as `app.partner`): `say({text, buttons, weight, id, until, from, gone}) -> {take(), renew({text, buttons, until}), shown, over}`.
  `text`: one sentence, or a function. `buttons`: at most three, `{label, run, title?, no?, stays?}`; the first is the one that is meant, `no` is "not now", `stays` leaves the sentence there after the press.
  `weight`: 1 to 5, the order above; without it 2. `id`: what it is about; a new sentence with the same id takes the place of the old one, and 4 and 5 are not said again once they were passed over (4 in this song, 5 ever).
  `until`: ms on the screen, `'change'` (the next edit), `'song'`, or a function that says whether it still holds; a list: whatever comes first. Without it 1, 3 and 4 stand until `take()`, 2 and 5 as long as reading takes. An answer (2) always replaces the last answer, and 2 and 3 end with the song.
  `from`: who speaks, for the memory. `gone(why)`: once, when it is over: `pressed no time change song replaced taken stale`.
  `app.partner.told()`: the last twelve with what was pressed, for Claude. `app.partner.answer('yes')`: true when these words answered the sentence that stands there (the word on a button always, yes and no only for 3 to 5). `app.partner.on(fn)`: what stands there now, or null.
  Do not ask whether it may be said: hand it over, and it waits, or is dropped when it has grown old.
- **Claude hears its work before it speaks.** What is measured after a change of Claude's goes to Claude, who says it or mends it. About a wish that Claude has answered the page is silent, unless an instrument can no longer be heard.
- **Claude can press everything.** The list behind Find anything is the one list of what the studio can do; Claude gets it, too: sing here, hum the verse, mix it, play these bars, first before and then after, the clip, the MP3, this week is done. So "Sing the verse now" comes with the singing screen, and "I have mixed it" is true.
- **Tone.** What is, in the words of somebody who makes music at home; no figures, no names of tools, no praise that costs nothing. Claude says "I"; the page says what is and never pretends to be Claude.

### Their voice in the middle

- "Sing" stands beside Play, always. It opens the one singing screen at the section in view; without words and tune there, it listens to a hum. Record, Claude, Words and Clip open the same screen.
- After a take: "As I sang it" or "In tune", equal, remembered for the song. Nothing about their voice is changed without a word.
- When a hummed line has become a song: "The verse has a tune by the studio. Hum your own?", section by section, on the same screen.
- One row for the person, "Your voice", with doubles and echoes inside; Mix Doctor counts it as one.
- What they hummed, sang or typed is touched only when they ask for exactly that. Claude is told which tunes and lines are theirs, and a change that touches one of them in passing is put right before it is shown.

### Week 20

- Project Brain keeps what was in their songs (key, mode, tempo, instruments, kit, chords by degree, form, how the song began) and what they keep, take back and refuse. It stays with their account.
- Whoever chooses for them (a new song of a style, a form, five tunes, a sound, Claude) asks it: least like the last songs, most like what they keep.
- A style is not a cast of nine instruments: several casts, minor as often as the style really has it, whole written songs first.
- The wall shows their year, with their covers; the 52 ready ideas stand one step behind, for the week when nothing comes.

### Who

| piece | owner | with |
|---|---|---|
| `src/partner.js`, the line, order, silence, tone; everything that speaks today hands over | First minute and look | Take Diff, Arranger, Desktop |
| Claude presses everything, reads what was said, hears its work first; theirs is protected; the sentence about usage once, under Help | Claude | Project Brain |
| What the ear says after an answer of Claude's; habits and the last songs | Project Brain | Ghostwriter, Stem separation |
| Sing beside Play, one screen, "Hum the verse as well?", "On this Mac" | Recording | Pitch and time, Words |
| "Your voice" as one row; "Mix it": one press, one sentence, the list behind "What I did" | Mix Doctor | Mixer |
| A change plays by itself, two bars before and two after; "Hear it once from the beginning?" before the first file | Take Diff | Clip |
| Forms named by what happens | Arranger | |
| Whole written songs, several casts, minor | Ghostwriter | Sound Finder, Players |
| A song belongs to the week it was begun in; the year with covers | Stem separation | Clip |
| A press on a section and the clip is there; "Found" only when it is sure | Clip | |
| The same evening again, watched, after every step | Critic | |
