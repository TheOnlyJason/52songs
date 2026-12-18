# Week 01: Day One (Again) (final review)

Final quality gate, verification round 1. **Verdict: passes.** All four checks score 8 or higher and no must-fix item is left.

Checked against the final files (commit 177da52), not the reviser's account:

- `ruby tools/check.rb week-01/song.rb --full`: ERRORS none, WARNINGS none. lyrics.md matches all 49 sung lines (100 %), 100 % of the note weight is in E major, the lint finds no melody or accompaniment clashes, and the vocal range is B3-E5.
- `ruby tools/render.rb week-01/song.rb --vox`: the render plays to the end, WARNINGS none, VOX WARNINGS none. This render is the committed `preview.mp3`.
- `python3 tools/fingerprint.py week-01`: the nearest neighbour is week 07 at 0.50, below the 0.55 "deserves a look" line.

| Check | Score |
|---|---|
| Hook & marketability | **8** |
| Narrative lyrics | **9** |
| Distinctiveness | **8** |
| Mix & structure | **8** |

## Scores and evidence

**Hook & marketability: 8.** The title line is built to be shouted back. In the lead sheet, "It's" is a pickup, DAY falls on a downbeat (2 beats), ONE on beat 3 (1.5 beats), and the 1-3-5-6-8 climb ends on a held E5 "-gain" on the next downbeat. The gang answers every line with "whoa-oh-oh". Near the end of each chorus the band stops on two hits for "So here's to DAY ONE. A-GAIN!", and the gang shouts "again!" with the guide. Four stick clicks start every chorus, so creators get a ready-made edit point. The concept fits every "Day 1 of..." series and every New Year resolution post, and the last line works as the caption. Since the revision, the intro is a second complete clip: the song falls apart, rewinds, counts itself back in and lands the title at chorus level by 0:10.

**Narrative lyrics: 9.** The story has a setup, a pattern, a twist and a payoff, and a first-time listener can follow all of it.
- **Setup:** 6 a.m. on 1 January, new shoes, and a running plan whose page one she knows by heart. She is overtaken by the neighbour from number nine pushing sleeping twins and stops to tie "a lace that's fine".
- **Pattern:** eight first guitar lessons, a five-year diary with eleven pages, every entry starting "This time, for sure", and three sourdough starters called Kevin.
- **Twist:** the terrier lady has counted: "Fifty-two, love. I counted. Every Monday, all last year."
- **Payoff:** "That's not quitting. That's a streak!" Then the last chorus rewrites line 3 ("She kept count of the restarts: fifty-two, and then -") and the gang shouts "Fifty-three!" over the count-in.

The details hold together. The pre-chorus "Monday morning / Wednesday night" sets up the bridge's "quit by Wednesday / laced up Monday". "Eight first lessons" sets up "fifty-two day ones". "again" resolves to the home chord only in the outro.

Read as a singer, the verses now stress correctly. In both verses, every syllable on a beat 1 or a beat-3 snare is a stressed one, for example 52:3 "dust", 56:3 "just", 62:3 "ba-" and 66:3 "-side". The even lines push their peak word onto the and-of-4 ("sky", "guy", "F chord", "starts", "sang").

**Distinctiveness: 8.** It is the slate's only punk or power-pop record, with half-time verses, a double-time skate-punk chorus and a false start that counts itself back in. The nearest week on disk is week 07 (liquid drum & bass, 172 BPM, F minor) at 0.50. The two share a saw-family guide voice (voice 1.00, which the week 10 draft also shares) and the same four pop chords in another order: week 07's chorus is IV-vi-I-V, this one is I-IV-vi-V (chords 0.75). Groove is only 0.48 and the drum kit 0.14. The tempo neighbours on the slate (weeks 07, 10, 13 and 20, at 156-174 BPM) are drum & bass, soca, jangle pop and chiptune. The I-IV-vi-V loop and the "whoa-oh" gang are stock pop-punk, but no other week on the slate uses that exact loop or a gang.

