# Arranger

Turns a loop into a whole song and a song into another shape of itself. Everything it makes is a proposal through `app.takes`.

| file | what it does |
|---|---|
| `cast.js` | `read(p, [from, to])` who plays in these bars and what for (melody, counter, backing, chords, pad, bass, drums, perc, fx); `best(p)` the bars to begin with |
| `moves.js` | ways an instrument can play its loop: `played(notes, ways, x)`, `waysOf(T)`, the names in `WAYS`; endings of sections (fill, stop, ring); small changes in later rounds |
| `forms.js` | the shapes in `FORMS`; `plan(p, {take, form, seconds, extras})`, `recast` for one section, `secondsOf` |
| `build.js` | `build(p, plan)` makes the song; `energy(p)` how full each section is |
| `again.js` | songs that have sections: `asPlan(p)` the song as a plan (building it gives the same song), `reshape(p, 'short' / 'long' / 'first' / 'clip')` |
| `three.js` | `threeShapes`, `threeReshapes`, `threeTakes(p, plan, i)`: versions for one take, each with the plan it was built from; `guideForm(app.brain.guide)`: a guide song as a shape |
| `onward.js` | what a tune does when it comes back: `newLine`, `goesFurther`, `crowned`, `homecoming`, `breaksOff`; `followed` keeps second voices off the new notes |
| `op.js` | operation `arrange` and `readPlan(p, answer)` for a plan by Claude |
| `panel.js`, `index.js` | the panel, menu entries, `app.arranger.open([from, to])` and `app.arranger.otherTakes(section)` for other tools |
| `events.js` | the one thing that happens once in a song: `EVENTS`, `possible(M, sections, id)`, `chosen` (from the loop itself, so that songs differ), `happen(M, sections, id)` |
| `spare.js` | loops that lie nowhere on the timeline: `part` says where they belong (`verse`, `pre`, `hook2` from the second hook on, `last`; in front of it what they are: `answer`, `ornament`, `build`). The Channel Rack writes them. A section that uses them has `loops: {track id: loop id}` and is read as if they were the take |

A plan: `{take: [from, to] in beats, form, seconds, extras, sections: [{name, kind, bars, play: [track ids], with: {id: [ways]}, end: [endings], at, order, level}]}`; `at` is the bar of the take a section begins with. In a song that is rearranged a section has `same: true` and its own `take`, and is taken over block by block.

Ways of playing are functions `(notes, x) -> notes` in `moves.js`. A note there is `{t, n, l, v, x: voice, u: effect, w: syllable, run}` with `t` in beats from the section's beginning, below 0 for an upbeat. `x` is `{S: section, T: the instrument in the take, M: the take, bars, bar, len, key, tr, chord(t), alone}`.

Rules that keep it music:
- Bars that sound like the loop stay blocks of the person's own loops, so changing the loop changes the song. Only changed bars become new loops (`arr-...`), and equal ones are shared.
- Apart from the tunes, no way of playing makes up pitches: it leaves out, holds, breaks up or moves by octaves.
- The hook has the most energy; an instrument alone thins out instead of leaving gaps; held bass notes are softer because they carry more.
- Verse, build and bridge get tunes of their own from the hook's rhythm and range (`ownTune`), without words. Four bars of a verse are one line with an arc (`ARCS`): off the beat, one high point, one long landing. Its rhythm is one of the ideas in `LINES` (`BRIDGES` for a bridge), none busier than the hook allows; in 6/8 it is taken from the hook. Which idea, which arc and which figures of a build a song gets comes from its own notes, so that building twice gives the same. A sparse hook gets a sparse verse, and such a tune never carries more weight than the hook's. The verse stays under the hook's highest note, its lines come back, and the second verse differs in its last line. The build climbs to just below the hook.
- Verse, build and bridge take the loop's bars in an order of their own (`order` in a section, `harmony` in `forms.js`): the verse begins at home, goes on to another chord than the hook and changes half as often, the build stays away from home. Drums go on through their own bars. A loop with fewer than three different roots keeps its order: turned round it only gets poorer.
- A voice in the chosen bars is a verse or a hook (`voice` in a plan). The panel asks; `sungAs` guesses from the name of the section, else the hook; `threeShapes` lets one of the three take it the other way when nobody has said it. It then stands in every verse or in every hook, over the chords it was sung to, and the tune of the beat rests under it. `voiceIn(song)` says where it is, `everywhere(p, block id)` puts a block into every section of its kind.
- What somebody sang is not cut, thinned or put over other chords: a recording in the take plays in the hooks that have room for it and in the breakdown; one that lies over another section of the song (a sung verse) brings that whole section along as the first of its kind (`sungAt`). What a new song leaves out is named in the panel and in the take (`left`).
- A style that brings loops of its own (`part`) is played as it was written: what is meant for `last` only closes the last round of the last hook (`ending` in a section), a break shorter than its loop takes the last bars, a build that lies ready stands before every hook after a verse, also in forms without builds; its verses and builds keep their ends, its hooks get no more than a crash, the last one more cymbals and the event.
- Blocks bring their fades, chosen takes and time effects along, cut to the piece that is used. Time effects of the song or of an instrument go with the music they lie on: with every section that is taken over, and with the hooks of a song built from a loop. Sections played anew have no place for them; a slide stays with its note unless the note got another pitch or lost more than half of its length.
- Something happens once (`event` in a plan, to be chosen in the panel; `EVENTS`). `suits` says how well a climax fits what the song is like, `EVEN` balances them: `node studio/test/tools/climaxes.mjs` prints the climax, the form and the rounds of the hook for all 48 songs of the Channel Rack, and a test holds every climax at one in five or less. After a change to either, look at that table.
- The last four bars of the last hook climb to a new highest note (`summit`; a voice stays at or below G5), unless a style brings an ending of its own. Other hooks do not go above the tune. Only the last bass note of a bar goes up an octave there, so that the low end stays.
- With five rounds of the hook or more, the middle hook goes round once (`breathe`); readers took a round without its tune for a hole. Intros begin in three ways, chosen by the song (`seedOf`); an outro shorter than four bars says goodbye with a few long notes (`farewell`) instead of quoting the hook. A climax that takes the band away for four bars gets a last hook of 16 bars. A verse of two rounds plays `verse`, then `verse2`; "Once more" and "Last line" are half a round.
- If a verse, build, bridge or breakdown has chords, pad or bass of its own among the spare loops, only instruments with such a loop play there, for the others have other chords.
- Levels of a section are written into the loops made for it; only the person's own loops carry them on the block, so that few blocks show a percentage.
- A step up is prepared: the last two beats before it are the dominant of the new key (`turnUp`), the only place where a chord is made that the loop does not have. The second build has other figures and another order of chords than the first.
- Fills are for borders that matter: into and out of a hook. The second verse begins without bass and drums, picks up its lines earlier and runs on into the build.
- Outside of club songs and slow ones everybody comes back for the last chord (`finale`).
- A hook begins with the first bar of the loop, and what answers the tune is there from the first hook on. The last hook has more than all before it.
- The key is heard from the notes when its name does not fit them.
- Of two leads, the later one leads.
- `energy` is the Project Brain's (`facts`), so that all tools show the same.
- Words that are sung are never dropped by "another take": a voice with words only gets louder, softer or a second voice.
- With a guide song, a section that is clearly low there plays without drums and bass, one that is clearly high plays in full, and the rest stays as usual. The numbers are not matched: the guide's are measured, ours are reckoned from notes. Only sections, seconds and energy are read from the guide.
- Risers, falling noise and cymbals are one instrument, "Transitions", replaced when the song is arranged again.

