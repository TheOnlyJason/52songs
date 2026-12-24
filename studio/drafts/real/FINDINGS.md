# Claude in the page, with real answers: 15 wishes

Everyday-model subagents answered as the Claude in the page, through `studio/test/outside.cjs` (24 Dec 2026, shared branch 46c21d6): one try per wish, nothing known but what the page sends. Three critics who had not seen how it was answered judged the result by notes, bars and levels; nobody has listened. For every wish: the marks, what the critic says, what the answering Claude found unclear, what was refused. Beside this file, per wish: `seen.txt` (the panel), `answers.json` (what was sent back, round by round).

Who settles a point takes it out in the same commit.

## festival: "make the hook hit like a festival" (built:trap)

The answering Claude:
- unclear: find_sounds says to search with "a kind and what it should be like: \"dark 808\", \"soft pad\"", but "big wide supersaw festival lead" gave "Nothing found. Try a kind: 808, bass, kick, snare, clap, hat, keys, piano, pad, strings, pluck, bell, lead." Too many words appear to return nothing rather than the closest match. This cost one round.
- unclear: The only big lead candidate by name, "Super lead", is described as "Thin, short", the opposite of a festival sound. I used it anyway and widened it.
- unclear: "SELECTED: one block: Melody, bars 1–8 in Hook 1." clashes with "'the hook' or 'the chorus' without a number means every one of them, unless one is selected". It is unclear whether a selected melody block counts as selecting Hook 1. I changed all three hooks and said so in the answer.
- unclear: Transitions are listed only as "9,29,37,47,49" with four row names, and bars outside the hooks are not shown. Without a look I could not tell what already led into Hook 2 or how long a "Riser" lasts.
- unclear: The change result "Festival chords, bars 1–8, 29–36, 49–64: 369 new" does not say what is counted. It also gave no hint about loudness or clipping after two new layers and +2 dB drums, and the instructions discourage measuring to check.
- unclear: The last answer command (a-festival-4.json, text only, no calls) returned "Failed: page.screenshot: Timeout 5000ms exceeded." so I never saw the finished screen. I ran that same answer command once more (not begin) and got "Failed: festival waits for no answer". I take the answer as received and the case as ended, but the tool did not confirm it.
- refused: Nothing found. Try a kind: 808, bass, kick, snare, clap, hat, keys, piano, pad, strings, pluck, bell, lead.
- refused: Failed: page.screenshot: Timeout 5000ms exceeded.
- refused: Failed: festival waits for no answer

## dislike: "I don't like this section, make it different" (built:pop, prepared)

The answering Claude:
- unclear: 'make two versions ... use "change" twice at once' but the tool's 'answer' says 'Give it with the last tool you use: when that works, you are finished'. I put the answer only on the second call, which worked, but nothing says whether 'last' covers two calls in one turn.
- unclear: The request mixes two cases of the rule: '"I don't like this" without a direction: ... change that boldly' and 'When there are two good directions (... "I don't like this section"), make two versions'. 'make it different' could be read either way.
- unclear: The closing summary does not say which lines belong to which version: it lists '1: Verse 2 half-time and open' and '2: Verse 2 with a driving dance pulse' and then one block, 'Drums, bars 33–40: 10 new, 91 gone ... Guitar: silent in bars 33–40'. Guitar is silent only in version 1; I wrote new guitar notes in version 2.
- unclear: 'Bass ... steps back 16 dB for Drums' does not say whether it ducks for every drum hit (hats too) or only the kick. It affects how to write a driving bass line.
- unclear: The write operation is described as 'write {track, notes, also?, add?}' with no 'bars', so that the bars are named inside 'notes' has to be inferred from 'these bars of one instrument get exactly these notes'.

## empty: "can you see why the second verse isn't working? it feels empty" (built:rnb)

