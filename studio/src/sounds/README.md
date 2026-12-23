# Sound Finder

Finds a sound for a wish ("a darker 808 that fits this kick"), lets the person hear it in the song and puts it there.

| file | what |
|---|---|
| `library.json` | the sounds, written by `tools/studio_sounds.py`; never by hand |
| `library.js` | loads it; `put()`: a sound into a song. Notes, accents, sides, slides and octave of the part stay (pure) |
| `measure.js` | a sound in numbers: `features(left, right, rate, {held, note})` (pure) |
| `now.js` | what an instrument or drum row sounds like now: `now()`, and `listen()`, which plays it unheard and measures it (not in Firefox: there it stays a guess, the middle of its kind) |
| `find.js` | the search: `read()` the words, `seat()` the place it goes to, `find()` (pure, at once) |
| `try.js` | the song with a sound tried out, with a few bars of its own when it is a new instrument (pure) |
| `plain.js` | stand-ins for the studio's own synths in the exported Sonic Pi script (pure) |
| `mine.js` | the person's own files: what kind of sound it is, tempo and hits of a loop, a sound made of it, a loop cut into its hits (pure) |
| `own.js` | reads, measures and keeps them, brings them back when the page opens |
| `instruments/` | recorded instruments and kits, one MP3 each; written by `tools/studio_instruments.py`, licence in `CREDITS.txt` |
| `panel.js` | the panel |

## The library

`tools/studio_soundlist.py` is the table (kind, name, words, layers); `tools/studio_sounds.py` plays every sound with the page's own engine, measures it over
its range, makes all of a kind equally loud and writes `library.json`. What it prints with a colon after the name needs a look: out of tune, uneven, does not end.

```bash
python3 tools/studio_defs.py                 # after a change to a synth in data/defs/
python3 tools/studio_sounds.py --needs       # the table without numbers, so that the build brings the synths and samples along
python3 tools/studio_build.py
python3 tools/studio_sounds.py [--list|ids]  # measures what changed (30 s for everything)
```

A sound: `{id, name, kind, tags, voice, f, range?}`. Times are written at 120 beats a minute; `voiceAt(sound, bpm)` keeps the seconds at another tempo, so never copy `sound.voice` into a song.
`f`: `db` loudness, `hz` pitch, `bright` the middle of what an ear hears, `top`, `low` (share under 150 Hz), `attack` ms, `decay` and `len` s, `punch` dB, `noise`, `width`, `bands` (third octaves), `hit` (the first 90 ms of a low sound).

## Recorded instruments

`tools/studio_instruments.py FONT.sf3 [names]` cuts them out of the sound font MuseScore General 0.2.1 (package `musescore-general-soundfont`): it picks notes, trims, finds or
mends the loop, measures pitch and level, and writes one MP3 with all notes behind each other and `studio/data/instruments.json` (the zones). A click 0.05 s after the start tells
the page how much silence its MP3 decoder adds. The file is fetched at the first use of the sound and cut into one buffer per zone.
The font has one recording per pitch: soft notes are the same recording, duller (`soft`). A real second recording for strong notes would need another source.
Budget: 40 MB and 150 files for all sounds; now 35 MB, 140 files. After a change listen for it with the tests: pitch and level of the whole range, clicks in the loops, silence after the end.

## The person's own sounds

A file is read by the browser, cut at its silence, measured like the library and kept with `app.blobs`; its kind is the one of the most similar library sounds. It is in the song as
`own:<id>`, so a song that uses it needs the same device or a saved file that carries it.

## For other tools (`app.sounds`)

- `find(text, {project, track, row, kind, like, limit})` -> `[{sound, why}]`, with `seat`, `fits`, `none`, `unknown` on the list. `await listen(project)` first makes "darker than yours" a measurement instead of a guess.
- `put(project, trackId | null, soundId, {row, name, level})` -> `[project, trackId]`; `row: 'new'` adds a row to a kit. The operation `sound` also sets the level so that it is as loud as what it replaces.
- `voice(sound, bpm)`, `needs(sound)`, `now(project, track, row)`, `open({track, row, words, kind})`: the panel, for this instrument.

## Limits

- "Fits" compares spectra, pitches, lengths and starts. It knows nothing of taste.
- `hoover` of Sonic Pi writes into the neighbouring channel of the engine: not used. Its `piano` goes flat above E6: not offered there (`range`).
