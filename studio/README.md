# 52songs studio

A web page that opens a finished song the way a music workstation such as FL Studio does: instruments as rows, loops as
blocks on a timeline, the notes of the selected loop in a piano roll (or a drum grid) below. Blocks and notes can be
moved, repeated, transposed, muted and mixed, heard at once, and exported.

`week-XX/song.rb` stays the source. `tools/studio_export.py` turns it into a project file; the page never writes back to the
repository. What a person changes in the page is saved in the page's own database and applied to `song.rb` on request
(see "Bringing changes back").

**What it is growing into, who builds which part, and what every tool can rely on: `studio/PLAN.md`.** This file describes what is there.

## Build and test

```bash
python3 tools/studio_export.py week-XX          # song.rb -> studio/songs/wXX.json; fails unless the project expands to exactly the song's events
python3 tools/studio_build.py                   # downloads the pinned engine, copies everything the page needs to studio/dist
node --test studio/test/model.test.mjs          # edits, compiler, saving, the list of changes
node --test studio/test/files.test.mjs          # MIDI and zip
node --test studio/test/sonicpi.test.mjs        # the exported script, played by a real Sonic Pi (tools/setup_audio.sh first) and compared note by note; FULL=1: every kind of edit alone
node studio/test/ui.cjs blocks                  # real mouse, keys and touch in Chromium, one part at a time (three at once are fine); ALL=1 prints every check:
                                                # firsts tries blocks arrange notes drawing keys places shared page arriving playing holding
                                                # saving versions offline away files odds beside phone thumbs fingers sideways
node studio/test/others.cjs webkit              # the main things a person does in Safari's engine, and with `firefox` there (tools/setup_browsers.sh first)
node studio/test/sound.cjs 01 live              # the song in a real browser: live = playback, edits while playing, glitches; file = MP3 export; times = when the hits in a file come, and whether changes within a note arrive
node studio/test/others-arrive.cjs webkit       # files that were lost once, in the engine that remembers it
node studio/test/tools/cost.cjs                 # what the sound thread takes of one core: the styles, weeks 1 and 12, 40 instruments, full racks, recording, the Jam (Linux; about five minutes)
node studio/test/tools/others-memory.cjs webkit # ten stretches of sound computed in one page in Safari's engine: the memory comes back each time (memory.cjs asks Chromium)
node studio/test/speed.cjs                      # how long until the built page shows, works and sounds, on three simulated lines (see "Speed"); RUNS=1 is quicker, WAIT=8000 presses Play later
node studio/test/look.cjs out.png 1200 752      # a picture of the page and its errors
bash studio/test/all.sh                         # everything but the last three, three at a time; all.sh NAME ... some of it, PART=2/3 the second third of it (logs in test/out/all)
BUILT=1 bash studio/test/all.sh                 # the same on studio/dist, the page as it goes online; without BUILT the tests see the source and need no build. Before every update
node studio/test/outside.cjs serve DIR          # Claude in the page with real answers: `begin NAME` prints what the page sends for a wish in DIR/cases.json, `answer NAME FILE` puts the answer of a real model in, tool by tool; DIR/NAME then holds the song before and after and what the person saw. After every change to the instructions
node studio/test/tools/visits.cjs [40]          # the code that saves: several windows, devices and slow lines in virtual time, scenes and random visits (test/world)
node --test studio/test/tools/base.test.mjs     # what the tools stand on; node studio/test/tools/shell.cjs the same in the browser. A tool's own tests are in test/tools/, too
python3 tools/studio_sounds.py                  # writes the sound library, src/sounds/library.json
node tools/studio_words.mjs FOLDER             # writes the table of syllables and rhymes, src/words/table.txt
python3 tools/studio_defs.py                    # compiles the studio's own synths, data/defs/*.py
```

`dist/`, `vendor/`, `.cache/` and `test/out/` are git-ignored. A new song needs `week-XX/studio.json` (which layers form
which track, their names and colours) and an entry made by `studio_build.py` in `songs/index.json`. Only finished weeks go in.

## Adding a week: `week-XX/studio.json`

`{"tracks": [track, ...]}`, in the order of the rows, lead vocal first. Every sound of the song goes to the first track that matches;
what matches nowhere is reported and lands on a track "Other sounds" (add a rule for it). Without the file every layer function
becomes a track of its own: a quick way to see what there is.

- `id`, `name` (what a listener would call it: "Bass", "Gang shouts"), `role`: `vocal backing lead keys chords pad bass drums perc fx`.
  The role gives the colour (or set `color`) and the kind of editor: `drums`, `perc` and `fx` get a grid of named sounds, all others a
  piano roll (or set `kind`: `drums` or `notes`).
- `match`: one rule or a list of rules, any of which may fit. In a rule, everything given must fit: `in` / `not` = names of `define`d functions or
  lambdas the sound is (not) played from, `sound` = synth, or sample as `*name`, `src` = pattern found in the source line, `section`, `fx`.
