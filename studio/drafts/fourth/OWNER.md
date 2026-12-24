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
2. **The best screen of the studio hides.** "Yours?" stands beside the words until the first take and is gone after it (`src/words/sheet.js`: only while there is no recorded voice). The three dots in Words have no "Sing it", those on the bar of the timeline do. "Record", also when Claude offers it as a button, opens another, worse screen (`owner/070.png`). *Smallest cure:* "Sing it" on every section in Words, always. Record and Claude's button open the same screen as soon as the place has words or a tune.
3. **Two voices, and they contradict each other.** Claude: the snare is back at half its level. The green bar, at once: "Drums are not softer than before. Turn the drums down a little where it is new?" (`owner/048.png`). The person: "So which one." After "late at night, driving alone": "Not yet what was asked for. It is not fuller than before." After the voice was put into all hooks: "No longer sung: ...". The page takes a word out of the wish ("softer") and measures it on the whole row against the version before, which had no snare (`src/audition/judge.js`). *Smallest cure:* the bar is silent whenever Claude has answered the wish, unless something can no longer be heard. What it measures goes to Claude, before Claude speaks.
4. **Everything is kept, nothing is compared.** Ten times "Keep it"; "Before", "Play before, then after" and "Undo" were never pressed; no sign that the song was heard once from beginning to end before the MP3. "Keep" means "go on". The person will not say so. *Smallest cure:* a change plays by itself, two bars before, two bars after. And before the first MP3 or clip: "Hear it once from the beginning? 3:21".
5. **Their voice is changed, and they do not know.** "That's my voice on it"; the next picture says that 11 of 14 notes were tuned, later 44 of 56 (`owner/062.png`). Then the page complains about "Voice left", "Voice right" and "Recording 1", voices it has made itself: "Nobody can hear voice left" (`owner/087.png`). For somebody who has said "I dont like any of the voices" this is the place to be careful. *Smallest cure:* say it once in their words, "I have straightened 11 notes. Leave it as you sang it?" Doubles and echoes are one row, "Your voice", and Mix Doctor does not count them.
6. **Claude changed the tune they had hummed.** They had asked for another story in the last hook. "But not a new tune. Mine." It came back "note for note", after they asked. Nothing in Claude's instructions protects a tune that is marked as theirs. *Smallest cure:* one sentence there: what the person hummed, sang or typed is only touched when they say so, and never beside something else.
7. **They asked for R&B and got "Pop song", "Hip-hop" and "Short song".** (`owner/018.png`) The names of forms sound like styles. *Smallest cure:* name them by what happens: "Hook first", "Long verses", "One minute".
8. **The clip's place.** The bar cannot be typed; Enter opened a line of the words instead; 29 presses on plus. Then they filmed while the song played, not the clip, and the page said "Found: the clip begins 1.5 s into the film" (`owner/104.png`), though it was the wrong part. The words lie on the mouth (known, with Clip). *Smallest cure:* press a section on the timeline and the clip is there. "Found" only when it is sure, else "I hear another part of the song in this film".
9. **"Somebody mix it, please."** They got a list, a graph at 720 Hz, "helps, but does not solve all of it", and "The song has changed while it was measured" after pressing the page's own button. *Smallest cure:* one button, "Mix it", that does everything and says one sentence. The list stands behind "What I did".
10. **Small things that say "not yours".** The start says "Next: week 2". The strings they asked for still stand on blocks called "Soft voices". "In this browser only" under their recordings, in a program. "Every question counts towards your Claude usage" made them ask less. *Smallest cure:* the week by the calendar; blocks take the name of the new sound; "On this Mac"; the sentence about usage once, under Help.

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
| half | 8: after Build the muted, empty row "As I sang it" still stands there; it stood in the owner's song, too. 10: tunes are named "by the studio" now, on the blocks, and it was passed over without a word |
| not tried again | 3 (but see 5 above), 5, 7, 11, 15, 16, 19, 20 |

## How far to trust this

The tester knew the sentences of the person and played them; where they are kinder or harsher than the person, nobody can say. The voice was made up and clean, the face drawn. "In this browser only" stands there because the test has no place to keep recordings; on the real page they are kept with the page, and it should be looked at once whether the sentence appears there. Claude's times (10 to 100 s, more for the words) include this machine. The filming of the wrong part was partly their own doing: they moved the slider, which stopped the clip.
