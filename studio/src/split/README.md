# Stem separation

Drop a song, get vocals, drums, bass and the rest as recordings on the timeline or as WAV files. Everything happens in the person's browser.

| file | what it does |
|---|---|
| `index.js`, `style.css` | the panel; "Split into vocals, drums, bass and rest" in the menu of a recording; `app.split.open(file)` |
| `run.js` | loads the networks (33 MB, at the first use), starts and stops the workers, progress, time left |
| `worker.js` | takes the song through the networks piece by piece |
| `net-worker.js` | one or more networks in onnxruntime (WebAssembly, one thread each) |
| `core.js` | the arithmetic: spectrum, pieces, sharing out, back to sound. Pure |
| `find.js` | tempo, first beat and bar, key, from the finished parts. Pure |
| `notes.js`, `notes-worker.js` | one voice (a bass, a melody) into notes. Pure; the worker runs it beside the page |
| `place.js` | the parts as recordings in a project, their first bar on a bar line. Pure |

What the modules give each other:

- `split({left, right}, {want, per, like, onProgress, signal})` in `run.js` uses up `left` and `right` and gives `{files: {name: WAV file, 16 bit}, scale, took, found}`; `want`: names of stems, or `backing` (all but the vocals).
  `scale` is how much quieter the files are than the song. `onProgress({stage: 'load' | 'start' | 'split' | 'listen', done: 0..1, left: seconds or null})`.
- `find(parts, {per, rate, like})` in `find.js`: parts are `Int16Array`s, left and right in turn; `per` beats of a bar; `like` a tempo to prefer when it fits as well. Gives `{tempo: {bpm, first, sure, steady, others} or null, bar, key: {key, sure, others} or
  null, start}`; `first`, `bar` (where the first bar begins) and `start` (the first sound) in seconds, `sure` and `steady` 0 to 1, `others` what could be meant instead.
- `follow(x, n, range, rate)` in `notes.js`: `x(i)` gives a sample. Gives `{pitch, level, r: 100}`, 100 values a second, MIDI numbers with fractions (0: none) and dB. `notes()` makes `{off, notes: [{at, len, n, v}]}` of it, in seconds.
- `placed`, `noted` and `onGrid` in `place.js` take a project and give a new one, or a beat. `at` is the beat where the recording begins and may lie before the song; `under` is the block that the parts come from and that falls silent.

## The model

Spleeter's four-stem model (Deezer; release v1.4.0; the paper in its repository puts source code and pretrained models under the MIT licence). `tools/studio_split.py` makes the page's files
from the published ones during the build: checksum, checkpoint read without TensorFlow, batch normalisation folded in, kernels in 7 bits per channel, raw deflate. 29 MB, four files of about 7.3 MB, and
onnxruntime-web 1.31.1 (MIT) with 3.9 MB. The converted networks in full precision give Spleeter's own output to 94 dB or better (compared with its `unet.py` in TensorFlow); 7 bits change nothing measurable below.

How it works: spectrum with 4096 / 1024 samples, magnitudes of the lowest 1024 bands (11 kHz), pieces of 512 frames (11.9 s) every 384, faded into each other; four networks give a mask each; the bands are shared out by
the 1.5th power of what each network heard, so that **the four parts add up to the song** (77 dB or better); above 11 kHz the average share between 7.5 and 10.8 kHz counts. The files are written about 3 dB below the
song, all four alike, so that no part is cut off at full scale; the blocks make up for it (`scale`).

## Measured

