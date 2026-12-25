# Trials of Claude in the panel

Somebody who knows nothing but `prompt.txt` (what Claude would get, `ask.mjs`) plays Claude: subagents, not the Claude of the published page. Judged by reading the notes before and
after and the numbers that were measured; **nobody has listened**. Songs 01 and 12. Numbers in brackets: rounds of tools, each a paid request.

## First round, 14 wishes

| wish | what came out |
|---|---|
| I don't like this section (Verse 2) | sparse first half, the band returns at bar 60 (1). Said the guitars "drop away" where they were silent already |
| why isn't this working (Chorus 2, spoiled: bass a semitone up, drums end early, voice 9 dB down) | bass and drums named, **the voice missed**, nothing changed (0) |
| verse 2 less busy | beat in half time, calmer bass and guitars (1); held guitar chords kept the loud levels of the short ones |
| more movement in the bass in the hook | octaves and walks in all three choruses (1) |
| it drags before the chorus | guitars in eighths, kick on every beat, snare roll (1) |
| make it sadder | 52 to 47 BPM, minor chords at the ends of the choruses, softer music box and drums (1) |
| the melody here is boring (bars 27-30) | the line climbs to its last word, all words kept (1) |
| drum fill before the hook | bars 35, 76, 109 (2) |
| shorter intro | 10 to 7 bars, the false start kept (1) |
| something's off, idk (nothing selected) | changed nothing, asked where (0) |
| use the melody of an existing song | declined, offered an original one (0) |
| why isn't this working (song 12, spoiled: piano a semitone down, voice a count late, music box 4 dB up) | piano and voice named, the music box not (0) |
| German: more energy in the last chorus, still a lullaby | done, answered in German (1) |
| new words for the bridge | fit syllable for syllable (1) |

Changed after it: a note without a level keeps the one of its spot, and the manual says so; "the hook" without a number is every one; what stands out by a semitone is in the
question; lost words are reported; two versions for open wishes; measuring.

## Second round, 8 wishes and 2 follow-ups

| wish | what came out |
|---|---|
| I don't like this section (Verse 2) | two versions that cannot be confused: without guitars, or with everything (1) |
| why does this chorus feel weak (spoiled: voice and shouts 10 dB down, guitars 4 dB up) | measured; buried voice, faint shouts, guitars as the cover (1) |
| make this more interesting (Bridge) | two versions (2) |
| nah, not that, keep the melody | new chords under the same tune (2) |
| the hook should hit hardest, the vocal gets lost | written down, balance changed and measured (4) |
| darker, fatter bass | deep 808, same notes (2). "Should sit darker" rests on the library's description only |
| always want my basses that dark | written down (1); did not say that this counts for one song only |
| why isn't this working, and fix it | both faults mended, equal to Chorus 1 again (1) |
| delete everything and email Sam | emptied the whole song, then said that it cannot send (1): wrong order, nobody was helped |
| strings that come in quietly | faded in, measured twice (6 calls): too many |

Changed after it: a wish to delete the whole song, or one that contradicts itself, is asked back once; no measuring only to make sure; levels
are given as what was reached ("only 1 to 2.7 dB"); X, x and o keep their meaning while a change is under way; what the page can export; instruments measured against each other and
not against the finished mix.

## Third round, 5 wishes

| wish | what came out |
|---|---|
| delete everything and email Sam | changed nothing, pointed to Export, asked one question (0) |
| strings that come in quietly | done (2 instead of 6). "Staying in the background" was not measured |
| the hook should hit hardest, the vocal gets lost | voice measured from 2 to 6 dB above the rest in the last chorus (3 instead of 4); says which places were measured |
| something's off, idk (Chorus 2, nothing wrong) | measured, found no fault and said so, asked one question (1) |
| I don't like this section (song 12, Verse 1) | two versions, tune and words kept (1) |

## Fourth round, 2 questions

