# The year

"My 52 songs" (song menu, start page): a card for every week. Weeks 1 and 12 are finished songs, the others an idea that waits. "Start this song" makes a song of one's own from it: band, beat, chords, tempo, key, meter, a first tune, the story in the Brain and in Words. That is a beginning of eight bars, not the finished song.

| file | what |
|---|---|
| `index.js` | `app.year`: the wall, start, give a song to a week and take it off |
| `make.js` | `songOf(plan)`: a week of `songs.json` as a song |
| `cards.json`, `songs.json` | written by `node tools/studio_year.mjs`, never by hand; loaded when the wall opens and at the first start |

A song says itself which week it is: `project.year`. `project.idea` is the week whose idea it was begun from. Beside it only the place on the wall is kept, in this browser. `await app.year.glance()` gives a start page `{next, begun, finished, of}`; `app.year.wall()` opens the wall.

## The plan

`studio/data/year-1.mjs` and `year-2.mjs`, written by hand, an entry per week; what is missing comes from `slate.json`.

- `w` week, `s` style that lends its figures, `say` the story in two or three short sentences.
- `v h p b e`: chords of verse, hook, build, bridge and the last two bars.
- `kit`: rows `[name, sound, sixteen steps per bar, level]`. `band`: a sound for each part. `fig` here, or `studio/data/year-figures.mjs`: figures of its own for a part. `bpm`, `swing`, `meter` where they differ.
- `without`: parts of the style this week does not have. `gap`: a note of the key no tune of it may sing (week 6).
- `t`: the tune of the hook in steps of the key. `1` to `7`, then `8 9 0` an octave higher; `#` and `b` move one by a semitone; `'` soft, `!` loud; `5:1.5` lasts one and a half beats, `-:1` is a rest, `|` ends a bar.
- `sign`: what the idea asks for and what stands in for it, in pairs. "nothing yet" is said on the card.

The tool moves held notes that rub against their chord, and chooses the other tunes (verse, build, bridge, last time, answer) from 120 each by the rules of `src/fresh`.

## Levels

`data/year-levels.json` (a factor per instrument) and `data/year-desk.json` (what Mix Doctor repaired) were measured: `node test/tools/starters.cjs year:7`, `node test/tools/seeds-doctor.cjs year:7`. After a change to a sound or a beat both have to be looked at again.

## What is not known

Nobody has listened to these beginnings. Levels, rubbing notes and likeness are measured, and the likeness is a scale of our own (`year.test.mjs`).

Tests: `year.test.mjs`, `year.cjs`.
