# The owner's first evening

The person this studio is for has never made a song in it. One tester was this person, as far as it is known from their own sentences; a second one sat beside them, saw the screen and heard what was said aloud, nothing else; a third answered as Claude; the critic wrote this down. On d39443a, built, a window of 1440 x 872 at twice the pixels, everything empty. In `owner/`: the diary with what was not said, `aloud.txt`, every press, the pictures, and `claude.md`, what Claude missed.

**It is a guess at a person, not the person.** Models are more patient and cannot hear. What only this person can say, whether it sounds good, stays open in every line below.

## The evening

"Long Way Home", week 3, slow R&B in C minor, 68 BPM, 3:21, an MP3 and a clip of 28 s with a face. 36 minutes, about 150 presses.

| minute | what | aloud | not aloud |
|---|---|---|---|
| 0 | opens it | "Looks like FL. Good. Why does it say week 2, I'm at three." | |
| 1 | My 52 songs | "Wait, these are all written already? The laundromat one's cute. But it's not mine." | feels like a guest in the own project |
| 1.5 | hums | "That's my tune. That's actually my tune." | the best moment of the beginning, 3 seconds after the last note |
| 2 | flips through styles | "My tune as drill. No. R&B, go back." | |
| 2.5 | one press, a whole song | "Whoa. The whole song? ... Pop song. I said R&B." | suspicious |
| 3 to 7 | types two hook lines, Claude writes the verses | "She knows my car." | "The verse is the best thing in the song and I didn't write it. I'd post it without mentioning that." |
| 7 to 17 | five wishes to Claude | "Yes. That's exactly what I meant." "Brake lights on... and then the band stops. Oh come on. That's so good." | stopped reading the answers after the first line |
| 17 to 27 | sings | "Agh, too early." "Oh, like karaoke. This is what Record should've been." "That's my voice on it." "Where did that singing screen go?" | nearly closed the lid |
| 27 | mix | "Okay. Now somebody mix it, please." "Who's Voice Left? Just fix it." | kept it without understanding it |
| 29 to 33 | clip | "Plus, plus, plus..." "I filmed the wrong part." "Okay that... that looks like a TikTok." | |
| 36 | closes, opens again | "It's all there. But week 3 still says Spin Cycle Sunday. I just made week 3." | "That one hurts. Won't make a scene." |

**The wishes to Claude:** seven, all kept, five of them exactly what was meant, answered after 10 to 100 s. "Yes like that, but give me the snare back in the hooks, just softer" was understood, "like that" included. This is what FL Studio with Cursor does not have.

**Post it tonight?** "The clip yes, once I've heard it on my phone." **Week 4 in here?** "Yes, by humming, not from the list."

## Ten findings, in order