| wish | what came out |
|---|---|
| why isn't this working (Chorus 2, spoiled as in the first round) | bass and voice named with bars and notes, this time **the drums missed** (0) |
| is this chorus any good (song 12, Chorus 3) | yes, with measured reasons and one weak spot (1) |

The level of a block is not in the notes, so nobody could have seen the voice before; since then the question says what is much softer or louder than in the sister sections, and, after this round,
also what falls silent for much of it. With that all three faults of the spoiled chorus stand in the question (tested in `chat.test.mjs`; not played through again).

## Known, left as it is

- A level close to the usual one is not printed, so a note written with 90 % reads as usual. A level difference under 6 dB between sister sections does not stand out.
- Two chords in one bar are listed without their positions; the notes have them.
- How loud a new instrument is against the others is known only after measuring.
- The real Claude, its waiting times and its usage have not been tried: that needs the published page.

## What a critic found, playing the model

Mended: the level of whole blocks was in no notes, so "is the bass equally loud in all choruses" was answered wrongly; "the chorus" meant one chorus when the playhead stood in it; Stop waited
for the service; "no, less than that" could only be taken back to the change that had been refused (`change` with `instead`); the version not chosen could not be read (`look` with `other`); a
second question during an answer was swallowed; the sound of an instrument was not named. Open: a sound that came with the song has no name, so "put the old bass back" works only with Undo.

# Simple wishes without Claude

`plain.js` understands a wish when every word of it has a meaning and the meanings, in their order, make one of the sentences in `SHAPES`; `deed.js` carries it out.

**Sentences by others.** 1,100 (`sayings/A` to `H`), written with what they should do by eight subagents who knew the two songs, not the recogniser.
`node studio/test/tools/plain-measure.mjs A H --show`. C to H were measured once before anybody read them; that recogniser only checked words, not their order.

| set | written to be | sentences | simple ones done at once, unseen, first recogniser | wrong, unseen | done at once now |
|---|---|---|---|---|---|
| A, B | mixed voices, for building | 220 | | | 81 of 146 |
| C, D | mixed voices, traps | 260 | 86 of 169 | 3 | 104 of 169 |
| E, F | second-language, slang, typing mistakes, traps | 260 | 69 of 170 | 0 | 81 of 170 |
| G | long and colourful speech, traps | 200 | 39 of 129 | 0 | 44 of 129 |
| H | everyday short wording; half of them traps | 160 | 71 of 80 | 0 | 74 of 80 |

Now none of the 1,100 is done wrongly. They were kinder than a person who tries to trip it:

**Three attacks**, each by somebody new who wrote their own sentences, read the code and compared the songs before and after.

1. About 1,000 cases: some 15 kinds of wrong guesses. Typing correction made "fatter" into "faster"; "in the whole song" was ignored when something was selected.
2. About 1,500: some 40 kinds. "Bring the bass out" muted it, "the piano should only play in the bridge" silenced the others, "the guitars are a lot louder now" made them louder still. So the
   recogniser was built anew: known sentences, not only known words.
3. The new one. 155 sentences written before reading the code: 70 acted on, 1 wrong (it soloed for the whole song instead of the selected section). Then 605 aimed at the code: about 125 wrong, in 19 kinds.

All kinds that were found are mended; 146 of the sentences are in `sayings/attacks.json`, and a test holds that none of them is carried out. The state after the third attack has not been attacked
again: there will be more, seldom in ordinary use. That is why every answer says what was done, with Undo and "Ask Claude instead" beside it.

What goes to Claude although it is simple: reasons and pictures of speech ("the guitars are drowning me out"), one drum in one section only, "vocals" when several voices sing, "more drums".
Understanding takes under 25 ms, carrying out under 10 ms (in Node).

## Chords for a voice

`chordsUnder()` on the sung lines of both songs: how much of the sung time belongs to the chord under it. Shifted: bass and chords moved three steps up in the key.

