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

**How sure this is.** The layout comes from what others wrote down in public (numbers and sizes only, no code was taken: those programs are GPL) and from general knowledge of the format. It has been tried only on files that `test/tools/flp-write.mjs` writes, never on one that FL Studio wrote: there was none to be had here. What is most likely to be wrong, in this order: the shape of a playlist block in versions 21 and later (its length is found by a number that stands in every block), where a recording enters (`from`), the scale of volumes, the number of rows in the playlist, sections from markers.

## Rules

- Channels that sound like a drum (by name, then by the name of the sample) become the rows of one kit, the others an instrument each. A channel whose name and sample say nothing is chosen by its notes: low is a bass, chords are keys, the rest a lead. The table says so.
- A pattern becomes one loop per instrument, with the same name. Patterns that are not in the playlist are named in the table; without any playlist the patterns stand one after the other.
- FL's slide is a note that pulls the sounding notes of its colour to its pitch: here a pitch line in those notes (`slid`).
- FL's own factory sounds are not brought along. Only the person's own files are used, out of the ZIP or their folder.
- The table is kept in this browser (`52songs-studio/flp`, the last 20 songs) and opens again from the song menu.

Tests: `flp.test.mjs` (also 1500 damaged files), `flp.cjs` (drop, choose, ZIP, folder, score, phone).