1. **They made week 3, and week 3 does not know.** My 52 songs, "Spin Cycle Sunday / Start this song", next to their finished song (`owner/118.png`). The way exists, in the three dots of a card: the teacher of the round before found it late and did not understand it at first, this person not at all. It is the last picture of the evening. *Smallest cure:* a song that is begun while a week is open belongs to that week by itself; else one question after "Saved": "Is this your week 3?"
3. **Two voices, and they contradict each other.** Claude: the snare is back at half its level. The green bar, at once: "Drums are not softer than before. Turn the drums down a little where it is new?" (`owner/048.png`). The person: "So which one." After "late at night, driving alone": "Not yet what was asked for. It is not fuller than before." After the voice was put into all hooks: "No longer sung: ...". The page takes a word out of the wish ("softer") and measures it on the whole row against the version before, which had no snare (`src/audition/judge.js`). *Smallest cure:* the bar is silent whenever Claude has answered the wish, unless something can no longer be heard. What it measures goes to Claude, before Claude speaks.
4. **Everything is kept, nothing is compared.** Ten times "Keep it"; "Before", "Play before, then after" and "Undo" were never pressed; no sign that the song was heard once from beginning to end before the MP3. "Keep" means "go on". The person will not say so. *Smallest cure:* a change plays by itself, two bars before, two bars after. And before the first MP3 or clip: "Hear it once from the beginning? 3:21".
5. **Their voice is changed, and they do not know.** "That's my voice on it"; the next picture says that 11 of 14 notes were tuned, later 44 of 56 (`owner/062.png`). Then the page complains about "Voice left", "Voice right" and "Recording 1", voices it has made itself: "Nobody can hear voice left" (`owner/087.png`). For somebody who has said "I dont like any of the voices" this is the place to be careful. *Smallest cure:* say it once in their words, "I have straightened 11 notes. Leave it as you sang it?" Doubles and echoes are one row, "Your voice", and Mix Doctor does not count them.
6. **Claude changed the tune they had hummed.** They had asked for another story in the last hook. "But not a new tune. Mine." It came back "note for note", after they asked. Nothing in Claude's instructions protects a tune that is marked as theirs. *Smallest cure:* one sentence there: what the person hummed, sang or typed is only touched when they say so, and never beside something else.
7. **They asked for R&B and got "Pop song", "Hip-hop" and "Short song".** (`owner/018.png`) The names of forms sound like styles. *Smallest cure:* name them by what happens: "Hook first", "Long verses", "One minute".
9. **"Somebody mix it, please."** They got a list, a graph at 720 Hz, "helps, but does not solve all of it", and "The song has changed while it was measured" after pressing the page's own button. *Smallest cure:* one button, "Mix it", that does everything and says one sentence. The list stands behind "What I did".
10. **Small things that say "not yours".** The start says "Next: week 2". The strings they asked for still stand on blocks called "Soft voices". "Every question counts towards your Claude usage" made them ask less. *Smallest cure:* the week by the calendar; blocks take the name of the new sound; the sentence about usage once, under Help.

**Broken, apart from this:** words typed after the last line of a hook still replace each other, on d39443a as well (`others.cjs over`). They did not meet it. The next one will.

## One page: what would make the largest difference

Where it is ten times better already: from a hummed line to a song in the person's own tune, in seconds; words that fall onto the notes; a song that changes because one says so. They said it themselves: "I couldn't do those there at all." For singing, mixing and the clip they said twice as good, "with too many panels".

What is missing for the sentence is not another tool. There are thirteen beside the song and five tabs below it; the person never opened the Mixer, the Channel Rack, the Brain or Changes, and missed nothing.

**1. One partner instead of a program with a Claude in it.** *(Large.)*
Tonight five things talked: Claude, the green bar, Next, Mix Doctor and the messages. They do not know of each other; twice they said the opposite. A person who works with somebody hears one voice. So: whatever the page measures, finds or offers goes to Claude first, or is said in the same place and the same tone, one thing at a time. Claude hears its own work before it speaks: what became louder, what is buried, whether the snare is softer. It can say "Sing the verse now", and the singing screen is there; "I have mixed it", and it is mixed. The tools stay for whoever wants them, as in FL Studio, but nobody is sent there. This is the difference to FL Studio with Cursor: there are two programs, and one has to be the messenger between them.

**2. The person's voice is the centre, not one of the tools.** *(Middle.)*
No computer voice is wanted. So without theirs every one of the 52 songs is an instrumental with words on a screen. Tonight the way there took ten minutes, one lost take and a search, and hearing themselves with the band was the greatest joy of the evening, seen from outside as well. Singing belongs where Play is: at every section, always, the same screen, with the choice to hear oneself as one sang. And humming belongs there, too: they hummed the hook, and then sang two verses to tunes "by the studio" without a word about it. "Hum the verse as well?" would have made it their song and not the program's with their hook in it. By the count of the one who watched, about 22 decisions were theirs and about 30 the program's.

