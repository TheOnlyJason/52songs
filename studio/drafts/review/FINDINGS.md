# The code of one day, read by people who had not written it

24 December, everything between 464d0ca and 76ec2cb. Four reviewers, each with a share; every finding was shown by a run, on the version of that day (`tree`) and the one before it (`before`). Then one doubter for each share tried to disprove them; the verdict stands below a finding as soon as it is there. Paths in the scripts point to the lead's machine: `tree` is a checkout of 76ec2cb, `before` one of 464d0ca, each with studio/vendor copied into it.

**Who settles a finding takes it out here, with its scripts, in the same commit.**

## How songs are built (`songs/`)

### songs-1-silent-outro: In every third or fourth song an outro longer than four bars goes completely silent from its second bar on, for up to 16 seconds.

wrong or no sound; `studio/src/arrange/moves.js:224`

**The person.** Somebody who lets Claude arrange the song with an outro of eight bars (chat, or "Ask Claude to arrange it"), or who presses + on the Outro row of the Arranger. They hear one hit, then four bars of nothing, then the tune alone, and take the song for finished or broken.

**Shown by.** songs/q1.mjs (run: node q1.mjs). In the real page with rendered sound: /tmp/claude-0/s/704629355729/scratchpad/joints/slot.sh node songs/p4.cjs tree 5 (and: before 5)

**Seen.** q1: "before: 0 of 98 songs have two silent bars or more in the outro ... tree: 28 of 98 songs have two silent bars or more in the outro, at most 16.6 s / year 5: bars 2, 3, 4, 5 of the outro are silent, 12.5 s". p4, tree: "Outro, 8 bars, 24.9 s; loudness of its bars in dB: -27.1  -120  -120  -120  -120  -27.2  -19.7  -21.3"; before: "-22.1  -22  -22.5  -24.5  -22.6  -22.3  -22.6  -20.3"

**Cause.** The ending "one hit, silence, the tune alone" (ways once and lastcall) is made for exactly four bars: forms.js:87 sets s.bars = 4 when it chooses them. op.js (fromWords) takes only the ways from recast() and keeps the bars that were asked for, and the length step in panel.js leaves the ways on the longer section. once then plays at beat 0 and lastCall (onward.js:60) at the third bar from the end, with nothing between them.

**Repair.** Let once and lastCall use only the last four bars: start = max(bars - 4, 0) bars, keep what is laid before that. Tried in a private copy: 28 songs become 0.

**The doubter.** Real, today. I tried to disprove it by both ways through the page, and both hold.
(a) By hand (p4.cjs again, week 5, + on the Outro row, Make the song). Loudness of the outro's bars in dB, tree: -27.1 -120 -120 -120 -120 -27.2 -19.7 -21.3. Before: -22.1 -22 -22.5 -24.5 -22.6 -22.3 -22.6 -20.3.
(b) "Ask Claude to arrange it" (my doubt/p10.cjs, a stand-in for Claude that answers with names and bars only, week 8). Tree: -28.2 -120 -120 -120 -120 -27.4 -23.6 -27.5, and the page's own Brain says "Nothing plays in bars 46 to 49". Before: -25.3 to -28.7 in every bar.
q1 again: 28 of 98 songs now, 0 before. My own count with the Arranger's + (doubt/s1.mjs): 27 of 98 songs are silent for more than 4 s, at most 18.6 s; before 0.
The plan nobody has touched (4 bars) has no such gap in any of the 98 songs. How likely: Only when somebody makes the outro longer, or Claude gives it more than four bars. Then it happens in about every fourth song. Better: The proposed repair works. In my private copy (doubt/copies/fix2) 0 of 98 songs are silent, and week 5 in the page has sound in every bar. While there, let the second drum hit of `once` come only when the outro has more than two bars: after "-" (4 to 2 bars) the same drum hit stands twice on the first beat, in all 14 songs of The Year that end this way.

### songs-2-words-on-other-lines: Words written on the first chorus of a built song land on other lines in the later choruses, and lines between them stay without words.

wrong result; `studio/src/arrange/onward.js:53`

**The person.** Somebody who makes a song (here week 3 of The Year), opens Words and types the four lines of Chorus 1. Chorus 2 has no words on its third line. In Chorus 3 the third line is empty, the second round begins with line three instead of line one, and another line is empty.

**Shown by.** songs/e4.mjs (run: node e4.mjs, about two minutes). In the real page: /tmp/claude-0/s/704629355729/scratchpad/joints/slot.sh node songs/p2.cjs tree 3 (and: before 3); picture p2-tree.png in the same folder

**Seen.** p2, tree: "Chorus 3: one light is on the water now / I hear the city call my name / (no words) / we are going home tonight / and all the rest can wait / I hear the city call my name / (no words) / we are going home tonight"; before: all four lines in order in every chorus. e4: "before: 98 songs { hooks: 190, wrongPlace: 4, hole: 0 } ... tree: 98 songs { hooks: 190, wrongPlace: 39, hole: 54 } songs with a line at another place: 31"

**Cause.** newLine (onward.js:38) and crowned (onward.js:53) give some lines of later hooks new pitches. twins() in studio/src/words/fit.js:117 finds the same line in another hook by its exact pitches and its rank among equal tunes. Where line 1 and line 3 of a hook have the same notes, as many hooks do, the changed line 3 is no longer found, and the unchanged first line of the second round is now the second of its kind and gets the words of line 3.

**Repair.** In twins(), for hooks, take the line at the same place of every other hook (its index modulo the lines of one round) when it is empty or has the same words, instead of the rank among equal tunes. Tried in a private copy: wrong places 39 to 0, holes 54 to 4. words-song.test.mjs passes there; in words.test.mjs 13 of 15 pass, the other two stop on lyrics files the copy did not have.

**The doubter.** Real, today. p2 again in the page, week 3. Tree: line 3 of Chorus 2 has no words, and Chorus 3 has them as the claim says. Before: all four lines are in order in every chorus.
e4 again: before 4 wrong places and 0 holes in 190 later hooks; tree 39 and 54, in 31 of 98 songs.
I followed it line by line (doubt/w1.mjs), and the cause is a little different from the one given. The first typed line is also laid on line 3 of the same chorus, because it has the same tune. When line 3 is typed, its old text is therefore no longer empty, while the changed line 3 in the later choruses still is. The rule that finds lines by their place wants equal text (`words(l)`), so it leaves them out. The rank among equal tunes then puts the words on the first line of the second round. How likely: Quite likely: anybody who makes a song and then types the words on the first chorus, in about every third song. By the code, "Words from Claude" for a chorus goes the same way (`where: 'usual'`). Better: Same direction as proposed. Drop the rank, go by place (index modulo the lines of the first hook), and accept a line there that is empty or has the same words. Tested in a private copy: wrong places 39 to 1, holes 54 to 3. In the page all eight lines of Chorus 3 are right. words.test 15 of 15 and words-song.test 10 of 10 pass.

### songs-3-longer-makes-shorter: In the Arranger "Length of the song: more" makes many songs shorter, and choosing something under "Once in the song" halves the last chorus.

wrong result; `studio/src/arrange/forms.js:107`

**The person.** Somebody opens the Arranger and presses + on the length: R&B goes from 4:00 to 3:26, lo-fi from 3:05 to 2:40. Or they only choose "Nothing special", and the last hook shrinks from 16 to 8 bars.

**Shown by.** songs/b5.mjs (run: node b5.mjs). In the real page: /tmp/claude-0/s/704629355729/scratchpad/joints/slot.sh node songs/p1.cjs tree, and p6.cjs tree (and: before). Asked lengths: node b4.mjs

**Seen.** p1: "tree, rnb: opens at 4:00, after "more" 3:26"; before: "opens at 3:12, after "more" 3:12". p6, tree: "opens with: 3:00 ... Hook 3 16 ... "Nothing special": 2:36 ... Hook 3 8"; before: 2:36 both times. b5: "before: of 56 songs, "more" makes 1 shorter ... tree: of 56 songs, "more" makes 13 shorter, "less" makes 10 longer". b4: "pop 1, 240 s asked: was 195, now 155"