Tests, `bash studio/test/all.sh arranger`: `test/tools/arranger.test.mjs` (every shape from the loops in `arranger-loops.mjs` and both songs: length, key, clashes, silent bars, energy, ending) and `test/tools/arranger.cjs` (the panel in five window sizes, Claude's plans, loudness of the sections in the engine).
- The sections of a form come in several orders (`ORDERS` in `forms.js`); the song's own notes decide which. Only songs that bring a part for every section get one, and never a form somebody picked from the list.
- Words: a line is sung whole or not at all. `lined` gives every sung note its line; a bar that is changed takes along the bars its line reaches into, and where only a piece of a line would be left its words go (`wholeLines`). Where a recording took the place of a tune, the tune goes along with it, silent, for its words (`guided`).
- Shorter and Hook first keep one whole place of every recorded voice (`voicesOf` in `again.js`), even if the song then stays longer than wished. What a new song leaves out is named by `left`: in the panel, in the takes and in Claude's answer.
- `asleep.js`: the notes beneath a flipped recording (`src/loop`) go along with it, asleep.
- A song holds up from the first bar to the last (`toldOn` in `forms.js`; measured with `whole-songs.mjs`, below):
  - The first verse goes round once where that is long enough, so that the second one has the style's `verse2` for itself; where it had to use both, the second goes another way (`further`). At its beginning beat and bass wait, or chords break up, or the bass holds.
  - Where a style has a second verse of its own, it says hello in one bar and is somewhere else in the next (`opens`).
  - A hook that comes back turns up at half way and has a new last line (`line`), in the same rhythm, for it is sung with the words of the first hook: a held note more or less would tear its lines apart (`src/words`). The last hook has words of its own, so its rhythm may change, too: where one rhythm fills it, one bar gives way to a long high note. It has two rounds, turns off after four known bars; the second begins with the two bars everybody knows (without them readers missed the hook), then climbs to the highest note (`crown`).
  - A bridge is played whole and once, grows towards the hook (`rising`) in one of three ways: over a beat, out of silence (`wakes`), or without drums; no build follows it that was heard before.
  - Songs end in three ways, chosen by the song: the hook half as fast and home (`homecoming`), the hook that breaks off (`breaksoff`), or one hit, silence, and the tune alone calling once more (`lastcall`). The last chord of an outro has two bars.
- Only the tune of a style is told on. `src/rack/print.js` signs its loops in `part` (`like` and a number made from the steps between the notes); a loop whose notes no longer fit, one with words and a recording are the person's and stay note for note. Under such a tune the band has other chords the second time (`anew`), and the last round adds an octave.

How good whole songs are is measured by readers who do not know who wrote them: `node test/tools/whole-songs.mjs FOLDER ROUND` builds eight songs of different kinds and hides weeks 1 and 12 among them, `node test/tools/whole-levels.cjs FOLDER` renders them and writes one sheet each. Fresh readers mark every sheet from 1 to 10; only the distance to weeks 1 and 12 counts, for readers differ in how strict they are.