**3. A studio that knows them in week 20.** *(Large, and nobody would ask for it.)*
Fifty-two songs only become a year if song 20 is easier than song 3 and does not sound like it. Neither is so today. I made ten R&B songs one after the other, twice five (`alike.cjs`): other tunes, other beats, tempos from 62 to 78, and **ten times the same nine instruments, ten times in major**, the held chords in the second five 64 to 93 % the same, bar for bar, counted from the key; nearly the same form each time. The person loves slow, nostalgic music and got C minor only because they hummed it. What it has to know: they hum first, want the hook early, no voices, strings with dust, nothing busy; what was in the last songs, so that this one is different; which songs they posted. And it has to show the year: their songs on the wall, with their covers, and the 52 ready ideas one step behind, for the week when nothing comes.

**And before all three, something small that nobody here can replace:** one real evening of the real person, with ears, an hour, somebody beside them who says nothing. Everything about sound in this project rests on two comparisons they heard. If the first song they make themselves does not sound like something they would post, 1 to 3 do not matter; if it does, they will forgive the rest for a while.

## What they would never tell us

- that they keep everything without comparing, and that they did not understand the mix they kept;
- that they do not read the answers after the first line;
- that they are a little ashamed of how good Claude's verse is;
- that the 52 ready stories take something away from them, because somebody has clearly worked hard on them;
- that they ask less because each question "counts".

None of this is a complaint, so it will not come as one. It has to be seen on the screen, or be made impossible.

## The first list, tried again on d39443a

| | |
|---|---|
| settled for a person | 1, 2, 4, 6, 9, 12, 13, 14, 17, 18 |
| half | 10: tunes are named "by the studio" now, on the blocks, and it was passed over without a word |
| not tried again | 3 (but see 5 above), 5, 7, 11, 15, 16, 19, 20 |

## How far to trust this

The tester knew the sentences of the person and played them; where they are kinder or harsher than the person, nobody can say. The voice was made up and clean, the face drawn. "In this browser only" stands there because the test has no place to keep recordings; on the real page they are kept with the page, and it should be looked at once whether the sentence appears there. Claude's times (10 to 100 s, more for the words) include this machine. The filming of the wrong part was partly their own doing: they moved the slider, which stopped the clip.

---

# Second part: on 1ab7acdb, Christmas Day

Three questions of the lead, on the built page: the TikToker once more, the owner's middle of the evening once more, and what still is the same in all songs. Diaries, presses, pictures and measurements: `video2/`, `owner2/`.

## 1. "If you want your face in it, you still need CapCut": does it still hold?

**No.** The same person as in `video/`: "Your face, your voice and the words in time, all without CapCut. I would post the video as it is." First video after 13 minutes, about 30 presses on the straight way. The look is `video2/m2.png`, beside `video/043.png` of the day before.

| what bothered them then | now |
|---|---|
| words on the mouth | at first on the forehead, pulled onto the shirt, and there they stay |
| all looks grey with a film | two work, three are grey with a reason |
| bars at the edges | gone |
| no voice of their own | sung in the hook within two minutes, "best thing here" |
| one letter in the caption destroys a line | gone |

Look by look, with their film: white words, post; words on strips, post, louder; Sing it, post; Your turn, post for duets; Built up, no ("drums" stands over a mouth that sings). Without a film: the green one and Poster, post; Lights and Dots, cheap; Falling notes, no, they run through the words.

What they would still do in CapCut, "nice to have, not needed": a bigger first line, and moved; a zoom or a cut on the beat; a second shot.

**What is in the way, worst first**

1. **"Mix it" finishes and pulls the song to another place** while it plays. **Shown** (`others.cjs mix`): after 31 s bar 48 instead of 33. They were filming themselves: the take was ruined, and they learned it half a minute later. *Smallest cure:* while something plays, a finished job only says "The mix is ready. Hear it?".
2. **Claude's three lines replace the one the person has written.** **Shown** (`others.cjs first`): "POV: my own line", then the answer comes, then "one from claude" on all three clips, while the field still shows the own line. *Smallest cure:* what they typed stays; the three stand below as offers.
3. **"Puts the words where your face is not", and they lay from the hair to the eyebrows** (`video2/034.png`). "Find a free place for the words" did nothing and said nothing. It is a drawn face; a real one may be found better. *Smallest cure:* if no face is found for sure, the chest.
4. The first line, which stops people, is the smallest writing and cannot be moved. The caption cannot be edited and says "D major, 118 BPM".
5. A film pulled onto the picture of the clip: "That is no sound file."