**Cause.** The new rules for lengths (last hook twice, outro of four bars, shorter first hooks) hold only while no seconds are given (free). plan() returns the nominal seconds of the form all the same, panel.js:42 keeps them as if somebody had asked, and every later change (event, voice, take, length) sends them back. So the rules are off from the first touch, and the length step (panel.js:73) counts from the nominal length, not from the one that is shown.

**Repair.** Hand on seconds only when the length buttons were pressed, begin the step at the length that is shown, and go on inside one press until the song really is longer or shorter. Tried with b6.mjs: "0 of 112 presses go the wrong way or nowhere".

**The doubter.** Real, today. p1 and p6 again in the page. Tree: R&B 4:00 becomes 3:26 after "more", lo-fi 3:05 becomes 2:40, and "Nothing special" turns 3:00 with a last hook of 16 bars into 2:36 with 8. Before: 3:12 and 3:12, 2:28 and 2:28, 2:36 and 2:36.
My own count over 98 songs (doubt/l1.mjs): "more" makes 20 shorter, by up to 34 s (before 2, by at most 9 s). "Less" makes 17 longer (before 13). "Nothing special" shortens the last hook in 45 (before 9).
The step already counted from the nominal length before today, but then it mostly did nothing (24 of 98) instead of going the wrong way. How likely: Likely for whoever uses the length buttons (about one song in five goes the wrong way) or the list "Once in the song" (about every second song loses half of its last hook). Better: The smallest form is in panel.js: do not write plan.seconds back into this.seconds in again(), nor when a shape is picked. Start the step at the shown length and go on until the song really is longer or shorter. Tested in the page: 4:00 to 4:07, 3:05 to 3:17, and "Nothing special" keeps 3:00 and 16 bars. One thing is left: an asked length still switches off the doubled last hook, so p6 goes from 3:00 to 3:12 while Hook 3 falls from 16 to 8 bars. That rule should also hold for an asked length.

### songs-4-new-chords-and-new-tune: With "The last hook gets new chords under the same tune" the tune is no longer the same: it is rewritten for the old chords and clashes with the new ones.

wrong or no sound; `studio/src/arrange/events.js:61`

**The person.** Whoever gets this event by itself (5 of 98 songs, week 3 of The Year among them) or chooses it in the Arranger. The climax of the song has held wrong notes in the melody; the page itself then offers a "Fix" for the song it has just built.

**Shown by.** songs/c7.mjs (run: node c7.mjs, about a minute) and c6.mjs (node c6.mjs) for one song note by note

**Seen.** c7: "wrong notes the page finds in the last hook, all 98 songs with each event forced: event, before, now ... turned 51 100 ... under 22 21 ... none 21 20". c6: "before, year 3, Chorus 3, event turned: 1 of 20 held or heavy notes are no note of the chord"; "tree, year 3, Chorus 3, event turned: 11 of 39 ... bar 55 beat 3.5: C5 for 1 beats over G / bar 56 beat 1: Eb5 for 1 beats over F#m"

**Cause.** toldOn (forms.js:176) gives the tune of every last hook the way crown, which finds new notes for the chords of the loop. The event turned gives chords, pad and bass other chords, chosen to fit the old tune. Neither knows of the other.

**Repair.** In happen(), case 'turned': take crown off the tune of that hook, as the name of the event promises.

**The doubter.** Real, today. In the page (doubt/pd.cjs) week 3 gets the event by itself. The tune of Chorus 3 is another one than in Chorus 1 in bars 6 to 8 and 11 to 16. The page's own list says "Second tune has C over G in bar 59 ... Fix it", "Melody has D# in bar 56, which is not in E dorian" and "Melody has C in bar 59 ...". Before: the tune is the same except for its ending, and none of these lines appears.
c7 again: 51 before, 100 now. I split the findings by instrument (doubt/t7.mjs): the tune went from 2 to 36, which is new today. The second voices went from 45 to 51, which is older: `turned` never gave them the new chords. How likely: 5 of 98 songs get it by themselves (11 of 162 in my longer list). Otherwise it meets whoever picks this event from the list. Better: Taking the crown off is right but is the smaller half: 100 findings become 72, and in the songs that get the event by themselves 13 become 11. Give 'turned' to counter and backing as well: 100 become 14, and 13 become 1 (without any event it is 20). Tested in a private copy; arranger.test passes 44 of 44.

### songs-5-second-voice-on-old-chords: When the tune is the person's own or has words, bars 5 and 6 of the second chorus get other chords, but the second voice, picked figures and recorded loops stay on the old ones.

wrong or no sound; `studio/src/arrange/forms.js:168`

**The person.** Somebody writes words on the tune of a style, or changes a note of it, and presses "Make it a song". In bars 5 and 6 of the second chorus the second voice holds notes a semitone beside the chords. With a guitar loop from their collection, the bass leaves the guitar's chords.

**Shown by.** songs/a5.mjs (run: node a5.mjs). With a recorded guitar loop: node a1.mjs

**Seen.** a5: "songs: 98, chorusesWithNewChords: 76, chorusesWithAWrongNoteFromIt: 22, wrongNotesFromIt: 24 ... year 6: Second tune has E over F in bar 33: it rubs against the F of Dark grand ... style folk 1: Second tune has C over Em in bar 25: it rubs against the B of Guitar". a1, tree, Chorus 2: "bar 45: guitar C | bass 1:A1/1.5 ... bar 46: guitar G | bass 1:E1/1.5"; before: C2 and G1

**Cause.** The new way anew is given only to chords, pad and bass. Counter and backing voices get nothing, and an audio track is never changed (build.js returns it raw). harmony() in the same file refuses to reorder chords when a recording holds them; toldOn does not ask.

**Repair.** Give anew to counter and backing as well, and leave it out when a recorded loop with chords plays. Tried in a private copy: wrong notes in the middle choruses 30 to 9 (17 before today).

**The doubter.** Real, today. a5 again: 22 of 98 songs, 24 wrong notes.
A second way of my own (doubt/a6.mjs): one note of the tune is moved instead of words being written. Wrong notes of the second voices in the middle hooks go from 6 before to 24 now; with words from 4 to 24.
In the page: week 6, one line of words typed, Make the song. The page says "Second tune has E over F in bar 33: it rubs against the F of Dark grand, Fix it". Before: nothing in that chorus.
Recorded loop: the example given (bass A under a guitar C) is no wrong note, it makes an Am7. With a pad and a sparser tune, though, the pad plays C major over the recorded G and the like, in 5 to 11 of 16 bars (doubt/a9.mjs). So that part holds as well, and the page cannot name it. How likely: Quite likely: whoever writes words or changes a note of the tune before "Make it a song". A wrong note then stands in about every fourth song. Better: The proposed repair is good. In a private copy it gave 30 to 9 with words (17 before today) and 51 to 31 with a changed note (39 before today).

### songs-6-wrong-note-in-the-last-hit: The one hit before the silence at the end of a song has a wrong note in it in 13 of 42 songs that end this way.

wrong or no sound; `studio/src/arrange/moves.js:224`

**The person.** Whoever makes a song that ends with "one hit, then silence" (42 of 146 songs). The most exposed chord of the song has a note a semitone beside it, for example G sharp against A in week 8.

**Shown by.** songs/i1.mjs (run: node i1.mjs)

**Seen.** "year 8, bar 45: Real nylon guitar G#4 (written for bar 2 beat 3.5 of the loop) against Dusty keys A3; Second tune G#4 (written for bar 2 beat 2.5 of the loop) against Dusty keys A3 ... 42 of 146 songs end this way; in 42 an instrument plays a note in the hit that belongs to a later beat; in 13 it is a semitone beside another instrument"

**Cause.** once: an instrument without a note on the first beat takes its first later note and plays it on beat 1, whatever chord that note was written for.

**Repair.** An instrument that has no note on that beat rests in the hit. Tried in a private copy: 10 of these endings in 98 songs become 0.

