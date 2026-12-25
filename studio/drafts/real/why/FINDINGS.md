# Why the page's own tunes get a lower mark, and two attempts that did not help

24 December 2026. Judges are fresh readers of the same family of models. They read lead sheets without knowing who wrote what; nobody has listened. Mark: "would you still hum it an hour later", 1 to 10. Every round had other judges, so compare inside a round only.

## What was measured

| round | tunes, judges | written on the page | old: invented for a song | old: five tunes | attempt |
|---|---|---|---|---|---|
| 1, why | 38, 3 | 6.56 | 4.72 | | |
| 2, attempt 1 (motifs) | 30, 3 | 7.56 | 5.53 | | 5.08 |
| 5, attempt 2 (supply), new songs | 40, 4 | 7.19 | 5.96 | | 5.63 |
| 5, attempt 2 (supply), five tunes | the same 40 | 7.19 | | 5.65 | 4.94 |

Round 1 also had Claude's tunes (6.03) and weeks 1 and 12 (6.00 and 4.33). In round 5, 18 pairs of old and new: 4 better, 2 the same, 12 worse. **Neither attempt is in the page.** The writer is the old one.

## What the judges say is weak in the old ones

It circles round two notes; the same mild rhythm on every chord; the opening never comes back; the high note in bar 7 comes "from another song"; the chord is spelled out; the last bar is a parked note.

What can be computed: of about 37 traits, those that told good from weak on 34 tunes mostly failed on 125 others. Only the comparison of many written with many invented tunes was solid (distance in spreads): pitches that come back exactly −0.95, movement by step +0.92, chord spelled out −0.81, range of bars 1 to 4 −0.77. Putting these right was attempt 1: the numbers moved, the marks did not. They describe the difference and do not cause it.

## Attempt 1: hand-written two-bar motifs, continued by rule

`tried/motifs.js`. The beginnings were better, what the rules made of them was not: the same cell three or four times, replies that have nothing to do with the question, long notes that rub.

## Attempt 2: 112 whole hooks, chosen by judges

Eight times fourteen hooks, two batches with three judges each; the 46 with 6.33 or more were the supply (`tried/hooks.js`, `tried/bank.js`, `tried/supply.patch`). A hook went into a song in another key, over its chords, with a note moved where it would rub.

`node luck.mjs` shows what became of the 18 that were in round 5:

| | hooks | when chosen | in round 5 |
|---|---|---|---|
| over their own chords | 6 | 6.44 | 5.63 |
| over other chords, no note moved | 4 | 7.08 | 5.63 |
| over other chords, one to three notes moved | 8 | 6.96 | 4.59 |

- A tune belongs to its chords and its tempo. "Longer Than June": 7.33 when chosen, 3.75 at 70 beats a minute and 4.25 at 124, one note moved each time.
- Part of the drop is the stricter company and luck in the choice: of hooks chosen by two judges, the third gave 0.3 less.
- The groups are small. That new is not better than old is clear; how much each cause weighs is not.
- 46 hooks also repeat: in 40 sheets three were double.

What the judges said of the worst in round 5: "The low B-D-B jumps a seventh to A4 and then an octave to B4, which is felt as effort and not as melody" (R&B, 3.75). "Bar 5 swaps them for chord practice, and the hook dies on a low C#4" (pop, 4.00). "In bar 7 C#5 falls to a G4 that sounds like a wrong note" (R&B, 4.25).

## What follows

- The written tunes with their own chords lead in every round. More of those, each with its chords, tempo and style and judged in the finished song, is the way that has evidence. That is composing, not a program.
- Do not lay a finished tune over other chords.
- Do not tune the writer by computed traits again without a blind round.

## Doing it again

`judges-task.md` (what a judge is told), `bank-judges-task.md`, `writers-task.md` and `writers-task-2.md` (what the writers were told), `first.mjs`, `third.mjs` (sheets), `marks.mjs` (table). `second.mjs` and `fourth.mjs` compare with an old checkout and need the attempt in `src/`: `git apply tried/supply.patch` and `tried/bank.js`, `tried/hooks.js` into `src/fresh/`. Sheets, keys and verdicts of the five rounds are in `rounds/`.

One hook of the first batch begins like Beethoven's Fifth, as all three judges said. It was left out of the supply.
