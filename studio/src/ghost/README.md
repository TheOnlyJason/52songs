# Ghostwriter

The next bars of the open loop stand in the piano roll (and the drum grid) as ghost notes. Tab keeps them, Shift+Tab keeps one bar, Esc shows
another idea and after three none, H plays them with the bars before. For fingers there is a strip with play, Keep, Other, Skip. The button above
the notes switches it off, asks for an idea, finishes a rough loop or tidies it.

| file | what |
|---|---|
| `context.js` | what is known before a note is written: bars, kind of loop, key, chords (corrected ones of the Brain first, then the other instruments, then the loop itself), what the others hold, room behind the block |
| `melody.js` | rhythm from the bars that are there, varied; pitches found all at once as the cheapest way through chords, range, clashes, steps |
| `parts.js` `drums.js` | bass, chords (voice leading), broken chords; grooves with fills |
| `suggest.js` | `suggest(project, {pattern, clip, at, bars, idea, end}, {taste})`, `place`, `keep`: the calls for others |
| `finish.js` | `tidied(project, {pattern, clip})` and `finished(project, {pattern, clip}, way)`: offers for the whole loop |
| `claude.js` | "Ask Claude for an idea": the question, and the check of the answer (a few slips are put right, what does not fit is not shown) |
| `habit.js` | learned in this browser: how busy the kept ideas were against the skipped ones, which way is kept most; the Brain's word goes first |
| `index.js` `style.css` | the page: `app.ghost` |

All but `index.js` and `store` in `habit.js` is pure: no page, no clock, no chance (the same place gives the same idea).

## The calls
- `suggest(project, {pattern, clip?, at?, bars?, idea?, end?}, {taste?})` -> null or `{kind, title, at, len, bars, idea, notes: [{t, l, v, n | row, x?, b?}]}`: beats of the loop, pitches as written in the loop (block and instrument shifts taken off). `at`: default the first bar line behind the last note; `end`: it closes at home; `taste.density`: 1 = as busy as what is there.
- `place(project, {pattern, clip}, asked)` -> `{at, len, bars, used, free, room, notes}` or null: where the next bars would stand.
- `keep(project, id, idea, until?, before?)`: the project with these bars in the loop.
- `finished(project, {pattern, clip}, way, {taste})` -> `{project, bars, from, title, tidy, tight}`; `tidied(project, {pattern, clip})` -> `{project, moved, tuned, title}`; null when there is nothing to do.
- `context.js` works in pitches as heard and beats of the loop; bars are the song's bars, so a loop that begins inside one has a first bar that is not whole, and `at` can lie before 0 in an empty one.

## Rules
- Ideas 0, 1, 2 are different ways (answer / move / new; follow / livelier / calmer; ...), 3, 4, 5 further ones of each.
- A loop of the finished song stays quiet until it is changed or the person asks. Automatic ideas need two notes, room behind the block, fewer than 16 bars, and a block in which they would be heard.
- Keys are taken only while ghost notes are visible and the notes have the keyboard. Keeping is one undo step.
- Finish and Tidy go through `app.takes.propose`; ghost notes that the person keeps are the person's own edit.
- It tells the Brain `learn('ghost', {what: kept|skipped|other, kind, role, way, bars, density, was})` and reads `taste('ghost.density')` (1 = as busy as the bars that are there).
- `view.layers[].room(view)` (used by `roll.js` `home()`): beats behind the end of a loop that has just been opened, so that ideas are in sight.
- Claude is asked only from the menu, once per click, and not offered where the page cannot ask.

## Checking it
`node test/tools/ghost-measure.mjs [week] [--worst]` hides the end of every loop of the songs and compares the ideas with what really comes there,
with the last bars again, and with chance: chord fit, rhythm, rubbing, range, repetition. `test/tools/ghost.test.mjs` holds the limits, `ghost.cjs` uses the page.
Nobody can listen here: the numbers say that an idea fits, not that it is liked.
