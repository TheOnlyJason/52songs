# Words

The song as text: a page beside Notes, Channel Rack and Mixer, section by section, one line for each sung line. Words and tune are one thing: the words are the field `w` of the notes, and what is typed goes onto the notes at once.

| file | what |
|---|---|
| `../score.js` | `linesOf`: which lines are sung, and when. For everybody |
| `sound.js` | syllables, stress, rhymes; pure. `learn(table)` makes it better, the rules alone find 97 % of the counts |
| `odd.js` `table.txt` | words that mislead the rules; 11,000 common words by rhyme. Written by `tools/studio_words.mjs`, sources in `CREDITS.txt` |
| `fit.js` | words onto a tune: `fit` one line, `lay` it in all places that sing it, `verse` for a stretch, `mark` where a line begins; pure |
| `settle.js` `onto.js` | text onto a tune whatever its lines are, words that outlive a change of the tune; pure |
| `notebook.js` `begin.js` | a song around words that somebody brings along: pure, and its window |
| `keep.js` | where a section is after a change, which words are missing; pure |
| `tunes.js` | three tunes for words that have none; pure |
| `song.js` | the words of a whole song: what has to be written (`planOf`), the question, reading the answer while it comes, `faults`; pure |
| `whole.js` | the card above the sheet, the parts to choose from |
| `claude.js` | the two questions to Claude and what is made of the answers |
| `sheet.js` `change.js` | the page; the small field over a note |

## What others can rely on

- `linesOf(project, from, to, {track, tune})` in `score.js`: `[{i, track, c, q, k, from, to, text, words, syl, notes}]` in time.
  - `syl`: `[{t, l, n, w, join, i, m, all, held}]`, beats of the song. `w` has no hyphen; `join`: the word goes on in the next one; `l` lasts to the end of the last note that holds the syllable; `all`: its notes (`sounding()`), `held`: where the notes begin that go on with it.
  - `words`: `[{text, from, to, syl: [numbers]}]`. `text`: the line in normal spelling, with its commas.
  - All instruments that sing are in it. `track` limits it to one; with `tune: true` lines without words are there, too, and so are notes without a word (`w: ''`).
  - A tune that was silenced because somebody has sung over it still carries the words: such lines have `guide: true`. One rule for all (`awake` in `score.js`): a recorded voice covers most of the block, and the instrument plays nothing else there. Whether the recording itself is muted makes no difference. An instrument with words, or the voice, that is muted as a whole counts, too: people mute the guide to sing.
  - It is kept for each version of a project, so asking in every frame is cheap.
- `app.words.lines(from, to)`: the same for the open song. `app.words.at(beat)` -> `{line, syl, word, next}` or null: what is sung there, for a screen to sing from. `next` is the line to show beneath.
- `app.words.show({section | line: {track, from}, write})` opens the page there.
- `lay(project, line, text, {way, where})` -> `{project, fit, at, twins}`, `told(fit)` says what happened. `line` comes from `linesOf(..., {tune: true})`.
- `spoken(text)` -> `[{w, join, heavy}]`, one for each note; `split(word)`; `rhymeOf(text)`.
- MIDI and Sonic Pi exports read `w` as before.