- `rows` (grids only): `{name, match: sound or list}`; sounds of one row that start together form one hit. `stack`: true when the same
  sound may occur several times in a hit. Rows not listed are added with the sample's own name.
- `merge` (piano rolls): intervals that count as one note with several layers, for example `[12]` for a doubled octave.
- `clips`: how the track is cut into loops: `bars` (repeating groups of bars), `line` (one block per sung line, the default for vocals),
  `cluster` (one block per group of sounds with silence around it, the default for `fx` and `backing`).

## Project format

Times and lengths are in **beats**, pitches are MIDI note numbers, levels are factors (1 = as composed).

```
{ format: 1, week: "01", title, genre, bpm, key: "E major", meter: "4/4", bar: 4,   bar = beats per bar
  length,                                     beats, whole song
  src,                                        first 10 characters of the sha1 of song.rb
  sections: [{name, t, len, hook?, i, k?, m?}],   i: which section of the original, k: which copy of it, m: 1 = moved by the person (all three given by the page)
  master:   [{fx, a, kd}],                    effects around the whole song, outermost first
  samples:  {name: {dur, players}},           dur in seconds; more fields: `src` the file (or `own:<id>`, a file of the person's), `channels`,
             `of`: a recording in tune, made from which one and how (`src/tune/README.md`),
            `zones` for an instrument recorded note by note (player `studio_sampler`, stereo `studio_sampler2`): [{lo, hi, root, start, end}] = the stretch of
            the file for these pitches and the pitch it was recorded at (a fraction puts it in tune), in seconds; may have `loop` [from, to], `gain`, `v` [from, to] only
            for notes of this strength, `key` a drum of a kit, `tone` Hz, and how it dies away while held: `wait` s, then `fade` s down to `low` dB.
            Saved songs carry their zones: a published instrument file never changes, a better one gets a new name (`src/zones.js`).
  scale:    {synth | "fx_name" | player: [arguments that are in beats and become seconds]},
  tracks:   [{id, name, role, kind: "notes"|"drums", color, rows?: [names of the drum rows],
              voices: [voice], fx: [unit], vol?, mute?, solo?, tr?}],
  patterns: [{id, track, name, len, notes: [note]}],                  a loop
  times:    [{id, t, len, k, track?, d?, a?, cy?, p?, v?, off?, full?}],   time effects, on one instrument or on the whole song: src/times.js, src/tune/README.md. Missing: none
  clips:    [{id, p, t, len, off?, bus?, g?, tr?, mute?, w?, cut?, h?, e?}] }   a block: plays loop p from beat t for len beats. e: time effects on it, t from its start
```

- **voice** `{len, row?, layers: [{y, m, amp, a, p?, dn?, dt?, c?}]}`: the sound of a note, recorded at length `len`. A layer is one
  synth (`y: "saw"`) or sample (`y: "*bd_haus"`, played by sample player `p`), with arguments `a`, level `amp`, pitch offset
  `dn` (semitones), start offset `dt` (beats) and later changes `c: [{dt, a}]` (`a.dn` = slide to another pitch offset).
  `m` says what a longer or shorter note changes: `s` the sustain, `r` the release, `x` nothing. In a note that is too short for its
  sound the release gives way first, then an attack longer than 0.1 beat, so that the note still ends where it is drawn. A reversed
  sample (`rate` below 0) that is the first layer leads to a beat: at a slower tempo it starts later and ends on the same beat.
- **note** `{t, n, l, v?, x?, b?, w?, s?, p?, br?, sp?, i}`: start in the loop, pitch, length, level (default 1), voice number (default 0), bus slot
  (default 0), sung syllable, pitch line (slides, bends, vibrato: `src/tune/README.md`), side (-1 left to 1 right, on top of the side of its sound; `sided()` in `model.js` writes such notes as sounds of their own, for what knows no sides of notes), `br` a sung line begins here, `h` how much harder or softer than its level the note is played (a factor; only instruments with recordings for soft and strong hear it), `sp` a note that only a syllable needed (`src/words/README.md`); `i` is a number that stays with the note through edits (given by `prepare()`).
  Drum hits: `n: 60` is the original pitch, other values transpose the sample; their row is `voices[x].row`.
- **clip**: `off` = where in the loop it starts; longer than its loop = the loop repeats; `g` level, `tr` semitones;
  `bus: [effect unit for each slot, -1 = dry]`. Written by the page only: `w` = beats that had passed since its timed effect began, so that a
  copied or moved block enters a filter sweep where the original did; `cut: 1` = one of two pieces made by moving a section (they grow
  together when they meet again); `h: {p, bus?, w?}` = the loop it comes from when it plays with another instrument for now. Blocks of a
  copied section have the id of the original block with `~k` behind it.