**The doubter.** Real, today. i1 again: 42 of 146 songs end this way, 13 are counted as wrong. That count is too high. In 4 of the 13 (weeks 26, 32, 44 and amapiano 1) the note is the major seventh of a major-seventh chord and no fault (doubt/h1.mjs). 9 are left, and the page's own finder names 8 of them.
In the page, week 8: the hit is F1, F3+A3, and G#4 twice. The page says "Second tune has G# over F in bar 45: it rubs against the A of Dusty keys, Fix it". In the rendered sound G#4 is as loud as the chord: -40 dB against -39 for F3 and -42 for A3. Before: G#4 at -83 dB, and no such line. How likely: About 9 of 146 songs, without the person doing anything. It is one short chord, but the last one before the silence. Better: Resting is the best repair: none left in my private copy, and at least two pitched instruments and the drums stay in the hit. Moving the note to the nearest chord note keeps the hit fuller, but the finder still names one song.

### songs-7-three-bar-loops: A loop of three bars gets choruses of eight bars, so the tune is cut off inside its third round.

wrong result; `studio/src/arrange/forms.js:111`

**The person.** Somebody whose loops are three bars long opens the Arranger and presses "Make the song". The first choruses break off after the second bar of the third round. Before today they were nine bars, three whole rounds.

**Shown by.** songs/b3.mjs (run: node b3.mjs). In the real page: /tmp/claude-0/s/704629355729/scratchpad/joints/slot.sh node songs/p5.cjs tree (and: before)

**Seen.** p5, tree: "Chorus 1 8 bars ... Chorus 2 8 bars ... the tune in Chorus 1, bar by bar: A B C A B C A D"; before: "Chorus 1 9 bars ... A B C A B C A B D". b3: "plans in which a hook ends inside the tune { before: 12, tree: 78 } of { before: 672, tree: 672 }"

**Cause.** The rule "four bars of a tune are heard twice in eight" sets every hook but the last to 8 bars when roundOf(M) <= 4. roundOf is 3 for a take of three bars, and 8 is no multiple of 3.

**Repair.** Ask for 8 % roundOf(M) === 0 as well.

**The doubter.** Real, today. p5 and b3 again: Chorus 1 has 8 bars, before 9; 78 of 672 plans are cut, before 12.
I also reached it by the page's own actions only (doubt/p9.cjs): a style's loop with all blocks shortened to three bars, then the Arranger. Pop, tree: Chorus 1 has 8 bars, "A B C A B C A B". Before: 12 bars. The same with house, folk and trap (Hook 2).
It is narrow. It happens only in the Arranger's first plan, because after any press the seconds are handed on and the hooks are whole rounds again (see songs-3). It did not happen at 70 BPM, but did at 100 and 140.
The other way, "Make it a song" in the Next line, gives 8-bar hooks for such a loop in both versions, with the tune in only three of the eight bars. That is older. How likely: Rare: the loop has to be exactly three bars long. Better: As proposed (8 % roundOf(M) === 0). Tested in a private copy: the hooks are 9 9 12 again.

### songs-8-canada: A few words come back from the tune with a hyphen nobody wrote: Canada as "Cana-da", nada as "na-da", bandana as "banda-na".

small; `studio/src/score.js:201`

**The person.** Somebody types "nada on the road to Canada" on a line and opens the line again to change it. The field says "na-da on the road to Cana-da".

**Shown by.** /tmp/claude-0/s/704629355729/scratchpad/joints/slot.sh node songs/p7.cjs tree (and: before). Which words: node g2.mjs in the same folder

**Seen.** tree: "opened again the field says "na-da on the road to Cana-da""; before: "nada on the road to Canada". g2: "20175 words, 0 changed" for the page's own table, then "Canada Ca|na|da -> Cana-da", "Granada Gra|na|da -> Grana-da"

**Cause.** written() puts a hyphen between any two neighbouring syllables that could each be a hummed sound (na, da, la, ha), also inside an ordinary word.

**Repair.** Put the hyphen only when all syllables of the word are such sounds.

**The doubter.** Real, today. p7 again in the page. Tree: the opened field says "na-da on the road to Cana-da"; before: "nada on the road to Canada". g2 again: 0 of the 20175 table words change.
Only the text is wrong. The stored syllables are the same, also when the line is opened, changed and sung again (doubt/g4.mjs). It stands in the field, in "Copy the text" and in what reads the line's text.
In the film of a clip "Cana-da" already stood before today, because the same rule was in clip/scene.js. How likely: Rare: only words with na, da, la or ha side by side, such as nada, Canada, bandana, Lana, Dana. Better: The proposed repair does not mend the claim's own example: nada, Lana, Dana, Nala and Hana consist only of such sounds and keep the hyphen. Ask in addition that one of the syllables comes twice (la-la, na-na-na, la-da-da). Tested: nada, Canada, Lana and Dana are right and la-la-la keeps its hyphens, in the field and in the film. Only Nana and Dada still get one.

**Comments to look at.** studio/src/arrange/onward.js:16 "rest: this many notes of the last bar become one that is held." (contradicts the code: retold has no such parameter) | studio/src/arrange/onward.js:58 "the way home: the beginning of the hook once more, half as fast, and it comes to rest where the song is at home" (stands above lastCall, which does something else; homecoming, which it describes, has none) | studio/src/arrange/forms.js:106 "a length that was asked for and the shape of a guide song stay as they are" (contradicts the code: settled() and cast() shorten both; 240 s asked gives 155 s, an outro of 25 s in the guide can become 7 s; b4.mjs and l1.mjs) | studio/src/arrange/forms.js:146 "after how many bars the tune begins again" (only says what roundOf returns) | studio/src/arrange/onward.js:6 "the chords of a section as the writer of tunes wants them, root first" (only says what chordsOf returns)

**What held, what was not reached.** All scripts are in songs. The before/after comparisons ran against the two trees, and git status shows neither was changed. A private copy of the source, used to try the cures, is deleted again, so those figures cannot be re-run from the folder.

Tried and held:
- 48 loops of the styles, 50 weeks of The Year and 48 fresh songs were built, saved and read back.
- 400 loops with instruments muted or removed, in other tempos, forms and lengths gave no error and fewer silent bars than before (f1).
- "One loop per stretch": the built songs of the styles, my own loops, and 160 loops with blocks that were cut, transposed or softened sounded the same with and without it. The exceptions were songs built out of weeks 1 and 12. There some notes ring up to 0.8 beats longer, and for week 1 built from its second verse a filter sweep runs on instead of starting again.
- Take Diff on built songs: single pieces off, all off, all on (k1). Rearranging as it is, shorter, longer, hook first and clip (k2).
- The note field h through pack, unpack, checked, transpose, double, paste, split and the transpose operation (j1). MIDI and Sonic Pi exports of built songs give no errors, but I did not compare how they sound (z1).
- A tune with words or one changed note stands note for note in every hook I compared, 98 songs each (m1). Upbeats are cut before a "stop" exactly as often as before today.
- Recorded voices: none missing, none under a second tune (s1).
- Words that were there before the song was built stay whole in every hook, better than before (e1). They also survive another hook tune (r1). No syllable was lost in cut and trimmed blocks (y1).
- Five tunes in all four meters: none adds a wrong note and it is faster. Only the last hook in a higher key goes above G5, as before (d1).
- Hummed tunes in 16 styles have fewer wrong notes than before (n1). Moving only the swing does not make a style's tune count as the person's (aa1).
- An empty song that gets a loop: length, repeat and Undo are right in the page (p3).

Seen but not counted: a recorded drum or guitar loop plays on through the ending "one hit, then silence" (v1).

Not reached: recording while a loop is still being fitted, real answers from Claude, listening by ear, phones, and quantise and humanise with the new field h.

The rules for comments came from the repository's CLAUDE.md; the memory note feedback_commenting_rules.md says the same. Nothing else here comes from memory.

## Claude in the page, and the search for sounds (`claude/`)

