# Take Diff

Every change a tool proposes goes through `app.takes.propose({tool, title, about, versions})`. The person hears it before and after and keeps it or takes it back.

| file | what |
|---|---|
| `index.js` | `Takes`: the open take, switching, keeping, taking back, Undo and Redo, loading |
| `bar.js` | the bar over the panels |
| `compare.js` | the changed part again and again, before and after in turn |
| `list.js` | the panel with all takes |
| `directions.js` | two whole versions of the song: switching, storing, putting one away |
| `beside.js` | both versions section by section, at the top of the panel |
| `sections.js` | which sections of two songs belong together, what differs, and one section taken over; pure |
| `marks.js` | the marks in the timeline and the piano roll |
| `diff.js` | what differs between two versions of a song; pure, no page |
| `pieces.js` | a change split into pieces, any mix of them, and one piece in another version of the song; pure |
| `keep.js` | takes as data, and where they are stored |

## How a take works

- An open take holds one line of steps (`model.line`: the song, what Undo and Redo know) for the song before and one for each version. Switching swaps the lines (`model.swap`): no step for Undo, and the store saves what is on the screen. What the person edits belongs to the version shown.
- A version's line begins with one step tagged `take: id`. That is how Undo and Redo know that they take back or bring back a take. Leaving Before renews that step (`onto`), so Undo always leads to Before with what was changed there.
- "Undo this change" keeps what the person changed since the change came (`since`): those edits are put onto the song from before as one step of their own. What cannot be told apart goes with the change, and the message says so.
- Keep leaves the version last shown on the screen. If the person had changed something in Before, that song goes into the list like a direction that was put away, because Undo is empty after a reload. Take back leaves the song before; Redo and "Bring it back" return to the version.
- A new proposal settles an open take by what is on the screen: a version is kept, Before means taken back.
- `heard(x, y)` compares what sounds, not how it is written: a block that was only cut in two is no change, and music that only moved along with its section is not marked.
- When playback goes to another place: `spotFor` finds the first changed place, or the hook when the change is all over the song. When the change can be heard where the playhead is, it goes on from there.

## Piece by piece

`hunks(before, after)` names the pieces, `mixed(before, after, off)` puts a song together with some of them as before, `graft(into, {before, after}, piece, {back, off})` brings one piece into, or out of, a song that went on.

1. `frame()` finds out which bars of the two songs are the same bars: sections of the same length by their number, others by the blocks in them. What is left over are bars that are new, gone or moved, one piece each.
2. Both songs are laid out in one common row of bars, and the blocks of each instrument are compared there. Blocks that differ and overlap form a group, which comes from one song or the other as a whole. A long group is cut where a bar without a change lies in it, but only where no note rings across.
3. Groups that touch and changed alike, or that play the same changed loop, are one piece; an instrument has at most 8 for its notes. Settings are a piece each. A change of key takes the instruments along.
4. A mix takes every group and setting from one of the songs and puts the bars into order. Sounds and effects that only one song has come along when its notes need them. As no piece reaches into another one, every combination is a valid song.

Drums: where several drums changed in the same bars and the blocks are the same, every drum is a piece of its own (`row`), and the loop is put together from the hits of both versions (`blended`). With more than two such stretches one piece holds all drums of a stretch, or the list would get too long.

Time effects are one piece for each instrument and one for the whole song (`times:...`); those in bars that came, went or moved go with the bars. Volume curves belong to their bars, too (`curved`): one that only moved along is no part of the change, and a section that is taken from the other direction brings its stretch of the curve.

If the two songs cannot be compared bar by bar (another bar length, sections that do not begin with a bar) the whole change is one piece.

Switching a piece is no step for Undo. As long as nothing was edited by hand the version is mixed anew from the change as it came; after that the piece alone is carried over with `graft`, so the edits stay.

Edits by hand and switches: when the version holds edits of the person, the song with and without the piece is remembered at each switch (`pairs`, one pair for each piece of each version, stored with the take). Switching again does the way between these two songs once more (`redone()`) in the song as it is then. So an edit that went with a piece comes back with it, also after other edits, a look at another version, or a reload. The page says so when an edit goes.

## Shapes

