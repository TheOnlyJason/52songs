# Claude in the panel

The person writes what they want; Claude reads the song, changes it, answers. Nothing is asked without a click.
Simple wishes ("bass louder in the chorus") are done by the page itself, at once and without a question, in the panel and in the field at the selection; both offer Undo and "Ask Claude instead".

| file | what it does |
|---|---|
| `digest.js` | pure: `overview` (the song in short lines), `exactNotes` (notes as text, the place in question first), `meant` (sections named in a sentence), `aim` (what "this" is) |
| `prompt.js` | pure: `standing` (instructions, with the manual `HELP` of `ops.js`), `situation` (the last turn), `turnsOf` (the conversation so far), `parted` (answer and "Next:" line) |
| `check.js` | pure: `worries(before, after)`: what a change made worse, in words for Claude |
| `listen.js` | pure: `measure` and `told`: levels, spectrum, tune against the rest, from what `renderParts` gives; measured, never heard |
| `turn.js` | one question: the tools and the versions made with them, beside the song; `settle()` puts them on top of what the song is by then. No page needed |
| `weigh.js` | what a change did to the balance: `weigh(before, after, spans, {render, meant})` renders one stretch in a hook and one outside, before and after, and gives the few things that stand out: `text` for Claude, `plain` for the card, `heavy` when it is worth another round (a tune far in front or covered, something nobody will hear). Called by `change` in `turn.js` after the change is in the song already, so it delays the words and not the music. A heavy one holds the answer back once, never twice. Not on phones (memory), not while something is recorded, not in Firefox. What an operation changed on purpose (`level`, `fade`) is not reported Beside it runs `app.brain.weighed` (what else has gone wrong in the sound), joined in `weighed` in `turn.js` |
| `theirs.js` | what is theirs stays. Claude, who has understood the sentence, gives the person's own words that ask for another tune or other words (`asked` of `change`); `quoted` only looks whether they were written since the change on the screen began (`leave` in `index.js`), and it holds for every correction after it. `guarded(before, after, may)` puts back everything else: a tune by the person (`maker.js`), and every sung word. Another key or a swing of the whole band goes along. Blocks come back as they were, not written anew. No list of words decides this: one did, and refused "I don't like the melody, write me another one" |
| `plain.js` | pure: `understood(project, words, {sel, sounds})`: a simple wish as `{act, tracks, where, ...}`, or null when it is not one of the known sentences (`SHAPES`) with known words. A new way of saying something is a new shape; then run `plain-measure.mjs` and the attacks |
| `deed.js` | pure: `carried(project, wish, sel)`: the song with it done and a sentence about it, or why nothing changed |
| `atonce.js` | both for the page: what is selected, undo, play, stop, one undo step; the wishes offered as buttons |
| `need.js` | pure: `need(words)`: which operations are explained in full, which notes go along, whether only settings are meant (then the small model is asked). `SHORT` holds the short forms; a mistake with one brings its full help |
| `carry.js` | pure: `carriedOver(ops, a, b)`: operations written for song `a` made fit for `b`, the same song with sections copied, moved or removed |
| `named.js` | pure: `named(project, words, {sel})`: a sentence that names something the page can do ("record over chorus 2", "how do I export stems", "what key is this"). The whole sentence has to fit. `NAMES` is the list, for Claude's tool `press` too; `THEIRS` are those that only the person may do |
| `press.js` | `press(app, {name, to, bars, track})` does it in front of the person, `hindered` says why not, `standsNow` is what Claude is told besides the song (last steps, metronome, what is tuned). "open" finds its places in the list of Find anything (`find.js`) `do` presses any other entry of Find anything, by its words (`entry`); what Undo cannot take back, or what leaves the song (`risky`), becomes a button for the person. `record` and `hum` are buttons, too, unless they asked for just that. What the line below the song has said (`app.partner.told()`) stands first in `standsNow`, and a typed "yes" that answers a sentence younger than Claude's last answer goes to the line (`atOnce` in `index.js`) |
| `mention.js` | "@" in both fields offers sections, instruments and bars; what is chosen stands there as plain words |
| `fit.js` | "make the chords fit my voice", without Claude: hears the recording (`split/to-notes.js`), finds chords (`ghost/compose.js`), changes only bars that do not fit, as a take. `chordsUnder` is pure |
| `spot.js` | the field at the selection (Ctrl or Cmd K, the speech bubble above the panels, the menus) |
| `index.js`, `style.css` | the panel, the conversation (browser, `52songs-studio/chat/w01`), menu entries |

