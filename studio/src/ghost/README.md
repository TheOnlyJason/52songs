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
| `compose.js` | whole parts for a song: which key and chords the notes ask for, a part borrowed from a style of the Channel Rack and moved onto these chords |
| `next.js` | `nextSteps(project, {aims, outstanding})`: what would do the song most good now |
| `line.js` | the line "Next" below the panels: `app.ghost.next` |
| `index.js` `style.css` | the page: `app.ghost` |

All but `index.js` and `store` in `habit.js` is pure: no page, no clock, no chance (the same place gives the same idea).

## The calls
- `suggest(project, {pattern, clip?, at?, bars?, idea?, end?}, {taste?})` -> null or `{kind, title, at, len, bars, idea, notes: [{t, l, v, n | row, x?, b?}]}`: beats of the loop, pitches as written in the loop (block and instrument shifts taken off). `at`: default the first bar line behind the last note; `end`: it closes at home; `taste.density`: 1 = as busy as what is there.
- `place(project, {pattern, clip}, asked)` -> `{at, len, bars, used, free, room, notes}` or null: where the next bars would stand.
- `keep(project, id, idea, until?, before?)`: the project with these bars in the loop.
- `finished(project, {pattern, clip}, way, {taste})` -> `{project, bars, from, title, tidy, tight}`; `tidied(project, {pattern, clip})` -> `{project, moved, tuned, title}`; null when there is nothing to do.
- `context.js` works in pitches as heard and beats of the loop; bars are the song's bars, so a loop that begins inside one has a first bar that is not whole, and `at` can lie before 0 in an empty one.

## Next

- `app.ghost.next.whole()` builds the whole song from the open loop at once, in pieces, as Build does, whatever the line offers and also when it is off. It resolves to true when the song is there. Live Jam uses it.
- Once a line of words is written, `unworded(p)` (next.js) names the parts that have a tune and no words. The line asks about them before it says that the song is ready.
One line offers the best next step for the whole song. H plays it first, Tab takes it (as a take, with up to three versions), Other shows another; in the song Esc does so, too, from the notes it leads back to the song; The Ghostwriter menu switches it off. It stands in the line below the song and waits there behind everything weightier (`src/partner.js`); Tab puts an answer or a question that stands before it away. On an upright phone it waits while a change is open; on one held sideways it is the word Next until that is pressed.

- Order in a loop: finish the melody to 8 bars, then what is missing of chords, bass, beat and melody, then `Make it a song` (Arranger, three shapes). In a song: solo or mute left on, chords of its own for the verse where they repeat the hook's, chords in the bridge that the hook does not have, a second voice in the hooks, a new highest note and two almost empty bars for the last hook, a fill before the hook, an ending, Mix Doctor and its fixes, saving.
- A step is `{id, text, ways, make(way) -> {project, title, name, note, from, to} | null}`; `from` to `to` is what the preview repeats. Steps that act on the page have `run()`.
- A tune of two bars becomes a sentence (`sentence()` in `melody.js`): heard again, higher, one highest note in the seventh bar, home. That is the first of the three versions. The second follows another plan (said twice and then a leap, sinking first, or waiting before the climb), the third is a way of `finished()`. Two blind readers compared the plans in eight pairs: the first one was better in most, so no song gets another one unasked. The last bar walks down to the key note in one of three rhythms.
- Under a recording: the page looks for the sung notes (`app.tune.voice.prepare`), and they stand beside the song as notes while a part is made, so key and chords go by the voice. When nothing is found, the key is asked for before any chords are offered.
- A finding of Mix Doctor stays until it is fixed, waved away (Other) or gone in a new check. A change of the song only makes it "still open".
- When something the person recorded finds no place in the built song, the step and the take name it. A muted instrument is left muted.
- Chords: what other instruments play counts; else one chord per bar, the whole row chosen together. A part keeps the rhythm and sound of its style, so levels are the ones measured there.
- The first style is stored as the song's `genre`, so that later parts come from the same one.
- Where ghost notes stand in the open notes the line is hidden: Tab means one thing at a time. With Next on, ghost notes come by themselves only up to 8 bars in songs of one's own.
- Loops that a song brings along without a block (`pattern.part`: words; `answer` or `verse` says what it is, `hook` or `hook2` from which hook on) are placed instead of made up.
- An instrument that is there but empty is filled instead of adding another; a kit keeps its own sounds and gets only the drums it lacks.
- A song ends with: hear it from the start, a name if it has none, an MP3, another song.
- After a step, presses are ignored for 0.6 s: they are meant for the step before. After building, the hook is selected; if something played, the new song plays from its first bar.
- The cross hides the line in this song, also after a reload, until it is switched on again. On screens under 500 px high only its name shows until it is tapped.
- `was` (the finished song before the person changed it) lets it offer: what is new in one hook for all hooks, the note that rubs since the change, a mix check when sounds or instruments changed. An unchanged finished song gets nothing. There the line comes only after eight seconds without an edit, because it takes height from the panels.
- Finished songs otherwise get offers only for what `app.brain.outstanding` can put right. A kind of step that was skipped three times in a row goes to the end. It tells the Brain `learn('next', {step, kept})`.

