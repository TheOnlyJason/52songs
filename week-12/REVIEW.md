# Week 12: No Results Found (final review)

Final quality gate, verification round 1. **Verdict: passes.** All four checks score 8 or higher and no must-fix item is left.

Checked against the final files, not the reviser's account:

- `ruby tools/check.rb week-12/song.rb --full`: ERRORS none, WARNINGS none, lyrics.md matches the sung lines 100 %.
- `ruby tools/render.rb week-12/song.rb --vox`: the render plays to the end, WARNINGS none, VOX WARNINGS none. This render is the committed `preview.mp3`.

| Check | Score |
|---|---|
| Hook & marketability | **8** |
| Narrative lyrics | **8** |
| Distinctiveness | **9** |
| Mix & structure | **8** |

## Scores and evidence

**Hook & marketability: 8.** Each chorus opens on a five-note hum: Gb Bb Eb Db Ab, in a long-short cradle lilt. It always stops on the second degree, so it doesn't resolve until the song's very last note. The app's falling "no result" chime answers the hum, and then the title lands on the chorus's highest and longest note (Eb5, held five eighths). The concept is a ready-made TikTok format: hum the tune your parent made up, then cut to a "no results" screen. The chime marks the cut. This is a lullaby, so the line is gentle rather than punchy. Its stickiness comes from the motif and the format, not from energy.

**Narrative lyrics: 8.** The story turns three times. First, nothing can name the tune: not the app, not the forums, not the man in the record shop. Then Mum laughs that she made it up the week the narrator wouldn't sleep. Then the bridge reveals the baby on the narrator's shoulder, so the last chorus's "Just you in my arms right now" pays off, and verse 1's "I rock and hum" has already hinted at it. The details are specific and funny: the ice-cream van, "That old thing? Oh, I made it up", Mum still at the sink. Lines echo each other: "My phone's all ears" comes back as "The baby on my shoulder's all ears". Read as a singer, every key word now sits on a strong beat or a long note. In the lead sheet, "sleep" lands at 34:1, "wink" at 34:2, "dropped" at 38:1, "ba-" at 53:1 and "hum" at 15:1.

**Distinctiveness: 9.** This is the slate's only lullaby, its only 6/8 song and its slowest tempo (52 BPM). Its signature sounds belong to no other week: the app's "listening" blips, the dull_bell chime, Mum through a telephone filter, and a music box that runs down and stops. I ran `tools/fingerprint.py` on scratch copies of the drafts, so no other week's folder was written to. Against 11 of the 12 other weeks on disk, the nearest neighbour is week 36 at 0.27, and none of them shares its groove or drum kit (week 01's draft could not be checked). The only overlaps are in the concept, and they sit in weeks that are not finished yet (see the caveats).

**Mix & structure: 8.** Peak -1.4 dBFS, RMS -17.6 dBFS, 0 % limiter-hot, no timing warnings. The hum sits +2.3 to +6.4 dB above the backing in the 300 Hz-5 kHz range in every sung section: +2.5 in the hook and +2.6 in the last chorus. The choruses come up +2.5 dB over the verses, and the last chorus is the loudest section (-14.8 dBFS). The form is complete and runs 2:41: an intro teaser, two verses with pre-choruses, three choruses, a ring-back breakdown, a bridge, and an outro where the box runs down. Every section boundary has a transition, and the ending is the quietest moment. The balance is warm and soft on top by design (low-mid 39.1 %, 2.6 % above 2.5 kHz) because the lead is a pure sine hum.

## The hook

- **Chorus 1 (TIKTOK HOOK), 0:36.9-0:55.4 (18.5 s).** It returns at 1:27.7-1:46.2, where Mum hums along down the phone, and at 2:04.6-2:23.1, where the last line becomes "Just you in my arms right now".
- **Inside the clip:**

  | Time | What happens |
  |---|---|
  | 0:36.9 | the hum |
  | 0:40.4 | the "no result" chime |
  | 0:41.5 | "No results found" |
  | 0:45.8 | "No record, no radio, never written down" |
  | 0:51.5 | "Just you at the sink back then" |

  A short "hum, then no results" clip is 0:36.9-0:45.8.