- A take: `{id, tool, title, about, at, versions: [{title, note}], shown: -1 (Before) or the number of a version, last: the version Keep keeps, state: 'open' | 'kept' | 'back', off: [Set of piece ids], pairs, came: [the songs as they came], lines: [one line of steps (model.js) for Before and each version], of?: {id, to} an older take taken back or brought back, others?: states of other takes that differ between Before and the versions}`
- `hunks(before, after)` -> `[{id, kind, track?, from?, to?, places?, text}]`, beats of `after`. `mixed(before, after, off)`. `graft(into, {before, after}, hunk, {back, off})` returns `into` itself when there is nothing to do. `redone(into, is, like)`: the way from `is` to `like`, done in `into`.
- `heard(x, y)`: what x has and y has not: `{clips: block id -> 'new' | 'changed', notes: Set of 'block note', tracks, sections: number -> 'new' | 'moved' | 'longer', gone: [{track, t, l, n, row, clip}], lost: [{track, t, len}], whole, spans: [[from, to]]}`.
- `frame(A, B)`: elements `{id, kind: 'both' | 'new' | 'gone', a?, b?: first bar before and after, len, moved?}`; null: all bars are where they were; 'other': no telling which is which.

## Compare

`Compare` repeats up to 8 bars of the change. The song on the screen and the saved one stay as they are, only the player is given the other version: `player.round(time)` is called before each new round and gives it with `player.join()`, which counts from that time on. So there is no gap, also with other instruments, effects or another tempo. While the sounds of the changed version are being loaded, Before is repeated.

If a change is only a matter of levels or tone, both parts are computed with `renderParts` and measured octave by octave. When every octave differs by the same amount, one version is only louder: it is turned down (`player.setEvened`) and the bar says by how much. Not in Firefox, which cannot compute parts.

## Two directions

`takes.directions.two` is `{week, at, names, shown, lines: [line, line]}`: two whole versions, each with its own steps for Undo. Direction 2 starts without steps, so Undo there never goes back to before it was made. A switch settles an open take by what is on the screen, as a new proposal does, because a take belongs to the song it was made in. `end()` puts the other version into the list as a take that was taken back, where "Bring back" offers the whole version as it was, not only its differences. These entries do not count among the 60.

`adopt(into, i, from, j, at)` puts section j of one song in place of section i of the other. The bars go out and in with `removeTime` and `insertTime`, so upbeats and last notes go with their phrase. What is played comes along with its sounds and effects; levels, mixer, key and tempo stay those of the song. A recording goes on at the same second, also at another tempo. An upbeat before the first bar of the song is cut off. An instrument whose sound is another one there comes along as an instrument of its own ("Bass, other") and goes again when nothing plays it. `rows(a, b)` pairs sections by name before number, because an arrangement made anew counts its own.

The panel offers sections from every other version there is: Before and the versions of an open take, and the other direction. Compare on a row plays that section of both in turn.

Both versions are stored in this browser (`52songs-directions/w<week>` and, under `directions/`, in the database) at every switch; the song on the screen is saved by the store as always. If the page closed between the two, the newer one counts (`row.song`, as for takes). A window writes only what it changed; what another window wrote meanwhile is taken over, or, when both changed the same version, put into the list.

## All takes

The panel "Changes" lists them. `again(id)` takes an older take out of the song as it is now, or brings one back, with `grafted()`; the result is a new proposal (`of: {id, to}`), so it is heard first and is one step for Undo. The older take's state follows.

The Brain is told `learn('take', {tool, title, kept, version, of, without?})` for every decision and `learn('take changed', {tool, title, piece, kind, track, now})` when a piece of the last kept take is changed by hand afterwards, once for each piece.

## Storage

The open take is in the quick store (`52songs-studio/w<week>/take/<id>`) and in the browser's database `52songs-takes`, written half a second after an edit and when the page is closed. The database holds the last 60 takes of a song. Every window writes only its own take. On loading, the newest open take that has the song on the screen as one of its versions is opened again; if the page died after the take was written and before the song was (`row.song` is the time of the song's last save), the take's version goes on the screen. Open takes that do not fit stay in the list. All of it is in this browser only: another device sees the song but not its takes.