## 2. Is it theirs now?

**Yes.** They told an invented but concrete memory: late shift, driving past an ex's place, never rang. Claude's two questions came before a word was written.

| asked | answered | became |
|---|---|---|
| What is your song about? | "Driving past my ex's place after late shift. Never rang." | the story |
| **What was said, word for word?** | "text me when you're home" | "And you'd say, "Text me when you're home." / Would you still, though?" |
| **What is one thing you can still see?** | "me turning my headlights off" | "turning my headlights off, so / you won't see it's my car", and in the last chorus "Left my headlights on this time" |

"This question hit" about the second, "not one too many" about all three. 51 seconds later everything they had said was in the song. By their own count of the lines as they stand: a third typed by them, about half Claude's out of what they told, four Claude's alone. "Sat till my coffee was cold" is nearly word for word theirs.

**Post it? "Under my name. If asked: wrote it with Claude. Not ashamed, because it is my story."** The evening before it was "I'd post it without mentioning that. It's embarrassing." This is the largest step of all in this round, and two questions made it.

What shows how thin the ice is: Claude had also invented a car that flashed its lights. "Good, but it never happened. With the flashing car I would have been ashamed." The instructions demand something new for the second verse and forbid invention in the same breath; the invention won (`owner2/claude.md`, 3). *Smallest cure:* for the second verse a third question, "And then? What did you do?", or a gap that says so: "Here something of yours is missing."

What was theirs stayed theirs: "say you instead of she" and "in the last chorus I ring" changed nothing they had not named.

**"Okay, now somebody mix it, please."** Under 30 seconds, and they understood the first sentence: "Turn My tune up a little, and turn Electric piano and Soft voices down." "Play before, then after" plays by itself and helped. Then the trust was lost again, in three steps: a red "Too loud +0.9 dB" right after the mix; "22 of 28 notes tuned to C minor, in time, 4 dB softer" for their voice, without a before and after, the one place where they wanted it most, and below it the button "My voice is still too quiet"; and after "Make the whole song ready to share" the mixer beside it: "at most by 18.3 dB ... That is a lot, the hits lose their punch" (`owner2/076.png`). "So the studio complains about the studio. Do I keep it or not?" Trust: half.

**What hurt, worst first**

1. **My 52 songs: "No song yet... stands here as soon as something of yours is in it."** With their humming, their words and their voice in it (`owner2/081.png`). **Shown** (`others.cjs wall`): it is so for every hummed song, because its id is two letters shorter than the wall expects (reported at once, with the cause). "That hurts most tonight." Then, put there by hand, the cover: "Pretty! I want to show it."
2. The mixer that contradicts the finish, see above. And is it right? 18 dB at the limiter is much. Somebody with ears has to hear this one.
3. The voice, changed without a before and after.
4. "No longer sung: "Two streets away I parked..."", beside the very change that had put it in (`owner2/039.png`). It was still there. The sentence frightened them the evening before, too.
5. "Next: Hear your own humming in Chorus 1?" stood there all evening and never changed.

**Not said aloud:** "Make a link I can send to her", one of the ready answers under Claude's: "I laughed, then felt watched." And: "I'm a little afraid I only answer questions now." The questions are right; there must not be more of them.

## 3. What is still the same in all songs

26 songs by "New song", style, Build: ten of R&B, and each of the 16 styles once (`alike.cjs`; the lists are in `owner2/alike-*.txt`). Read from the notes, not heard.

**What has changed since yesterday:** R&B has several bands now (yesterday ten times the same nine instruments; today none stands in more than six of ten, apart from drums and noises) and four of ten are in minor (yesterday none). Drums, tunes and chords hardly share a bar: in the middle 0 to 5 % between two songs.

**What a listener will notice after the tenth song, strongest first**