Signal to distortion in dB (higher is better; whole stretch, both channels) against the known parts. "Song" = 25 s of the hooks of weeks 01 and 12 as they are; "voice" = the instruments of these songs with a real,
unaccompanied singer laid over them (two recordings of the vocadito collection, as found in basic-pitch's tests), four mixes of 9 to 12 s.

| | vocals (voice) | drums | bass | rest (voice) | needs |
|---|---|---|---|---|---|
| Spleeter, original weights | 9.9 | 2.1 | 7.9 | 5.4 | 157 MB |
| **the page's 7 bits** | **9.9** | **2.2** | **8.1** | **5.5** | 29 MB |
| the same in 5 bits | 9.7 | 1.9 | 7.8 | 5.5 | 21 MB |
| HTDemucs (to compare only: its weights are for research, not for use) | 13.7 | 5.1 | 12.4 | 8.0 | 174 MB, about ten times slower |

- **What the two songs do not show**: their lead is a synthesiser, and no network takes it for a voice (0 dB: it lands in the rest, which is why the rest is judged only with the real voice). Real singing was tested with two amateur
  recordings, dry and in the middle; reverb, choirs, doubled and whispered voices were not. Published results for Spleeter on real songs (MUSDB18) are about 6.5 to 7 dB for vocals and drums, 5.5 for bass, 4.5 for the rest.
- Drums come out worst here because both songs have few and soft ones beside loud synthesisers (week 12: a music box and clock ticks).
- Tried and dropped, no gain: Wiener filtering, averaging with left and right swapped, several input levels, more overlap, powers 1, 2 and 3. Input level matters: -21 dB is what the networks like (-6 dB costs 1 dB).
- Time: 3:07 of music in 24 s on 4 cores at 2.1 GHz (three networks side by side), with at most 1.4 GB of memory for the page. That is why there is no WebGPU: it would save seconds and cost 7 MB more to load.
- `MOST`: 7 minutes. Four parts of that length are what the sound engine can hold (768 MB); `ROOM` is checked before parts go into a song.

## Tempo, first bar, key

Onsets in 24 bands 100 times a second (the drums count more when there are any); the tempo by self-similarity, then exactly by the pulse that stays in step from the first to the last bar; the beat to the millisecond by
where the level jumps; the first bar by where chords and low notes change; the key by how often each note sounds. Measured on the split parts of both songs: 34 of 34 stretches of 24 s gave the song's tempo or its notated
double (week 12, counted in dotted quarters of 52, reads 156, with 78 and 104 to choose), both keys right, first bar right in the four stretches cut at a bar line; six drum loops with known tempo right, one of them with its
first bar two beats off (the panel moves it by beats). Both songs keep a strict tempo: with a live band the panel says that the tempo moves; that was tested only with made-up sound.

## Notes

"Turn the bass into notes" and "Turn the melody into notes", in the panel and in the menu of a recording. The pitch 100 times a second by the YIN method (at which delay the sound repeats itself), the smoothest way through
what every moment offers, cut into notes where the pitch or the level jumps; the notes lie where they were heard, not straightened. Right = the right note within 60 ms, against the notes of the songs, whole songs, F score:

| | this | basic-pitch (230 KB of weights, Apache-2.0) |
|---|---|---|
| week 01, bass alone / split from the song | 100 % / 84 % | 100 % / 83 % |
| week 12, bass alone / split from the song | 87 % / 71 % | 63 % / 65 % |
| week 01, lead alone | 100 % | 67 % |
| week 12, lead alone | 99 % | 96 % |

- The settings were chosen on these same two songs, so expect less elsewhere. basic-pitch hears several notes at once and was used as it comes, only with the range of notes limited; that costs it points here.
- A lead inside the "rest" does not work (week 01: 50 %, week 12: 7 %), so it is not offered there.
- **Real singing was not measured**: there were two recordings and no written notes for them. This and basic-pitch agree on little more than half of the notes (55 and 58 %): slides and vibrato make "the" note a matter of opinion.

Looked at: SCNet (MIT, better on paper; its weights were not obtained), Open-Unmix (weights not reachable; the better set is for non-commercial use), Demucs (weights: research only).

Tests: `node --test studio/test/tools/split.test.mjs`, `node studio/test/tools/split.cjs`; in Safari's engine and Firefox: `studio/test/others.cjs`.