## Rules
- Ideas 0, 1, 2 are different ways (answer / move / new; follow / livelier / calmer; ...), 3, 4, 5 further ones of each.
- A loop of the finished song stays quiet until it is changed or the person asks. Automatic ideas need two notes, room behind the block, fewer than 16 bars, and a block in which they would be heard.
- An idea stops where its section ends; at the end of the song a loop may grow to 16 bars, and the song with it.
- Quiet for two minutes after Skip or the third Esc, in every loop, unless asked; and while a take waits for an answer.
- With notes selected Esc lets go of them first.
- Keys are taken only while ghost notes are visible and the notes have the keyboard. Keeping is one undo step.
- Finish and Tidy go through `app.takes.propose`; ghost notes that the person keeps are the person's own edit.
- It tells the Brain `learn('ghost', {what: kept|skipped|other, kind, role, way, bars, density, was})` and reads `taste('ghost.density')` (1 = as busy as the bars that are there).
- `view.layers[].room(view)` (used by `roll.js` `home()`): beats behind the end of a loop that has just been opened, so that ideas are in sight.
- Claude is asked only from the menu, once per click, and not offered where the page cannot ask.

## Checking it
`node test/tools/ghost-measure.mjs [week] [--worst]` hides the end of every loop of the songs and compares the ideas with what really comes there,
with the last bars again, and with chance: chord fit, rhythm, rubbing, range, repetition. `test/tools/ghost.test.mjs` holds the limits, `ghost.cjs` uses the page.
`next.test.mjs` goes from seven beginnings to a whole song in three ways each and compares the chords with those the styles were written with; `next.cjs` does it in the page, with the time it takes.
Nobody can listen here: the numbers say that an idea fits, not that it is liked.

`node test/tools/next-sheets.mjs FOLDER [SEED] [styles]` writes whole songs made with Next (from seven beginnings, or with `styles` from new songs of the Channel Rack) and the two finished ones as note sheets in random order, and prints which is which and the question for a blind reader. A reader is a fresh agent that sees only the folder; compare averages, one reader is off by half a point easily.

## What follows from an edit

After an edit by hand, or a change by Claude that was kept, the line Next shows what else would change with it. Tab does it and goes to the next place, Shift Tab does all of them, H plays it first, Esc lets it be. After two refusals in a row it is quiet; "Show what follows from an edit" in the Ghostwriter menu switches it on again. A chain of Tabs is one step to undo. Only in songs that have sections.

- `ripple.js` (pure) compares the song before the edit with the song now, bar by bar **as it sounds**, so it does not matter in which loop, copy or cut block something was changed. `ripples(was, now, {track, refused})` gives the offers.
  - `twin`: a bar of the same instrument that was exactly the same before. A bar repeated by its neighbour (a plain beat) is only offered at the same place of the other phrases: a fill belongs there. A note that went over a bar line belongs to both bars.
  - `figure`: the same figure from another step of the key. Shift Tab leaves these out, they are a guess.
  - `chord`: the bass, or an instrument with chords, went to another chord of the key; the others follow (`moved()` in `compose.js`), long notes of the tune that would rub go to the nearest note of the chord. Offered only when the bar then has one chord in all instruments and `checks()` finds nothing new.
- `rewrite()` changes a loop itself when every place that plays these beats is meant, otherwise it puts a block of its own there. In a hook in a higher key the change goes along.
- `follow.js` holds the song from before the first edit; every offer is worked out from there. It marks the place on the timeline and draws the change into the notes.
- `node test/tools/ripple-measure.mjs [EDITS]` measures how often the first offer is right: single edits in 18 songs, and changes of the bass as in the tester's follow.mjs.

While a whole song is only heard, `preview.js` draws it over the timeline, with the playhead.

## Five tunes for a hook

