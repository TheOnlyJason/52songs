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
| `to-notes.js` | `toNotes(recording, {kind, signal})` listens in a worker, `onGrid(result, {bpm, at, step, key})` straightens. For every tool |
| `listen.js`, `notes-worker.js` | melody, bass or beat? then the one that fits |
| `notes.js` | one voice into notes. Pure |
| `beats.js`, `beats-weights.js` | kick, snare and hat told apart. Pure; the weights come from `tools/studio_beats/train.py` |
| `hear.js` | "Turn into notes" in the menu of a recording and in the panel |
| `sections.js` | where a song changes: intro, chorus, parts, outro. Pure |
| `place.js` | the parts as recordings in a project, their first bar on a bar line. Pure |

What the modules give each other:

- `split({left, right}, {want, per, like, onProgress, signal})` in `run.js` uses up `left` and `right` and gives `{files: {name: WAV file, 16 bit}, scale, took, found}`; `want`: names of stems, or `backing` (all but the vocals).
  `scale` is how much quieter the files are than the song. `onProgress({stage: 'load' | 'start' | 'split' | 'listen', done: 0..1, left: seconds or null})`.
- `find(parts, {per, rate, like, felt})` in `find.js`: `felt` counts the way a song is felt (six-eight, half time; see "Thirteen songs"), without it the tempo stays the fastest clear beat, which the Project Brain relies on; parts are `Int16Array`s, left and right in turn; `per` beats of a bar; `like` a tempo to prefer when it fits as well. Gives `{tempo: {bpm, first, sure, steady, others} or null, bar, per, meter: '6/8', '3/4' or null, key: {key, sure, others} or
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
where the level jumps; the first bar by where chords and low notes change; the key by how often each note sounds. Measured on the split parts of both songs: 34 of 34 stretches of 24 s gave the song's tempo or, for week 12, three times it (see "Thirteen songs"), both keys right, first bar right in the four stretches cut at a bar line; six drum loops with known tempo right, one of them with its
first bar two beats off (the panel moves it by beats). Both songs keep a strict tempo: with a live band the panel says that the tempo moves; that was tested only with made-up sound.

## Notes

`toNotes({left, right?, rate}, {kind: 'auto' | 'tune' | 'bass' | 'drums', signal})` gives `{kind, sure, off, notes: [{at, len, n, p, v}], hits: [{at, v, drum}]}` in seconds (`p`: the pitch as sung, `off`: tuning beside 440 Hz);
`onGrid()` gives the same lists with `t` and `l` in beats: the lag that all notes share is taken out, notes beside the key go to the nearest one in it.

`onGrid()` also gives `raw`, the beat as it was sung, and `late`, the shared lag; two notes of a voice, or two hits of a drum, never fall together.

Voices: the detector of Pitch and time (`tune/voice.js`), because it makes no octave errors on high voices. Bass: the pitch 100 times a second by the YIN method (at which delay the sound repeats itself), the smoothest way through what every moment offers, cut into notes where the pitch or the level jumps. In a song they go on the grid when most of
them lie close to it, else they stay as played. Right = the right note within 60 ms, against the notes of the songs, whole songs, F score:

| | this | basic-pitch (230 KB of weights, Apache-2.0) |
|---|---|---|
| week 01, bass alone / split from the song | 100 % / 86 % | 100 % / 83 % |
| week 12, bass alone / split from the song | 87 % / 72 % | 63 % / 65 % |
| week 01, lead alone | 100 % | 67 % |
| week 12, lead alone | 99 % | 96 % |

- The settings were chosen on these same two songs, so expect less elsewhere. basic-pitch hears several notes at once and was used as it comes, only with the range of notes limited; that costs it points here.
- A lead inside the "rest" does not work (week 01: 50 %, week 12: 7 %), so it is not offered there.
- **Real singing was not measured**: there were two recordings and no written notes for them. This and basic-pitch agree on little more than half of the notes (55 and 58 %): slides and vibrato make "the" note a matter of opinion.

## Beats

A strike is found by the rise of the level; a very small network (33 numbers in, 12 in the middle, 3 out, 3 KB) says kick, snare, hat or several at once. It learned from 15 real drum sounds bent in many ways, and from made-up drums and mouth sounds.

| F score | kick | snare | hat |
|---|---|---|---|
| week 01, drums alone (toms and cymbals between) | 94 % | 87 % | 80 % |
| week 01, split from the song | 70 % | 84 % | 75 % |
| week 12, drums alone (no snare) | 100 % | - | 90 % |
| week 12, split from the song | 15 % | - | 75 % |
| real drum sounds it had not heard, mixed at random | about 90 % | about 82 % | about 92 % |

**Real beatboxing and humming were not measured**: there were no recordings. Made-up humming (scoops, vibrato, late by up to 90 ms,
out of tune by up to half a semitone) came out right in 97 % of 868 notes. The artificial singer of Pitch and time (vowels, consonants, slides, every note up to 60 cents off), which this was not built with, showed the first version
to be right in only about 58 %: it moved the tuning by what were chance errors and cut slides in two. Since then 98 to 100 % for lines that begin between 41 and 74 (a high voice is up to 30 dB softer between the resonances of its vowels, which first cost a third of its notes); made-up mouth drums in
over 99 %; both come from the same kind of generator the tool was built with, so that only shows that nothing is broken. Listening takes about 0.05 s for a second of sound (Node, 2.1 GHz).

## Thirteen songs

Weeks 02, 03, 05 to 11, 13 and 36, not finished and not in the studio, were rendered and split only to measure this. Before anything was changed for them, the eleven gave: tempo exact in seven, exactly double in the other four (the right one was offered), first bar
right in all (within 0.1 s). Since then:

- **Six-eight**: where every third beat stands out (onsets, low notes, chords), three beats count as one and the meter is 6/8, or 3/4 below 120 BPM. Week 12 now reads 52 in 6/8; 156, 78 and 104 are offered.
- **Half as fast**: above 140 BPM a snare on every fourth beat means that the beat was counted twice as fast as it is felt. All 13 tempos are right now; the rule was made with these songs, so expect some that come out double or half.
- **Key**: 8 of 13 exact. Three more have the right notes with another home note (two of them Dorian); two are a fifth off (weeks 06 and 36) and are shown with "or".
- **Sections**: four bars against the next four (level and colour of each part, chords); borders like fours and eights; none under four bars. Within one bar, 89 of 118 borders were found, and 89 of the 147 that were set are right; most of the others cut a section in two.
  Weeks 03, 06, 08, 10 and 36 were kept out when the borders were tuned: 34 of 45 found, 34 of 50 right. Parts that sound alike have the same letter; how alike was chosen with all 13. Only "Chorus" and the two ends are guesses at a kind.

Looked at: SCNet (MIT, better on paper; its weights were not obtained), Open-Unmix (weights not reachable; the better set is for non-commercial use), Demucs (weights: research only).

Tests: `node --test studio/test/tools/split.test.mjs`, `node studio/test/tools/split.cjs`; in Safari's engine and Firefox: `studio/test/others.cjs`.
