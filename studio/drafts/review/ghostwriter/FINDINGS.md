# "A song that breathes" (Arranger), read and tried by Ghostwriter

On 4915be8. Sources: the 48 style songs, 50 weeks of The Year, and loops made one's own from the styles (2, 3, 4, 5, 6 and 8 bars; with words, a recording, no drums, a muted bass, the tune in the bass), each in the forms of `FORMS`; 2,880 more with every event, Longer, Shorter, Hook first, the clip and own parts. Not tried as own loops: 3/4 and 6/8 (only what the weeks and the arranger's tests have). Every script stands beside this file; nobody has listened.

## Mended

1. **The last hook sang without its words.** Somebody writes words on a loop and presses "Make it a song": in the last chorus all lines are gone, only the tune is left. `words.mjs`: 257 of 1,691 hooks, 245 of 768 songs, always with `top` (the second voice) in the last hook. Cause: `bare()` took the word off the second voice, but left the mark of the line on it (`ln`, `lk`, `lz`), so `wholeLines` took every line for torn and removed its words. Now 0.
2. **A tune of one's own was lifted to A5.** `summit` kept only the role `vocal` below G5; a hummed tune is a `lead` and went up to 86, and the step up of the last hook was not counted. `why.mjs`: 357 hooks in 1,024 songs without a step up, 52 with one. Now at most G5 for a tune with words or one that was singable; a tune without words that is above G5 already may climb on, as before (148 hooks). Also there: a note on the way up could come out above the one that is meant to be the highest.
3. **Verses below A3.** When the page moves its own song lower, it added up to two steps so that songs differ, without looking at the lowest note. `low.mjs`: 85 of 784 songs of the styles and the year, now 35: those reach over more than G5 to A3 leaves, or are written so low.

Checks: `whole-songs.test.mjs` (the last hook of a sung loop has all its words ...; fails on 4915be8), `next.test.mjs` (a tie of two highest notes counts for both).

## For the Arranger

4. **Semitones between the page's own tune and the band.** `rubs.mjs`: in 138 of 696 songs whose loop has none, `checks()` finds a held note of the tune a semitone or major seventh beside bass, pad or chords. Most: `rising` in break and bridge against the bass (46 bars), `breaksoff` in the outro against the pad (21), `crown`, `line` and `upbeat` in hooks. Some are only a major seventh over its chord (E over F), others are hard (C over Em7 against the B of the strings, boombap 1, outro). For `breaksoff` the cause is in `breaksOff`: the first bar of the hook is put into later bars as it is, whatever chord is there. The others are not traced.
5. **A step up for a tune that is at the top already.** `possible(.., 'lift')` allows it up to 84. A tune of one's own at G5 or above then goes one step higher: 14 last hooks and 8 outros of 1,024. Not mended: the same test decides how often the event comes in style songs.
6. **Two silent bars in an intro** (ballad, 8 bars, no drums, forms pop and short; 5 bars in 1,024 songs with two breakdowns): the tune plays two of four bars (`tease`), and the instrument beside it has no notes there.

To decide, no fault: in 34 of 99 bars of held breath somebody plays before the last beat, the chord that opens a new key (20) or a lead-in (14).

## What held

No error in 1,808 songs and 2,880 more; every length as planned. One bar in 1,529 with two answers. No pickup of a tune over a note that still sounds, no note over the end of a seven-bar verse, nothing that rings into a held breath. Own parts (verse and chorus, chorus first, with a pre-chorus): names, order, lengths and every note as they were. Longer, Shorter, Hook first and the clip: no line in pieces, no recording lost. Take Diff: 192 pairs, every piece off is the song before, every piece on the song after (`pieces.mjs`). "Stop" at the end of a hook takes a line's words only when a line has far more syllables than notes. Not tried: Undo in the page, recordings that begin inside a section, blocks moved by a part of a bar.
