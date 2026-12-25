# Pitch and time

What there is: **pitch slides** within notes, **time effects** on blocks, sections and any stretch, and **recordings in tune and in time**. The piano roll itself (`../roll.js`) belongs to this part too.

## The pitch line of a note (`../bend.js`)

`note.s = {p: [[at, up, curve?], ...], v: [from, depth, rate, grow]}`, either part may be missing.

- `p`: points; `at` beats after the start of the note, `up` semitones from its pitch, `curve` the way to this point: missing = smooth, 0 = straight, above 0 = late, below 0 = early.
- `v`: vibrato from beat `from` on, `depth` semitones up and down, `rate` times a second, fully there after `grow` beats.
- `B.at(s, beat, secondsPerBeat)` is the line; everything else (engine, exports, piano roll) is measured against it.
- A note with a line follows it instead of the pitch changes its sound was composed with. Changing the length of a note keeps what happens in its second half at its end (`refit`).

Edits in `model.js`: `bendNotes`, `slideNotes` (into the next note), `joinNotes` (several notes become one that glides).

## Who plays it

| sound | in the page and its files | Sonic Pi script | MIDI |
|---|---|---|---|
| synths with `note_slide` | ramps of the synth itself | the same ramps | pitch wheel, a step every 5 ms, range told by RPN 0 |
| samples | `studio_glide_mono`, `studio_glide_stereo`: speed and pitch move together, as on a turntable or in a gliding 808 | Sonic Pi's pitch shifter, rougher | the same |
| `pluck` | `studio_pluck` | straight, the script says so | the same |
| `piano`, noise | cannot slide, the panel says so | | |

The synths are `data/defs/studio_*.py` (`python3 tools/studio_defs.py`). Notes without a line use none of them: such songs sound exactly as before.
In MIDI a bent note that sounds together with others of its instrument gets a free channel with the same program; with none left it stays straight.

## In the page

`lines.js` is a layer of the piano roll: it draws the lines, and while Slide is on (button beside the pencil, key G) it takes the mouse and the finger. `index.js` is the panel: ready-made lines, their
numbers, every point in numbers. Drum hits slide by the panel only. `ops.js` is the operation `slide` for Claude; `score.js` writes lines as `[E2@0 E2@1.5 G2@2]`.

## Measured

Rendered pitch against the drawn line: sine and 808-like samples within 4 cents on a slow slide and 12 on 28 semitones a second (3 ms late); saw, pulse and triangle follow as closely, but these synths of Sonic Pi sound 20 ms late as a
whole, with or without slides. Detuned and FM sounds have no single pitch to measure. Tests: `test/tools/tune.test.mjs`, `test/tools/tune.cjs`.

# Time effects (`../times.js`)

Stutter, faster and faster, half speed, tape stop and start, backwards, there and back, scratch, scratch with cuts, gate, gate in a pattern, pump, silence, or a curve drawn by hand.

`{t, len, k, d?, a?, cy?, p?, v?}`: from beat `t` for `len` beats, kind `k`, step `d` in beats, strength `a` 0..1. `p: [[x, y, bow?], ...]`: at beat x of a cycle of `cy` beats the sound of beat y is heard, never later than x. `v: [[x, level, bow?], ...]`: how loud. Without `p` and `v` the curves follow from the kind (`KINDS`, `curves`); a new effect gets the step and, for the gate in a pattern, the bar (`cy`) that go with the meter (`fitting`), an effect without them keeps those of 4/4; `heard(e, beat)` is what everything is measured against.

- `project.times`: with `id`, and `track` for one instrument; without it the whole song. `clip.e`: on a block, `t` from its start; they are moved, copied, cut and resized with it. A key (`find`, `change`) is the id, or `clip/id`.
- Where two on the same instrument meet, the later one takes over; one on the instrument wins against that of a block (`lanes`). Song edits (sections, inserted and removed bars) take them along (`open`, `close`, `taken`).
- Engine: `data/defs/studio_time.py`, one for each instrument that has any, on its bus after the effects of its loops and before its mixer channel; for the whole song before its level. It writes the sound into a memory of 4, 8 or 16 s and reads it with two readers that take turns, 4 ms from one to the other. Songs without time effects have none of it and stay as they are. It is told each piece of a curve ahead of time (`timed`, `Session.tape`), live as in files.
- Not heard: while only the open loop plays. Backwards and scratches use what was played just before; where playing begins in the middle of one, the song runs on as it is for that moment.
- MIDI and Sonic Pi: left out, the script and the page say so.

`time.js` is the panel, `curve.js` the curve to draw, `bands.js` the timeline, `form.js` what both panels share. For Claude: `time_effect` in `ops.js`; the overview of the song lists them.