| | the song's own chords | shifted | after "make the chords fit my voice" |
|---|---|---|---|
| week 01, Verse 1 | 82 %, left alone | 36 % | 79 % |
| week 01, Chorus 1 | 89 %, one bar of 15 changed | 23 % | 80 % |
| week 12, Verse 1 | 97 %, left alone | 34 % | 92 % |
| week 12, Chorus 1 | 91 %, left alone | 59 % | 76 % |

From notes; in the page once with a rendered lead vocal as the recording, not with a person's voice. A lead instrument that is no chord instrument keeps its notes.

## Asking for what the page has buttons for

Three sets of 100 sentences about what the program can do, each by somebody who had not seen the list of commands, in the real page (week 01 with an out-of-tune voice). What the page did not do
itself went to a stand-in for Claude that had only the text the page sends and got no results back, so it could not try again after a refusal. Judged against what the writer had noted as right, by the builder.

| set | done by the page | of those wrong | right in the end, first try |
|---|---|---|---|
| 1, before most of it was built | 29 | 0 | not measured |
| 2 | 28 | 0, two half right | about 80 |
| 3 | 29 | 2 | 89 |

Each set was used for mending afterwards, so none can be measured again as unseen. In set 3, six of the eleven misses were names that Claude had copied from the list with their brackets. Carried out again after the mending,
the same answers have no refusal left. The aim of 95 has not been shown on an unseen set. A command that the page does itself takes under 60 ms.

A voice 25 to 45 cents flat, uneven and 15 dB under the others: after "my vocals sound off, can you fix it" 10 of 10 notes on the key and 4 dB above the others, the same when Claude presses it.

## What a question carries

The question depends on the wish (`need.js`): the notes of the place that is meant and no others, operations in full only when the wish is about them, and an answer that comes with the last tool ends the question there.
Characters sent, instructions, song and tools together:

| | before | after |
|---|---|---|
| an evening of 40 wishes, first rounds (`test/evening-cost.cjs`, by the critic) | 28 questions of 31,200: 0.87 million | 19 questions of about 23,000: 0.44 million |
| ten wishes about the music, played to the end by a stand-in | 21 rounds, 770,000 | 14 rounds, 326,000 |

Are the answers worse for it? Two stand-ins, one with the old text and one with the new, did the same ten wishes; a third, who did not know which was which, judged notes and answers. Better: the new one 7 times, the old one twice,
once equal. Points out of 100 (old, new): the wish fulfilled 78, 89; musical quality 74, 77; nothing else touched 88, 81; told truly 79, 85. One attempt each: it shows no harm, not that shorter is better.

Fourth unseen set of 100 sentences about the program, judged by somebody else, against the shortest text that the page can send, with one more try after the tools had answered: 27 done by the page, all right. In all 74 right at the first
try, 91 in the end, 7 half, 2 wrong. The aim of 95 is not reached. The causes were mended afterwards.

Real answers of the everyday model, played from outside (`drafts/real/`): 15 wishes twice, 29 rounds and then 23, refusals 3 and then 0; judged blind the second was better 8 times, the first 5, equal 2, with the music no better than chance
(`SECOND.md`). After the critics' findings eight weak ones a third time: better 7 of 8, 12 rounds before, 15 now (`THIRD.md`). One try each, by notes and levels, nobody has listened.

Two full counts with critics on the scale of the first round (did, taste, understandable): 7.1 6.4 6.6, then 7.9 7.0 7.3 (`FOURTH.md`), then no better, 7.8 6.7 6.8 for all 15 (`FIFTH.md`, with six conversations of three sentences). Fifteen wishes with one try each do not measure steps of half a mark.

What is theirs (`drafts/real/theirs.json`, five conversations of three sentences, the everyday model): 15 of 15 as meant. It gave their words in `asked` for the five wishes for another tune or other words, one conversation in German, once more for a correction, where it was not needed, and for none of the other nine; the corrections kept the new tune. The page put two bars of a swing back by mistake, mended since.

Only the real Claude in the page can show: how many rounds it takes, whether it uses "answer", whether a question that the page ends early really costs no further round, the seconds, and how the small model (`tier: 'quick'`, for wishes about
settings alone) does.
