# Songs written whole

24 December 2026. After two writers by program had lost (`../why/FINDINGS.md`): hooks with their own chords, made into whole songs by hand, judged in the finished song. Judges are fresh readers of sheets, of the same family of models, who do not know who wrote what. Nobody has listened. Marks 1 to 10; compare inside a round only.

| round | what | new | written ones of the page | judges for the new |
|---|---|---|---|---|
| 1 | 30 hooks that a first round had liked, over their own chords | 6.50 | 5.47 (10) | 4 of 4 |
| 2, slow styles | 7 whole songs: verse / hook / whole | 6.19 / 7.29 / 7.24 | 5.78 / 5.78 / 6.06 (6) | 3 of 3 |
| 2, fast styles | 7 whole songs | 6.05 / 7.52 / 7.38 | 5.81 / 6.71 / 6.62 (7) | 3 of 3 |
| 3, slow styles | the same with new verses, other judges | 6.76 / 7.24 / 7.19 | 5.52 / 6.05 / 5.76 (7) | 3 of 3 |
| 3, fast styles | the same | 6.67 / 7.05 / 7.10 | 5.29 / 6.43 / 6.05 (7) | 3 of 3 |
| 4, R&B and trap | 8 of a second batch, another band each, the old trick forbidden | 6.08 / 6.25 / 6.75 | 5.89 / 6.33 / 6.56 (3); first batch 6.78 / 7.67 / 7.67 (3) | 2 of 3 |
| 4, lo-fi, ballad, folk, boom bap | the other 8 | 5.92 / 6.29 / 6.71 | 5.67 / 5.78 / 5.78 (3); first batch 6.56 / 7.33 / 7.33 (3) | 3 of 3 |
| 5 | the best 6 of the 16, with new verses | 6.78 / 7.33 / 7.50 | 5.13 / 5.80 / 5.67 (5); first batch 6.67 / 6.89 / 6.78 (3) | 3 of 3 |

In the page: 18 songs, twelve of the first batch and six of the second.

First batch: the twelve whose mean in round 3 is at least that of the best written song in their pile (6.44 slow, 7.00 fast). Out: "No Signal" (6.22) and "Night Lamps" (6.56).

After round 3, unjudged: the beats of "Last One Counting" and "Paper Crowns" were written anew, because two thirds of their bars were the style's usual ones (now 3 %), and the bass plays the root and not a wrong fifth over slash chords.

## What the second batch taught

- Its hooks had not been judged alone first, to save a step. It shows: hook 6.27 against 7.50 for the first batch in the same rounds, and six of sixteen went on instead of twelve of fourteen. Judge hooks first.
- Four writers who do not see one another got the same list of "other ways a hook can stay in the ear" and took the same ones: a held note four times, a figure in threes four times, tune down and bass up three times. Two songs were nearly twins (R&B, F minor, 62, strings, one held C). Give every writer another way, not a list.
- A verse written anew after the judges' words was better every time (rounds 2 to 3 and 4 to 5).
- An idea is not a tune: "says three notes and falls silent", "ticks on one note" were liked as ideas and got 5 for the hook.

## What is not good yet

- **They share a trick.** In at least seven of the twelve the hook starts three times from the same low note and leaps further each time (Slow Elevator, Wide Open Door, Longer Than June, Between the Beats, Knock It Twice, Paper Crowns, Say It Slowly). Judges like it and could not see how often it comes, because each song was marked by itself. Nearly every style has only one of them. The second batch does not.
- Often named: bars 5 to 7 of the hook lose the gesture (Down The Stairs, Longer Than June bar 6), and bar 8 of the first hook is a poor last word (Copper Sun, Same Old Sunday).
- Likeness to existing songs is judged from memory by readers and by the page's list. "Down The Stairs" had the opening steps of Happy Birthday in its first verse; that verse is gone.

## Doing it again

`writers-task.md`, `hand-out.mjs` (folders for writers), `check.mjs` (can the studio play it, which rules does it break), `sheets.mjs` and `judges-task.md`, `table.mjs`, `mend-task.md`, `mend-out.mjs`, `second-task.md` and `second-out.mjs` (whole songs from nothing, with a band), `beats.mjs` (beat of its own?), `install.mjs` (into `src/fresh/songs.js`), then levels: `node test/tools/starters.cjs whole:ID`, `node test/tools/seeds-doctor.cjs whole:ID`. Songs as first written, also those that fell out: `songs/first/`. Marks and keys: `rounds/`.