A question is one call with tools; every use of a tool is a round that reads everything again and counts towards the person's usage. So the last turn
carries the notes of the place that is meant and no more, and all operations go into one `change`. Its field `answer` ends the question: when everything worked, the page stops there and no round is spent on a closing sentence (`end` in `turn.js`). What the tool has made goes
into the song at once, through `app.takes.propose`, on top of what the person did by hand meanwhile (`arrive` in `index.js`). More from the same answer takes its place as one step; when the person has kept, taken back or
edited it by then, only the rest is added. Stop keeps what has arrived. Were sections copied, moved or removed meanwhile, `carry.js` rewrites the operations for the bars where the place is now; a change is left out only when
its place is gone, or when it moves sections itself and then names bars.

"This is boring", said of a section: the page's own three takes (`app.arranger.otherTakes`) are in the bar at once, and Claude's idea joins them as the first. How long answers took is kept in the browser (`52songs-studio/chat/took`,
the last ten), and the middle one is announced.
The song before and after the last change is kept in the browser (`.../back`), so that it can be taken back after a reload.

Two versions: `change` with `version: 2` builds a second draft from the same song; the card shows a button for each. The first goes in, the other replaces
it by one undo and one edit, only as long as nothing else was changed since.

Words sent while Claude works wait in a visible line and go on after an answer that worked, never after a failure or Stop: then they are back in the field. A section whose name was
clicked is "this" until something else is clicked or selected.

A correction ("less than that") is `change` with `instead`: the last change is taken back and the new one begins from the song before it, so taking back never leads to what was refused.

`listen` renders the stretch with every instrument apart and is offered only where the engine can do that (not in Firefox). Speaking (`dictation`) is
offered only where the page gets it. Without `sample` there is no Claude panel at all, and everything else works as before.

While a change is open in Take Diff, its bar has Before, the versions, Keep and Take back, and the card follows it (`taken`, `fate` in `index.js`); once it is decided, the card has the way back.

What Claude presses happens when its answer is there, and the page writes under the answer what came of it. Recording, files and other songs become buttons in the answer. A job that works on the
whole song (`fix voice`, `finish sound` ...) becomes a button too when the same answer has changed the song. A new command is a line in `NAMES`, one in `LIST` and a case in `press`.

Without a question go also: one operation said plainly (`deeds`), "a darker kick" (the Sound Finder, `wanted`), an instrument that is not in the song and has no relative there (`missing`, `KIN`), and facts (`FACTS`). Every
twentieth question of a day says so under its answer; the page cannot see what is left of the person's plan.

Words about an earlier or another version (`need().earlier`) bring the list VERSIONS along (`app.takes.reach()`); `look` reads one, and the operation `take_over` puts instruments from it into the draft (`app.takes.blend`),
so that no notes are written again. What Take Diff puts right after a change was proposed (`take.ears`) belongs to the change: `righted` in `index.js` follows it, and the card says it.

While a recording runs, or a screen plays a song of its own (`held` in `index.js`: five tunes, 16 styles), nothing that Claude made or pressed reaches the song: the card says that it waits. "Undo" becomes a button when the person has
done something since the question. A loop or a voice that the page works out anew after a change of tempo gives another song object without a step; `onlySounds` in `atonce.js` tells that from a change by somebody.

A follow-up goes by what the words name, not by what is still selected from the question before (`fresher` in `prompt.js`): when the selection has not changed since then and the words name another instrument, or read like a correction, the place of the last change is sent.
What the page's ear did with a change afterwards is told in the next question (`became` in `index.js`, from `takes.ear.report`). A question about the words gets them without notes (`lyrics` in `digest.js`; `look` with `words`).
Effects that a finished song has inside its loops cannot be taken out of the chain without moving the others, so `effect {remove}` sets their `mix` to 0, and nobody lists them any more.

Ready settings (`effect {named}`) are measured before a change is made (`hear` in `turn.js`), each one where the list has got to, so that an instrument may come in the same list; and once more on the song as the person has it by then
(`hearAgain`). What was measured is remembered in `mixer/names.js` by the instrument and its sound. Firefox cannot measure: there a setting comes without its compressor.

An operation refuses a field that its `help` line does not name (`fieldsFit` in `ops.js`), so `help` has to name every field in its first braces or as `field: ...`.

A new operation (`register` in `ops.js`) is in the instructions by itself: its `help` line is all that Claude knows about it.

Trials: `node studio/test/tools/ask.mjs` (without arguments: how to use it) stands in for Claude: `new` writes `DIR/prompt.txt`, all that Claude would read; `call` gives a tool's answer;
`answer` ends the turn and writes `DIR/report.txt`; `next` asks on, `--back` after the last change was taken back; `--spoil` changes the song first and tells nobody. Results:
`test/tools/chat-trials.md`. Tests: `chat.test.mjs`, `chat-plain.test.mjs` and `chat-named.test.mjs` (Node), `chat-carry.test.mjs`, `chat-press.cjs`, `chat-soon.cjs` and `chat.cjs` (browser; `SHOTS=folder` saves pictures in five sizes).