### claude-2: When Claude slips by a semitone, the page still finds the wrong note, but in many cases nobody is told any more.

wrong result; `studio/src/chat/turn.js:55`

**The person.** Somebody asks for a calmer bass in the hook. Claude writes F instead of E for a whole bar under E chords and gives its answer in the same call, as the instructions ask. The answer appears and the card says "Bass, bars 36-37: 2 notes changed". The hook now has a sour bar without a word about it. Before today Claude was told and could mend it before answering.

**Shown by.** claude/unread.mjs, slip.mjs (over 26 songs) and sour.cjs (in the page). Run: node .../unread.mjs ; node .../slip.mjs ; /tmp/claude-0/s/704629355729/scratchpad/joints/slot.sh node .../sour.cjs (WHICH=was in front: the version before today)

**Seen.** now: one bass note of the hook a semitone wrong (F under E, a whole bar)
   the tool found: Check these, unless you meant them: - Bass, bar 36, count 1: F2 is not in E major
   with the answer in the same call: the question ENDS, Claude never reads that; on the card for the person: nothing
(before today: the answer is held back, Claude reads it)
bass, before today: 25 songs; Claude is told in 25, the person in 15, nobody in 0
bass, now         : 25 songs; Claude is told in 13, the person in 13, nobody in 12
chords, now       : 23 songs; Claude is told in 6, the person in 6, nobody in 17 (before today 3)

**Cause.** Notes outside the key are "light" now, so only bad.heavy holds the answer back. With an answer given, end() finishes the question and the tool's result is never handed over. The card leaves such notes out as well (doubtful() in chat/index.js). The other new hints go the same way: "Nobody sings the words ... Say so", "still stands in bars ...", "Sung less often than before".

**Repair.** Count such a note as heavy when it lasts a beat or longer in bass, chords or pad. Or, if the answer is to go out at once (chat.test.mjs asks for that), let the card say it to the person. Not tried.

**The doubter.** Real, today. Ran sour.cjs on both versions: F2 under E chords for a whole bar. Now there is one round, Claude reads nothing and the card is silent. Before today there were two rounds and Claude read "F2 is not in E major". Over 25 songs a bass slip reaches nobody in 11 to 12 (before 0), a chord slip in 17 of 23 (before 3). The project's own test wants the answer to go out for exactly this note, so that part is on purpose. But the code comment promises "worth a word", and nobody gets the word. The wider part is true as well and matters more. I replayed Claude's recorded real changes. In 7 of the 18 whose answer ended the question, today's new hints were read by nobody: "Nobody sings the words ... Say so" in all three answers about new words, "plays the same notes as bars 25-32" in two, "still stands in bars ..." in two. Seen in the page too. How likely: The wrong note: rare. In Claude's 39 recorded change calls there was no such slip in bass or chords. What the old check held back there was mostly meant (slides, a borrowed chord). The lost hints: often, with every wish for new words. Better: Do not go by length alone: that would also hold back meant chords from outside the key. Call an odd note in bass, chords or pad of at least one count "rubs against" when another instrument holds a note a semitone away. Then it is heavy and also appears on the card by itself. Tried: 25 of 25 bass slips and 17 of 23 chord slips are told, with no extra alarm on the real answers or on bars moved together. Only the test with "37: 1 F2 4" as its light example needs another note. "Nobody sings the words" and "still stands in bars" belong in the text of the operation, so that they stand on the card. In doubt-cures.patch (check.js); the hints on the card are not tried.

### claude-4: The new warning "hits that belong together stumble" fires when nothing stumbles, holds Claude's answer back and advises undoing what the person wanted.

wrong result; `studio/src/chat/check.js:78`

**The person.** Somebody asks for drums "more like a real person behind the kit", "a bit laid back", or the hook's beat in the verse. The change is right, but Claude has to go a second round, which costs time and usage, and is told to put the hits elsewhere. THIRD.md says this no longer happens with wanted looseness.

**Shown by.** claude/stumble.mjs, near.mjs (100 songs) and drummer.cjs (in the page). Run: node .../stumble.mjs ; node .../near.mjs ; /tmp/claude-0/s/704629355729/scratchpad/joints/slot.sh node .../drummer.cjs

**Seen.** year 36, 87 BPM: Drums a bit laid back
   pairs of different drums 25-45 ms apart: 79 before, 79 after
   THE ANSWER IS HELD BACK ... Hat strikes just before Scissors at count 1.31, and so in 79 places: hits that belong together stumble. Put the new ones where the swung ones are
near.mjs, 100 songs, after loosen (ms: songs): 10: 13, 12: 16, 14: 62, 16: 98
drummer.cjs, trap, loosen 10: rounds with Claude: 2 (before today: 1)

**Cause.** near() remembers pairs by their position in the song, so a whole kit moved by 15 ms, or the song's own beat copied elsewhere, counts as all new pairs. Looseness moves each hit by up to its value in both directions, so two hits part by up to twice that. The manual itself recommends 5-12 ms, and at 10 ms the alarm is already false in 13 of 100 songs.

**Repair.** Only count a pair when one of its hits is new (no hit of that row stood within about 0.13 beats) and the song had no such pair before (same two rows, same distance). Tried on a copy: 0 false alarms in the 100 songs after push, copy and loosen, and the project's stumble test still passes. In tried-cures.patch.

**The doubter.** Real, today. In the page with six built styles: in trap and drill the drums loosened by 8 or 10 ms cost a second round (drill also with 15 ms later), the other four none. Before today none did. near.mjs gives the same counts (13 of 100 songs at 10 ms, 8 after a push). In my set of 84 songs the alarm is false in 10 at 8 ms, 7 after a push and 6 after copying the beat of the hook. The alarm itself is worth keeping: in two recorded real answers it rightly finds straight hats beside swung kicks. stumble.mjs has a flaw of its own: it waits only 400 ms and crashed here on the busy machine, and its third example (year 36, copy) did not fire. The other scripts show the fault anyway. How likely: In fast trap and drill songs with every wish for looser drums, otherwise in about one song of eight. Claude's three real answers to the drummer wish used 8, 8 and 9 ms. The cost is one more round, and the change stays. Claude may take back what was wanted.

### claude-7: A real warning on Claude's card disappears because the answer happens to contain a word such as "tension" or "meant".

small; `studio/src/chat/index.js:152`

**The person.** Claude moves the hook up by a fifth, so that it reaches B5. If it answers "... so the chorus lifts", the card warns that this is hard to sing. If it answers "... has more tension and lifts", the person sees no warning, although nothing was said about singing.

**Shown by.** claude/doubts.cjs. Run: /tmp/claude-0/s/704629355729/scratchpad/joints/slot.sh node .../doubts.cjs (WHICH=was in front: before today)

**Seen.** Claude answers: "The hook line lies higher now, so the chorus lifts."
   the card: Listen closely: Lead vocal goes up to B5, before it was E5 at most: hard to sing.
Claude answers: "The hook line lies higher now, so the chorus has more tension and lifts."
   the card: (no warning)
Claude answers: "The hook line lies higher now. Chorus 1 is the lift you meant."
   the card: (no warning)
(before today the warning stands in all three)

**Cause.** After a warning, all doubts are deleted as soon as the answer matches a list of loose words (meant, intend, tension, friction, clash ...), whatever the doubt is about.

**Repair.** Delete only doubts about rubbing notes, and only for words that say just that (rub, clash, semitone, dissonance). Never delete "hard to sing" that way. Not tried.

**The doubter.** Real, today. Ran doubts.cjs and eight cases of my own in the page. With "The chorus has more tension now." the card loses "Lead vocal goes up to B5 ... hard to sing"; with "The chorus lifts now." it stays. Before today it stays in all cases. How likely: Very rare: Claude has to leave a line that is too high as it is, after being told, and then use one of these words about something else. Better: Keep what is about singing instead of deleting everything: m.change.doubts = m.change.doubts.filter(d => /hard to sing/.test(d)). All other doubts on the card are about rubbing notes, which is what the listed words speak of. Tried in the page with the eight cases, all right. In doubt-cures.patch (chat/index.js).

