# Loops

A loop that is dropped in, chosen or used from one's own sounds is there in the tempo and key of the song, as long as its bars, and follows when the song changes. An empty song takes tempo and key from the loop instead. A MIDI file becomes instruments.

| file | what |
|---|---|
| `ear.js` | `hearLoop(left, right, rate, name)`: null when it is no loop, else `{from, seconds, beats, hits, drums}` or with notes `{..., key, sure, others, chords: [[beat, root, 'm' or '']]}`. Pure |
| `stretch.js` | `refit(channels, rate, {from, seconds, to, up, hits, drums})`: another length and height. Pure |
| `follow.js` | what a loop has to be in this song (`target`), its words, its chords for the Brain. Pure; `model.js` uses it in `setSong` |
| `worker.js` | both beside the page |
| `midi.js` | MIDI files. Pure |
| `flip.js` | notes as a recording: what sounds, the ways to go on, there and back. Pure |
| `flips.js` | `app.flips`: `flip(clips, title)`, `turn(clip, way)`, `pads(clip)`, `back(clip)`, `ways(clip)` (the dialog) |
| `index.js` | `app.loops`: `drop(sound, {t, track})`, `use(own sound)`, `tried(about, {t, until})` (the song with a loop fitted, without changing it), `keys(clip)` (the likely keys by ear), `midi(file, beat)`, `of(clip)`, `entries(clip)`, the tag on the block |

## In the song

A loop is a recording with `samples[name].of = {src, dur, at, up, loop: {from, seconds, beats, heard, hits, key?, sure?, others?, chords?, drums?, follow, lift?}, due?, g?}`: made from `src`, fitted to `at` BPM and moved by `up` semitones. `beats` is how it is counted in this song, `heard` how it was counted alone.
With `follow`, `setSong` keeps its length in beats and sets `due`; the new sound comes as soon as it is made and takes no step of its own, like a tuned voice. `follow: 0` is the loop as it was: an ordinary recording that lasts as many seconds as it does.
Where nothing has to change, `src` is the file itself. The block of a fitted loop can be pulled longer and goes round. `harmony.js` hears `chords` like written notes, so Ghostwriter, Arranger and checks fit it.

## How

- **Length**: files of a collection are cut to whole bars, so a round number of beats at a round tempo counts most, then whether the onsets lie on its sixteenths, then the name of the file (`140bpm`, `F#min`). Twice or half as many beats is the usual doubt and does no harm: the count that needs the least stretching is taken.
- **Stretching**: hits and held sound are told apart (a hit is a line across all pitches, a note a line along the time). Hits are played as they are at their new places and are not moved in pitch; the rest goes through a phase vocoder with locked peaks and is resampled for the pitch. Pure drum loops are only cut at their hits.
- The end runs into what would have come before the start, so a loop has no seam.

## Measured

- Made-up chord loop, 100 BPM in A minor, dropped into 142 BPM in F minor (in the page): strongest partials within 0.1 cents, everything else 25 dB under them, drums within 5 ms, there after 2 s; from 142 to 120 BPM in 1.4 s, the same limits (4 cores at 2.1 GHz).
- 450 loops of 2, 4 and 8 bars cut out of 13 songs (whole, rest, drums, bass): 384 are taken for loops; 363 with the right number of beats or half or double, 20 of week 12 (6/8) counted in threes, one wrong. The others go into the song as recordings.
- Silence or MP3 padding around a loop, 5, 6 and 7 bars and waltzes are found (made-up loops); any number of beats with the tempo in the name (`128bpm`). Not found: a loop with a pick-up before its first beat; swing and triplets are counted double or in threes. In a song in 3/4 a loop in 4/4 does not meet its bars, and the message says so.
- Key by its set of notes, loops with 4 or 8 bars without a key in their name. Where the notes of another key fit nearly as well (margin below 0.004), the tag says that the key is not sure: right in 22 of 44 (whole, rest). Elsewhere: right in 100 of 108. The right one is among the three that "Which key fits?" plays against the song in 148 of 152. A bass alone: 31 of 75, among the three in 67. How the notes are weighed and where the line lies was chosen on these songs.
- Chords, root of each bar: 75 % where there is a bass, 37 % without one.
- Named as a voice, or with fewer than three clear hits and no `bpm` in its name, a file stays a recording; "Fit it as a loop" in the menu of its block fits it all the same.
- Not measured: real loops out of a collection (there were only those that come with Sonic Pi), nobody has listened.

# Flip it: what was made here as a sample

In the menus of blocks, instruments and sections, and for the whole mix. The chosen blocks are recorded through their channel (with what they step back for, `duck`) and muted; the recording lies on a row of its own: `samples[name].of = {at, flip: {clips, from, to, way, beats, sum}}`.

- `sum` stands for everything that the blocks sound like. Another sum, by a note, a knob or the tempo, and the recording is made anew, without a step of its own. Undo finds the one before.
- `way`: `plain`, `back` (the first note ends on the beat after the stretch), `half`, `down`, `grains`. On pads: its hits where there are 4 to 16, else sixteen even pieces moved to the nearest hit. Pads keep the sound they were cut from.
- "Back to the notes" gives the song from before, byte for byte. Copies of the recording elsewhere stay, as ordinary recordings, and so does whatever else lies on its row.
- `minded()` in `follow.js` runs after every edit: when a recording is gone, by its block, its row or its section, its notes wake up, unless pads made from it still play (`samples[name].beneath`); put back, they sleep again; a sleeping block that is cut in two takes both halves along; when bars are put in or taken out, `put` says where each piece of the recording has to look in the new sound.
- A song that is put together anew (`arrange/asleep.js`) has the notes asleep under every place the recording plays in, and each place a sound of its own to mind them (the same file): "Back to the notes" in one chorus leaves the others alone.
- When all notes beneath are deleted, or do not fit (backwards or half as fast, and only a piece of it plays; or the same instrument plays there), it is an ordinary recording from then on, and "Back to the notes" is not offered.
- The Brain goes on hearing the notes beneath, except at half speed.
- Not in Firefox: it cannot compute instruments apart (`renderParts`).

Measured, 8 bars at 142 BPM: a melody against its recording 39 dB apart, level within 0.02 dB, begins on the same sample; made in 2.2 s for 13.5 s of music, anew 2.5 s after a note was changed; a reversed part ends 4 ms before the bar line; pads within 0.1 ms of their place. Drums and sounds made of noise are different every time they play, so there the difference says nothing.
A long song takes longer: about a sixth of its length on 4 cores at 2.1 GHz.

Tests: `node studio/test/tools/flip.cjs`, `node --test studio/test/tools/loop.test.mjs`, `node studio/test/tools/loop.cjs`.