1. **The highest note comes in the seventh bar of the hook:** 18 of 26 songs, and 18 of 26 again when I made them all once more; one single time in the first three bars. Many hooks that people remember begin with their highest or strangest note. *(Taste, the last sentence.)*
2. **Every hook begins on the one:** on the first beat in 22 of 26 songs, 19 in the second run, nearly all others half a beat later. In none of the 26 does the tune begin before the bar line, although a pickup is what draws one in. *(Taste, the last half sentence.)*
3. **The same way into the last hook:** a riser and a reversed cymbal before the end of the bridge in 9 of 10 R&B songs and in 11 of 16 styles; a crash on the chorus in 9 of 10 and 10 of 16; the same falling noise on the verse in 8 of 10 and 13 of 16. The row "Transitions" is note for note the same between two songs, in the middle to 80 to 88 %. It is the signature of the program, and the cheapest to remove.
4. **The same story of the form:** verses, hook, a bridge of 8 or 9 bars, last hook: 25 of 26. The names and the order at the beginning differ, the last third does not. No song ends on its verse, none leaves the bridge out except one, none has a hook only twice as long as the time before.
5. **The same roles:** drums, one bass, one tune, chords, a pad or keys, and "Second tune" that answers, in 16 of 16 styles. No song without drums, none with two voices that talk to each other from the first bar, none that is only a guitar and a tune, though a slow nostalgic song would want just that once in a while.
6. **The tunes have one size:** about an octave (from 9 to 17 semitones, 19 of 26 between 12 and 14), three to four notes in a bar, a rest of one or one and a half beats. The rhythm goes A B A B or A B A D in most of them.
7. **Bass lines** are the part that repeats most between two R&B songs: 30 % of the bars in the middle, 61 % at most, counted from the key.
8. **It looks the same:** every song has the rows "Drums" and "Transitions", all 16 styles have "Second tune", and the sections are yellow and grey in the same rhythm. After twenty songs the timeline is the thing one has seen.

*Smallest cures:* 3 at once: half of the songs without any noise at the seams, the others with one of six ways. 1 and 2 in the tune writer: where the highest note stands, and a beginning before the bar, are thrown like dice, and never the same as in the last three songs. 4 and 5: three forms and three bands that break the rule: two hooks and an end, no bridge; a song without drums until the last hook; one instrument and a tune.

**What this does not say:** whether the tunes are good, and whether anybody hears 7. The hummed songs, and this person hums, have a tune of their own: for them 1, 2 and 6 fall away, 3, 4 and 5 stay.

## How far to trust the second part

The same models as before, without ears; the owner knew the first evening only from two sentences in the task. The beginning of the song (humming, R&B, the form, the two lines) I played myself with the page's own buttons, only the title was set by script. The memory was invented by the tester and is better told than most people would tell it: with "idk, she left" as an answer it has not been tried. The nine minutes the TikToker waited for Claude were a delay of my relay, not of the page. The "at most 18.3 dB" is the page's own number.

---

# Third part: the same table again, and what the eye sees

On 2b1d291f, built, after the Ghostwriter's whole songs and the Arranger's gestures. Made the same way with `alike.cjs`: ten of R&B, each of the 16 styles once, and this time six of lo-fi and six of ballad beside them. Read from the notes, not heard. Lists and pictures: `seen/`.

## The table, old beside new

| in how many of 26 (R&B 10, styles 16) | Christmas Day, 1ab7acdb | now, 2b1d291f |
|---|---|---|
| riser and reversed cymbal into the last hook | 20 | **0** |
| falling noise on the verse | 21 | **0** |
| a row "Transitions" | 26 | **4** |
| a bridge or break before the last hook | 25 | **11** |
| in a minor key | 14 | 14 |
| bass, the same bars in two R&B songs, middle | 30 % | 23 % |
| highest note of the hook in bar 7 | 18 | **17** |
| the hook begins on the one | 22 (19 in a second run) | 23 |
| the tune begins before the bar line | 0 | **0** |
| "Second tune", in the 16 styles | 16 | 16 |
| drums among the rows | 26 | 26 |
| **the last section is called "Outro"** | 15 | **26** |