**Mix & structure: 8.** The measured mix is clean:

- **Level:** RMS -17.7 dBFS, 0.000 % limiter-hot, no limiter-hot window and no timing warnings.
- **Tonal balance:** every band is within 2.4 dB of the typical master. The largest deviation is the mid band, +2.4 dB, from the distorted guitars.
- **Lift:** the hook sits +3.8 dB over verse 1 and +3.3 dB over verse 2. The last chorus is the peak: its 16-bar body is -15.9 dBFS against -16.9 for choruses 1 and 2, and its windows (-15.8 to -15.2) are the loudest of the song.
- **Vocal guide:** it sits +1.8 to +7.4 dB above the backing in the 300 Hz-5 kHz band in every sung section, +3.1 dB in the hook.
- **Form (3:07):** intro with false start and take two, two verse, pre-chorus and chorus blocks, a bridge that drops to -19.6 dBFS and builds from ghost-note quarters to 8ths, stabs and a riser, the peak chorus, and an outro that rings out on E.
- **What keeps it at 8:** the image is still narrow next to a real double-tracked guitar record (L/R correlation 0.93 overall, 0.92 in the choruses, 0.98 in the verses), and the pre-choruses run +3.9 dB in the mid band.

## The hook

- **Chorus 1 (TIKTOK HOOK), 0:48.6-1:12.9 (24.3 s: the count-in bar plus 16 bars).** It returns at 1:47.1-2:11.4 and at 2:34.3-2:58.6. The third time, the gang shouts "Fifty-three!" over the clicks, line 3 changes, and the crash hits every bar.
- **Inside the clip:**

  | Time | What happens |
  |---|---|
  | 0:48.6 | four stick clicks (the edit point) |
  | 0:49.8 | "It's day one - again!" ("-gain" held on E5 from 0:51.4) |
  | 0:52.9 | gang: "whoa-oh-oh" |
  | 0:55.7 | "New shoes, same street, six a.m." |
  | 1:01.2 | "I lost count of the restarts somewhere after ten" |
  | 1:06.6 | stop time: "So here's to day one. Again!" (the gang shouts "again!" at 1:08.6) |
  | 1:10.0 | the last "whoa-oh-oh", then a tom fill into verse 2 |

  For quick cuts, 0:48.6-1:01.2 (12.6 s) holds the clicks, the title line and line 2.
- **Blooper-then-retry clip: the intro, 0:00-0:14.3:**

  | Time | What happens |
  |---|---|
  | 0:00 | four clicks |
  | 0:01.2 | "It's day one, a-" with the band |
  | 0:02.9 | the A chord slides down an octave over a tom tumble |
  | 0:04.3 | the tape rewinds |
  | 0:07.1 | four clicks again |
  | 0:08.4 | take two lands "It's day one - again!" at chorus level (-16.9 dBFS) |
  | 0:11.4 | the gang answers |

  Fail, rewind, retry and payoff sit in one continuous cut.
- **Why it works:**
  - The concept is a format: any "Day 1 of..." video, a restart, a second attempt.
  - The audio supplies the edit points: the clicks, and the stop time before "Again!".
  - The melody is easy to join: one rising arpeggio to the highest note on the title word, plus a "whoa-oh-oh" that anyone can sing.
- **Where it is limited:**
  - The title melody is a stock major-6 arpeggio, and lines 1, 2 and 4 share it. Its stickiness comes from the rhythm, the call-and-response and the concept more than from melodic surprise.
  - "Again" lands on IV in every chorus. This is deliberate: it resolves to the tonic only in the outro. But it means a 15-second cut ends on an open chord.

## What the review process changed

These are the changes from the first version (06d5906) to the revised one (177da52). I verified each one in the final files and the final render.