## Tests

`test/tools/takes.test.mjs` (what is different, pieces in random mixes, storage) and in the browser `takes.cjs` (mouse, pieces, touch), `takes-kept.cjs` (sound, reload, ways to lose work) `takes-turns.cjs` (Compare, the list) and `takes-two.cjs` (two directions, sections). One part alone: `node test/tools/takes.cjs list`.

## Words on the bar

Every tool ends in the bar, so its words were tried on readers who had never seen the studio. "Compare", "V 1", "13 parts" and "Take back" were not understood; "Before / After", "Idea 1", "Undo this change" and "Play before, then after" were. The small line says what happens if one presses nothing. On an upright phone the title and the line show only while the list is open. Where the bar stands and how it lies on phones is in `src/style.css` (`#take`).

## Single notes

`notes.js` pairs what is gone in the open block with what is new or different there (`apart`): the same note at another pitch, level or time is one pair, the rest is gone or new. `before` puts any of them back into the loop. A gone note is brought back with a click on its dashed outline, a changed one from its menu. These are edits of the person like any other, so Undo takes them back, and they change the loop everywhere it plays.

A press on a line of the list closes it and leads to the place, because the list lies over the notes; the small line of the bar then says which part it is. C and Shift C go on from there. The switch in front of the line is a button of its own.

## Mixing the ideas

A change with several ideas has a table in the bar: instruments down, Before and the ideas across. A press makes `Your mix`, a version of its own beside the ideas (`versions[k].mix`), so the ideas stay as the tool made them. `takes.songs(t)` gives Before and the ideas without the mix.

`blend.js` puts a song together: `blend(now, to, songs, {only, but, span})`. Named instruments get exactly the notes and the sound of `to`. Levels and other settings come along only where the ideas differ in them, so a fader that the person moved stays. One drum (`id#row`) works only where both versions have the same blocks; otherwise the answer is null, never a guess.

`recall.js` reads sentences such as "the first one was better, but keep the bass", "the drums from before", "idea 2 only in the second half" or "without the strings again", and looks through the whole list of changes, open, kept or taken back. `takes.recall(text)` gives `{title, lines, from, project}`, ready to be proposed, or null when it is about something else or leaves a doubt.

## The ear

Behind every proposed change the page listens (`ear.js`, `src/audition`). Whoever compares two versions has to find them again as they were, so:

- The change plays at once, as the tool made it.
- By itself the page puts right only small things in the instruments the change has touched, and only as long as nobody has pressed anything (Before, After, an idea, Compare, a switch) and at most 6 s after the change. `take.ears[k] = {steps, done, why, off, offer}`; each has a switch under "What changed", they are no step for Undo, and `clean(t, k)` is the version with those that are on.
- Everything else is one question in the line below the song (`speaks.js`, `app.partner`), with "Hear both", "Yes" and "Not now". Undo right after Yes takes back only that, a second Undo the change. `ear.offer` lives only as long as its change is open; Keep, Undo and an edit take it away, and after "Not now" it does not come back.
- After that nothing moves without a press.
- When it is too late for the small things, they are the question instead (`late`), and the other one is left out.
- `ear.report(take)` tells Claude what was put right, what was only asked, and what the person did with both. A second lock (`modest`) drops every step on an instrument the change has not touched, over 3 dB, or on room and tone, whatever the ear hands over.
- Listening ahead (`ahead.js`): the ear needs the song before the change, too, and that half is heard while nothing happens, 1.8 s after the last edit and only with a tool open that makes changes, when the menu of a section opens, or when a wish is sent. The next edit calls it off; beside playing it runs only where the last time without playing took less than 2.5 s. Week 1 on four cores, from the change to the answer: a new sound for the tune 6.0 s, ahead 2.3; guitars in one verse 4.0, ahead 1.9; other takes of the hook 8.4, ahead 4.1; three wishes through the chat 6.1, 4.1 and 5.9, ahead 2.6, 4.1 and 3.6 (the second begins in the middle of its section, and there the bars are others than those heard ahead).

