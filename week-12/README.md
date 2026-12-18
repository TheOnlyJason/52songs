# No Results Found

Week 12 of 52songs.

| | |
|---|---|
| Genre | music-box lullaby |
| BPM | 52 (the beat is a dotted quarter; the eighths run at 156) |
| Key | Gb major |
| Meter / feel | 6/8 rocking-cradle lilt (bar = 2 beats = 2.31 s); in the outro the music box runs down, every eighth 11 % longer than the last |
| Mood / vibe | hushed, tender, gently funny |
| Length | 2:41 (check.rb: 2:41.3; rendered audio: 2:40.6) |

## TikTok hook

**Chorus 1 (TIKTOK HOOK), 0:36.9 to 0:55.4** (8 bars, 18.5 s). It returns at 1:27.7 to 1:46.2 (the five notes hummed by both voices) and at 2:04.6 to 2:23.1 (last line changed).

> Mm-mm, mm-mm-mm *(the app's two-note "no result" chime answers)*\
> No results found\
> No record, no radio, never written down\
> Just you at the sink back then

Why people would clip it: it is a ready-made reveal. Three and a half seconds of humming under the app's "listening" blips, the falling chime as the cut point, then the title on the chorus's highest and longest note, so anyone can hum the tune their own parent made up and cut to a "no results" screen; the last two lines are the caption.

The intro is a nine-second teaser of the same gesture: the hum, the chime, and the title sung at 0:04.6, so a clip or a stream has the title within its first five seconds. The title is sung four times in all.

## Story

All their life the narrator has carried five hummed notes from their mum's washing-up, and at half past two in the morning, rocking and humming, they find that a song-recognition app, a forum and the man in the record shop all fail to name them. In the morning Mum laughs down the phone (she made it up the week the narrator wouldn't sleep; it never had a name or an ending, she just went round until the baby dropped off), they hum it together, and the bridge shows who the narrator has been rocking all night: the last chorus is the tune hummed to the newborn on their own shoulder.

## Structure

Timestamps and bar counts are from the final `check.rb` report.

| Time | Section | Bars | What happens |
|---|---|---|---|
| 0:00.0 | Intro | 4 | Clockwork tick with a breath of high-passed noise, the app's listening blips circling the stereo field, the five-note hum and the falling "no result" chime (Ebm7, Ab7); then the music box enters and the hum names the chime: "No results found" at 0:04.6 (Cbmaj7, Db7) |
| 0:09.2 | Verse 1 | 8 | Drumless. Hum over a sine sub and an off-beat music box; "I rock and hum the bit I've got" is the first hint of the baby; the app listens for four bars and gives up with the same chime, quieter; piano and a flowing box pattern join for lines 3 and 4; a bell run leads out. Gb, Db7/Ab, Gb/Bb, Db7, twice |
| 0:27.7 | Pre-Chorus 1 | 4 | Dominant pedal (Cb/Db, Gb/Db, Cb/Db, Db7); the melody climbs a step per phrase, then holds "hum" on its top note; rocking piano, a tick on the second beat; the blips wake up under "I hum it to my phone again", the box holds its breath, a swell |
| 0:36.9 | Chorus 1 (TikTok hook) | 8 | Deceptive cadence onto Ebm7. Soft kick, tick, shaker, sub with pickups. Hum, chime, the title on the top note while the box echoes the hum, the tumbling list, "Just you at the sink back then". Ebm7, Ab7, Cbmaj7, Gb/Bb, Abm7, Db7sus4, Gb, Gb (to Gb/Db) |
| 0:55.4 | Breakdown (ring-back tone) | 2 | Everything stops; a two-sine ring-back tone, twice |
| 1:00.0 | Verse 2 | 8 | A click: she picks up. Piano from the start; lines 3 and 4 are Mum, on the phone voice, with the box thinned out under her; her reveal, "the week you wouldn't sleep a wink", takes line 2's tune so "sleep" and "wink" land on the beats |
| 1:18.5 | Pre-Chorus 2 | 4 | Both lines are Mum's ("dropped" held on the downbeat of "till you dropped off"); soft kicks push the last two bars |
| 1:27.7 | Chorus 2 (TikTok hook) | 8 | The five notes are hummed together (the sine, and the phone voice an octave below); more sparkle on the box |
| 1:46.2 | Bridge | 8 | Drops to hum, pad and sub for "All it's ever had is us"; the two voices go twice round the five notes over the ticking clockwork, the box joining the second time; the reveal line ("The baby on my shoulder's all ears", "ba-" held on the downbeat); kick pickups and a swell. Cbmaj7, Gb/Bb, then the verse chords, Gb/Bb, Db7 |
| 2:04.6 | Chorus 3 (TikTok hook) | 8 | The biggest: the chime turns upward (on the music box), Mum hums an octave under the title and the last line, the box sings the last two lines along; "Just you in my arms right now" |
| 2:23.1 | Outro | 2, then the run-down | Once more round the five notes with the box in tempo; the box goes round again alone, slowing, and stops on the fifth note; at 2:34.3 one last soft hummed home note over a quiet Gb chord and a rising chime, ringing out to 2:41 |

