# Pitch and time

What there is: **pitch slides** within notes, and **time effects** on blocks, sections and any stretch. To come: pitch correction of recordings (`studio/PLAN.md`).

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

`lines.js` is a layer of the piano roll: it draws the lines, and while Slide is on (button beside the pencil, key B) it takes the mouse and the finger. `index.js` is the panel: ready-made lines, their
numbers, every point in numbers. Drum hits slide by the panel only. `ops.js` is the operation `slide` for Claude; `score.js` writes lines as `[E2@0 E2@1.5 G2@2]`.

## Measured

Rendered pitch against the drawn line: sine and 808-like samples within 4 cents on a slow slide and 12 on 28 semitones a second (3 ms late); saw, pulse and triangle follow as closely, but these synths of Sonic Pi sound 20 ms late as a
whole, with or without slides. Detuned and FM sounds have no single pitch to measure. Tests: `test/tools/tune.test.mjs`, `test/tools/tune.cjs`.

# Time effects (`../times.js`)

Stutter, faster and faster, half speed, tape stop and start, backwards, there and back, scratch, scratch with cuts, gate, gate in a pattern, pump, silence, or a curve drawn by hand.

`{t, len, k, d?, a?, cy?, p?, v?}`: from beat `t` for `len` beats, kind `k`, step `d` in beats, strength `a` 0..1. `p: [[x, y, bow?], ...]`: at beat x of a cycle of `cy` beats the sound of beat y is heard, never later than x. `v: [[x, level, bow?], ...]`: how loud. Without `p` and `v` the curves follow from the kind (`KINDS`, `curves`); `heard(e, beat)` is what everything is measured against.

- `project.times`: with `id`, and `track` for one instrument; without it the whole song. `clip.e`: on a block, `t` from its start; they are moved, copied, cut and resized with it. A key (`find`, `change`) is the id, or `clip/id`.
- Where two on the same instrument meet, the later one takes over; one on the instrument wins against that of a block (`lanes`). Song edits (sections, inserted and removed bars) take them along (`open`, `close`, `taken`).
- Engine: `data/defs/studio_time.py`, one for each instrument that has any, on its bus after the effects of its loops and before its mixer channel; for the whole song before its level. It writes the sound into a memory of 4, 8 or 16 s and reads it with two readers that take turns, 4 ms from one to the other. Songs without time effects have none of it and stay as they are. It is told each piece of a curve ahead of time (`timed`, `Session.tape`), live as in files.
- Not heard: while only the open loop plays. Backwards and scratches use what was played just before; where playing begins in the middle of one, the song runs on as it is for that moment.
- MIDI and Sonic Pi: left out, the script and the page say so.

`time.js` is the panel, `curve.js` the curve to draw, `bands.js` the timeline, `form.js` what both panels share. For Claude: `time_effect` in `ops.js`; the overview of the song lists them.

Measured: rendered sound against the curve within 0.03 % of its level (scratches 2 %), sound outside an effect bit-identical, effects 1 ms from the beat, up to 3 ms live, no clicks. A tape stop ends below what can be heard: the low cut of the whole song takes the last of it. Tests: `test/tools/tune-sound.cjs`, `test/tools/tune-time.cjs`, `test/tools/tune.test.mjs`.

A cut effect stays the same effect: a piece keeps `full` (how long the whole one is) and `off` (where in it the piece begins), so sections, blocks and a second effect on top can cut it without changing what is heard, and pieces that meet again grow together (`grown`). Pulling a piece longer or shorter makes it an effect of its own. Effects in a loaded song that make no sense are left out (`mended`); the song is not refused for them.
