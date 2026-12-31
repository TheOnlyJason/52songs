# 52songs

52 original songs, one per week of the year, each composed as a Sonic Pi script. The slate of concepts is in `slate.json` (readable overview: `SLATE.md`). `extra/` holds songs outside the 52 that were made in the studio: there `song.json` is the source, and nothing of the week format below applies.

## Per-week deliverables (`week-XX/`, zero-padded)

| file | content |
|---|---|
| `song.rb` | the full Sonic Pi song (intro, verses, choruses, bridge/breakdown, outro): 2:00-3:30 long, ends on its own |
| `lyrics.md` | story-driven lyrics, section by section, word for word what the vocal guide in `song.rb` sings |
| `README.md` | metadata: title, genre, BPM, key, meter/feel, mood/vibe, length, structure with timestamps, the **TikTok hook** (section, timestamps, lyric), story in two sentences, palette, mix notes |
| `preview.mp3` | the song rendered by `tools/render.rb` (never hand-made) |
| `REVIEW.md` | the final independent review: scores for the four checklist items with evidence, what review changed, remaining caveats |

## Quality bar

Every song must be hit-worthy and clip-able: a sticky 15-30 s hook someone would post to TikTok; narrative, logically coherent lyrics that tell a clear story; clearly different from every other week (genre, tempo, drums, synths, chord progression, story); a clean, balanced mix.

Reviewer checklist: (1) Hook & marketability (2) Narrative lyrics that fit the instrumental (3) Distinctiveness vs. other weeks (4) Mix & structure: no harsh or clashing layers.

## Tools: how to "hear" a song here

Nobody in this environment can listen. Two tools stand in for ears; use both.

```bash
bash tools/setup_audio.sh             # once per container (installs Sonic Pi 3.2.2, JACK, sox, ffmpeg)
ruby tools/check.rb  week-XX/song.rb  # 2-5 s: fast dry run + musical lint. Use it constantly while writing.
ruby tools/render.rb week-XX/song.rb --vox --fast  # 15-30 s: audio + mix report, rendered offline. Use it while mixing.
ruby tools/render.rb week-XX/song.rb --vox  # real time (song length + ~30 s; use a 400000 ms timeout): the same, for the final render
```

`check.rb` runs the script in a real Sonic Pi runtime with time fast-forwarded (identical events to real playback, no audio). It reports every Sonic Pi error, then prints: the section table with layers per section, the chords heard bar by bar, a **lead sheet** (every sung syllable with its bar:beat position, pitch and the harmony under it), syllable/note mismatches, melody-vs-chord semitone clashes, clashes between accompaniment layers, key fit, vocal range, hook length and placement, verse-vs-chorus lift, and a line-by-line comparison with `lyrics.md`. It writes `check-report.txt` and `trace.json` (every event with time, synth, note, amp; git-ignored) next to the song. `--full` prints untruncated lists.

`render.rb` plays the script in real time, fails with the Sonic Pi error message if the script errors, and otherwise prints a mix report (duration, peak, RMS, limiter-hot %, spectral balance, 5 s loudness timeline, timing warnings) and writes `preview.mp3`, `spectrogram.png` and `render-report.txt` (the last two git-ignored; open the spectrogram with the Read tool to see the arrangement). With `--vox` it also renders the vocal guide on its own and reports, section by section, how loud the guide is against the backing, full band and in the 300 Hz-5 kHz range where a lead has to cut through: the direct test for a buried or masked melody. Use `--vox` for every render that decides whether the mix is done.