Measured: rendered sound against the curve within 0.03 % of its level (scratches 2 %), sound outside an effect bit-identical, effects 1 ms from the beat, up to 3 ms live, no clicks. A tape stop ends below what can be heard: the low cut of the whole song takes the last of it. Tests: `test/tools/tune-sound.cjs`, `test/tools/tune-time.cjs`, `test/tools/tune.test.mjs`.

A cut effect stays the same effect: a piece keeps `full` (how long the whole one is) and `off` (where in it the piece begins), so sections, blocks and a second effect on top can cut it without changing what is heard, and pieces that meet again grow together (`grown`). Pulling a piece longer or shorter makes it an effect of its own. Effects in a loaded song that make no sense are left out (`mended`); the song is not refused for them.

## Voice: recordings in tune and in time

| file | what |
|---|---|
| `voice.js` | pure: `track` (pitch every 5 ms), `notes`, `shifts` (the new pitch curve), `marks`, `sing` |
| `plan.js` | pure: what is done to the notes (fix to the key, move, cut, join, line up, stretch), and `planned` and `arrived`, which put it and its sound into the song |
| `voice-worker.js` | both, away from the page; keeps the open recording, so that a change takes only the singing |
| `voicing.js` | the open recording: loads it, has it sung anew, keeps the song and the sounds in step |
| `sheet.js` | the panel "Voice" beside the piano roll, with its rows, keys and ruler |
| `tuning.js` | the page "Voice" of the side panel |

- **Finding**: YIN's difference function on a copy at about 11 kHz gives up to five candidates for each moment; the cheapest way through all of them decides, which is what keeps octaves right; then each is measured again at the full rate. 60 to 1400 Hz, one voice at a time.
- **Used by others**: Stem separation finds melodies with `track(x, rate)`. Its `f` stays semitones (0: nothing sung), one value every `HOP` seconds; tell that part before it changes.
- **Singing**: TD-PSOLA. The sound is taken apart into single vibrations and put together at other distances; the vibrations stay as they are, so vowels do, too. Where nothing is changed every sample stays the same.
- **The note's pitch** is the mean of its steady part. "Fix it to the key" moves that (`to`); up to "natural" everything inside a note stays, beyond it slow drift (`flat`) and vibrato (`vib`) go. A singer who is a little flat all the way through is measured by their own tuning (`drift`). 
- **Times**: with at most a consonant between two notes, the neighbour gives way and the consonant keeps its length.
- **In the song** a tuned recording is a recording of its own: `samples[name].of = {src, dur, notes, k?, x?, g?, due?}` says which one it was made from and how. The original stays in the browser and with the page (`roots` in `model.js`).
- **Notes first, sound later**: a change is one step in the song at once (`planned`), with `due` until its sound has been sung; then the sound goes under it without a step of its own (`arrived`). So undo, quick changes, another recording or another song in between lose nothing: whatever is `due` in the open song is sung, whenever that is. Until then the sound before plays, also in a file that is saved in that second.
- **Many versions**: every change makes a new sound. Only the one still in use after 20 seconds goes to the page (`Keep.slow`); once the song has another one, it leaves the page again (`Keep.retire`; only versions of the open song, marked `draft` and `week`); in the browser stay those in use and the newest twelve. One that is missing is sung again from the original (`Voicing.remake`), on another device, too.
- `m` of a note: set by hand and left alone by "Fix it to the key" for the whole recording. 1 its pitch, 2 its vibrato or how straight it is.

`app.tune.fix(clip, x = 0.4)` tunes a block of a recording in one go, says what it did, and resolves with true when notes were moved: for the message after a recording.

Sung in another key than the song's (`foreign` in `plan.js`): the page asks whether the voice, the song or nothing shall move; in a song without notes the song simply takes the key. Measured on made-up lines of 20 notes that miss by up to half a semitone: asked without reason in 0 to 1 % (blue notes over a major key: 14 %), another key noticed in 50 to 100 %, and then named rightly in 85 to 99 %. Short or very loose lines are missed more often. `bent` is the second net: when many notes had to move far in different ways, the message says so and offers Undo. `up` in `of` is how far the whole voice was moved (`app.tune.move(clip, semitones)`, the minus and plus of the block and of the panel Voice); "Fix it to the key" starts from there.

`app.tune.finish(clips, x = 0.4)` ("Make it sit in the song", "Fix the voice" of the chat) does it all: in tune, in time (`inTime`) and at a level about 3 dB in front of the band between 300 Hz and 5 kHz while the voice sings (`seat.js`; 12 seconds of the song are computed for it, not in Firefox, which says so). The sound is made first; then it is a change with a before and an after (`app.takes.propose`) that says in the person's words what was done, and resolves with these words. A voice is only turned down when it stands more than 6 dB in front (`FORWARD`). What sits already is left alone.