### claude-8: Somebody selects a block and says "make it more like in chorus 1": Claude no longer gets the notes of the selected place.

small; `studio/src/chat/prompt.js:53`

**The person.** The bass blocks of Verse 2 are selected. The question holds the notes of the choruses and says of the selected bars only that "look" gives them. Claude needs one more round, which costs time and usage, or writes without having seen what is there. Before today both places were in the question.

**Shown by.** claude/selected.mjs. Run: node claude/selected.mjs

**Seen.** week 01: "make it more like in chorus 1"
   before: place: bars 52-67, 35-51 | ... (here only bars 11-26,35-67)
   now   : place: bars 35-51 | ... (here only bars 35-51,76-92) | Not shown here, "look" gives them: ... Bass, Drums, Effects: other bars than 35-51,76-92.
           SELECTED line: SELECTED: 4 blocks: Bass, bars 52-67 in Verse 2.

**Cause.** A named section now takes the place of the selection unless the sentence has "this", "these", "here" or "selected". "it" and "that" are missing, and in a comparison the named section is only the model. The reason for the change was a block that the page had selected by itself.

**Repair.** Keep the selected place beside the named one when the sentence compares (want.compare) or says "it" or "that". Not tried.

**The doubter.** Real, today. In the page: menu of the section Verse 2, "Ask Claude about this", then "make the bass more like in chorus 1"; and four bass blocks of Verse 2 selected, "make it more like in chorus 1". Both times the question holds the bass of bars 35-51 and 76-92 and not one note of bars 52-67, the place that is to be changed. Before today bars 52-67 were in it. The line SELECTED still names the place, so Claude can fetch the notes with one "look". How likely: Sometimes: whenever somebody asks about a chosen section or blocks and names another section as the model. The cost is one more round. Better: What the page selects by itself is a single block, and that was the reason for the change. So keep the chosen place whenever aim.kind is not 'blocks' (section, marked part, notes), and for blocks also when the sentence has like, than, same or copy. Do not use want.compare: it is also true for "why ...", the case the change was made for. Tried in the page (both questions hold bars 52-67 again), chat tests green. In doubt-cures.patch (chat/prompt.js).

### claude-9: After two cuts in one answer the card keeps a length that is no longer true: "The song now has 115 bars" above "The song now has 99 bars".

small; `studio/src/chat/index.js:187`

**The person.** Somebody asks for a shorter song and Claude cuts in two steps. The card shows both lengths as "now". Claude, too, reads both in the next question.

**Shown by.** claude/card.cjs. Run: /tmp/claude-0/s/704629355729/scratchpad/joints/slot.sh node .../card.cjs

**Seen.** Shorter
Bridge taken out
The song now has 115 bars, 2:44
Verse 2 taken out
The song now has 99 bars, 2:21
...
the song has 99 bars

**Cause.** take() writes the length line into x.lines of the version that the turn itself keeps. The next change of the same answer builds on these lines and adds a new length to the old one.

**Repair.** Add the line to a copy of the version for the card, not to the version of the turn. Not tried.

**The doubter.** Real, today. Ran card.cjs: "The song now has 115 bars, 2:44" stands above "The song now has 99 bars, 2:21"; before today there was no such line. It takes less than two cuts: a cut and then any second change in the same answer shows the same line twice. Seen in the page with "Bridge taken out", then "Bass 2 dB louder", and with a cut whose second operation failed and was sent again. How likely: Rare. Claude is told to put everything into one change and did so in all three real answers that shortened a song. It happens when something failed or a warning came and Claude adds a second change. Better: One place, no copy needed: when the line is added, drop the older one: x.lines = [...x.lines.filter(t => !/^The song now has /.test(t)), n]. Tried in the page: one line, the right length. In doubt-cures.patch (chat/index.js).

### claude-10: The card's "(counted as before)" is wrong from the second cut on: it names bars 93-100 where bars 97-104 went.

small; `studio/src/ops.js:314`

**The person.** Claude takes out bars 3-6 and then 93-100 in one answer. The card says of both "counted as before". Whoever looks at bars 93-100 in the version Before finds that the wrong bars are named.

**Shown by.** claude/cuts.mjs. Run: node claude/cuts.mjs

**Seen.** the card: Bars 3–6 taken out (counted as before) / Bars 93–100 taken out (counted as before)
really gone, counted in the song before the change: 3-6,97-104

**Cause.** Each operation counts in the song that the one before has left, but the text says the same of every cut. Before today it made no claim.

**Repair.** Only say it when no operation before it in the list has moved bars, or write "(counted before this cut)". Not tried.

**The doubter.** Real, today. Checked with marked notes in week 01. After "3-6, then 93-100" the note of bar 93 is still there (now in bar 89) and bars 97 to 104 are gone, but the card says "Bars 93-100 taken out (counted as before)". In the page the card shows the same text. Cut from the back to the front (93-100, then 3-6) the text is right. Before today the card named the same bars without saying how they were counted. How likely: Rare. In all three recorded real answers that shortened a song Claude cut from the back to the front, where the text is right. Only the wording on the card is wrong, not the song. Better: Of the two proposals take "(counted before this cut)": it is true in every order and changes only the text in ops.js. Leaving the note out after the first cut would also remove it where it is right and helps, as in Claude's real answers. Not tried.

**Comments to look at.** studio/src/chat/check.js:77: "Below 25 ms it is the looseness that groove gives on purpose". Contradicts the code: `groove` takes loosen up to 60 ms in both directions, so 25 to 45 ms is given on purpose, too, and sets this alarm off | studio/src/chat/turn.js:80: "There is always an answer: what has the most of the words." Contradicts the code: line 84 returns "Nothing found. Try a kind: ..." (seen for "zzyzx qwert") | studio/src/chat/check.js:94: "a note outside the key is worth a word, not another round". Contradicts what happens: with the answer in the same call the word reaches neither Claude nor the person | studio/src/ops.js:208: "which drums lost hits, so that nobody loses one unseen: \" (Hat 30, Kick 5)\"". Mostly says what the function returns, and the form it shows is not the one it writes: " (fewer: Hat 30, Kick 5)" | studio/src/chat/check.js:72: "the tune rests and nobody answers: the bars and counts that feel empty". Only says what gaps() finds and returns

**What held, what was not reached.** Scripts are in claude. page.cjs opens the page with a stand-in for Claude; WHICH=was runs the version before today. tried-cures.patch holds the cure I tried for claude-4; claude-1, -3, -5 and -6 are settled. It applies cleanly to the tree. I tried it on a private copy, since deleted, with chat.test.mjs, sounds.test.mjs, sounds-folder.test.mjs and sounds-own.test.mjs green.

TRIED AND HELD
- check.js on 26 finished songs (16 styles built as songs, eight weeks of The Year, weeks 01 and 12): semitone complaints fell from 14 before today to 3. An instrument a semitone off for a whole section is still noticed in all but 8 of about 2,240 cases; those 8 are mostly sparse intros. Tempo changes, transposing the song and levels raise no alarm.
- Improved, though not quiet: repeating a section raises a false heavy alarm in 7 of 26 songs (16 before), the last hook a semitone higher in 10 (26 before).
- ops.js: 2,083 random `write` operations against my own count. \"changed / new / gone\", \"fewer: ...\" and \"still stands in bars ...\" were right every time, and no other bar changed. \"No longer sung\" and \"Sung less often\" gave no false alarm on weeks 01 and 12.
- Limits: the longest tool description is 657 bytes, the longest question about 11 KB.
- held(): in the jam, Sing it (open and during a take), a hum closed while it listens, a hum whose question for the microphone is never answered, and the 16 styles, the answer waits, says so, and arrives within about 1.3 s afterwards. It was never kept back for good.
- find(): 918 wishes of adjective and kind: the kind asked for always comes first. Own sounds, files of the sample folder and instruments of other songs with names such as \"Night kick\" stay on top. Empty text, stop words, capitals, umlauts and 300 characters do not crash. Umlauts are cut out as before (\"düsterer\" is read as \"d stereo\").
- listen with 40 seconds works: 23 s for two places on the busy machine.