The answering Claude:
- unclear: The section table rates "Verse 2: ... 8" and "Verse 1: ... 7" on "how full it is (0-10)", which seems to contradict "it feels empty". It does not say what the number counts. The likely cause (the drop after Chorus 1, rated 9) had to be worked out from the notes.
- unclear: The page sent notes for Chorus 1, Verse 2 and Chorus 2 but not Verse 1, the natural comparison for a question about Verse 2. One look was needed.
- unclear: "STANDS OUT" mentions only "Chorus 1: Second tune plays in only 4 of 8 bars" and nothing about Verse 2.
- unclear: "Give the causes that matter ... three at most, each with its evidence: bars, instruments, notes" is hard to fit into "One to four short sentences" with "No headings, lists". My sentences came out long.

## offnote: "something sounds off in the chorus, can you find it and fix it?" (built:pop, prepared)

The answering Claude:
- unclear: The first refusal was my mistake: I added a "bars" field to "write", which the instructions do not list. The reply is misleading, though. "it always counts for the whole song. For some bars only, use level, mute, clear, fade or time_effect, or put those bars on an instrument of their own" reads as if notes cannot be written into single bars. That contradicts "write {track, notes, also?, add?}: these bars of one instrument get exactly these notes". It should say that the bars go at the start of each line in notes. It also lists "tracks" as accepted, which the write signature does not show.
- unclear: The general sentence "\"bars\" is \"35-38\", \"12,16\", a section (\"Chorus 1\")..." sits just above the op list, which invites adding "bars" to write.
- unclear: "something sounds off in the chorus": the notes show no obvious wrong note. The one rub I found (F5 held over a C chord, bars 26 and 42, and Gb5 over Db in 62) is the same in all the choruses, so it could be intended. Bar 70 already has F5 where bar 62 has Gb5. I did not use "listen", and my answer called the cause "likeliest".
- unclear: The only computed hint, "Chorus 1: Second tune plays in only 4 of 8 bars", did not look like something that would sound off, and I left it alone.
- unclear: After the refusal, the result did not say whether the text I had put in "answer" was discarded. I sent it again.
- refused: 1. write: "write" takes no "bars": it always counts for the whole song. For some bars only, use level, mute, clear, fade or time_effect, or put those bars on an instrument of their own. It takes track, notes, also, add, tracks
- refused: 2. write: "write" takes no "bars": it always counts for the whole song. For some bars only, use level, mute, clear, fade or time_effect, or put those bars on an instrument of their own. It takes track, notes, also, add, tracks

## buried: "I can't really hear the melody in the hook, can you see why?" (built:rnb, prepared)

The answering Claude:
- unclear: listen takes 'up to 24 seconds', but the hook is 8 bars at 'a bar lasts 3.4 s' (about 27 s), so a whole chorus cannot be measured. I measured bars 15–21.
- unclear: 'The last steps, newest first: 1. levels; 2. levels; 3. levels' does not say which instruments, how far, or whether the person or Claude made them, so I could not say whether the Melody fader at -9.1 dB was deliberate.
- unclear: The listen result gives two differently based figures for the Melody, '-17.9 dB against all instruments together' and '-12.8 dB against all others between 300 Hz and 5 kHz', with no word on what a good value is for a lead.
- unclear: The instructions say 'press' tools include 'fix mix' and '"fix voice" for a recorded voice that sounds off or buried'. For a buried line of notes they say 'needs level or eq', which was clear.

## sadder: "make the second verse sadder" (built:folk)

The answering Claude:
- unclear: "make the second verse sadder": the song has only one section called "Verse" (bars 9-16), so there is no second verse. I asked which place was meant and changed nothing.
- unclear: The instructions cover "cannot tell which place is meant" only under "Something is off", and list "One exception from doing it at once" as deleting the song or contradictory parts. A wish that names a place that does not exist is not clearly covered.
- unclear: "SELECTED: one block: Melody, bars 1–8 in Chorus 1" did not help, since it is neither a verse nor what the wish names.

## counter: "add a counter melody in the last chorus that answers the tune" (built:pop)