- **unit** `{fx, a, kd, up?, auto?: [{dt, a}], on?: [[t0, t1]]}`: an effect of the track. `up` = the unit it sits in (none: the track
  output). Units with `on` start anew at each `t0` (tempo-synced or automated effects); `auto` changes arguments `dt` beats after the
  start. A block that stands where there is no such window starts its own instance, `w` beats into it, or with its bar.
- A block that ends inside its loop cuts the notes that still sound there, unless the next block goes on with the loop at that very point
  (splitting alone changes nothing). One-shot samples ring out.
- Playback that starts inside a long note enters it where it is by then, a pitch glide or filter sweep included.
- What a note sounds like: pitch `n + clip.tr + track.tr`, level `layer.amp * note.v * clip.g`, track level `track.vol`.
- Mixer settings, effect slots, ducking, recordings (`kind: "audio"`), own songs, notes for the Brain: `studio/PLAN.md`, part 3.

## Modules (`src/`, plain ES modules)

| file | what it does |
|---|---|
| `theory.js` | keys, note names, bar:beat, grids |
| `maker.js` | who wrote a tune: `by` of a loop is `me`, `studio like123` or `claude like123` (the number: its notes as they were written, so a change shows). `credited(before, after, who)` signs every new or changed tune in `app.edit` (option `by`, else the person) and `takes.propose` (by its tool); a tune that is still half the old one keeps its writer. From the first change on the loop keeps the signed tune as `was` (`[[beat, pitch]]`), so that many small changes count as one large one. `makerOf(loop)`, `makersOf(p, track)`, `voicesIn(p, from, to)`: who sings there |
| `model.js` | undo history and every edit as a pure function `(project, ...) -> project`; packing; the list of changes in words |
| `bend.js` | the pitch line of a note; pure |
| `times.js` | time effects: stutter, tape stop, scratch, gate ...; pure |
| `compile.js` | project -> timed sound events (`compile`), pure |
| `session.js`, `engine.js` | events -> commands for the sound engine (SuperSonic: Sonic Pi's own synth server as WebAssembly) |
| `player.js` | live playback: sends what comes next a little ahead, edits are heard from the next moment on |
| `render.js`, `side.js`, `render-worker.js`, `mp3-worker.js` | the song as a file, see below |
| `app.js` | shared state: song, selection, grid, mode; tells everyone what changed |
| `there.js` | the rack, the notes and the words open at the playhead when nothing is selected and it has moved since |
| `actions.js` | every command, one function each; buttons, menus, keys and canvases go through these |
| `view.js` | scrolling and zooming canvas with mouse, touch and pen handling |
| `playlist.js`, `roll.js` | the timeline; the note editor (piano or drum rows) |
| `ui.js`, `main.js`, `index.html`, `style.css` | icons, menus, dialogs; header, tools, keys, files |
| `trade.js` | what people of the trade say (sidechain, automation, comping, LUFS) and the page of the tool that does it here; a new function gets its words here |
| `where.js` | pure: "where does the bass play Eb", "bars with F minor", "where is the kick silent", "where do we sing again": the bars; null when a word is not understood |
| `find.js`, `names.js` | everything by name (key F or /, a button on touch): entries come from the menus, from `shell` and from `app.adds.find`; matching, what people call things in other programs, and learning are pure |
| `start.js` | the panel "Start" for somebody who is new: a style plays with one press. It goes with the first thing that is made or changed (`52songs-studio/seen`) |
| `hand.js` | an upright phone, held in one hand: the tools as a sheet, a tool that slips down after its work, one tap and a spoken wish, the left hand |
| `large.js` | on a large window (from about 1680 x 900) the whole page grows with it, up to 1.6 times; a switch under Help and in Find anything (`52songs-studio/small`) |
| `keys.js`, `letters.js` | the keys of FL Studio for hands that know them (offered once, `52songs-studio/hands`), the list of all keys (`TABLE`); which letters play which note |
| `whole.js`, `sized.js` | after a great moment (a song begun, kept, built, opened): the song in sight from its start and one sentence, `app.whole({first, quiet})`; "3:08, three choruses" |
| `partner.js`, `line.js` | the one voice of the page: `app.partner.say({text, buttons, weight, id, until, from, gone})`. The first decides (order, silence, memory; pure, with a clock from outside), the second is the line below the song |
| `glow.js` | what lands or changes lights up once in timeline and piano roll |
| `steps.js` | Undo after the page was closed: the last 60 steps of a song as differences, in this browser only (IndexedDB `52songs-steps`, the 12 songs used last, 1.5 MB each); also with a change of a tool still open. When the song is ahead of its list (closed right after a change, changed on another device), what is between comes back as one step, "last changes" |
| `store.js` | saving: page database, copy in the browser |
| `shell.js`, `tools.js` | the places for tools: panels at the side, panels in the place of the piano roll, a stage for the whole window; the list of tools |
| `score.js`, `ops.js` | the notes of a song as text; operations with plain names ("Chorus 1", "Drums: Kick") that Claude and the tools use; pure |
| `arrive.js` | `bring(path)` instead of `import()` for whatever is loaded after the start, `fetched(url, read)` for data: several tries, a second one beside a request that hangs, another address where Safari remembers a failure; what fails for good is told once, with "Load the page again". Files that a lost module imports itself cannot be asked for again in Safari: there only loading the page again helps |
| `ask.js`, `blobs.js`, `dsp.js` | asking Claude; the person's own recordings in the browser; levels, spectrum, WAV |
| `players/` | the feel of the band: `feel.js` is asked by `compile.js` for every note |
| `brain/ takes/ sounds/ chat/ ghost/ arrange/ doctor/ rack/ mixer/ record/ split/ tune/ sing/ jam/ feed/ words/ clip/` | one folder per tool (`studio/PLAN.md`) |
| `export/` | `midi.js` (`midiFile(project)`), `sonicpi.js` (`sonicPi(project)`), `zip.js` (`zip(files)`), `link.js` (the link to a song; `named()` asks for the name of a song before its first file or link; what counts as a name is in `src/naming.js`, for Clip too) |

**Speed.** What is to be seen first comes first: `index.html` with `style.css`, then `main.js`, its modules and the song; when the song is on the screen the
tools and their styles (`tools.js`); when they are in, what Play will need (`warm()` in `engine.js`: the engine, the synths, the sounds of this song), unless the
browser is told to save data. Browsers find modules one behind the other, so the build writes the list of all of them into `dist/index.html` (`ahead()` in
`studio_build.py`) and puts `style.css` into it: nobody has to keep that. What only some people use is imported when it is wanted (`await import(...)` in `open` or in a click). The
engine is packed (raw deflate) and Sonic Pi's samples are FLAC, both as base64 in `.txt`, because `.bin` and `.flac` do not reach everybody the page is shared with:
about half the size, the same numbers (`test/tools/sound-files.cjs`).
A page may have 512 files at most, and each of them is a request, so the build puts together what belongs together: every script with those that only it uses (`tools/studio_join.mjs`),
the tools' `style.css` in `tools.css`, small sounds in packs (`packs.js` says where each of them lies; `bytesOf` in `engine.js` finds them, so nothing else may fetch a sound), the
licences in `vendor/LICENSES.txt`. A script that something finds by its address (`import()`, a worker, a test) stays a file of its own; the build sees that by itself.
While nothing happens nothing works or paints: `test/tools/rest.cjs` counts frames, timers and changes with every tool open.

**Coming back.** `52songs-studio/place` keeps song, block, playhead and open panels when the page is left (`here`, `leave`, `back` in `main.js`);
the tool at the side is kept by `shell.js`. Tests open the page as somebody who has been here; `open({fresh: true})` is a newcomer.

**Whoever is sent a link.** An address with a song in it opens `listen.js`, the name and Play, for somebody new and for somebody who may look but not write (`52songs-studio/guest`, noted from `user.can('data.write')`); whoever works here gets the studio. The sender's song does not count as one's own, so the page comes again the
second time. Without the database nobody is signed in: it says so, and for a finished week that this is the original. `test/tools/program-friend.cjs`.

**Instruments as files.** `parts()` in `export/audio.js` says which files there will be, `stems()` makes them. A drum of its own is a channel of its own (`rowOut` of the Mixer, in the copy that is exported only), so it keeps the settings of its row and the effects of the kit.
What treats a sum differently from its parts (compressor, distortion, limiter on the kit) makes the drums add up to something else: `exact` is false then and the window says so. Drums are computed without the rest of the song. Checked: recorded drums added up are the kit to 100 dB; drums with noise in them
are new each time they are computed, so there only the level is the same. All files begin at the first beat; a hit lies 0 to 3 ms after its beat, the same in every file (steps of the engine). The 20 ms by which the engine's last limiter comes late are taken out of the whole song and of the WAV, not of the MP3.
Week 1 (3:06), 24 bit, 4 cores at 2.1 GHz: 10 files in 64 s, 495 MB; with every drum 18 files in 110 s, 892 MB. Tests: `test/tools/mixer-files.cjs`.

**A link gives one song.** "Send a link" (`export/link.js`, `export/share.js`) writes a copy of the song as it is now to `shared/<name>`; whoever may not edit (`store.guest`) reads nothing else, not even where the rules would let them. The owner and editors open the song itself. The rules the page needs:
`[{path:"", read:"admin", write:"admin"}, {path:"shared", read:"view", write:"admin"}, {path:"data/users/{self}", read:"view", write:"interact"}]`. Whoever may read a path may also list it, and the platform has no other way, so the link holds a key of 16 random bytes, `#link-<key>`, and `src/shared.js` takes the name and the encryption
of the copy from it: a list of `shared/` shows names without meaning, sizes and times. The key does not come from the song's id, which is a time and can be tried out. Sent again, a song keeps its link; taken back, its key is thrown away. Whoever may edit and opens such a link gets the song itself: the copy says which one it is. `#song-<id>` and `#week-NN` are addresses for whoever works here; a guest gets nothing of the owner's through them. The platform does not always say who is there (`can()` null, `canEdit()` false, also for the owner in a visit that went wrong): a browser in which somebody was known as an editor before (`52songs-studio/home`) opens the songs themselves, and its writes decide. A copy from a link that lies in a browser (`lent`) never counts as a version of the song: what was tried in it goes under Earlier versions.
`bare()` is the list of what may go along; a new field of a song stays at home until it is on it. A recording goes along with the file it is in, unless the song leaves out more than 0.3 s of it: other takes lie in the same file, and what was said before the singing. Then `silenced()` makes a file with silence in those places. `songs/w<week>/sent/now` is the
owner's note of what was sent, with the key: with it "changed since" is known, a cut is not made twice, and "Take the link back" deletes the copy and the files made for it. The files of recordings that went along whole stay, the song needs them: who has kept such an address can still load that sound. Recordings stay in a guest's memory only. `test/tools/link.cjs`, `shared.test.mjs`.

**Saving files.** `app.saves()`: true, false, or null while the service has not answered; `app.on(what => what.has('saves'))` tells when it changes. Ask before a long piece of work, not after it. `app.give` says itself when it cannot save.

**Whose keys.** A button has Space and Enter only when somebody went to it with the keyboard (`held` in `main.js`); one that was clicked, or that a panel draws anew and focuses after
a click, leaves them to the song. Lists, tick boxes, folds and a conversation (`role=log`) keep their own keys. While any `dialog` is open, a stage included, the page behind it takes none (`test/tools/keys-belong.cjs`).

**One voice.** Messages, the next step, the question about a change, the week and hints are all sentences in the line below the song: one at a time, the weightiest first. `node test/sentences.mjs [words]` lists them all; read it before adding one. `SAID=file node test/evening.cjs` writes what is said in a whole evening and what was gone before it could be read.

**Nothing moves under the hand.** The line has a place of its own, always. What else comes up by itself lies over the page and takes no place in it: the bar of a change (`#take`) stands at the lower edge above the line, grows upwards, keeps its
buttons where they are, and takes no press for its first half second (`shell.settle`). Where it stands is in `style.css`, how it looks inside in `takes/style.css`; `test/tools/stays.cjs` compares the places of everything before, while and after.

**Double clicks.** Many people double-click everything. `ui.js` drops the second click of a pair when something else lies under the pointer by then, and at the edge and in the header, where it would close what the first one opened (`test/tools/twice.cjs`).

**A phone in one hand.** Upright and narrow (`HAND` in `hand.js`, the same words in `style.css` and `ui.js`): Undo, speaking, Play, the next step and Tools stand in one row at the bottom, tabs above it.
What a tool puts into the song is in sight at once: `Sheet.made()` lowers the tool when its main button was pressed, when a change waits for an answer or when a recording has landed; an empty loop made for notes
to come does not count. It comes up again on `click`, never on `pointerup`: the click that follows would press what has come up under the finger. Messages look for a place where they lie on no button
(`stand()` in `ui.js`). `test/tools/thumb.cjs` measures all of it. `test/page.cjs` opens the sheet, or raises the tool, for `page.tap`, `click` and `fill`, not for locators.

**The bar of a change** lies over the lower edge and moves nothing (`test/tools/stays.cjs`). What scrolls gets room at its end while it is there (`--lap` in `style.css`): a new panel whose lower end cannot
be scrolled needs it, too. **Keys.** A letter with Shift or Alt that `TABLE` (`keys.js`) does not list changes nothing; F5 to F9, Ctrl S and Ctrl R also work while a field is written in. With FL's keys on (`app.flKeys.fl`) Alt pulls off the grid and the right button deletes in the song and the notes; Ctrl and right click opens the menu. `OTHER` in `keys.js` says what still differs. **Doubling and pasting** never lose a note: the loop grows (`doubleNotes`, `roomFor` in `model.js`). What was only drawn counts as not chosen (`drawn` in `roll.js`): then the whole loop is meant. Tests: `double.test.mjs`, `fl-hands.cjs`.

**A large screen.** The page is enlarged with CSS `zoom` on `<html>` (`grown()` in `index.html`, before the first picture; `large.js` follows the window). Then the browser tells the pointer, `getBoundingClientRect` and
`innerWidth` in pixels of the window, styles and `offsetWidth` in those of the page: `large.js` turns the first kind into the second for everybody, so code goes on counting as before. Three rules: styles write
`calc(40 * var(--vh))`, never `40vh` (`test/tools/large.test.mjs`); a canvas asks `devicePixelRatio` each time it is fitted; a test that moves the mouse to a place it computed in the page multiplies by the zoom (`test/tools/large.cjs`).

**One look.** Order, named groups and short names of the tools at the edge are in `RAIL` (`shell.js`); where one column is not high enough for all of them there are two (`edges()`, `test/tools/places-fit.cjs`). `style.css` has what all panels share: headings `h3`, the first
sentence, `.dim`, the one main button `.main`, `--btn`. A tool's own sheet names the tool in every selector; `test/tools/reach.cjs` finds rules that do not, or that hit
something outside the tool. Motion is short (under 0.35 s), answers something the person did, and is off with `prefers-reduced-motion`.

How a file is made: engines beside the page (`side.js`), each in a worker of its own. An `OfflineAudioContext` would be the obvious place, but Chrome computes all of a page in one thread: four at once took as long as one after the other (week 1: 20 s for one, 22 s for four). So `render-worker.js` gives the engine's sound part everything it finds in a sound thread, and computes as fast as the processor can.

- **The clock** is the sound computed so far: with the computer's, the engine would correct the difference and change the speed. What the engine is told and the time that passes go through one line (`Hand`), so nothing can come too late.
- **Loading** happens once: `Loaded` writes down everything the engine was told until all sounds were there, and other workers are told the same. The last ones are kept for 20 seconds.
- **Pieces** (`pieces` in `render.js`): from half a minute on a song is cut at bar lines about every 20 seconds, and each piece is computed from some bars before the cut, so long that its echoes have died away and every sound that is still there at the cut begins within it. Neighbours overlap by half a second and are joined where they differ least. Where the cuts are goes by the song, not by the computer: the same song gives the same file everywhere.
- **Why nobody can hear or measure the joins**: a piece begins at a multiple of 128 and 441 samples of the song, because notes begin with the engine's blocks of 128 and the limiter at the end looks at 441 at a time; `studio_seed` sets the engine's random numbers by the place in the song, so noise falls the same way; notes closer than half a sample to the border of a block are moved past it; chorus, flanger, phaser and bit crusher are told how much of the song has passed (`past`). In pieces and in one go then differ by less than -80 dB in every second, mostly -150 (`test/tools/render-pieces.cjs`, with `all` every style and effect). Two exceptions: the bit crusher (-40, it holds other samples) and auto-tune, which stands elsewhere after another past.
- **How many at once**: `SEATS`. Whoever needs several stretches asks for all of them at once (`Promise.all`); they wait for a free seat by themselves.

Live playback has a set of groups in the engine (a `Session`). Every start, stop and jump fades the old set out and opens a new one; edits
made while the song plays go on in the same set. The main mixer belongs to the engine, not to a set (`outlet()`): it replaces what is on the
output, so a second one would silence the first beat of the new set. `sc.purge()` drops everything on its way to the engine, also what was
sent a moment ago; `surely()` in `player.js` therefore repeats the messages that end an old set, or old sets would pile up until the sound
breaks off. A sound does not hear a change in the first 5.8 ms of its life: nothing changes it sooner than `SOON` (`session.js`) after its
start. When something else takes the sound away (a call), the song pauses.

What only one browser does: Firefox may freeze the page when it is asked for `outputLatency` while the engine computes, so `latency` never
asks it; WebKit computes sound ahead of the clock, so the first events of a start are sent later by `engine.lead()`; Safari forgets a click when
what was under the finger is redrawn before the finger is lifted, so the parts of a button take no presses (`button > *` in `style.css`),
and forgets a file field that nothing refers to; on a Mac it sends a pinch as `gesturechange`, the others as a wheel with Ctrl.

The song moves under the person's hands: `follow()` in `model.js` tells where a stretch of it lies after sections were copied, moved or
taken out, and the repeated part and the playhead go along. The playhead jumps through `app.do.song.to`. "Grid: Auto" takes the finest
steps that are wide enough to aim at.

Rules of the page: it is served in a sandboxed frame, so no `alert/confirm/prompt/print/window.open`, no `<a download>`, no
outside requests except Google Fonts; sound and clipboard only from a click; everything from files or the database goes in with
`textContent`; no sideways page scrolling down to 360 px; touch targets about 40 px on touch screens (36 by 42 the smallest); text at least
13 px. When a file of the page does not arrive, or arrives cut off, `index.html` says so and offers to try again; the tools' styles are asked for twice (`tools.js`).

## Putting it online

The page is the private artifact "52songs studio" (address and slug in `CLAUDE.md`). A new version goes to the same one, so that the
address and everything saved in its database stay: `list_files` gives the live version and the checksums; `publish_files` with the slug,
that version as `base_version` and the files of `studio/dist` that differ (`as` = the path inside `dist`; `remove` for files that are
gone). Open pages load the new version by themselves; `main.js` hands over the open song with its changes, the selected block and the playhead. The page
declares `db` (`{path: "", read: "view", write: "admin"}`), `downloads`, `ui` (`claims: "all"`), `user`, `sample` and `dictation` (Claude in the panel), `assets` (recordings), `microphone` (Recording, Live Jam), `speech` (orders to the band by voice) and `room` (viewers vote in Live Jam); a service that comes new is declared before the code that uses it is published (`declare_capabilities` takes the whole list). The declaration stays when a
version is published. What was saved must keep loading: `prepare()` in `model.js` fills in what older
documents lack, `checked()` refuses damaged ones (a new field needs its place in the shapes above it).

## Bringing changes back

The page's database holds one document per song, `songs/w01`: `{v, week, title, src, at, changes: [sentences], project}`; `project` is
the JSON text of `pack(project)`. To apply them ("use my week 1 changes"):

1. Read the document (`db_get`, path `songs/w01`), save it as a file outside the repository, and list the changes:
   `node tools/studio_changes.mjs saved.json`. It warns when `song.rb` was edited after the person's version was saved. The document's own
   `changes` holds the same sentences; blocks that changed in the same way share one.
2. Edit `song.rb` by hand so that it plays them, and `lyrics.md`/`README.md` where words, tempo, structure or times changed.
3. `python3 tools/studio_export.py week-XX`, then `node tools/studio_changes.mjs saved.json --check` until it reports that `song.rb`
   plays exactly the notes of the person's version. Then `tools/check.rb` and `tools/render.rb --vox` as for every song.
4. `python3 tools/studio_build.py`, publish the page again, commit the week.

A document whose `project` is empty means "back to the original". Whatever is about to be replaced as a whole (by a version from another
device, by the original, by a file, or because `song.rb` was revised) is kept first: as `songs/w01/versions/v<time>-<fingerprint>` in the database, and
the last five in the browser. "Export, Earlier versions" lists and opens them. In the browser: `52songs-studio/w01` is the copy of the
song, `52songs-studio/w01/before` the earlier versions, `52songs-studio/w01/skip` the version made with an older `song.rb` that the
person does not want to be asked about again. While the question "Changed in two places" is open, nothing changes behind it; it goes when
another song opens and comes back with its own.

## Licences

The page contains SuperSonic (client and engine: AGPL-3.0-or-later), Sonic Pi synth definitions (MIT; some come from `supersonic-scsynth-synthdefs`, see `data/defs/LICENSE-sonic-pi.txt`) and samples (CC0), recorded instruments cut out of
the sound font MuseScore General 0.2.1 (MIT, parts CC0 or public domain: `src/sounds/instruments/CREDITS.txt`),
how drummers play measured in the Groove MIDI Dataset (Magenta, CC BY 4.0: numbers only, no notes of it),
a table of syllables and rhymes made from the CMU Pronouncing Dictionary (BSD) and SCOWL (`src/words/CREDITS.txt`), LAME (LGPL-2) in wasm-media-encoders (MIT), and for Stem separation Spleeter's four-stem model and onnxruntime-web (both MIT), for Clip mediabunny and its AAC encoder (MPL-2.0, FFmpeg's encoder inside LGPL-2.1); their texts are in `vendor/`. Offering the page publicly as a product means its source must be open as well.