SEEN, TOO SMALL OR NOT NEW
- The opened list \"and 5 more\" on the card closes when Before is pressed (details.cjs).
- \"What stood there before still stands in bar 77\" is out of date when a later operation of the same list has changed bar 77 (cuts.mjs).
- The short text for `arrange: short` says \"verses and bridge cut down\", but in most of the 26 songs a whole verse goes (arr.mjs).
- \"Make verse 2 about my brother moving out\", without \"words\" or \"lyrics\", no longer brings the full explanation of `words`, nor the new count of notes per bar (about.mjs). I could not show what that does to an answer.
- With two versions at once, a warning about the first holds back the answer of the second, and Claude is not told; it was like that before today (twoversions.mjs).

SUSPICION, NOT SHOWN
- When somebody says that something is off, the question lists up to six single notes as \"often a mistake\". In the 26 finished songs there are 156 such notes, and none looked like a mistake to me. A model could name or change one that is fine.

NOT REACHED
- Real answers of a model (outside.cjs was read, not run), phones, Firefox and Safari, very large imported projects, and the memory use of 40 seconds with many instruments.

NOTES
- src/brain and src/naming.js have no change in the range.
- All times come from a shared, busy machine; the lost notes were measured with the processor slowed by the browser.
- From the user's memory I used one note, the rules for comments, which say the same as CLAUDE.md. There is nothing new to remember.

## The list of changes, words, clip, the rest (`takes/`)

### takes-1: An older change of Claude that is brought back with "Put back" is a stranger to the chat: its card loses "Take back" and the choice between its two ideas, and Claude's next correction lands on top of it instead of in its place.

wrong result; `studio/src/takes/fold.js:23`

**The person.** Somebody lets Claude try three things, takes all three back, then presses "Put back" on the first card and "Keep it". That card then has only "Hear it". If the other two attempts came from another tool, the card says "Changed further since. Undo goes back step by step.", though nobody changed anything, and "softer than that" (meant as -7 dB) ends at -11 dB.

**Shown by.** /tmp/claude-0/s/704629355729/scratchpad/joints/slot.sh node takes/put-back-claude.cjs tree   (then with "before" in place of "tree"; "tree cured" runs it with the proposed repair). Second script, for the correction: /tmp/claude-0/s/704629355729/scratchpad/joints/slot.sh node takes/put-back.cjs tree   (and before)

**Seen.** tree folded: [ true, false, false ] ... buttons: [ 'Hear it' ]  |  before: buttons: [ '1: Bass softer', '2: Bass much softer', 'Hear it', 'Take back' ]. put-back.cjs, tree: "Hear it Changed further since. Undo goes back step by step." ... [ 'another object', 'the same song' ] ... the bass is at -11.0 dB  |  before: "Hear it Take back" ... [ 'the same object', 'the same song' ] ... the bass is at -7.0 dB

**Cause.** 1.2 s after two newer changes the older one is folded to text. reopen() unfolds it, so its songs are new objects. The chat compares by identity (chat/index.js:114 `now === c.after`, `c.all.some(v => v.project === now)`, and `p === last.after`, which decides whether the tool "change" offers `instead`), so the song on the screen is no longer "its" song. The stand-in for Claude sent `instead: true` anyway; the page ignores it here and lays the correction on top.

**Repair.** In fold() also keep a WeakRef to each song of `came` and `lines`; in read() hand out those that are still alive in place of the ones read from the text. The chat holds them, so identity stays, and memory is freed as before. Tried at run time ("tree cured"): all four buttons are back.

**The doubter.** Real, today. Both scripts repeat what was claimed. My own run (/tmp/claude-0/s/704629355729/scratchpad/review/takes/doubt/t1.cjs) goes only through the panel: three questions to Claude, each answer taken back with Ctrl Z, "Put back" on the first card, "Keep it". Under review the card has only ["Hear it"], still so 8 s later. Before, it has both ideas, "Hear it" and "Take back". The cause is as described: chat/index.js:112-114 compares by identity, and unfold() makes new objects.

One part of the claim is only half new. When all three attempts are Claude's, the version BEFORE ends at -11 dB as well. index.js:142 offers "instead" only for the last card of the conversation, while index.js:140 tells Claude to use "instead: true" as soon as any card has a change. One edit by hand after a single change of Claude does the same in both versions (doubt/older.cjs: told true, tool has it false, -11.0 dB). So the dead card is new. The wrong level is new only when the later attempts came from another tool. How likely: Now and then. It happens every time somebody goes back to an idea of Claude after two later attempts (of any tool). Little is lost: Undo and the list "Changes" still take the idea out again. Only the card is dead. Better: The WeakRef repair works (t1.cjs tree cure: all four buttons are back). It does not cure the wrong level when the later attempts were Claude's.

For that, work out `whole` once, before `turns`, as the card whose song is on the screen: `const whole = !locked && this.log.findLast(x => x.change && !x.change.lost && x.change.after === p)?.change || null`. Then pass `corrects: Boolean(whole)`, so that Claude hears of "instead" only when the tool has it. With both repairs the bass is at -7.0 dB.

All repairs I name in these verdicts are together in a private copy (doubt/cured, made by doubt/patch.py). Ten unit test files pass there (122 tests), and so do the browser tests takes, takes-memory, chat, words whole and words sheet. takes-mix fails one timing check there, and fails the same check on the unchanged version.

### words-1: The name that the page itself gave a song ("My Trap song", "Tune, Thu, Dec 24 02:05 PM") is now missed in the hook as if it were the title, passed on to Claude as a fault, and in one song even sung in the second hook.

wrong result; `studio/src/words/whole.js:46`

**The person.** Anybody who begins with a style on the start panel or by humming, never renames the song, and lets "Write the words of the whole song" run. A good hook gets the mark 'The title "My Trap song" is not in the hook', and "Read it once more and mend it" tells Claude to repair that. In a ballad with the hip-hop form, Hook 2 sings "Tune, Thu, Dec 24 02:05 PM".

**Shown by.** /tmp/claude-0/s/704629355729/scratchpad/joints/slot.sh node takes/page-title.cjs tree   (and before); node takes/title-sung.mjs   (sung title); node takes/names.mjs   (all 16 styles)

**Seen.** tree: hook: "wrong keys door bread chair"  marks: ["The title \"My Trap song\" is not in the hook"]  asks Claude: ["[HOOK] 1: the title \"My Trap song\" is not in the hook", ...]  |  before: marks: []. title-sung.mjs: ballad-hiphop-0.json, called "Tune, Thu, Dec 24 02:05 PM" (8 syllables): it is sung in Hook 2 (8 notes). names.mjs: My Trap song: the page's rule (naming.js): no name, Words takes it for the title

**Cause.** `given` in write() has a rule of its own that only knows "new song|untitled|my song" and bare style names. The page calls songs "My <Style> song" (start.js) and "Tune, <date>" (sketch.js). That Claude was told this title is older; new today are the check in faults() (song.js:149) and onward() (song.js:38), which sings the title when a longer hook has room for it.

**Repair.** Take the page's one rule for this: `const given = nameOf(p)` from ../naming.js. It already gives '' for all of these names.

**The doubter.** Real, today. I went the way a person goes (doubt/start-words.cjs and t5.cjs): fresh browser, press on Trap or Pop, "Build", page Words, one sentence, Enter. The song is called "My Trap song" and nobody typed that. Under review the first line of the hook is marked 'The title "My Trap song" is not in the hook', and "Read it once more and mend it" sends '[HOOK] 1: the title "My Trap song" is not in the hook'. Before: no mark, and that line is not sent.

In Node I ran 336 songs (16 styles, 7 forms, 3 tunes) with three names that the page gives: the mark came in 1008 of 1008.

What is older: in both versions Claude is told 'They call it "My Trap song": that is the title.', Claude's own title is dropped, and no line is marked as the title.