The answering Claude:
- unclear: The command never said the case was finished. The change (answer 3) was reported under "Done:" and carried my "answer", for which the instructions say "when that works, you are finished". The output showed only "change GAVE BACK" with "Check these, unless you meant them:", so it was not clear whether the question was still open. I sent answer 4 (no calls, the same text), which gave "Failed: page.screenshot: Timeout 5000ms exceeded." Running the same answer once more gave "Failed: counter waits for no answer". I did not run begin again, so what the person finally saw is unverified.
- unclear: The warnings "Violin, bar 66, count 4: Eb5 is not in F major" (and bar 74) are misleading. Those bars are in Chorus 3, whose chords are "B | Db | Ebm | Bbm | ...", a half step up, so Eb belongs there. The header "F major" does not mention the key change.
- unclear: find_sounds for "warm lead for a counter melody: strings, french horn, saxophone or flute" returned only synth leads and no strings, horn, sax or flute. Nearly every one was described as "Warm: much of it between 100 and 500 Hz", including "Whistle lead", which is also "Dark". A second search for "strings" was needed to find "real-violin".
- unclear: "add a counter melody ... that answers the tune": Second tune ("backing") already plays short answers in Chorus 3, and Glockenspiel does too. The page does not say whether to add to them or replace them. I added a Violin and removed Second tune's short echo notes in bars 62 to 74.
- refused: Failed: page.screenshot: Timeout 5000ms exceeded.
- refused: Failed: counter waits for no answer

## taxi: "make it darker and slower, like 3am in a taxi" (built:house)

The answering Claude:
- unclear: The final view lists only five lines and then "and 7 more", so I could not see whether the level changes on the single drums, the Pad level or the reverb were done as I described them. My answer had already been written before any result.
- unclear: "effect ... amount" does not say whether it replaces or adds to an effect already there (Piano already had "reverb, lpf"). The notes give no current amounts or levels, so "a little more room" is a claim I could not check.
- unclear: "darker" could be done with key, shape, eq, lowpass or a ready setting such as "far away" or "lo-fi". The page gives no hint which of these a listener hears most, and "shape" says only "0.3 is clearly heard". This was workable, not blocking.

## bridge: "change the chords in the bridge so it goes somewhere unexpected" (built:pop)

The answering Claude:
- unclear: The instructions say of "answer": "Give it with the last tool you use: when that works, you are finished." I gave it with the change. Everything was "Done", but the reply had a "Check these, unless you meant them:" list and waited for another answer. It did not say that my answer had been held back or had to be sent again, so I sent the answer a second time as plain text.
- unclear: The warnings are mostly noise for a wish for unexpected chords: "Bass and Piano are a semitone apart 84 % of the time they play together (bars 49-54)" and the same for Soft pad. As far as I can tell this is only the major seventh of Dbmaj7, Abmaj7 and Gbmaj7 against the bass root, in normal voicings.
- unclear: "Db2 is not in F major", "Ab1 is not in F major", "and 28 more like that": leaving the key was the point of the wish.
- unclear: The person was then shown "Listen closely: Bridge: Bass and Piano are a semitone apart 84 % of the time...", which a non-programmer who judges by ear will probably read as a fault, although my answer had just called it intended.
- unclear: My own slip: my answer called the close notes a "dreamy colour", which describes a sound I cannot hear.

## drummer: "make the drums feel like a real drummer, not a machine" (built:boombap)

The answering Claude:
- unclear: The page sent "Drums (here only bars 1-8)" because a Melody block was selected ("SELECTED: one block: Melody, bars 1–8 in Hook 1."), but the wish was about the drums, so a "look" at all bars was needed before anything could be written.
- unclear: "groove {... swing?: 0..100, ... loosen?: ms}" gives no usual range for loosen. I guessed 9 ms. It also does not say whether swing would act on hits already written off the grid ("Kick at 1X 2.79 3.5"), so I left swing alone.
- unclear: Varying how hard the hits are had no operation of its own: I had to rewrite every drum bar by hand with X, x and o.
- unclear: The notation shows only "37: Tick at 1 2.33 3.67o" for hits beside the grid. I used "4X" in such a list by analogy, and it was accepted.
- unclear: The result "367 hits changed, 59 new, 45 gone" does not say which bars or rows lost hits, so an accidental loss would not be noticed.

## brother: "write words for the first verse about my little brother moving out" (built:folk)