- **Title count:** the title is sung four times. The first is in the intro teaser at 0:04.6, so a stream or a clip has it within five seconds.
- **Why it works:** it is a call and response that anyone can copy. A hummable tune ends unresolved, a familiar phone-style "fail" sound answers it, and the title is the punchline. The words work as a caption on their own ("a song only two people know"), and the format invites duets and family chains.
- **Where it is limited:** at 52 BPM the clip covers only a few lines. There is no big vocal moment, and the title's top note (Eb5) is the same peak the hum has already reached. It will spread as a sound for parent and family content, not as a dance or energy hook.

## What the review process changed

From the first version (commit 0289180) to the reviewed one (5db5bc9). I verified each change in the final files and the final render.

- **Wrong note fixed.** The "no result" chime was written Eb6 to C6 on `:dull_bell`, which sounds a minor seventh below the written note. Listeners heard F5 to D5: an out-of-key D a semitone under the title note, inside the hook. It is now written Eb7 to Ab6 and heard as F6 to Bb5, with Gb7 and Cb7 overtones, all in the key. An FFT of the final preview shows D5 under the title "No" more than 40 dB below the Eb5 in choruses 1 and 2. Before, it was 4-8 dB below.
- **Softer ending.** After the run-down, the last hummed chord used to come back at chorus loudness (about -17 dBFS). It now enters with a slow attack, about 6 dB under the choruses and A-weighted 3 dB under the run-down. The hummed Gb4 is half of its energy.
- **Prosody.** Mum's reveal is now "the week you wouldn't sleep a wink", with "sleep" on the downbeat. Before, it was a crowded line with "sleep" on a weak, short note. "Dropped" in "till you dropped off", "ba-" in "baby" and "hum" in "I hum it to my phone again" now take the strong beats.
- **Story.** Verse 1's "I rock and hum the bit I've got" sets up the baby that the bridge reveals.
- **Title exposure.** The intro now sings "No results found" at 0:04.6, over Cbmaj7 and Db7. Before, the title first came at 0:41.5.
- **Mix.**
  - Brighter balance: a brighter music-box "plink", a high noise tick added to the clockwork, and more sine sub. Low-mid went from 42.7 to 39.1 %, and the share above 2.5 kHz from 2.4 to 2.6 %.
  - Last chorus: the pad came down and the hum went up, so the hum's lead over the backing in 300 Hz-5 kHz went from +1.8 to +2.6 dB.
- **This final pass.** No musical changes. I re-rendered `preview.mp3` from the final script and refreshed the README's measured figures to match it; none moved by more than 0.5 dB.

## Remaining caveats

- **Tonal balance.** The mix is warmer and softer on top than a typical pop master: low-mid 39.1 % (typical 22 %), 2.6 % above 2.5 kHz (CLAUDE.md asks for 3-8 %), sub 0.3 %. Most of the low-mid is the pure-sine guide; a real voice has overtones and would shift energy upward. The README justifies this, and for a lullaby it is deliberate.
- **Hook lift.** The hook is +2.5 dB over the verses, at the bottom of the 2-6 dB target. That is right for a lullaby, but the choruses rely more on added layers than on level.
- **Mum's range.** Mum's guide lines sit at F3-Eb4 because the brief asks for an octave drop. That is fine for the phone-filtered guide but low for a real female singer. A real session could sing them in the narrator's octave and keep the telephone filter.
- **No bass at the start.** The intro's first 4.6 s have no bass, and the pad plays Ebm7 and Ab7 without their roots. The check's chord chart therefore reads those bars as Gb/Bb and Cdim. This is a deliberate floating opening, not a mistake.
- **"You" shifts.** "You" means Mum in choruses 1 and 2, the narrator in Mum's own lines, and the baby in chorus 3. That is intentional, and the phone voice marks Mum's lines, but a first-time listener resolves it only at the bridge.
- **File size.** `song.rb` is 16,247 bytes, about 110 bytes under the 16 KB limit the tools can send to Sonic Pi in one packet. Any later edit that adds text must cut some. In the Sonic Pi app, `run_file` has no such limit.
- **Overlaps to avoid in later weeks.** Nothing here needs changing; week 12 is committed first.
  - Week 06's draft also has a loved one humming over the dishes ("drying plates", "the kitchen's still").
  - Week 49's brief has a phone call to a relative and a nostalgic hook line ending on "then".
  - Week 38's brief puts a parent's voice through a band-pass "telephone" filter.
  - Several drafts also open verse 1 with a clock time, as "Half past two" does here.

  Those weeks should steer clear of all of these.
