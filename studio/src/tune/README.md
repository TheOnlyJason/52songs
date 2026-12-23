# Pitch and time

What there is: **pitch slides** within notes. To come: time effects on blocks and stretches, pitch correction of recordings (`studio/PLAN.md`).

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