The five notes are Gb4, Bb4, Eb5, Db5, Ab4 (do, mi, la, so, re): they end on "re" every time, which is why the tune "never had an ending"; only the final hummed Gb brings it home.

## Palette

| Role | Sound |
|---|---|
| Vocal guide (narrator) | `:beep` sine hum with a soft attack, plus a twin 7 cents flat at 30 % level so it wavers like a real hum; `:reverb` |
| Mum on the phone | the melody an octave lower on `:tri` through `:bpf` (centre 86, res 0.6) and `:hpf` (cutoff 68): a thin telephone voice |
| Music box | `:pretty_bell` arpeggios (four patterns: lilt, flow, rock, climb) with a twin 9 cents sharp on the other side and a short octave "plink" (90 % level, quick release) for the comb's shine; `:reverb` |
| "No result" chime | `:dull_bell`, written Eb7 to Ab6, heard F6 to Bb5 (its loudest partial is 0.56 x the written note, a minor seventh lower; the next, at 1.19 x, adds Gb7 and Cb7, so every partial is in the key); the same chime, quieter, ends the app's try in verse 1; it turns upward on `:pretty_bell` (which sounds as written: C6 to Eb6) in the last chorus and at the very end (Db6 to Gb6) |
| "Listening" pulse | `:beep` blips on Bb6, one per eighth, circling the stereo field once a bar |
| Pad | `:hollow` three-note voicings from Ab3 up |
| Piano | `:piano`, soft low shells; a rocking answer in pre-chorus and chorus |
| Bass | `:beep` sine sub on both beats with a quieter octave above it; a pickup into each new chorus bar |
| Drums (chorus only) | `:drum_bass_soft` on beat 1, `:elec_tick` on beat 4 of 6, `:cnoise` shaker on the eighths through `:hpf` |
| Clockwork | `:elec_tick` on every eighth plus a 30 ms `:cnoise` tick through `:hpf` (cutoff 110, above about 4 kHz) for the air of the click, in the intro, under the bridge hums and through the outro, where the ticks slow with the box |
| Ear candy | two-sine ring-back tone before verse 2 (Ab4 + Bb4, the UK 400 + 450 Hz pair moved into the key); phone pick-up click; `:hollow` and `:cnoise` swells into the choruses |

Sample tuning (see `docs/samples.md`): `:elec_tick` is pitched at C6, so it plays at `rpitch: 1` (Db6) as the beat tick, `rpitch: 13` (Db7) as the clockwork and `rpitch: -11` (Db5) as the pick-up click; `:drum_bass_soft` plays at `rpitch: 1` (Db2).

## Mix notes

Final render (`ruby tools/render.rb week-12/song.rb --vox`): **WARNINGS: none, VOX WARNINGS: none**. Final check (`ruby tools/check.rb week-12/song.rb`): **ERRORS: none, WARNINGS: none**, no notes.

| Measure | Value |
|---|---|
| Duration | 2:40.6 |
| Peak | -1.4 dBFS |
| Loudness RMS | -17.6 dBFS (crest 16.2 dB) |
| Limiter-hot | 0.000 % |
| Stereo | L/R correlation 0.96 |
| Spectral balance | sub 0.3 %, bass 42.7 %, low-mid 39.1 %, mid 15.3 %, presence 2.0 %, air 0.6 % |
| Verse to hook lift | verse 1 windows -19.0 / -18.7 / -18.7 dBFS, chorus 1 windows -16.2 / -16.3 / -16.4: +2.5 dB (verse 2 to chorus 2: +2.6 dB); the last chorus peaks at -14.8 |
| Vocal guide against backing, 300 Hz to 5 kHz | hook +2.5 dB; intro +4.9, verse 1 +3.0, pre-chorus 1 +2.3, verse 2 +3.7, pre-chorus 2 +2.7, chorus 2 +3.5, bridge +6.4, chorus 3 +2.6, outro +2.8 |

Nothing the tools print needs excusing, but these choices sit outside the typical balance or the rule-of-thumb amps in `CLAUDE.md` and are deliberate:

- **Low-mid share (39.1 %, typical 22 %, +2.5 dB).** The lead is a pure sine hum, as the brief asks, so its whole energy sits at 350 to 620 Hz: in chorus 1 the guide is about a third of all the energy (guide -21.1 against a -17.8 dBFS backing), almost all of it low-mid, so the backing on its own has only roughly 12 % of its energy there. The rest of the arrangement leaves that range to the hum, and the sine sub was raised (0.8 in the intro to 1.2 in the last chorus) so that bass carries 42.7 % and the low-mid stays under 40 %.
- **Top end (2.6 % above 2.5 kHz; `CLAUDE.md` gives 3 to 8 %; presence and air -2.9 dB each against the tool's reference).** Within the tool's range but still soft: a music box should shine, not hiss. The box's octave plink, the chorus shaker, the clockwork's noise tick and the chime (now F6 with a Gb7 partial) carry it; any more would have to come from noise in a song whose verses are drumless by design.
- **Sub band (0.3 %, -15.4 dB).** By design: the sine bass sits at Db2 to Db3 (69 to 139 Hz) and the kick is a soft `:drum_bass_soft` tuned to Db2; a lullaby has nothing under 60 Hz to give, and phone speakers would not play it.
- **The ending.** After the box runs down, the last hummed home note is the softest moment of the song: A-weighted (measured from `preview.mp3`, its first 3 s against the run-down at 2:27.7-2:32.0) it is 3.0 dB quieter than the run-down, 3.6 dB quieter than verse 1 and 6.3 dB quieter than chorus 1. In plain RMS it sits 2 dB above the run-down and 6 dB under chorus 1, because over a quarter of its energy is the low Gb2 sine (the hummed Gb4 is 53 %). The chord rises with a slow attack instead of a jolt.
- **`:hollow` pad at amp 1.6 to 2.3** (rule of thumb 0.2 to 0.5): `:hollow` is band-passed noise with very little output; a three-note chord at amp 2.5 measured -29.6 dBFS RMS on its own.
- **`:dull_bell` chime at amp 0.65 to 1.1**: it is the signature answer to the hum, and `:dull_bell` is quiet (about -8 dBFS peak on its own, before the master trim).
- **Phone voice**: the `:tri` notes are sent at amp 2.5 to 3.1 into a `:bpf` with `amp: 3`, because the band-pass and high-pass remove most of a triangle wave; at the output it is level with the hum.
- **Sub at amp 0.8 (intro) to 1.2 (last chorus)** (rule of thumb 0.5 to 0.9): a pure sine has no harmonics to add level; alone at amp 0.8 it peaked at about -15 dBFS.
- **Shaker and tick amps up to 1.0 and 0.9, clockwork noise tick up to 0.42**: high-passed noise bursts of a tenth of a beat or less and a 20 ms click, quiet in absolute terms.
- **Master headroom**: the arrangement runs inside `with_fx :level, amp: 0.8`, which keeps the loudest downbeats (last chorus) at -1.4 dBFS, below the limiter.
- **Vocal range F3 to Eb5** (22 semitones) is two singers: the narrator sings Db4 to Eb5, Mum F3 to Eb4.
- In the vocal-guide table the row "Breakdown (ring-back tone)" (-1.4 dB) is only the reverb tail of the last sung note against the ring tone; nothing is sung there.
- In the check report's chord chart the bass pickups read as slash chords (for example "F#/Ab" in chorus bar 4) and everything is spelled in sharps (F# = Gb).
- `song.rb` is kept at about 16 KB: the tools send the script to Sonic Pi as one network packet, and the server reads at most 16 KB of it.

## Playing it in Sonic Pi

The script is finite and needs only built-in synths and samples (Sonic Pi 3.2.2 or later). Load it from disk:

```ruby
run_file "/full/path/to/52songs/week-12/song.rb"
```

## Changes from the brief

- **Hook lyric.** The brief's second hook line, "I hum it to my phone again", moved out of the chorus to become the pre-chorus line that leads into it. That gives the title two bars of its own on the chorus's highest, longest note and leaves the half-bar after the hum free for the chime to answer. The other three lines are the brief's.
- **A pre-chorus was added** (4 bars on a dominant pedal: Cb/Db, Gb/Db, Cb/Db, Db7) so that the chorus's Ebm7 arrives as a deceptive cadence: the harmony itself returns "no result". The chorus's eighth bar moves from Gb to Gb/Db.
- **Intro.** It plays the hook's opening in miniature over Ebm7, Ab7, Cbmaj7, Db7: the hum, the chime, and the title sung once, so the chime means something from the first seconds.
- **The baby is hinted at in verse 1** ("I rock and hum the bit I've got") and revealed in the bridge.
- **Last chorus.** The final line becomes "Just you in my arms right now" ("you" is now the baby), and the chime turns upward.
- **Bridge and outro.** "They hum it together down the phone" is staged twice: both voices hum the five notes in chorus 2, then go twice round them in the bridge, where the baby is revealed ("The baby on my shoulder's all ears", answering verse 1's "My phone's all ears"). In the outro the box runs down on the five notes and stops on the fifth; a last hummed home note resolves it.
- **Timeline.** The brief has the narrator "finally ring Mum"; the song puts that call the next morning ("Morning comes"), so nobody is rung at half past two.
- **Mum's voice** is `:tri` through `:bpf` plus an `:hpf`, and her lines are written in the upper part of the narrator's register so that the octave drop stays at or above F3.
- **Vocal guide.** The pure sine has a faint detuned twin (7 cents, 30 %).
- **"No result" chime.** `:dull_bell` sounds a minor seventh below the written note, so the chime is written Eb7 to Ab6 to be heard as F6 to Bb5, in the key.
- **Music box.** A short octave plink on each arpeggio note, for brightness.
- **Clockwork tick** also runs under the bridge's hummed rounds (brief: intro and outro), with a high-passed noise tick for the air of the click.
- **Ring-back tone** is tuned to Ab4 + Bb4 so that it is in key.
- **Bass** adds a soft pickup into each chorus bar and a quieter octave doubling.