`app.tune.settle(clip, x, tell, { tuned, seated })` is the same for the singing screen, without that bar: there the two buttons "As I sang it" and "In tune" are the before and after.

The message after a recording offers it (`record/recorder.js`). The whole way in the page (`test/tools/tune-finish.cjs`: record, stop, one press; an artificial singer over week 1): 5 s after the stop, 12 of 12 notes in the key, 9 ms beside the beat instead of 80, 3 dB in front of the band.

Measured (`test/tools/tune-singer.test.mjs`, on an artificial singer whose pitch is known, `singer.js`): half of all moments within 2 cents, 95 % within 7.3; no octave errors, also with breath and noise; corrected notes within 0.6 cents; at the gentle end (up to "natural", the default) vibrato, slides and falls stay: 95 % of every note within 7.4 cents of its own line, only moved; vowels within 4.5 dB of a voice that really sings there, four semitones away. Three minutes take about 4 s to find and 1 to 2 s to sing. An octave up, the lower octave stays more than 70 dB below the note. Not measured: real singers.

Notes shorter than about 0.12 s in a quick run are taken together with their neighbours. Not there: chords and several voices at once; Claude cannot tune recordings by itself; whispering and rapping have no pitch to move.

## The piano roll (`../roll.js`)

Notes for melodic instruments, a grid of sounds for drums, below it the level of every note (folded away where the window is low). `open` is what it shows: the loop `q`, its track, the block `c`, `shift` (semitones added by block and track) and `base` (the beat of the song where beat 0 of the loop lies). Bars on the ruler are those of the song at the block, pitches those that are heard there.

Rows keep their height as long as the same loop is open, and the view scrolls only when a changed note would leave it. With the key lock on, moved notes climb steps of the key and new ones land in it. Notes outside the key are hatched. The bar line names the chords (`chordAt` of the Brain). "Always draw" in the menu of the right mouse button keeps the pencil on for good (`keep`).

`../tune/notes.js` adds to the menu of the notes: cut into equal parts, a chord of the key, strummed or one after the other, half straightened, the selected notes large.

On a pitch line: pull a note and the line leaves it where it was taken; pull a round point to move it, a diamond to bend the way; twice on a line makes a point, twice on a point removes it. On the curve of a time effect: draw across it, or pull points; keys: left and right from point to point, up and down move it, Enter adds one, Delete removes one.

## With real voices

Two short recordings of untrained singing, 9 and 12 s: vocadito_10 and vocadito_14 of the data set vocadito (Bittner and others, 2021), CC BY 4.0 according to its authors, taken from the tests of github.com/spotify/basic-pitch. They were used for measuring only and are not in this repository. Two voices, no trained one, no high one: everything here rests on little.

- The line of the pitch agrees with a second method (strength of eight overtones) in 97 and 96 % of all places within half a semitone; an octave apart in 0.1 and 0.5 %. While somebody sings ("Sing it"): 99 and 98 % against the careful analysis.
- People slide much further than the artificial singer, over 5 to 10 semitones in 0.15 to 0.2 s. These slides were cut into notes of their own and bent by the tuning. Now a piece that is on its way even in its calmest quarter belongs to its neighbours (`notes`), and the pitch of a note is where the voice rests (`centre`).
- Tuned at the usual strength, the voice lands within 1 to 2 hundredths of a semitone of what was asked (middle; 95 %: 17). Breaths and consonants are the same samples as before in 94 % of the time, no clicks, the vowels stay; above 1.8 kHz it is about 1 dB duller, at the very top 1.5.
- The key cannot be told from the singing alone: both miss every key by 30 hundredths on average, and two or three keys fit equally well. The page asks "You sang this in ..." for one of the two over eight of the twelve major keys, for the other over one, and never over F sharp or B, which fit best.
- "Make it a record" pressed an even voice flat and lifted the consonants by up to 8 dB. Now the compressor goes by how uneven the voice is, and consonants beside a note are held back: even voice 7.9 to 5.9 dB between loud and soft, consonants 1 dB up; uneven voice 14 to 10, consonants still 7.6 up.
- How strictly to tune: at 0.3 still 24 and 14 % of the notes are more than 25 hundredths beside the key, at 0.4 none (middle 8 and 7 hundredths), at 0.5 all are exactly on it. Up to there each note moves as a whole, and vibrato and the wandering inside it stay entire. At 0.6 a fifth of both is gone, at 0.75 half of the vibrato, at 1 all of it, and the pitch then jumps between notes. So the usual strength is 0.4 (`USUAL` in `plan.js`). Where it begins to sound like a machine to somebody, only listening can say.