- **Intro (the only must-fix).** The false start used to cut the title off at "a-" and roll straight into a half-time verse. The first "-gain" arrived only at 0:45.7, and the rewind was the quietest window of the song (-23.5 dBFS).
  - The intro grew from 6 to 10 bars. Take two now plays the first four chorus bars at chorus level, sings "It's day one - again!" exactly as the chorus does, and adds the gang answer and the chorus tom fill.
  - The title is first heard whole at 0:08.4. The 0:05 window is now -20.0 dBFS and the 0:10 window -17.2.
  - Every later timestamp moved by 5.7 s. The README, the lyrics.md intro lines and the arrangement comments match the check report.
- **Verse prosody.**
  - Verse 2 lost three function words on the half-time snare and a pronoun on a downbeat: "dusting off that old guitar", "just eleven pages", "sang him songs at night", "Kevin Three's inside the fridge".
  - In verse 1, "Day One: Go!" now falls on beats 1, 2 and 3. The leap in "Happy New Year!" lands on "Year" (B4).
- **Verse groove.** The even lines became a syncopated answer: a breath on beat 4, then the peak word pushed onto the and-of-4. Line 5 of each verse lifts a third as the band builds: it starts on B4 instead of G#4 and peaks on C#5. Verse 1 now uses five different line rhythms and verse 2 four, where most lines used to share one.
- **Stereo.** The two guitar sides are now panned hard (-0.9 and +0.9), with their own detunes and palm-mute filters, and no time offset, so they stay mono-safe.
  - L/R correlation: 0.97 → 0.93 overall, 0.97 → 0.92 in the choruses.
  - Chorus side signal: 18.8 → 13.9 dB below the mid.
- **Last chorus.** It now has a crash on every bar, guitars at 1.15 with the cabinet filter at 116, bass at 1.1, the guide at 1.3, and a `:dsaw` line answering an octave above the gang.
  - It now sits +1.0 dB over chorus 1, up from +0.1.
  - The guide stays +2.5 dB clear of the backing in its band.
- **Small extras.** The reviser added a crash on the first downbeat of each verse and raised the outro guide from 1.15 to 1.25.
- **This final pass.** No musical changes. I re-rendered `preview.mp3` from the final script and refreshed the README's measured figures to match this render; none moved by more than 0.5 dB.

## Remaining caveats

- **Stereo and mids.** The record is mono-safe but narrower than a real wall of double-tracked guitars (verses 0.98, choruses 0.92). A delay on one side measured wider but lost about 2 dB in mono, so the reviewers rejected it. The pre-choruses are the most mid-heavy section (+3.9 dB at 800 Hz-2.5 kHz, just inside the 4 dB tolerance): ringing fifths under the guide's octave doubling.
- **Guide margin.** The guide's lowest in-band margins are the outro (+1.8 dB, where "Again!" is held over the band and the gang on purpose) and the last chorus (+2.5 dB). Both are within target. A real vocal would need riding up in those two spots. Repeated renders move these figures by up to about 0.5 dB.
- **Dense verses.** The verses are fast patter: 11 or 12 syllables per two bars at 168 BPM. After "Day One: Go!" the singer has only an 8th-note breath before the next line.
- **"Eight first lessons".** The line means eight restarts, each stopping at lesson four. It mirrors "fifty-two day ones", but a first-time listener may need a moment to parse it.
- **Reading the check report.** The chord chart reads "B5" in the count-in bars; that is the click's B6 tone, not a chord. "E5/B", "E5/C#", "C#m9" and "B9/A" are bass walk notes under the power chords. Lead-sheet positions such as "15:5" mean the next bar's beat 1.
- **Overlaps for later weeks.** Nothing here needs changing; week 01 is committed first.
  - Week 52's brief (Disco Nap) shares the New Year setting, a 6:45 a.m. wake-up on 1 January, and a whole-band pitch-dive with a tom-fill restart. That restart is the nearest relative of this song's collapse and count-in.
  - Week 35's brief has a half-time snare-on-3 backbeat over driving 8ths and "again" in its hook.
  - The drafts of weeks 07 and 10 use the same saw-family vocal-guide voice (fingerprint voice 1.00).

  Those weeks should steer clear of all of these.