`app.tunes.open(section)`: in the menu of every hook, in the Ghostwriter menu of the notes, under "Five tunes" in Find anything, and offered by Next when a hook has no tune or the first idea for a tune was refused. A screen of its own, like My tune in 16 styles: only the player gets the tunes, the song changes in one step when one is kept, in every hook at once.

- `idea.js` (pure) writes for hooks of eight bars in 4/4: one idea is stated, answered, comes back with the same shape and another answer, and is broken once by the one highest note. Four plans: `lift` (bar 7 climbs, bar 8 rests), `open` (the leap in the figure opens wider each time, widest in bar 5), `reply` (the third answer goes up), `back` (the opening returns and lands). The figure may come back half a beat early, over the bar line; the last bar may lean on a note beside the chord and let it down.
- `five()` in `hooks.js` puts together: one high note, the big leap (an older kind), the answer goes up, back to the start, and a second one of these; 160 candidates each for the chords and the kick of this song, sorted by `worth`. All begin together in less than 60 % of their notes, lie between A3 and G5 and add nothing to `checks()`. The highest note of the chord under the peak is found first, everything else stays below it.
- `worth` is a weak judge: fitted to blind readers' marks for 160 tunes it guessed marks it had not seen with 0.17 (two readers agree with 0.77). So it sorts, and readers decide.
- Other meters and hooks of four bars still get the five older kinds in `hooks.js` (`KINDS`): one note with a twist, a big leap, call and answer, quick words, off the beat; `five(p, H, { old: true })` gives them in 4/4, to compare.
- The tune is written over the first hook. Where a later one has other chords, only the notes that would be wrong there move (`bent`), also where that hook is in a higher key; a second voice is silent where it would rub against the new tune (`beside`). A hook with a recorded voice is left alone.
- `joined` puts the first half of one before the second half of another, at the bar line.
- A tune by Claude (`question`, `answered`) only when the person asks: under 2,600 letters, and it is dropped when it does not fit.
- `node test/tools/hooks-measure.mjs [FILE] [SONGS]` measures all of it and writes the tunes as notes for blind readers.

Tried and dropped: tunes with the timing of one written tune and the line of another (`../fresh/tunes.js`), as new songs have them. Two blind readers preferred the five older kinds in four songs out of four, 6.5 and 6.75 against 5.2: a hook wants one rhythm, said in bar 1 and kept.

How the set of five came about, always old against new for the same song, three blind readers each: new ideas alone won 12 of 12 decisions in one round, 7 of 9 in the next and 0 of 12 in the third, after their answers had been made to change their rhythm more often. Chant, leap and three new ideas: 6 of 12. Chant, leap, off the beat and two new ideas that keep one rhythm and lie higher: 12 of 12, in four songs that had not been used to choose them. One round says little.

24 December 2026, single tunes marked instead of whole sets (`../../drafts/real/tunes/FINDINGS.md`): "One note, one twist" (4.2 to 5.0) and "Off the beat" (4.7 to 5.2) were the weakest kinds of the set in all three rounds, so they are out of the set for eight bars in 4/4. Out against in, six other songs, three readers: 5.6 against 6.1, 7 against 10 tunes kept, 1 in both. Three plans copied from what Claude's tunes do (a figure that climbs step by step, goes down and up, ends low and then high) got 4.3, 5.0 and 5.7 and are gone.

A tune by Claude got 7.1 and 7.3 where the tunes of the page got 5.8 and 5.6: worth asking for. Its button stands before "More like this".

`five()` returns all at once; the screen uses `writeFive()`, the same as a generator: it yields the tunes there are so far, or nothing where the page can take a breath. Kinds that find nothing for a song are made up for by the older kinds.

While the tunes are open the song can change by itself (an answer of Claude's, a loop that was fitted, another device). `renewed()` then puts the chosen tune over the song as it is now and gives it back to the player; where the chords under the hook are others, five new tunes are made for them; where the hook is gone, the page closes and says so.

A sung or recorded voice is the tune of its section: with one in any hook, Next offers no five tunes (`hookOf().voice`).

## What the person set on a note

`words.js` (pure): `carried(note)` is everything on a note besides its place, pitch, length and level: word, line start, slide, side, way through the effects. `lay()` and `inside()` hand it on, so whoever copies notes keeps it. Whoever writes a **new** tune over a sung one (five tunes, other chords in the bridge) reads the lines first (`linesIn`) and lays them onto it (`resung`, with `verse` of `../words/fit.js`); each hook keeps its own lines, so hooks with different words get loops of their own. `test/tools/carry.test.mjs` sends songs with words, slides and sides through every function here that writes notes: a new one belongs in there.
