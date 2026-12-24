# FL Studio projects

A `.flp` file dropped anywhere, or chosen in the song menu or on the start page, opens as a song of its own; out of a `.zip` with the samples in it. A score (`.fsc`) gives its notes to the open instrument.

| file | what |
|---|---|
| `read.js` | `readFlp(buffer)`: what stands in the file, in beats and factors, nothing of ours. Pure |
| `song.js` | `songOf(flp, {find, put, own, week, title})`: the song, the lines of the table, the recordings of the playlist; `scoreOf(flp)`. Pure |
| `unzip.js` | files out of a ZIP |
| `index.js` | `app.flp`: the door (`open(file)`), samples from the ZIP and the person's folder, the table "What came over" |

## The file

`FLhd`, 6 bytes (kind, channels, ticks per beat), `FLdt`, then events: one byte says what; below 64 one byte follows, below 128 two, below 192 four, above that a counted number. Which event means what stands at the top of `read.js`. Unknown events are skipped and counted (`unknown`). Letters have two bytes from version 11.5 on.

Clicked steps are events of their own (91: the step, for the channel and pattern named before it); notes stand in 224. In version 9 a pattern lies in the playlist row 999 minus its number, and only recordings have rows. A recording's entry is in milliseconds. A mixer name stands before the insert it belongs to. A project can hold several playlists: the first one with something in it is taken.

**How sure this is.** The layout comes from what others wrote down in public (numbers and sizes only, no code was taken: those programs are GPL) and from real files: the examples of the projects node-flp and PyFLP, versions 9.0, 9.1, 11.1 and 20.8. All 30 of them open, and a second reading written on its own found the same 5135 notes, blocks, channels and tempos. They are not in this repository. Three whole songs among them play from beginning to end. Not tried on a real file: versions 12 to 20.7 and 21 and later (the length of a playlist block is found by a number that stands in every block), recordings in version 12 and later, projects out of a ZIP. By nobody's ear: volumes. FL's scale is not described, so they are near at best. Level, pitch and length that were set on single clicked steps are not read.

## Rules

- Channels that sound like a drum (by name, then by the name of the sample) become the rows of one kit, the others an instrument each. A drum machine on the keys of one channel (FPC, or a channel called "Drums") becomes a row for each kind of drum. A channel whose name and sample say nothing is chosen by its notes: low is a bass, chords are keys, the rest a lead. The table says so.
- A pattern becomes one loop per instrument, with the same name. Patterns that are not in the playlist are named in the table; without any playlist the patterns stand one after the other.
- FL's slide is a note that pulls the sounding notes of its colour to its pitch: here a pitch line in those notes (`slid`).
- FL's own factory sounds are not brought along. Only the person's own files are used, out of the ZIP or their folder.
- The table is kept in this browser (`52songs-studio/flp`, the last 20 songs) and opens again from the song menu.

Tests: `flp.test.mjs` (also 1500 damaged files), `flp.cjs` (drop, choose, ZIP, folder, score, phone).
