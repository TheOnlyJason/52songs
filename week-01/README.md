# Day One (Again)

Week 01 of 52songs.

| | |
|---|---|
| Genre | synth-punk power-pop |
| BPM | 168 |
| Key | E major |
| Meter / feel | 4/4, straight driving 8ths (bar = 4 beats = 1.43 s); half-time verses with the snare on 3, double-time punk choruses (kick on every beat, snare on every off-beat), a false-start intro |
| Mood / vibe | scrappy, self-mocking, triumphant |
| Length | 3:03 (check.rb: 3:03.1 including release tails; rendered audio: 3:01.0) |

## TikTok hook

**Chorus 1 (TIKTOK HOOK), 0:42.9 to 1:07.1** (17 bars, 24.3 s: the count-in bar and the 16-bar chorus). It returns at 1:41.4 to 2:05.7 and at 2:28.6 to 2:52.9, where the gang shouts "Fifty-three!" over the clicks and line 3 changes. For quick cuts, 0:42.9 to 0:55.5 (12.6 s) holds the clicks, the title line and "New shoes, same street, six a.m.".

> *(four stick clicks)*\
> It's day one - again! *(gang: whoa-oh-oh!)*\
> New shoes, same street, six a.m. *(gang: whoa-oh-oh!)*\
> I lost count of the restarts somewhere after ten *(gang: whoa-oh-oh!)*\
> So here's to day one. Again! *(gang: whoa-oh-oh!)*

Why people would clip it: it is the soundtrack every "Day 1 of..." series (running, gym, language, side hustle) and every New Year resolution post needs, with a built-in edit point: four stick clicks, then the title shouted up a 1-3-5-6-8 climb onto its highest note, answered by a "whoa-oh-oh" anyone can join; the intro's collapse, tape rewind and second count-in are a ready-made blooper-then-retry cut, and the last line is the caption: "here's to day one. Again."

## Story

At six on a pitch-dark Monday, the first of January, the narrator laces up brand-new shoes to start her running plan yet again (she knows page one by heart and has never seen page two), is overtaken by the neighbour from number nine pushing his sleeping twins, and admits that she has restarted everything (eight first guitar lessons, a five-year diary with eleven pages, three sourdough starters called Kevin) so often she lost count after ten. Then the old lady who walks her terrier past at six every morning tells her she has counted: fifty-two, one every Monday all last year, and the narrator hears it for what it is (not quitting, a streak), so the last chorus is a victory lap that starts day one number fifty-three.

## Structure

Timestamps and bar counts are from the final `check.rb` report.

| Time | Section | Bars | What happens |
|---|---|---|---|
| 0:00.0 | Intro (false start) | 6 | Four stick clicks; the band slams in on E (crash, kick on every beat, open fifths, bass) and the guide gets as far as "It's day one, a-". On the next downbeat the A chord slides down an octave while its filter shuts, the toms tumble down (hi, hi, mid, mid, lo, lo), the tape rewinds for two bars and four clicks count the song in again |
| 0:08.6 | Verse 1 | 16 | Half-time: kick on 1 and the and-of-2, snare on 3 with a ghost, closed-hat 8ths; palm-muted root-fifth chugs on E5 A5 E5 B5 (two bars each) while the cabinet filter slowly opens; picked 8th bass walking into each change; harmonic chimes every four bars. Bar 9: a crash, three-string mutes and a faint pad. The last line ("Happy New Year! - gone. I tie a lace that's fine") lands in stop time over a tom pickup |
| 0:31.4 | Pre-Chorus 1 | 8 | Normal time: ringing A5 and B5, then C#m and G#m with the snare on every beat and a reversed-cymbal swell; the melody climbs a step per line (A4, B4, C#5, D#5); "count me in!" on three unison stabs, then a beat of silence |
| 0:42.9 | Chorus 1 (TIKTOK HOOK) | 17 | The count-in bar (four clicks), then double time on E A C#m B: kick on every beat, snare on every off-beat, open-hat wash with a crash every four bars, open fifths on both sides, 8th bass, saw pad. The gang answers every line with "whoa-oh-oh"; bar 13 stops on two hits for "So here's to day one" and the gang shouts "again!" with the guide; tom fills at bars 8 and 16 |
| 1:07.1 | Verse 2 | 16 | Four bars of bass and drums alone (kick now on every beat, open hat every other bar), then the mutes return; pad from bar 9; same stop-time punchline ("Kevin Three is in the fridge. He looks all right.") |
| 1:30.0 | Pre-Chorus 2 | 8 | As before, with a quiet gang chord under C#m and G#m |
| 1:41.4 | Chorus 2 (TIKTOK HOOK) | 17 | As chorus 1 |
| 2:05.7 | Bridge | 16 | The band drops out: kick on 1, a stick click on 3, quarter-note hats, pad and whole-note bass on C#m A E B, chimes. The old lady: "Fifty-two, love. I counted." Then the build: mutes return on C#m A B, the snare climbs from ghost quarters to 8ths, a noise riser, and the gang shouts "That's not quitting. That's a streak!" with the guide on the cadence onto E |
| 2:28.6 | Chorus 3 (TIKTOK HOOK) | 17 | The gang shouts "Fifty-three!" over the clicks; a harmony a third below and held gang chords under the lines; line 3 becomes "She kept count of the restarts: fifty-two, and then -" |
| 2:52.9 | Outro | 4.25 (to the last onset; the final chord rings 2 more bars) | Half-speed "Here's to day one -" over ringing E chords and crashes, one last count-in, and "Again!" lands on the home chord (in the chorus it always lands on A) with the gang under it, ringing out |