What I could not show as reachable is the sung name. It happens in one song of the 336 (ballad in the hip-hop form), and only when it carries the name of a hummed song, which a ballad from the start panel does not have. "My ... song" is never sung. How likely: Very likely, the most common of the seven. Whoever begins with a style or a hum and has the words written before naming the song gets the mark whenever Claude writes a hook of its own. Better: `given = nameOf(p)` is right (t5.cjs tree cure). It also repairs the older part: Claude's title is taken, its line is marked as the title, and the button 'Call the song "Wrong keys"' appears. A real name ("Lamp") still counts.

styled() in whole.js can go: `songs.styled` exists nowhere, and the page never gives a bare style name.

The trials with a real model could not show this, because studio/test/outside.cjs calls its songs "My song", which the old rule knows. It should use the page's own names. I could not try how a real Claude deals with "that is the title".

### words-2: Names and words such as Canada, Dana, Lana, nada or hana get a hyphen nobody typed, and it cannot be removed.

wrong result; `studio/src/score.js:201`

**The person.** Somebody types "Dana drove to Canada" or "No digas nada" on the page Words. The copied lyrics, the field when the line is opened again and the screen "Sing it" all say "Da-na drove to Cana-da", "No digas na-da". Typing it again without hyphens brings them back.

**Shown by.** /tmp/claude-0/s/704629355729/scratchpad/joints/slot.sh node takes/dana.cjs tree   (and before); node takes/hyphens.mjs   (which words)

**Seen.** tree: typed "Dana drove to Canada" and "No digas nada", copied: ["Da-na drove to Cana-da","No digas na-da"] ... typed once more without hyphens, copied: "Da-na drove to Cana-da" ... on the screen "Sing it": ["Da-na drove to Cana-da","No digas na-da"]  |  before: ["Dana drove to Canada","No digas nada"]

**Cause.** `written()` was moved from the clip (scene.js) to score.js and now makes the text of every sung line. It puts a hyphen between any two neighbouring syllables that match SOUND ("da", "na", "la", "ha"), also inside an ordinary word. Before today only the pictures of the clip had this.

**Repair.** Hyphen only where the two sounds are the same ("na-na", "oh-oh", "mm-mm"): compare w and next in small letters without punctuation. The tens ("fifty-two") stay as they are.

**The doubter.** Real, today. Repeated with the claimed script and with my own (doubt/t6.cjs, typing on the page Words). "Dana drove to Canada" becomes "Da-na drove to Cana-da" and "No digas nada" becomes "No digas na-da", on the page and in the copied text. Before: both as typed. Typing it again without hyphens brings them back, because the notes hold the same syllables either way.

The rule itself is older, but only the pictures of the clip used it. Since score.js uses it, every sung line has it. How likely: In English now and then (Canada, Dana, Lana, nana). In Spanish or Portuguese often, because "nada" is an everyday word in songs. Better: The proposed rule (only equal neighbours) cures the names but breaks what people really type with hyphens. In the page "Ooh-la-la, uh-oh" becomes "Oohla-la, uhoh" and "mm-hmm" becomes "mmhmm". Of 26 such shouts, 10 come back wrong, against 1 now.

Better: write hyphens only when EVERY syllable of the word is a sound, and when all of them are la, na, da, ha or doo (which ordinary words are made of), only if two neighbours are alike. Tried (t6.cjs tree cure, hyphen-rules.mjs): Dana, Canada, nada, Lana and Hana are right, 25 of 26 shouts stay as typed, the tens stay, and the lyrics of 12 weeks read the same as now. "nana", "Dada" and "Haha" keep a hyphen under every rule, because the notes cannot tell them from "na-na".

### takes-2: A change made only of new words counts as silent even when the page had to split notes for them: "Play before, then after" is missing, and the announcement says that no instrument sounds different.

wrong result; `studio/src/takes/index.js:34`

**The person.** Somebody asks Claude for another line of words that is a little longer ("seventeen a.m." for "six a.m."). The melody has 12 changed notes and sounds different. The green bar offers no comparison, and a screen reader hears "no instrument sounds different".

**Shown by.** /tmp/claude-0/s/704629355729/scratchpad/joints/slot.sh node takes/new-words.cjs tree   (and before)

**Seen.** tree: "2 syllables more than notes: some are split"  notes: [413,415]  different: [[40,48]]  silent: true  button: false  live: ["Claude: Other words. The words stand on the page Words; no instrument sounds different."]  parts: ["Lead vocal, bars 11–12: 10 notes changed, 2 new, new words"]  |  before: button: true

**Cause.** `silent` only looks at the name of the operation (every op is 'words'). That operation splits notes when there are too many syllables; its own help says so ("Too many syllables split notes, too few hold them"). bar.js:36 hides the button because of `silent`.

**Repair.** Set `silent` only when nothing is heard differently as well: for every version `!heard(version, before).spans.length` (heard is imported already).

**The doubter.** Real, today. My own run through the chat (doubt/t2.cjs), where Claude's tool "change" gives one line of week 1 other words. With as many syllables as before, 0 notes sound different and silent is right. With one syllable more, 2 notes sound different; with two more, 4. In both cases silent is true, "Play before, then after" is missing, and the page announces "no instrument sounds different". Before: the button is there and it says "You hear it after the change". How likely: Fairly often for those who let Claude change words in the chat: one syllable more than notes is enough. Little harm: Before / After and the key B still work. Only the button is missing, and a screen reader hears something untrue. Better: The proposed repair does not work. heard() counts other words as a difference (the key in takes/diff.js:29 contains n.note.w). Of 78 changes of words that sound exactly the same, 78 have spans, so `silent` would never be set again and today's improvement would be gone. I saw that in the page (t2.cjs tree claimed: with as many syllables, silent false and the button back).

Compare the sound without the words instead. In diff.js give each entry of sounds() also `tone: `${n.track}|${unit}|${text}``, and add `export const soundsAlike = (x, y) => alike(...[x, y].map(p => sounds(p).map(n => [spot(n.t), spot(n.end), n.tone])))`. In propose() add `&& soundsAlike(m.project, v.project)` for every version. Tried (t2.cjs tree cure): all three cases are right.

### takes-3: After an older change of Claude was put back and its ideas were mixed, a sentence such as "before the strings" does nothing at all: the page stumbles without a word.

dead end; `studio/src/takes/fold.js:26`

**The person.** Claude gives two ideas, both with strings. The person takes them back, tries two other things and takes those back too, presses "Put back", chooses "Bass: Idea 2" in the table, and keeps the mix. Then they write "before the strings" to Claude and press Enter: the words stay in the field, no answer, no message, Claude is not asked.

**Shown by.** /tmp/claude-0/s/704629355729/scratchpad/joints/slot.sh node takes/mix-again.cjs tree   (and before)

**Seen.** tree: the person writes "before the strings": {"field":"before the strings","last":"Two ways to do it.","askedClaude":false,"strings":true} errors: [ "error: Cannot read properties of undefined (reading 'tracks')" ]  |  before: {"field":"","last":"Bass: 1 octave down; Strings taken out.", ... "strings":false,"open":"Before Strings"} errors: []

**Cause.** unfold() gives the songs back but leaves the hidden notes `cast`, `touched` and `marks` from the time of folding. "Your mix" adds a version that `cast` does not have, so recall.js:41 reads `cast(t)[t.last + 1].tracks` of undefined. A second folding takes the old `cast` over again.

**Repair.** In unfold() also `delete t.cast; delete t.touched; delete t.marks;`

**The doubter.** Real, today. My own run goes only through the page (doubt/t3.cjs, three questions to Claude, everything pressed or typed). After the mix, "before the strings" and "go back to before the strings" stay in the field, no answer comes, Claude is not asked, and the page has the error "Cannot read properties of undefined (reading 'tracks')". Before: "Bass: 1 octave down; Strings taken out."

