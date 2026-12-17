# 52songs

52 original songs, one per week, each composed as a Sonic Pi script. Slate of concepts: `slate.json` / `SLATE.md`.

## Per-week deliverables (`week-XX/`, zero-padded)

| file | content |
|---|---|
| `song.rb` | the full Sonic Pi song (intro, verses, pre/chorus, bridge, outro): 2:00-3:30 long, finite |
| `lyrics.md` | story-driven lyrics, section by section, matching the vocal-guide melody in `song.rb` |
| `README.md` | metadata: title, genre, BPM, key, mood/vibe, structure with timestamps, the **TikTok hook** section + its timestamp, one-line story, palette |
| `preview.mp3` | rendered by `tools/render.rb` (never hand-made) |

## Quality bar

Every song must be hit-worthy and clip-able: a sticky 15-30 s hook someone would post to TikTok; narrative, logically coherent lyrics; clearly different from every other week (genre, tempo, drums, synths, progression, story); a clean, balanced mix.

Reviewer checklist: (1) Hook & marketability (2) Narrative lyrics that fit the instrumental (3) Distinctiveness vs. other weeks (4) Mix & structure: no harsh or clashing layers.

## Rendering (the only way to "hear" a song here)

```bash
bash tools/setup_audio.sh            # once per container
ruby tools/render.rb week-XX/song.rb # real-time render: allow song length + ~40 s; use a 400000 ms timeout
```

`render.rb` runs the script in a real Sonic Pi 3.2.2 server, fails with the Sonic Pi error message if the script errors, and otherwise prints a mix report (duration, peak, RMS, limiter-hot %, spectral balance, 5 s loudness timeline, warnings) and writes `preview.mp3` + `spectrogram.png` (git-ignored; open it with the Read tool to inspect the arrangement). A song is not done until it renders with `WARNINGS: none` or every remaining warning is justified in the week's README.

To audition part of a song quickly, copy the script to a scratch file and cut the arrangement down; do not leave debug edits in `song.rb`.

## Sonic Pi rules (target: Sonic Pi 3.2.2 feature set, so it also runs on 4.x)

Only these exist. Anything else (e.g. `:rhodey`, `:kalimba`, `:organ_tonewheel`, `:bass_foundation`, `:winwood_lead`, `:sc808_*`, `:autotuner` opts beyond basics) fails.

- synths: beep blade bnoise chipbass chiplead chipnoise cnoise dark_ambience dpulse dsaw dtri dull_bell fm gnoise growl hollow hoover mod_dsaw mod_fm mod_pulse mod_saw mod_sine mod_tri noise piano pluck pnoise pretty_bell prophet pulse saw square subpulse supersaw tb303 tech_saws tri zawa (sine = `:beep`/`:sine`)
- fx: reverb gverb echo ping_pong distortion krush bitcrusher lpf hpf rlpf rhpf bpf nlpf nhpf slicer panslicer wobble flanger tremolo ring_mod octaver pitch_shift whammy vowel compressor normaliser tanh ixi_techno pan level eq band_eq mono
- samples: `ls /usr/share/sonic-pi/samples` (bd_*, sn_*, drum_*, elec_*, perc_*, tabla_*, loop_*, ambi_*, bass_*, guit_*, vinyl_*, glitch_*, misc_*, mehackit_*)

Structure and timing:

- First lines: header comment (title, week, genre, BPM, key), `use_bpm`, `use_random_seed`. No `live_loop`; the song must end on its own. No `sync`/`cue` across threads; no `sleep` drift.
- Build the song from `define`d section functions. Each section starts its layers with `in_thread` and then the *main thread* sleeps exactly the section length in beats, so sections butt together sample-accurately. Layers inside a section must not run longer than the section (tails via `release`/fx are fine).
- Put long-lived fx (`with_fx :reverb` etc.) *outside* loops (around a whole layer or the whole arrangement), never inside a per-note loop: that spawns hundreds of fx nodes and stalls the server.
- The arrangement is a readable list at the bottom of the file, one line per section with a timestamp comment, e.g. `chorus 1  # 0:48 TIKTOK HOOK`.
- Keep `song.rb` under 30 KB. In the Sonic Pi app, long files should be played with `run_file "/full/path/week-XX/song.rb"`.

The vocal guide ("vox"):

- There is no singer. A dedicated lead voice plays the sung melody so the lyrics can be sung over the track. It must be clearly audible, sit in a singable range (roughly A3-E5), and be the catchiest line in the song.
- In `song.rb`, write each lyric line as a comment directly above the notes/durations that carry it: **one note per syllable** (mark melismas with `~`, rests as `:r`). `lyrics.md` and these comments must agree word for word. Rapped verses: put the rhythm on a muted/percussive pitched voice or give the syllable rhythm as durations so the flow is defined.
- Hooks: short phrases, repetition with one twist, a rhythmic motif, a melodic leap on the title word, call-and-response with an instrumental answer. The chorus must lift: higher register, fuller chords, more layers, more level than the verse.

Mix:

- Sonic Pi has a master limiter; stacking amps just makes it pump. Rough per-layer amps: kick sample 1-2, snare/clap 0.6-1, hats 0.2-0.5, bass 0.5-0.9, chords/pads 0.2-0.5 (per chord, not per note of a stacked voice), vox lead 0.6-1, ear candy 0.1-0.3.
- One instrument per frequency slot: sub/bass below ~150 Hz owns the lows (high-pass or keep chords above C3), pads low-passed (`cutoff` 70-100), lead brightest. Pan doubles and ear candy; keep kick, bass and vox centred.
- Saws/supersaws/noise need `cutoff` control; `:piano`, `:pluck`, `:fm`, `:pretty_bell` are quiet and may need more amp.
- Use the render report: limiter-hot should be ~0 %, the chorus windows louder than verse windows by 2-6 dB, bass+sub not above ~88 % of energy, air band not above ~12 %.

Originality: all melodies, lyrics and titles are original. Never quote or imitate a specific existing song, lyric, melody or artist name.

## Git

Commit each finished week separately (`week-XX: Title (genre)`). Do not commit `spectrogram.png` or wav files.
