# The year

"My 52 songs" (song menu, start page): a card for every week. Weeks 1 and 12 are songs to hear, the others an idea that waits. "Start this song" makes a song of one's own from it: band, beat, chords, tempo, key, meter, a first tune, the story in the Brain and in Words. That is a beginning of eight bars, not the finished song.

| file | what |
|---|---|
| `index.js` | `app.year`: the wall, start, give a song to a week and take it off |
| `count.js` | which week of their year it is, what is done, begun and waiting. Pure |
| `make.js` | `songOf(plan)`: a week of `songs.json` as a song |
| `cards.json`, `songs.json` | written by `node tools/studio_year.mjs`, never by hand; loaded when the wall opens and at the first start |

A song says itself which week it is: `project.year`. `project.idea` is the week whose idea it was begun from, `project.done` when the person called it done, `project.since` when an older song was given to a week. So all of it is on every device and goes along with Undo. `app.year.put(song, label, change)` changes a song that need not be open. Weeks 1 and 12 are "Made for you to hear" and never counted, unless the person puts a song of their own there.
`await app.year.glance()` gives a start page `{next, done, begun, waiting, made, of}`; `app.year.wall()` opens the wall.

- **Whose week.** The weeks are the person's own: week 1 is the seven days from the day of their first song on the wall, whatever the calendar says. Somebody who begins in August would otherwise open week 34 with 33 empty cards behind them, and with weeks from Monday whoever begins on a Sunday would be in week 2 the next day. The number of a card is only its place in the row: which one comes next is the first that is not begun. The beginning follows from the songs (their ids hold the time), deleted ones included; this browser remembers the earliest it has seen.
- **The line at the top** comes once in each of these weeks, when the page is opened or looked at again, and only when a song is on the wall; never in week 1, for a guest, or on a phone held sideways. That it was shown is kept per browser: a second device shows it once, too.
- **Several songs for a week.** A done one stands on the wall before a later try, else a new beginning would take the week back. One done song makes the week done.
- "This one is done" is offered once for each song, in the message after an MP3 or a video was saved (`offer`).
- With the wall open, messages stand in the wall: those of the page lie behind the window, and their Undo cannot be pressed.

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