The mix is necessary: the same way without it works under review, too (t3.cjs tree nomix). The cause is as described: recall.js:41 reads cast(t)[t.last + 1], and unfold() leaves the old `cast`. How likely: Hardly anybody. It takes two ideas with a new instrument, two later attempts, "Put back", a mix, Keep, and then exactly a sentence like "before the strings". Other words help ("without the strings" works). Better: The proposed repair is right and small. With `delete t.cast; delete t.touched; delete t.marks` in unfold() both sentences work again (t3.cjs tree cure).

### takes-4: A version that Claude was given as "Idea 2" turns into the song on the screen when the person keeps that idea and goes on working while Claude thinks.

small; `studio/src/takes/index.js:133`

**The person.** A change with two ideas is open and the person asks Claude about the other idea. During the wait they switch to idea 2, keep it and clear the drums by hand. Claude then reads version 1 of its list and is told that the drums of idea 2 are silent.

**Shown by.** /tmp/claude-0/s/704629355729/scratchpad/joints/slot.sh node takes/late-look.cjs tree   (and before)

**Seen.** the list Claude was given: ["1. \"Idea 2, level: Two ideas\", offered, not in the song", ...]  tree: what it reads as version 1: "Drums\nsilent there"  |  before: "Drums\n37-38: Kick x--- x--- x--- x--- / Snare --x- --x- --x- --x- / Open hat x--- ..."

**Cause.** reach() now gives `project` as a getter. For the change that was open when the list was made (`mine`), it decides only when it is read: `k === t.shown ? model.project : ...`. By then the change is closed, but `t.shown` still points at the kept idea, so it gives the current song.

**Repair.** Fix the songs of the open change when the list is made, they are in memory anyway: `const is = mine ? project() : null` and `get project() { return is ?? t.came[k + 1]; }`. Only the changes in the list are read later.

**The doubter.** Real, today. Repeated, and with my own script (doubt/t4.cjs: Claude's own two ideas, "Idea 2" and "Keep idea 2" pressed in the green bar, the blocks of the drums deleted with the Delete key). Claude reads version 1 as "Drums silent there". Before, it reads the drums that idea 2 has. Keeping is not even needed: with the change still open it is the same, silent under review and right before. How likely: Hardly anybody. Within the seconds that Claude thinks, the person has to change that very idea by hand, and Claude has to read it from its list afterwards. Better: Fix the songs of the open change when the list is made. In reach(): `const now = mine && (k === t.shown ? model.project : t.lines[k + 1].project)`, the mark from `now`, and `get project() { return now || t.came[k + 1]; }`. This is the proposal, only without the function. Tried, kept and still open: right in both.

### words-3: When Claude's answer breaks off right behind the number of a line, or leaves a numbered line without words, the bare number is laid on the tune as a lyric ("3." on eight notes).

small; `studio/src/words/song.js:124`

**The person.** Somebody has the words of a whole song written and the answer is cut off, or Claude writes "2." and nothing behind it. A verse or the last chorus then has the line "3.", held over the whole phrase, marked only as "7 syllables too few".

**Shown by.** node takes/cut-off.mjs

**Seen.** cut off behind "3.": SUNG: Chorus 3: "3." on 8 notes (cut; faults told on it: ["7 syllables too few"])  /  Claude leaves "2." of verse 1 without words: SUNG: Verse 1: "2." on 7 notes  /  of 254 places where an answer can break off in its last lines, 15 leave a bare number as a line

**Cause.** Since today the question asks for a number in front of every line. clean() and the search for the number both need a blank behind "3.", so the trimmed row "3." stays, contains a digit and counts as words. Numbers in bold ("**1.** sign here") stay in the line for the same reason.

**Repair.** In readSong(), take the ** away first and skip a row that is nothing but its number (/^\W*\d+[.)]?\W*$/). Its place then stays empty, as for a line that was left out.

**The doubter.** Real, today. Seen in the page itself (doubt/t7.cjs: Pop from the start panel, "Build", Words, one sentence, a stand-in for Claude whose answer ends early). Cut behind the number, Chorus 3 sings "8." on 7 notes, marked "6 syllables too few". With "2." left empty, verse 1 sings "2." on 7 notes. The claimed script says the same (15 of 254 places).

The version before would sing a lone "2." as well, but its question asked for lines without numbers. So the situation comes from today's numbering. What is older: an answer cut in the middle of a line leaves half a line on the tune in both versions ("glass coat", "coat train"). How likely: Rare. The service has to end the answer early, or Claude has to leave a numbered line empty. In the project's own trials with a real model none of 226 lines was off by more than one syllable. Better: The proposed repair works (0 of 254 places left, bold numbers gone). Two small things: allow at most two digits (`/^\W*\d{1,2}[.)]?\W*$/`), so that a line that is only "1999" is not lost, and take ** and __ out of the whole text once, before it is split into rows.

The older half line goes, too, when the unfinished last row of a cut answer is dropped in whole.js: `take(a.cut ? a.text.replace(/\n[^\n]*$/, '') : a.text, true)`. Tried (doubt/half-line.mjs): its place stays empty instead of singing "bridge sn", and all parts still count as done.

**Comments to look at.** studio/src/words/song.js:35: "/** the last words of a line that go onto n syllables, one word at least */" (only says what echo() does) | studio/src/words/song.js:37: "/** what a hook sings when it comes back longer, for its extra tune number k of n syllables: a chorus sung twice begins again from the top, a tail that has room for the title takes it, a short one echoes the last words */" (tells the branches of onward() one by one) | studio/src/words/song.js:131: "/** a long note on a word nobody would dwell on, or on the ending of a word whose own weight is short; '' when all is well */" (only says what heavyOn() finds and gives back) | studio/src/takes/fold.js:10: "To the rest of the page such a take looks like any other." (contradicts the code: the songs that are read again are other objects, and the chat compares by identity, see takes-1)

**What held, what was not reached.** All scripts are in takes. Neither tree was changed.

TRIED AND HELD
- Folding (fold-exact.mjs): 1,720 random changes, with recordings, groups, curves, tempo, key, moved sections, and instruments added and removed. Every song was compared field by field after reading and unfolding: 0 wrong.
- Same random person in both versions (monkeys.sh, 29 seeds, about 2,100 actions): propose, keep, take back, undo, redo, switch parts, mix ideas, put back, reload, another song and back, two directions, fold at any time. Songs, list and messages were the same.
- Recall (recall-folded.mjs): 600 sentences before and after folding, the same answers.
- Panel "Changes" on old changes (old-ones.cjs): parts, compare, take back, bring back, also after another song and after a reload. Same in both versions.
- Cost of folding: one fold takes 2 to 26 ms (below 90 ms at 6x slower), and the page does not start later. After a reload with 60 changes the page is busy for 2 s in all, never longer than 180 ms at a time. With the parts of six old changes open, each redraw takes 139 ms instead of 1; not counted as a fault.
- Words: 224 songs of the page, and no longer second hook is left without words. 24 songs with a person editing meanwhile showed only the intended differences. The new checks mark one line more in week 1 and none more in week 12.
- Clip (clip-shapes.mjs): 19 song shapes (no words, small letters, hook first or last, re-kinded, renamed). Same or better than before.
- "What works here": engine and video give the same result as before, and the words check answers the same when nothing was tried yet.
- Existing tests of my share pass. "While it plays" (takes-mix) and "with the real ear" (takes-ear) fail in both versions alike on this busy machine. "Only louder is measured" failed once under load and passed when run again.

SEEN, BUT NOT COUNTED
- film-lost.cjs tree 4: when the connection returns after about 5 s, film.js mixes two copies of its library (TypeError "audioTrack must be an InputAudioTrack") and says that the film could not be read. Before today a single dropped request gave the same message, so it is no worse. Keeping the first library that arrived would cure it.
- who-sings.mjs: a shouted "Hey!" on a lead instrument right before the hook now hides the voice's good line from the clip's first lines. Only in a song I built for it.

NOT REACHED
- Safari and Firefox, a real phone (the rule that the ear stays off there was only read), real answers of Claude, two devices over the real database, the built page (dist).
- src/doctor and src/tune have no changes in this range. In src/split and src/year only one line each changed, and I only read them.