## The first sound

Loading the engine and the sounds takes one to several seconds. Until then a recording sounds (`src/firsts.js`), and the engine takes over at the next bar line.

- A style on the start page: a file with the first 3 to 7 seconds of each of its written tunes (`src/firsts/`, 48 files, made by `node tools/studio_firsts.cjs` in about three minutes). The page plays one only when the song would sound the same (`markOf`), otherwise it begins as without. Test `first-sound` names the ones that are out of date: make them again before publishing (`... trap-0 trap-1`).
- The start page asks for the seven in sight at once and before the tools; after a press the engine waits until the recording is there. Holding the tools back as well made the press no quicker, and the tools up to 2 s later on a slow line. Measure with `speed.cjs` when this changes.
- Play in a song that is open: the bars from the playhead on are computed in the background while nobody does anything (`ahead`).
- `Player.begin` starts the recording inside the click, `Player.play` finds the bar line. The engine runs by the computer's clock and the recording by the sound card's; `Player.measured` finds out how far they are apart with two signals nobody can hear. Without that the join was up to 20 ms off, and differently on every device. When the device drops a block of sound between that and the bar line, the join is off by this block (23 ms), beside the hole that is there anyway.
- `player.playing` is about the engine; `player.sounding` is also true for the recording.

How long a first visitor waits for the engine depends on what else is on the line, so the order matters:

- The start page brings the tools that a pressed style shows first (`FIRST` and the Channel Rack), the others after them.
- A press sets `app.hurry` until the engine plays (8 seconds at most). The engine and the sounds of the pressed song load side by side meanwhile, and all tools but the Channel Rack wait.
- The files that a written tune needs stand alone instead of in a pack (`tools/studio_used.mjs` tells the build which): one of them used to bring half a megabyte of others along.
- A recorded instrument counts as ready with the notes the song plays (`needed` in `engine.js`). Its other notes follow while the song sounds already; an edit that needs one of them asks for it at once.
- A change made in that time cannot be in the recording. One line says that it will be heard in a few seconds. Test: `first-edit`.

## Sound on a laptop

Outputs come and go, the lid is closed, headphones have microphones. Tried with simulated sound cards (`test/tools/mac.cjs`, `test/desk.cjs`), not on a Mac.

- **Other sample rates** cost nothing: the page's contexts stay at 44.1 and 48 kHz, Chromium converts. At 44.1, 48, 96 and 192 kHz the two clocks agree within 3 ms, and the delay is the same as with a context at the rate of the card.
- **The sound stands still** (headphones that connect, sleep): `flow.js` sees the sound clock stay behind the computer's. From 0.35 s on nothing is sent, or all of it would sound at once afterwards. When it runs again the song and the Jam go on where they were heard last. After ten seconds they do not begin by themselves: who opens a laptop in company does not want music. The same when the system suspends the context (`Player.state`). It counts as running again when its own clock has moved for a tenth of a second; how far apart the two clocks are does not tell, for from look to look they part by no more than the timer's 40 ms. What begins again so was not asked for by anybody (`play(from, {again})`): a comparison goes on, Stop leads back to where Play was pressed, and `'gap'` is told before, for who records (`recorder.js`, `hands.js`).
- **A Mac that slept**: `performance.now()` stands still meanwhile, `Date.now()`, which the engine goes by, does not. `Engine.now()` makes up for it; plan everything by that.
- **A recording ends** where the sound broke off or went to headphones with another delay (`Recorder.broken`): what is sung from there on would lie beside the beat. What was sung before is kept. When the whole computer froze, the recording goes on (`src/record/README.md`). A gap from 0.08 s on in the count-in ends it, too: the first beat was planned before it, and the take would come too early by as much. One thing is left: a loudspeaker that stopped for a fifth of a second left the microphone 0.18 s later from then on (PulseAudio), without any clock showing it; the take is off by that and nobody is told.
- **Wireless headphones with their microphone on** play like a telephone. `record/headset.js` knows them by name, group or rate; Recording and Sing it say so, once per visit and device, and offer the computer's own microphone, the Jam takes it by itself.
- **A long way to the ear** (over 0.1 s) is said once per visit to somebody who plays keys, pads or the Jam (`far.js`).