`--fast` renders offline: it runs the script fast-forwarded like `check.rb`, then `tools/nrt.py` rebuilds the audio engine session from the logged events and `scsynth -N` renders it. Files, report and `--vox` are the same as in real time, and so is the sound: over 13 songs the overall level differed by at most 0.05 dB and 5 s windows by less than 0.5 dB, except where real-time renders differ that much from each other (noise-based sounds, low piano chords: up to 1 dB). What it cannot show is whether Sonic Pi keeps up with the script (the report's TIMING lines). So mix with `--fast`, and make the last render of a finished song, the one committed as `preview.mp3`, without it.

`python3 tools/fingerprint.py week-XX` compares a week with every other finished week (tempo, key, chord loops, drum kit and patterns, synth palette, vocal-guide voice, hook contour) and lists its nearest neighbours; without an argument it prints all fingerprints and the most similar pairs.

A song is finished only when `check.rb` reports `ERRORS: none`, `render.rb` succeeds, and every remaining warning from either tool is fixed or justified in the week's README under "Mix notes".

To audition part of a song, copy it to a scratch file and cut the arrangement down; never leave debug edits in `song.rb`.

## song.rb format (the tools depend on it)

```ruby
# Title: Press Yes
# Week: 04
# Genre: 12/8 trap-soul ballad
# BPM: 66
# Key: Bb major
# Meter: 12/8 (bar = 4 beats)
use_bpm 66
use_random_seed 404
```

- The six header comments are required. `BPM` is the `use_bpm` value. `Key` is `<tonic> <major|minor|dorian|mixolydian|lydian|phrygian|harmonic minor>`. `Meter` must state the bar length in Sonic Pi beats as `bar = N beats` (4/4: 4; 3/4: 3; 6/8 counted in dotted quarters: 2; 12/8 counted in dotted quarters: 4).
- Every section announces itself at its first beat: `puts "SECTION: Chorus 1 (TIKTOK HOOK)"`. The 15-30 s clip-able section has `HOOK` in its name each time it occurs. Section names use the words Intro, Verse, Pre-Chorus, Chorus, Bridge/Breakdown, Outro so the tools can compare them.
- Every sung line is announced by `puts "VOX: <lyric line>"` as the first thing in the thread that then plays that line's melody notes (rapped or spoken lines: `puts "RAP: <line>"`, with one percussive note or sample hit per syllable to fix the flow). Nothing else may play in that thread until the next marker.
- Lyric lines in markers are written syllable by syllable: split multi-syllable words with hyphens (`un-der`, `yes-ter-day`), and add one `~` for each extra note sung on the same syllable (`lo~ve` = two notes). The number of notes must equal syllables + tildes; rests (`:r`) carry no syllable. `lyrics.md` holds the same lines in the same order in normal spelling (headings, blank lines and stage directions wholly wrapped in parentheses or italics are ignored).
- No `live_loop`, no `sync`/`cue`; the song must end on its own. Build it from `define`d section functions: each starts its layers with `in_thread`, then the main thread sleeps exactly the section length in beats, so sections join seamlessly. A layer must not run past its section (release and fx tails are fine).
- Long-lived fx (`with_fx`) go around a whole layer, section or the whole arrangement, never inside a per-note loop.
- The arrangement is a readable list at the bottom of the file, one call per section with its timestamp as a comment.
- Keep `song.rb` under 30 KB. In the Sonic Pi app long files are played with `run_file "/full/path/week-XX/song.rb"`.

A minimal vocal-guide helper (adapt the synth and envelope to the song):

```ruby
define :sing do |lyric, notes, durs, amp = 0.9|
  in_thread do
    puts "VOX: #{lyric}"
    notes.zip(durs).each do |n, d|
      synth :prophet, note: n, sustain: d * 0.8, release: d * 0.2, cutoff: 95, amp: amp unless n == :r
      sleep d
    end
  end
end
# sing "press yes, press yes, or say good-night", [:d5, :f5, :d5, :f5, :r, :g5, :f5, :d5, :bb4], [1, 1, 1, 1, 0.5, 0.5, 1, 1, 2]
```

## The vocal guide

There is no singer: a dedicated lead voice plays the sung melody so the lyrics can be sung over the track. It must be clearly audible, sit in a singable range (roughly A3-E5, peaks to G5), and be the catchiest line in the song. Stressed syllables belong on strong beats or longer notes; leave breathing space between lines.

Hooks: short phrases, a rhythmic motif, repetition with one twist, a melodic leap or the highest note on the title word, call-and-response with an instrumental answer. The chorus must lift: higher register, fuller chords, more layers and more level than the verse, and ideally its own chord progression.

## Sonic Pi 3.2.2 feature set (so songs also run on 4.x)

Only these exist. Anything else (`:rhodey`, `:kalimba`, `:organ_tonewheel`, `:bass_foundation`, `:winwood_lead`, `:sc808_*`, ...) fails.

- synths: beep (sine) blade bnoise chipbass chiplead chipnoise cnoise dark_ambience dpulse dsaw dtri dull_bell fm gnoise growl hollow hoover mod_dsaw mod_fm mod_pulse mod_saw mod_sine mod_tri noise piano pluck pnoise pretty_bell prophet pulse saw square subpulse supersaw tb303 tech_saws tri zawa
- fx: reverb gverb echo ping_pong distortion krush bitcrusher lpf hpf rlpf rhpf bpf nlpf nhpf slicer panslicer wobble flanger tremolo ring_mod octaver pitch_shift whammy vowel compressor normaliser tanh ixi_techno pan level eq band_eq mono
- samples: `ls /usr/share/sonic-pi/samples` (bd_*, sn_*, drum_*, elec_*, perc_*, tabla_*, loop_*, ambi_*, bass_*, guit_*, vinyl_*, glitch_*, misc_*, mehackit_*)

`docs/samples.md` lists every sample's measured length, peak level, spectrum and pitch. Read the rows of each sample you use: pitched one-shots (bells, pings, blips, cowbell, choir, glass, guitar, bass hits) must be tuned to the song's key with `rpitch:` or they are wrong notes; several kicks and snares peak above full scale and need a lower `amp`; some "hiss", "tick" and "wood" samples are mostly low end and need `hpf:`.

## Mix

- Sonic Pi has a master limiter; stacked amps just make it pump. Rough per-layer amps: kick sample 1.5-2.5 (0.6-0.9 for the hot ones, see `docs/samples.md`), snare/clap 0.6-1, closed hats 0.4-0.9, bass 0.6-1.2, chords/pads 0.2-0.5 per chord, vocal guide 0.6-1.2, ear candy 0.1-0.3. `:piano`, `:pluck`, `:fm`, `:pretty_bell` are quiet and may need more.
- Tonal balance. The render report compares the song with a typical pop/R&B/hip-hop master: kick and bass together carry roughly half the energy (below 250 Hz: 45-65 %), 250-800 Hz about 15-30 %, 800 Hz-2.5 kHz about 6-15 %, and 3-8 % sits above 2.5 kHz. Left alone, Sonic Pi comes out boxy and dull: most synths default to `cutoff: 100`, which is a 2.6 kHz low-pass, and sine, triangle, piano and FM voices all pile up between 250 and 800 Hz. Work against that:
  - Brightness: `cutoff:` is a MIDI note number (70 = 466 Hz, 85 = 1.1 kHz, 100 = 2.6 kHz, 115 = 6.3 kHz, 130 = 15 kHz). Leads and main chords usually want 105-125; keep 70-95 for deliberately dark pads. `:piano` brightens with `hard:` and `vel:`, `:pluck` with a lower `coef:`. Hats, shakers (short high-passed `:cnoise`/`:pnoise`), bells and plucks supply the top octaves: give them enough level to register.
  - Low end: the bass needs its fundamental between about E1 and B2 and is normally the loudest sustained layer; put a sine or `:subpulse` under a thin bass; make sure the kick is heard.
  - Mid build-up: only one or two sustained layers between 250 and 800 Hz at a time. Voice chords higher and thinner (drop doubled roots and fifths), shorten releases, and high-pass pads and reverb sends (`with_fx :hpf, cutoff: 55` removes everything under about 200 Hz).
  - A lullaby, a solo-piano ballad or an ambient piece can justify a different balance; say so in the README mix notes.
- One instrument per frequency slot: bass owns the lows (voice chords from about C3 up), the vocal guide is the brightest sustained voice, pads sit behind it. A loud saw or supersaw never stays fully open (`cutoff: 130`). Keep kick, bass and vocal guide centred; pan doubles and ear candy.
- Targets in the render report: no limiter-hot windows, RMS about -24 to -14 dBFS, hook sections 2-6 dB louder than verses, the tonal balance above (no band more than about 4 dB from typical without a reason), no timing warnings, and (with `--vox`) the vocal guide 0 to +8 dB against the backing between 300 Hz and 5 kHz in the hook, never below about -3 dB in any sung section.

## The studio (`studio/`)

A web page that shows the finished songs the way FL Studio shows a project: loops as blocks on a timeline, a piano roll or drum grid below, live playback, editing, MP3/MIDI/Sonic Pi export. It is online as the private artifact https://claude.ai/artifact/R1AqxBsPrWpv8wPtnpJQBY (slug `c26164f8-627e-4948-9d98-982ac601ce17`): publish new versions to it, never a second page. `song.rb` stays the source; the page is built from it. Format, modules, tests and rules are in `studio/README.md`; read it before changing anything there. It is growing into a music program with Claude in it (Project Brain, Ghostwriter, Sound Finder, Arranger, Mix Doctor, Take Diff, Live Jam ...): `studio/PLAN.md` says what is planned, who builds which part and what every part can rely on.

- Add a finished week: write `week-XX/studio.json` (which layers form which track; copy the shape of week 01), then `python3 tools/studio_export.py week-XX` (fails unless the project plays exactly the song's events) and `python3 tools/studio_build.py`, then publish `studio/dist` again. Only finished, reviewed weeks go in.
- A change to a finished `song.rb` needs the export and the build again.
- "Use my week 1 changes": what the person edited in the page is in the page's database, document `songs/w01`. `studio/README.md`, "Bringing changes back", has the steps; `tools/studio_changes.mjs` lists the edits and checks that `song.rb` plays them.

## Commenting rules

For all code in this repository, whoever writes it:

- Do NOT write comments that describe *what* the code does (e.g., `// loop through users`, `// return result`). Let clear naming and types explain the logic.
- Do NOT add play-by-play inline comments, conversational notes (e.g., `// Fixed bug here`), or placeholder `// TODO` comments.
- Do NOT write verbose JSDoc/docstrings for self-explanatory internal functions or getters/setters.
- ONLY write a comment to explain *why*: non-obvious business rules, edge cases, API quirks, security constraints, or performance trade-offs that cannot be inferred from the code itself.
- If you modify existing code, update or delete any adjacent comments that are now outdated. Do not leave contradictory comments behind.

The six header lines of `song.rb` and the timestamps in its arrangement list are part of the song format above, not comments in this sense.

## Originality

All melodies, lyrics and titles are original. Never quote or imitate a specific existing song, lyric, melody or artist.

## Git

Commit each finished week on its own with `bash tools/commit_week.sh XX "week-XX: Title (genre)"`. Do not commit spectrograms, wav files, traces or reports (they are git-ignored).