Several ideas: each is heard when it is chosen, and a chosen one is never touched, only asked about. Not heard: Mix Doctor and Mixer, pitch and time, what was sung or recorded, the person's own mix, what is taken back from the list, and the chat without a `wish`. Not on phones and tablets: for a moment it takes about 950 MB (playing: about 500), measured in Chromium with one change in week 1.

A tool passes `propose({wish, versions: [{project, ops}]})`: `wish` only when the person said something, in their words, because it decides what counts as meant. `ear: false` for what the tool has had checked itself. A repair makes the song on the screen another object than the one a tool proposed: a tool that asks "is this still mine?" compares with `app.takes.origin()`.

## Names and words

A change is called by the idea that is in the song (`called(t)`), in the list, in messages, in the steps of Undo and in what Claude reads; not by the first idea. Ideas of Claude have names of their own; those of the other tools ("This part", "Shorter") stand behind the name of the change. The parts say what a person hears ("Kick rests", "plays less", "new notes", with the name of the section), not how many notes it were.

## Memory

The page stays open for days, so changes that are done are not kept as whole songs (`fold.js`). The two newest stay as they are; the others become a text each, with their differences to the song as it was opened, some 25 kB for a change of two versions in week 1. `came`, `lines`, `pairs` and `ears` of a folded take read that text when somebody asks, and the last two that were read stay near. So any code may use a take from the list as before; it only should not go through all of them for something small: `takes.folds.cast(t)` (the instruments), `touched(t)` and `markOf(t, i)` answer without reading a song.

A note about a song names its take by number (`known()`), never the take itself: a song that held its take, and that the song before, would hold a whole evening. 60 changes: 27 MB of objects, before about 90. `takes-memory.cjs` keeps it under 45.

## The whole band, and an hour ago

`gathered(before, after)` (`together.js`) tells the parts as somebody would: what three or more instruments do alike in the same place is one line `{id, text, of: [parts]}`, with its parts folded under it. `takes.told()` gives the lines, `takes.pieces()` the single parts; `piece(id)` takes the id of either.

"Then and now" in the list plays the whole song as it was after a change and today's song in turn, at the place where they differ most or where the song plays, both equally loud (`louderBy`). "Go back to then" makes that song a change like any other (`tool: 'then'`): what has come since stands under "What changed", and each of it can stay. Only changes from tools are in the list, not the person's own edits between them.

## A change plays by itself

Whoever says yes to everything has never heard the difference. So the page can play a change that can be heard (`itself.js`): two bars before, two bars after, at the place of the change, every idea in turn when there are several, and then it is quiet, for deciding. It asks once, in the line below the song, at the first change ("Shall every change play by itself, before and after?"); passed over three times is a no. Two readers who did not know what was hoped for both wanted it that way: a first sound nobody has asked for is a fright at night, and a song that runs on makes one hunt for the stop button. Both also found "Keep it" clearer than "Go on with this", which in a music program sounds like playing.

Not when something plays already, while somebody types, records, sings or reads a window, for words only, for what is taken back from the list, or for what somebody has just done by ear. Space ends it, and the message then offers "Switch that off"; Keep and Undo also end the sound, because the page began it. The menu has the same switch.

What the page began, the page ends: a press on another block, Mute, Undo or any other edit makes it quiet (`compare.stop` looks at `itself.run`); only a press on a version or on Play makes it the person's. It does not play into a microphone that listens to a wish.

While the ideas play, Keep means the one that is heard, and afterwards the one heard last, until another is chosen or the song is edited: `takes.meant()`, for the button, the key and the typed "keep this one" alike. A small repair of the ear that arrives while Before still sounds takes its place in After (`compare.keeps`); once After was heard (`take.listened`), it is only asked about.

`src/heard.js`: which bars of a song were ever played, and one question before its first MP3 or clip, "Hear it once from the beginning?", once for each song and never again after a no for two of them. `await app.heardOnce()`: true, go on with the file.

In the tests both are off (`test/page.cjs`) unless a page is opened with `plays: true` or `fresh: true`.

`propose` runs `alongside` (`src/sing/one.js`) over every version: the doubles of a voice are out of sight and go along when Claude moves, cuts or removes its blocks. The same holds for every song that `pieces.js` puts together from parts. Blocks made of a voice are no parts of a change themselves; the level or the effects of their rows are.