## The engine's clock

Everybody plans by `Engine.now()`, the computer's clock, and tells the engine through `Engine.send(messages, time)`. The engine turns that into the time of the sound card, by counting its samples from the moment at which it set its clock. When the device drops sound it sets it anew, 110 to 140 ms early, or it falls behind by what was dropped; on a busy computer it begins like that. It comes back by about a thousandth of a second per second.

It knows how far off it is, though: `clockDriftUs`, worked out where sound is computed and fetched every 0.15 s. `Engine.keepTime` reads it ten times a second while something is sent, and `send` adds it (`early`), so Jam, Recording, Sing it, the pads and the first sound need to know nothing about it. What sends to the engine past `Engine.send` would not have it. Measured against recorded sound the figure is right within 5 ms, but too high by up to 45 ms for a second after the engine has set its clock: until two figures in a row agree only an error above 60 ms counts, then one above 10. After a dropout all that takes about a third of a second. A rest ends every error, for the engine sets its clock when it wakes.

Two ways that failed: asking the engine and taking the time of its answers (they come later on a busy page, and it took seconds), and keeping a correction over a rest (Sing it came up to 0.1 s late after Stop).

The figure holds in every engine (24 December; how early recorded sound really came, less the figure, at the start, after 200 and 90 ms of dropped sound and after a rest). What stays is no error but the distance between the page's reading of the sound clock and the sound itself, about 0.6 of a buffer:

| | stays, in ms | after dropped sound | after a rest |
|---|---|---|---|
| Chromium (buffer 23 ms) | 13 to 16 | 120 to 140 ms early | right at once |
| WebKit on Linux (tells 2.9 ms) | 2 to 4 | 110 to 140 ms early; for about 0.7 s up to 0.3 s more | half the times it drops a tenth of a second by itself, 0.8 s later, and is up to 0.15 s early from then on |
| Firefox (tells no buffer) | 13 to 14 | right after 200 ms and more, 58 ms late after 90 ms | right at once |

A WebKit that has just begun was found up to 0.9 s early; turning on the microphone stops its sound for a second. A recording is placed by marks played before its first beat, so they must not be played while the error still moves (takes came to lie 15 to 70 ms late): the recorder waits for `Engine.steady()`, at most three seconds. No real Safari has been measured, neither on a Mac nor on a phone.

Test `clock` drops blocks on purpose; `clock`, `first-sound` and `sing-stop` take `webkit` or `firefox` as well (`first-sound` there without the first bars of a week's song in Firefox, which has none).
