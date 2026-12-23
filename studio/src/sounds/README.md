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

## For other tools (`app.sounds`)

- `find(text, {project, track, row, kind, like, limit})` -> `[{sound, why}]`, with `seat`, `fits`, `none`, `unknown` on the list. `await listen(project)` first makes "darker than yours" a measurement instead of a guess.
- `put(project, trackId | null, soundId, {row, name, level})` -> `[project, trackId]`; `row: 'new'` adds a row to a kit. The operation `sound` also sets the level so that it is as loud as what it replaces.
- `voice(sound, bpm)`, `needs(sound)`, `now(project, track, row)`, `open({track, row, words, kind})`: the panel, for this instrument.

## Limits

- "Fits" compares spectra, pitches, lengths and starts. It knows nothing of taste.
- `hoover` of Sonic Pi writes into the neighbouring channel of the engine: not used. Its `piano` goes flat above E6: not offered there (`range`).