## Palette

| Role | Sound |
|---|---|
| Vocal guide | `:dsaw` with `detune: 12` (an octave-up twin, cutoff 112) over a plain `:saw` (cutoff 105); notes of 1.5 beats or longer swap the plain saw for a `:mod_saw` with a sine vibrato (0.3 semitone, two cycles a beat); through light `:distortion` (0.3) and a small `:reverb`. Level 0.8 in the verses, 0.85 in the bridge, 0.95 in the pre-choruses, 1.1 in the choruses |
| Guitars (both sides) | one `:dsaw` per string, panned -0.6 and +0.6 with different detunes (0.11, 0.17). Palm mutes are 0.18-beat notes whose cutoff falls from 104 to 64 in 0.15 beats; open strokes sit at cutoff 115. All through `:distortion` (0.65), a cabinet `:lpf` (96 opening to 108 across each verse, 112 in the choruses, 88 to 114 across the bridge) and `:hpf` 50. Root and fifth in the verses, root, fifth and octave from verse bar 9 and in the choruses |
| Pick attack | the first 0.1 s of `guit_e_fifths` (`finish: 0.017`) in front of every stroke, pitched to the root (E 0, A +5, B -5, C#m -3); for G#m it is pitched to C# (-3), so that the sample's loudest partial, the third harmonic of its fifth, lands on D#, the chord's fifth |
| Bass | `:saw` (cutoff 98) plus `:tri`, picked 8ths with walk-ups and walk-downs into each change; lower and shorter in the verses, a heavier tri in the choruses, whole notes in the first half of the bridge |
| Pad | quiet `:saw` triads between B3 and A4 (cutoff 96): the thirds the power chords leave out |
| Gang | three `:saw` voices (left, right, centre; cutoff 102) in a `:reverb`: the "whoa-oh-oh" answers, "again!", "that's a streak!", "fifty-three!" and the held chords of the last chorus |
| Harmony (last chorus) | `:saw` a third below the guide, panned left |
| Drums | `drum_heavy_kick` (1.8, accents 2.1) with a `:pnoise` beater click; `drum_snare_hard` (ghosts 0.28 to 0.6, hits 1.05, accents 1.5) in a small `:reverb`; `drum_cymbal_closed` 8ths with accented beats; `drum_cymbal_open` cut to a quarter of its length for the wash; `drum_cymbal_hard` crashes; `drum_tom_hi_hard`, `drum_tom_mid_hard`, `drum_tom_lo_hard` tuned to D#3, B2 and F#2 (`rpitch` 0.24, 0.24, 0.18) |
| Stick clicks (the signature) | `tabla_na_s` (`rpitch: 14.55`) and `elec_tick` (`rpitch: 11`), both tuned to B6, plus a 0.12-beat `:beep` on B6 for the wood |
| Ear candy | `guit_harmonics` (`start: 0.113`) tuned to B, E and F# (`rpitch` 0, +5, -5); reversed `drum_cymbal_open` swells into section changes; `vinyl_rewind` in the intro; the intro's raw `:dsaw` A chord sliding down an octave as its filter closes; a `:bnoise` riser in the bridge build |
| Master | the whole arrangement runs inside `with_fx :level, amp: 0.68` so that the loudest downbeats stay below the limiter |

## Mix notes

Final render (`ruby tools/render.rb week-01/song.rb --vox`): **WARNINGS: none, VOX WARNINGS: none**. Final check (`ruby tools/check.rb week-01/song.rb`): **ERRORS: none, WARNINGS: none**.

| Measure | Value |
|---|---|
| Duration | 3:01.0 (rendered audio, first click to the end of the last chord's ring) |
| Peak | -0.0 dBFS, but only 4 samples in 8 million above 0.97 (limiter-hot 0.000 %, no limiter-hot window): single samples on chorus downbeats where kick, crash, bass and both distorted guitar sides coincide, caught by Sonic Pi's master limiter |
| Loudness RMS | -17.9 dBFS (crest 17.8 dB) |
| Stereo | L/R correlation 0.97, balance L -17.8 / R -17.8 dB |
| Spectral balance | sub 8.1 % (-0.9 dB against the typical master), bass 41.4 % (-0.8 dB), low-mid 28.7 % (+1.2 dB), mid 16.8 % (+2.3 dB), presence 3.4 % (-0.6 dB), air 1.4 % (+0.8 dB): every band within 2.3 dB of typical |
| Verse to hook lift | verse 1 windows -20.7 / -20.6 / -20.4 / -20.8 dBFS, chorus 1 -16.7 / -16.4 / -16.0 / -16.5: +4.2 dB; verse 2 to chorus 2: +3.4 dB; the last chorus peaks at -15.9 |
| Dynamic range across 5 s windows | 7.6 dB (quietest -23.5, the tape rewind; loudest -15.9, the last chorus) |
| Vocal guide against backing, 300 Hz to 5 kHz | hook +3.3 dB (chorus 2 +3.2, chorus 3 +2.2); intro +2.4, verse 1 +6.4, pre-chorus 1 +3.4, verse 2 +5.7, pre-chorus 2 +2.4, bridge +3.1, outro +1.1 |

Neither tool prints a warning. Choices that sit outside the rule-of-thumb amps in `CLAUDE.md`, or could look odd in the reports:

- **Mid band +2.3 dB, low-mid +1.2 dB.** Two sides of distorted guitar are the genre; their fizz is held by a cabinet low-pass (cutoff 112, about 5.3 kHz, in the choruses; 96 to 108, about 2.1 to 4.2 kHz, in the verses), the pad is quiet and the verse guitars sit 4 to 6 dB under the chorus guitars, so the guide stays between +1 and +6 dB above the backing in its own band in every section.
- **The outro is the guide's lowest margin (+1.1 dB):** the last "Again!" is held over the ringing E chord and the gang's chord on purpose, so that it sounds like everybody singing it; the guitars and pad there are turned down (0.65 and 0.5) to keep it above 0 dB.
- **`guit_harmonics` at amp 2.2:** the sample is quiet (RMS -27.6 dB, peak 0.51 in `docs/samples.md`) and starts 0.113 into the file to skip its pluck.
- **`vinyl_rewind` at amp 3:** a single two-bar effect with the band stopped; its window is still the quietest of the song (-23.5 dBFS).
- **`tabla_na_s` at 1.8:** a 0.08 s stroke pitched up 14.55 semitones; with the tick and the B6 sine the click measures about 3 dB under a chorus snare hit in 20 ms RMS, which is where a count-in sits.
- **Master trim.** The arrangement runs inside `with_fx :level, amp: 0.68`; the distorted guitars are near their ceiling all the time, so lower trims hardly change the few peaks but cost loudness.
- **One synth per chord note.** Chords are played as separate synths (each at the chord's level divided by its size) instead of `notes:` chords: Sonic Pi's chord groups made the fast dry run of `check.rb` stall now and then (a thread waiting for a group-start acknowledgement), and the audio is the same.
- **check.rb chord chart.** The count-in bars read "B5": that is the click's B6 tone, not a chord. "E5/B", "E5/C#" and "C#m9" are the bass walk notes under E5. Lead-sheet positions such as "8:5" mean bar 9, beat 1 (rounding of the start time).
- **Vocal range B3 to E5:** the low B3 is the end of the verse's "page two" / "for sure" fall; the hook sits between E4 and E5.

## Playing it in Sonic Pi

The script is finite and uses only built-in synths and samples (Sonic Pi 3.2.2 or later). It is about 19 KB, so load it from disk:

```ruby
run_file "/full/path/to/52songs/week-01/song.rb"
```

## Changes from the brief

- **Hook lyric.** Line 3 is sung "I lost count of the restarts somewhere after ten": the "I" is the pickup that puts "lost" on the downbeat. In the last chorus the line becomes "She kept count of the restarts: fifty-two, and then -", the payoff of the bridge. The other lines are the brief's.
- **Form.** The brief gives verse and chorus chords only. A pre-chorus was added (A5 B5 C#m G#m A5 B5, climbing a step per line into "count me in!", which the count-in answers) and a bridge on C#m A E B. The false start sings "It's day one, a-" before the collapse, and the outro sings "Here's to day one -", counts in one last time and lands "Again!" on E: the only time the title resolves to the home chord (in every chorus it lands on A).
- **Stick clicks.** Sonic Pi 3.2.2 has no stick sample, so the click is `tabla_na_s` and `elec_tick` tuned to B6 plus a short B6 sine. Besides the count-ins before every chorus, the clicks open the song, count it back in after the rewind, tick on beat 3 in the first half of the bridge and count in the outro.
- **Chorus drums.** The alternating 8ths are played as kick on every beat and snare on every off-beat, with the open hat on the beats, a crash every four bars and a two-hit stop in bar 13.
- **Pick attack on G#m** is pitched to C# rather than to the root (see Palette).
- **Additions to the palette:** a quiet `:saw` pad for the thirds, a `:pnoise` beater click on the kick, a `:bnoise` riser, a harmony a third below and held gang chords in the last chorus, a heavier `:tri` under the chorus bass.
- **Arrangement.** Verse 2 opens on bass and drums alone; the second half of each verse adds a crash, three-string mutes and a faint pad; the bridge drops to kick, click and pad before building back.