- "Sing it" stands at every section and in its three dots, always, also when there is a take: `app.sing.item(i)` (`src/sing`) says what it does and when it is off.
- **A line with words is never typed over.** Chosen, its field is read-only: Enter, a double press or "Change it" open it; an empty line takes what is typed. Enter sings a line and goes on to the next one of the song. A press in a panel or on the song lets go of the line (`ELSEWHERE`). The step for Undo is called by the words that were there. The shell's guard against stray second clicks (`ui.js`) tells of the lost one by the event `twice`: a line grows under the pointer when it is chosen.
- **Words outlive their tune, whatever changes it** (`settle.js`). `app.edit` and `app.takes.propose` ask `app.words.outlive(before, after)`, so no tool has to do anything: lines whose notes are gone are laid onto the new tune of their section (also a line of which a tool wrote only some notes anew), in the same step for Undo; what finds no room waits with the section (`brain.words.rest`: `[{id: sectionId, text}]`, `app.words.waiting(i)`), is shown there, and goes onto the next tune that comes. One sentence says what became of them: after "Kept", or as a message of its own. A tool that brings new words with its tune is left alone, and so is what somebody means to do: taking words away, muting, moving, cutting blocks, deleting single notes, removing a section.
- Waiting lines go only onto the instrument that sang them, or onto a tune that is new in this change. An instrument that merely plays there keeps its notes, also when it is moved an octave up. Whoever goes back to a song that was there before says so: `app.edit(label, song, { back: true })`, `propose({ back: true })`, or `propose({ gone: [lines that go on purpose] })`; otherwise the words of a change could not be taken back.
- "Other tunes" (`retuned`, `songFrom({ nth })`) puts other notes into the song as it is now. Every search with another seed ends at the same best tune, so `nth` takes the next best one that differs.
- `settle(project, instrument, [{from, to}], lines, {all})` -> `{project, rows: [{text, fit} | {text, lost}]}`: text onto a stretch, in several places at once. The lines of the tune are joined and cut to the text (11, 2, 11 and 2 notes become four lines of six), not the text to them.
- `onto(project, instrument, parts)` in `onto.js`: a whole text, each part onto the next section of its kind, a chorus onto all of them.
- **A tune for own words** (`notebook.js`, `attempt` and `marks`; `tunes.js`, `melodyFor`): three dozen tries, the one with the fewest marks stays. What makes them tunes: all lines of a part have their strong words where the first line has them (`groove`), a line that comes back is matched strong word to strong word (`said`), weak endings fall, the title's key word has the one highest note, the same words get the same tune. Blind readers, old against new, on texts the search had never seen: 31.7 to 33.2 of 50, eight of ten preferred (`drafts/real/words/TUNES.md`). Nobody has listened.
- **Words that are theirs** (`song.js`, `ASKED`, `question`, `mending`; `whole.js`): under the sentence stand two questions that may stay empty, what was said and what one still sees; Enter goes from one to the next. Afterwards "It was different" takes one sentence on how it really was, and only the lines that say otherwise change. The answers go to Claude and are not kept in the song: whoever gets a link would read them. Whoever tells of themselves gets no invented event (`WAY`, first point; `TASK.verse2`). Not more than these two questions, none for somebody who has written a line, folded away after they were left empty once. `answered` takes "idk" for what it is. How it was tried: `drafts/real/words/OWN.md`.
- **What the person has typed is theirs** (`whole.js`): `now.ours` holds the lines the page has laid; only those or empty ones are replaced by a second reading, another way or another story. `readBack` reads the song before Claude sees the words again, `asked` hands on lines of the person as fixed. A sentence for "It was different" stands in the field again when nothing came of it. "Another story" is written onto the song without Claude's words of the first (`cleared`).
- **Which lines are gone** (`settle.js`, `unsung(before, after)`): by lines and their place, not by blocks; a changed word or a cut block takes nothing away.
- **The last chorus comes home** (`notebook.js`, `cameHome`; `tunes.js`, `homeward`): the choruses before stay open where the loop goes round. The last one takes the style's own ending, also when the plan had put it into a "Last line" without words, else `src/arrange/home.js`; its last line keeps its rhythm and ends over that chord. Where the band lifts the last chorus the tune goes along. A blind reader on eight styles, only the last bars: 13 to 26 of 30, eight of eight.
- `app.words.have({here})`: the window "I have words". `notebook.js` (pure): `read(text)` -> `{title, skipped, parts: [{kind, name, lines}]}` (a line in round brackets is the second voice and is sung, unless it only says how: `(guitar solo)`; those and everything in square brackets are `skipped`, and the window names them), `lasts(parts, style)`: seconds, told before the button is pressed, `order(parts)`, `songFrom(parts, {style, title, week, seed, own})`: the band of a style in as many bars as the words need (Arranger), and tunes with one note for each syllable (`melodyFor`, with Ghostwriter's `pitches`), from A3 to E5; only the title line may reach G5.
  `marks()` says what a singing teacher would mark in a tune (weak syllables that are held, high or on the beat, leaps inside a word, a high point that is not the only one, a last word without time, notes outside the key); of two dozen tries the one with the fewest is taken. The rules come from readers who judged three such songs beside weeks 1 and 12 (of 50): folk 33, 36, ballad 26, 31, R&B 27, 28; week 1 41, week 12 36 to 41. Nobody has listened.
- **In the tests of every tool**: `wordsKept(before, after)`, and `wordsLost` for the lines: sung lines that are gone in sections that are still there.
- `whereNow(before, after, i)` -> `{i, by}` or null: where a section is by now.

## Fields on a note

- `w`: `'day'`, `'Mon-'` (the word goes on), `'~'` (goes on singing the syllable before). A note without a word right behind a syllable counts as held, too.
- `br`: 1 a sung line begins here, 2 it is the line with the title (`line.title` in `linesOf`, `app.words.title`; one line, in every place that sings it). Written for all lines of a loop as soon as one of them gets words here. Loops without it are cut at long notes and rests about every two bars; a loop of about two bars is one line.
- `sp`: the note is there only because a syllable needed it. 1: split off the note before; 2: added behind it. The next text begins from the tune without them, so writing short, long, short again never wears a tune down.

## Rules

- Nothing is refused. The same number of syllables as before: every syllable keeps its notes. More than half of the words stayed: they keep theirs, and only what lies between is divided anew. Otherwise the whole line is.
- Too many: notes are split where they are long, not the highest one, strong syllables on strong beats. Too few: syllables are held, best at the end, not across a rest. "Another way" goes through the others: sung on behind the last note; only the last one held; notes left out (never the first or the highest).
- Below 0.11 s for a syllable the line is called too full. It is sung all the same.
- Hyphens that were typed win. Strokes and dashes that stand alone are no syllables. Numbers are counted as they are said.
- Where it goes: words of a hook or pre-chorus go to all sections of that kind (`kindAt` in `brain/facts.js`: what the person said counts before the name) that have the same tune and the same words there, in whatever loop or key, and to the same place of a hook that is played a little differently (up to three notes); words of other sections stay where they were typed. "Only here" and "In Verse 2, too" turn that round, in the same step for Undo.
- Loops: when all places get the new words, the loop itself changes. Otherwise the others keep the old one.
- Stress: when the beat falls on a word or syllable that nobody leans on ("cor-NER"), the line says so. Quiet on both finished songs.
- Edits are `quiet`: the page tells itself where else the words went. The general message "Changed in all places" would offer to undo more than the last line.
- A line that is being typed is sung the moment somebody goes elsewhere (`away`): a menu, a file, another song or a hidden page would still have the old one. Only Escape leaves it as it was.
- The page runs along with the song only after Play was pressed with it in front (or a line was played), and never while somebody writes or "Write with Claude" is open.
- No computer voice sings here, and the page says so itself: "Sung by nobody yet. Yours?" stands above the text until a voice is recorded, and opens Sing it.
- `key()` lets no key through that would move or delete blocks of the timeline; F keys and Ctrl S, R, F, K are left to the page.
- Letters typed on this page never reach the shortcuts of the song: they go into the first line in sight without words.
- A click selects a line and plays it. The field is there already, unseen: typing replaces the line, Space is still Play. On touch the second tap writes.
- Claude is asked only from a click or Tab, once: eight ways to end a line, of which the three that fit count, stress and rhyme best are shown, or the words of a whole section. Whatever comes back is laid onto the tune, so a wrong count costs no second question. Without Claude: rhymes from the table, everything else by hand.
- A tune for new words: rhythm first (strong syllables on strong beats, the last one held), then pitches with Ghostwriter's `pitches` over the chords that are there.

## The words of a whole song

- One sentence of the person, one question. `planOf` groups the sections: a hook that comes back unchanged is written once, the last hook, verses and bridge each on their own, pre-choruses once where their tunes are alike. Intro, outro and breaks stay without words. Lines the person wrote are given as fixed and never overwritten.
- The answer is text with `[HOOK]`, `[VERSE 1]` ..., so that a part is in the song as soon as the next one begins. Every time the song is put together anew from the song before (`built()`), so parts can be left out, turned and written again in any order, and all of it is one step for Undo. When the person changes something else, also while Claude is writing, the words that are in the song stay in it (`rebase`), what still comes is laid onto the song as it is by then, found by its sections, and that is a step of its own; of the choices "Another way" stays. It does not go through `app.takes`, because a take shows whole versions and this is chosen part by part.
- `faults` finds what a singer or a listener stumbles over: count, beat on the wrong syllable, a long note on a little word or an ending (three blind critics named the same lines), a line that stops in mid sentence, a closed vowel on a long last note, no rhyme where the plan has one, worn rhymes and pictures, fillers, lines sung before. It is shown under the line; "Read it once more and mend it" (`mending`) is one more question, only when the person wants it: Claude gets this list and reads the text as a first-time listener, for what no rule finds (a line that is no longer true when its part comes back). A new line that sings worse is not taken.
- What the rules in `WAY` are for was learned from blind readers who got only the words. First version: stories were told back alike by three of three, but one lyric was a puzzle (who has which key, what time it is). Since then: one plain idea with one turn, nothing named before it is known, the hook true at each place it comes back.
- A short call after the last full chorus ("Once more") is a part of its own, `[TAG]`: the last hook is the last full one.
- `brain.words` in the project: `{about, title, story, how}`. `how`: how the last try went, seconds and counts, no word of the song: `{at, first, hook, whole, parts: [came, asked], short: parts with lines missing, end?: why it ended early, read?: {took, lines}}`. `first` includes the question whether the page may ask Claude. Also in the browser (`52songs-studio/words-tried`), because a try that failed changes no song. "What works here" (`src/program`) shows it through `tried()`.

To judge a change of the question: `test/outside.cjs` with `press` (cases in `drafts/real/words`), fresh agents answer, three others read the words with the notes, by letter, weeks 1 and 12 among them. `drafts/real/words/FINDINGS.md`: what three rounds have shown. Longer rules made the words worse.

## Checking it

`node --test test/tools/words-outlive.test.mjs`: words and new tunes, the notebook in 16 styles. `node --test test/tools/words.test.mjs`: both finished songs line by line against `lyrics.md`, 243 lines typed over sung ones, the 803 words written with hyphens in the songs, tunes in 16 styles. `node test/tools/words.cjs [keyboard | sheet | claude | whole | empty | hands | sungover | notebook | stays | back | phone]`: the page. The lit syllable is compared with the playhead in every frame.
Nobody can listen here. That a tune fits its words is measured (strong syllables on beats, no semitone against the others, range), not heard. Stress and rhyme are English; other languages get syllables by their vowels, and hyphens.
