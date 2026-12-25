# The year

"My 52 songs" (song menu, start page) shows the person's own year: a place for every week with the song they made in it, its cover, whether it is done and saved. The 52 ready ideas stand one step behind, under "Need an idea?", for the week when nothing comes. Somebody who sees 52 finished stories first feels like a guest in their own project (`drafts/fourth/OWNER.md`).
An idea is a band, beat, chords, tempo, key, meter, a first tune, the story in the Brain and in Words: a beginning of eight bars, not the finished song. Ideas 1 and 12 are finished songs, made to be heard.

| file | what |
|---|---|
| `index.js` | `app.year`: the wall, start, give a song to a week and take it off |
| `count.js` | what counts as a song, which week it belongs to, which week it is. Pure |
| `../clip/cover.js` | the cover of a song from the song alone (Clip) |
| `make.js` | `songOf(plan)`: a week of `songs.json` as a song |
| `cards.json`, `songs.json` | written by `node tools/studio_year.mjs`, never by hand; loaded when the wall opens and at the first start |

## Which week a song belongs to

**The one it was begun in, by itself**, whatever way it began (hum, style, words, jam, project, idea). Nothing is written for that: the day is in the id of the song, so it holds for songs that are there already, and every device says the same. What the person says goes before it: `project.year` (a week, or 0 for none).

- **A try is no song yet.** Pressing a style and listening must not take the week, or it is gone after ten seconds. It counts as soon as something of the person's is in it (`real`): a second section, a name of their own, one word on a note, their voice or a hummed tune that was kept in a style, an MP3 or a clip, or that they said so. Until then it is under My songs only. A recording taken apart (`src/split`) is somebody else's song: it belongs to no week until the person gives it one.
- **More than one in a week.** The first that was there stands on the wall, a done one before it, and before both the one the person chose ("This one counts for week 3", `project.counts`). The others stand behind it, with a press.
- **Whose weeks.** Week 1 is the seven days from the day of their first song, whatever the calendar says: somebody who begins in August would otherwise open week 34, and with weeks from Monday whoever begins on a Sunday would be in week 2 the next day. Deleted songs count, else the weeks would jump back. Who comes with songs made elsewhere says "Not week 1?" and the number; that is `project.zero` `[first day, when it was said]` on their latest song, the last word counts. A song that is given to another week carries it, too, so that the count stays.
- **Songs of the version before Christmas 2026** have the number of the idea in `year`. That is no week: a `year` with neither `zero` nor `since` beside it does not count, and the song belongs to the week it was begun in. So whoever writes `year` writes one of the two as well (`count.js`, `byIdea`).
- If a try from before the first song becomes a song later, the year begins with it, and the numbers move. Rare, and right by the same rule.

`project.done`: when the person called it done. `project.out` `{mp3, clip}`: when a file was saved; written with `model.note`, no step to undo. `project.idea`: the idea it was begun from, `project.given`: the title the page gave it then.

`app.year.wall()` opens it, `app.year.ideas(week)` the ideas, `app.year.put(song, label, change)` changes a song that need not be open, `await app.year.glance()` gives `{now, done, begun}`.

- **Which idea.** Four stand in front, "Unlike your last songs": `app.brain.choose` with what `cards.json` says of each (`traits`: instruments, mode, chords of the hook). Without a song of their own all stand in the order of their numbers.
- **The line at the top** comes once in each of these weeks, when the page is opened or looked at again and the week has no song yet; never in week 1, for a guest, or on a phone held sideways. That it was shown is kept per browser.
- "This one is done" is offered once for each song, in the message after an MP3 or a video was saved (`offer`).
- With the window open, messages stand in it: those of the page lie behind it, and their Undo cannot be pressed.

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