The answering Claude:
- unclear: The words operation needs "one syllable for each note", but the page gives no note or syllable count per bar or phrase. I counted 37 notes by hand from the Melody lines for bars 9-16.
- unclear: Nothing in the page says anything about the brother (name, what he took, where he went), so the details in the lyric are invented. I said so in the answer.
- unclear: The result view quotes the new words as one run without the " / " line breaks: "Boxes in the hallway and your blue bike I still hear you asking for a ride ...", which is harder to read as lyrics.

## short: "make it two minutes long and end on the chorus" (built:pop)

The answering Claude:
- unclear: 'make it two minutes long' cannot be hit exactly by cutting whole sections at '118 BPM' and 'a bar lasts 2.0 s' (the real value is about 2.03 s, so 59 bars would be 2:00). The text gives only the rounded figure. I settled on 60 bars, about 2:02.
- unclear: The 'arrange' operation has 'seconds?' and 'shape: short', and 'shape rearranges a finished song', but it does not say what shape short keeps or cuts, or whether 'from' is needed for it. I did not use it and cut by hand.
- unclear: The result confirms 'Outro taken out / Bridge taken out / Bars 5–12 taken out' but does not report the new length or bar count, so the '60 bars, about 2:02' in my answer is my own arithmetic. The person also sees the header 'Melody, bars 25–32' for a change to the whole song.

## bass: "write a bass line that grooves more" (style:rnb)

The answering Claude:
- unclear: Only the Sub bass notes were sent ("Not shown here, \"look\" gives them: Drums, Melody, Electric piano..."). A groove wish depends on the kick and snare, so one extra "look" was needed every time for this wish.
- unclear: The change was reported "Done" with "Check these, unless you meant them: ... E2 is not in Ab major" (also D2 and A1). The result did not say whether I was finished or whether the "answer" sent with the call had been delivered or held. The instructions only say "when that works, you are finished". I had meant these notes as chromatic pickups and had to send the answer again, without calls, as a third answer.
- unclear: The key warnings flag deliberate passing notes the same way as mistakes. That is reasonable as a check, but it cost a round here.
- unclear: Positions such as "1.76" and "2.26" are not explained as swung sixteenths in the notation text. I inferred it from the existing bass and hats and copied it.

## lullaby: "it's pretty, but it gets boring by the second verse. do something about it" (12)

The answering Claude:
- unclear: The wish "do something about it" falls between "A wish with a clear direction gets one version" and "make two versions". I made two.
- unclear: The closing view shows "Soft drums, bars 27–34: 64 new" and "Piano, bars 27–34: 8 notes changed, 40 new, 8 gone" under both version titles. It shows nothing for version 2's Soft pad, Sub bass or Music box, so I could not see whether version 2 was applied in full or raised warnings.
- unclear: 6/8 is given as "6 counts in a bar" at "52 BPM", and "the steps divide the bar evenly". No existing Soft drums pattern was among the bars shown (27-34 has none), so I chose 6 steps per bar without looking at the chorus groove.
- unclear: Soft pad notes are "8.5" counts long in bars of 6 counts, and Box melody has 6-count notes starting on count 4. The page does not say how rewriting one bar treats notes that ring over from or into the next.

## bigger: "what would make this a bigger hit? do the most important thing" (01)

The answering Claude:
- unclear: "arrange {shape: short | long | first (hook first) | clip, seconds?}" does not say what "first" does: whether it drops the intro, how long the new opening is, which chorus it copies, or whether the song gets longer. I left out the answer in order to see the result.
- unclear: The result "No longer sung: \"It's day one, a\"." does not say where those words were. I inferred that they were the false start in "Intro (false start, take two)", which is not among the new sections, and told the person so without checking.
- unclear: The result does not say what is now in "Hook first 1-13", so I could not say more than that the song opens on the hook.
- unclear: The song went from 3:07 to 3:11. The new bar count is given ("The song now has 134 bars."), but nothing explains what was added and what was cut.
- unclear: The instruction text was not the same in all three cases. Only this one listed ready settings under "effect {tracks, named: ...}", and the wording of "own_channel" differed in the drummer case. This did not affect the result.