| | lo-fi, 6 | ballad, 6 |
|---|---|---|
| highest note of the hook in bar 7 | 1 (four times in bar 5) | 3 |
| the hook begins on the one | 1 | 2 |
| noises at the seams | none | in 3 songs one or two |
| bridge or break | 1 | 4 |
| last section "Outro" | 6 | 6 |
| the tune begins before the bar line | 0 | 0 |

The noises, the cheapest signature, are gone. The bridge is no longer a law. One new habit has come in: every single one of the 38 songs ends in an "Outro", of 2, 4 or 8 bars. And three things about the tune have not moved at all: the highest note late, the beginning on the one, never a note before the bar. Lo-fi shows that it can be otherwise.

**In three sentences.** Whoever gets ten R&B songs in a row would, by these numbers, no longer say "the same song again", but also not yet "a year of songs": it is one maker with five bands. What gives the maker away first is no longer the noise at the seam but the hook itself: it starts square on the one, goes up in pairs of bars and reaches its top just before the end, in two songs out of three; after that the end, which always is one. Ten lo-fi songs in a row would come nearer to a year than ten of R&B, because more of them were written whole and their hooks begin beside the beat.

## The same songs as the eye sees them

Ten R&B songs, one a week: `seen/ten-rnb.png`. Ten styles, trap to pop punk: `seen/ten-styles.png`. The wall after ten weeks: `seen/wall.png`. Made with `seen.cjs`.

**In the timeline they are one song.** From ten styles, side by side, I cannot tell trap from house without reading. Why, in numbers:

| | of 20 songs |
|---|---|
| first row: drums, red | 20 |
| second row: bass, green | 18 |
| third row: the tune, yellow | 18 |
| fourth row: chords, violet | 18 |
| every hook yellow, everything else grey | 20 |
| a block called "Beat" | 19 |
| blocks that repeat the name of their row ("Melody, verse", "Melody, build") | in all |

The colours follow the role, not the song. That is a help inside one song, and the reason why all of them are one picture. The third R&B song shows how little it takes: its drums play only in the last hook, and one finds it at once among the ten, by the hole at the top left. But the row "Drums" still stands first there, empty over 39 bars.

**On the wall they are ten songs already.** The cover does it: a colour and the line of the tune. Song 7 and song 3 differ at a glance. Two things pull it back: the colour goes with the band, so songs with the same band share it (7 and 9 blue, 5 and 8 green); and the names, "My R&B song", "My R&B song 2" to "My R&B song 10". The eye finds the picture, the mouth has no word for it.

**What it would need, cheapest first**

1. **The cover comes along into the song.** Small beside the name at the top, and in the song menu, where there are only words today. It exists, nothing has to be drawn anew.
2. **The hook wears the colour of the cover** instead of the same yellow in every song: the strip of sections, the line "Whole song", perhaps the button of the week. One colour per song, the colours of the roles stay, as one knows them from FL Studio. This alone would tell song 7 from song 3 in the timeline.
3. **Rows in the order in which they come in**, the person's own tune first. Song 3 would begin with organ and voice, and the drums would stand below, where they belong there. Today every song begins with a red row, also one without drums.
4. **Blocks without the name of their row.** "Melody, verse" beside "Melody", under "Verse 1", says the same thing three times. Without words the notes become visible, and those are different in every song.
5. **A name that is not a number.** As soon as there are words: the first line of the hook, as the clip does it already. Before that the key and the mood would do better than a number: "Slow one in A minor". A number is what one gives to things that are alike.

1 and 2 together are small and would change most. 3 needs care: whoever knows where the drums stand looks for them there.

**How far to trust this.** "One maker with five bands" is a reading of counts; nobody has listened to ten songs in a row, and somebody should, with a pen. The pictures are real. These are songs that nobody has touched: with an own tune, own words and Claude's changes they drift apart, in the ear more than on the screen.
