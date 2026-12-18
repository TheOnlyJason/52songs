# 52 songs

One original song for every week of the year, each composed as a [Sonic Pi](https://sonic-pi.net) script: R&B, hip-hop, slow nostalgic tracks, pop and dance, every one in its own genre, tempo, key and story.

Each song is built around a clip-able 15-30 second hook and lyrics that tell a clear story. There is no recorded singer: a lead synth (the "vocal guide") plays the sung melody, and `lyrics.md` gives the words that fit it syllable for note.

## Tracks

<!-- tracks:start -->
<!-- tracks:end -->

The plan for all 52 (genre, BPM, key, groove, palette, story and hook, chosen so no two songs resemble each other) is in [SLATE.md](SLATE.md).

## What is in a week folder

| file | what it is |
|---|---|
| `song.rb` | the complete song as a Sonic Pi script |
| `lyrics.md` | the lyrics, section by section |
| `README.md` | genre, BPM, key, mood, structure with timestamps, where the TikTok hook is, palette, mix notes |
| `preview.mp3` | the script rendered to audio, so you can listen without Sonic Pi |
| `REVIEW.md` | the final independent review: hook, lyrics, distinctiveness, mix and structure |

## Playing a song in Sonic Pi

The scripts target the Sonic Pi 3.2.2 feature set, so they run on 3.x and 4.x with the built-in synths and samples only. They are longer than Sonic Pi likes to have pasted into a buffer, so load them from disk. In an empty buffer type the full path to the file and press Run:

```ruby
run_file "/full/path/to/52songs/week-01/song.rb"
```

Every song ends on its own. The log shows each section as it starts (`SECTION: ...`) and each sung line (`VOX: ...`), so you can sing along.

## How the songs are made

Nobody composing here can listen, so two tools stand in for ears (details in [CLAUDE.md](CLAUDE.md)):

- `tools/check.rb` runs a song in a real Sonic Pi runtime with time fast-forwarded (a three-minute song takes seconds) and inspects every note: the chords heard bar by bar, a lead sheet of each sung syllable against the harmony, syllable/note alignment, clashing notes, key, vocal range, hook length and placement, and whether `lyrics.md` matches what is sung.
- `tools/render.rb` plays the song in real time, records it, and reports level, spectral balance, dynamics between sections and limiter overload. It also writes `preview.mp3`.

Each week goes through the same pipeline (`tools/workflows/produce-songs.js`): a songwriter-producer composes it from the slate's brief; an A&R/lyric reviewer and a producer/mix reviewer assess it independently against four checks (hook and marketability, narrative lyrics, distinctiveness, mix and structure); the song is revised; a final reviewer verifies the fixes and writes `REVIEW.md`.

To set the tools up on Ubuntu 24.04:

```bash
bash tools/setup_audio.sh
```

```bash
ruby tools/check.rb week-01/song.rb
```

```bash
ruby tools/render.rb week-01/song.rb
```
