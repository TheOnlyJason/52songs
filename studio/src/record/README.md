# Recordings

The person's own sound in the song: files that are dropped or chosen, later the microphone and played notes.

| file | what |
|---|---|
| `files.js` | a sound file becomes a recording: read, waveform, FLAC, kept. `store(channels, rate, about)` for sound that is in memory, `take(file)` for a file |
| `flac.js`, `flac-worker.js` | FLAC without loss, pure, in a worker. Checked bit by bit against another decoder |
| `waves.js` | the waveform of a recording: 150 highest and lowest points a second, how loud, where it begins |
| `keep.js` | keeps each recording of the open song in this browser and with the page; knows how each one stands |
| `index.js` | the tool: dropping, menus, fades, a missing recording found again |
| `panel.js`, `style.css` | the panel at the side |

## What others can use

`app.record.store(channels, rate, { name })` keeps sound (Float32Arrays) and resolves with `{src, dur, channels, name, wave, gain}`; `app.record.place([sound, ...], { t, track, trackName, role, label })` puts it on the timeline in one step that can be undone. `app.record.waveOf(src)` is the waveform (`state`: loading, ready, missing, broken). `blobs.get(src)` in `../blobs.js` gives the FLAC file, from this browser or from the page. `app.takeFiles(files, { t, track })` does the same as dropping.

## How it is stored

- In the project: a track of kind `audio`, a sample with `src: 'own:<id>'`, a loop with one note as long as the sound, and blocks. A block has `off` and `len` (trimmed), `fi` and `fo` (fades in beats; `fa` and `fz`: how much of them lies before and behind the block, after a cut inside a fade; `fadeAt()` in `model.js` gives the level) and `tk: { k, at }` (several takes in one long sound: `at` are their beginnings in beats, `k` the chosen one; `off` counts from the start of the sound).
- `<id>` comes from the file's bytes, so the same sound has the same name everywhere.
- In this browser: IndexedDB. With the page: files of the page (`assets`), at most 9 MB of sound each, found by the document `recordings/<id>` of its database. The page has to declare `assets`.
- Lossy files are kept with 16 bit, WAV and FLAC with what they have, up to 24. At most 20 minutes each. All recordings of a song together: about half an hour in stereo, an hour in mono.
- A recording keeps its length in seconds when the tempo changes; its place counts in bars.
- Fades are straight lines and part of the voice's envelope, so they are the same live and in every file. A cut alone is not heard, inside a fade either. (An envelope has three points: a block entered inside its fade in and left inside its fade out, with a level stretch between, is not exact.)
- The song plays at once without a recording that still has to come from the page; `Player.renew()` brings it in. A damaged or missing one is left out, never the song.

## Tests

`record.test.mjs` (blocks, cuts, fades, takes, tempo, FLAC, headers), `record.cjs` (the real page with a mouse; what is heard, live and in a file; kept, missing, found), `record-phone.cjs` (finger, keys, files, full page), `record-keep.cjs` (deleted, lost, no room, no answer, damaged). M4A could not be tried: the test browser cannot read it, Safari and Chrome can.
