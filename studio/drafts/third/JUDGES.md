# What the judges made of the findings

They read `FINDINGS.md`, checked the claims that mattered to them in the page, and put the orders in their own sequence. Their scripts are in `judge-person` and `judge-builder`. What the sessions were given is in part 9 of `studio/PLAN.md`; where a judge corrects a finding, the judge is right.

Decided since by the person's own ear (24 December): the hooks as the page makes them today and with all of the engineer's changes "all sound like a real record", so work on the sound ends with what is certain and small. And "I dont like any of the voices": no computer voice goes into the page.

## person

### 1. Every beat arrives as a record: wide, in a room, with a hook that lands and a bass that survives a phone

now, weight 10; from: record: Everybody stands in the middle of a dry room; record: The hook does not land; record: The finish loses 2.5 dB because its limiter comes too early; record: Parts that play seldom jump out; record: On a phone the bass is gone; clip: On a phone the bass is gone; for: mixdoctor

**Why.** They judge by ear, and the first judgement falls seconds after the first press. I rendered six beats exactly as the start page makes them. The sides carry 0.0 % of the sound in pop punk, 0.2 % in R&B, 1.3 % in trap and 5.0 % at most (judge-person/20-first-sound.cjs). On headphones that is one point in the middle. In the trap song that one Tab builds from it, all eight instruments have balance 0, send 0, no curve and no side chain (judge-person/03-mix.mjs).

After that, the hook hardly rises over the bars before it, the finish gives away 2.5 dB, and on a phone the bass is gone in 10 of 16 songs. Nobody is proud of a song that sounds like a MIDI file, so this comes before every new function.

It is one session because width, levels, lift and limiter change each other's numbers.

**What the person would say.** I pressed Pop and it already sounded like something out of a playlist, on my phone too.

**Build.** Three steps, each handed over by itself.
1. The 16 styles get their desk (SPACE, DESK, GAIN in studio/src/rack/styles.js): places and width by role, the shared room, levels by the loud moment instead of the average, overtones in the basses. It is there at the first press, not only after the finish. What Next and the Arranger add takes the same places.
2. The Arranger writes the ride of the faders with the curves that exist: the verse steps back, the filter opens through the build, the hook is wide and full. The limiter of the finish goes to the very end, and the finish may not flatten the step into the hook.
3. One small button beside the volume: hear it as on a phone. It never changes a file.

The recipe was tried and is there as functions (room, wide, ride, phone, levels in record/js/improve.mjs). So are the meters (final.py, order.py and jump.py in record/an/). I put its places, room and overtones on the same six first beats: sides 7.6 to 13.5 %, at most 0.8 LU lost on one speaker (judge-person/22-recipe.cjs).

Leave out: the picture of a stage, a handle for the hook, other loudspeakers, new recordings of instruments, human feel, a colour for each style.

**There when.** - All 48 beats as they arrive at the first press: sides 8 to 20 % in at least 40, nowhere under 6 (today 0.0 to 5.0 in the six I measured). Below 120 Hz the sides lie at least 20 dB under the middle. On one speaker at most 1 dB is lost.
- Songs made with New song, Next and Finish the sound, all 16: the same numbers in the hook (today 2.7 to 8.8 %).
- Hook over verse at least 3 LU in 10 of the 13 styles that have both, nowhere under 2.5 (today 1.4 to 3.0). A hook that starts in full is at least 2 LU above the two bars before it.
- Through the phone filter (one speaker, 300 Hz to 10 kHz) the bass is at most 15 LU under the rest (today 22 to 28 in 10 of 16). Its level below 150 Hz moves by less than 0.5 dB.
- At the same damage by the limiter, hooks are at least 1.5 dB louder on average, true peak at most -1 dB.
- Weeks 1 and 12 and every song without a finish: sample for sample as before. A file made while the phone button is on is identical.
- Mix Doctor finds nothing new in the 48 beats.

**Risk.** - Nobody here can hear. Before anyone builds, let the person compare the five pairs in record/listen/ (A as today, B with all changes, equally loud).
- The single trials do not add up in the finished songs (see 'wrong'). Settle the limiter before fine-tuning the desks.
- The mixer's session is working on groups in the same session.js.
- Order 3 exchanges sounds in the same styles: it takes places and levels from here.

### 2. Make a clip of it: the hook as a finished video with the words in time

now, weight 10; from: clip: The hook as a finished video to post; clip: One hook, three clips: sing it, built up, your turn; clip: Only this part as a sound file, and it closes; clip: What do I write, and what is the cover (only the first line on the picture); phone: Sending a song to a friend ends at "is saved"; for: new: clip

**Why.** A hook somebody posts is their own measure, and the page ends one step before it. Every file that Export makes is the whole song. 'tiktok', 'video', 'clip' and 'post' in Find anything lead to a search for sounds (judge-person/02-doors.cjs).

I looked at the proofs. The words on the beat in week 1, and the clip that says drums, + bass, + guitars, are things I would post.

Only the song knows which syllable sits on which note, so here there is nothing to type and nothing to time. A clip is also what a friend sees without owning the program.

**What the person would say.** Two clicks, and the hook was a video with the words in time. I posted it the same evening.

**Build.** A new tool, begun from the working proof (scene.mjs, paint.mjs, worker.mjs, make.mjs and kinds.mjs in clip/js/).

'Make a clip of it' stands in the menu of a section, under Export, as the last step of Next, and behind tiktok, reel, video and share in Find anything. One press, and a picture in phone format plays beside the timeline. Stretch (whole bars, 15 to 30 s, title first), look and the line on top are chosen already and can be pulled or typed over.

Two kinds first: 'Sing it' and 'Built up'. A hook without words opens with 'Built up', because dots alone are weak (clip/sheets/s7.png). One more press saves the video. The same panel saves only the sound of this stretch, as MP3 or WAV that closes when it repeats.

Leave out: own film, 'Your turn', sending it to the phone, cover, post text, tags, more looks.

**There when.** - Weeks 1 and 12 and the 16 styles: at most 3 clicks from the open song to a saved file. A moving picture with sound stands within 1 s of the first press.
- ffprobe: h264, 1080x1920, 30 frames, AAC, 15 to 30 s, whole bars within one frame, at most 32 MB, decodes without an error.
- Every word lights within 33 ms of its note in the file's own sound. Letters at least 110 px, all inside x 60 to 940 and y 130 to 1560.
- Loudness -14 LUFS within 1, true peak at most -1 dB. In 'Built up' each step adds exactly one instrument above -50 dB, and it is the one named on the picture.
- 24 s of clip cost at most 60 s of processor time without a graphics card (59 in the proof), while the song can still be played and edited.
- The song is unchanged. It works at 390x780 with touch. A browser without an encoder says so and names one that has it.
- The sound alone: length exact to 1 ms, and the jump at the seam is below the 99.9th percentile of the steps inside.

**Risk.** - Nobody could try Safari, iPhone, Android or what TikTok does to the picture. Ask the person to post a finished proof privately first (clip/out/week01-sing.mp4).
- If an encoder refuses 1080x1920, fall back to 720x1280.
- The two libraries, about 350 KB, load only on use.
- The last step of Next is in ghost/line.js, which order 3 touches too: one line, agreed on.

### 3. No two songs alike: a new hook with every press, and five to choose from

now, weight 9; from: coder: Ask for five hooks, get two; judge-person: two songs of one style are nearly the same song (none of the five saw it); record: General MIDI instruments and drums with one single hit (only the choice of sounds); for: ghostwriter

**Why.** The hook decides whether anybody posts, and after a few evenings this person knows every hook the page has. Each style holds three tunes, one drum pattern, one key and one tempo: 48 beginnings in all (judge-person/09-turns.mjs).

I made eight trap songs by clicks and got two tunes and one beat, always 142 BPM in F minor (judge-person/08-variety.cjs). Two built songs of one style share 47 to 67 % of all bars and 90 to 100 % of the drum bars. With the same tune they are the same song (judge-person/16-same-song.mjs). The start page gives everybody tune 1, so the friend they tell presses Trap and gets their song.

The way out is in the page and has no door. Its own tune writer (tune() in studio/src/ghost/compose.js) made 60 tunes over one trap beat at 0.13 s each. 49 had no clash, and 13 of those were clearly different from each other (judge-person/13-tunes.mjs).

**What the person would say.** I pressed Trap ten times and got ten different songs, and the fourth hook was the one.

**Build.** 1. 'Five hooks' in the menu of every hook, in Next, and for the words 'give me five hooks'. Five tunes over the chords that are there, each from another idea: one note and a twist, a leap on the title, call and answer, triplets, off the beat. They stand in the bar at once, without Claude. Keys 1 to 5 switch in time, 'More like 3' goes on from there, Keep puts the tune into every hook.
2. The same writer stands behind 'Another tune', New song and the start page. Every press gives another tune, another row of chords, another beat (studio/src/rack/groove.js), and a key and tempo within the style's range, never one this person already has. Trap, drill and house answer with sounds that belong there instead of clarinet and celesta.
3. 'Ask Claude for five': five small questions, and each tune lands in the bar when it is written.

The 48 written tunes stay as the first ones. Leave out: joining halves of two hooks, marks for catchiness, new styles, new forms.

**There when.** - Twelve times New song, Trap, Make the song, Tab: twelve different tunes, at least 4 drum patterns, 3 keys and 3 tempos. Any two of the songs share at most 30 % of all bars and 50 % of the drum bars (today 50 to 100 % and 90 to 100 %, counted by 16-same-song.mjs). The same for pop and house.
- Five hooks stand in the bar within 1 s of the press, the first can be heard within 0.3 s, and Claude is not asked. Any two share less than 40 % of their notes and 70 % of their rhythm. The Brain's checks find nothing new. Each stays within 14 semitones.
- Switching with 1 to 5 leaves no gap (measured as in studio/test/tools/takes-turns.cjs). After Keep every hook has the tune, in one step of Undo.
- With the stand-in at 10 s a question, the first of Claude's five can be heard after 11 s. All five questions together are smaller than one question of today.
- Two blind readers (studio/test/tools/seeds-sheets.mjs) rate the new tunes on average no lower than the 48. What they recognise as an existing song goes.

**Risk.** - A written tune is correct, not necessarily catchy, and nobody here can tell. So the readers decide, and the person gets five hooks over one beat to choose from with the first handover.
- New second verses and endings are being built in the same material: take them from there.
- A sound that is exchanged has to keep the levels of order 1.

### 4. Claude and Find anything know every button, also by FL's words

now, weight 9; from: coder: Claude sits in the studio but does not know it; maker: FL's keys do damage here, and FL's words lead nowhere (the words); coder: One long silent wait, one wish at a time, and work that is thrown away (only: heard as soon as it is ready); for: chat

**Why.** 'Claude but integrated with FL Studio' is their own first description of this program. Today Claude is told nothing about the tools. Of the coder's 40 everyday sentences 15 ask for something that has a button and end nowhere.

Find anything fails the same way. Of 30 words I typed, 21 lead only to a search for sounds, among them sidechain, swing, reverse and humanize, although swing, reverse and side chain are there.

In a trap song '808 louder' and 'kick louder' go to Claude for about 9,000 tokens each, while 'bass louder' is done at once (judge-person/14-plain.mjs). Tempo, EQ, balance, compressor and side chain accept 'Hook 2', change the whole song and report done (judge-person/17-ops.mjs). And a change that is ready waits for Claude's closing sentence, about 11 s in the coder's trial.

**What the person would say.** I say it the way I would say it to a friend, and it is done, or it shows me the button.

**Build.** One list of everything the studio can do: the 291 entries behind Find anything, the best one-press job of every tool (Make it sit in the song, Finish the sound, Three other takes, Hum it, Groove like), FL's words beside ours, and the names of single drums and of the song's own instruments. Three readers use it.
1. Find anything and the chat field: a sentence that names an entry is done at once, without Claude.
2. Claude gets two new abilities, press and show. What changes the song arrives as a change to keep or take back. What only the person can do, such as allowing the microphone or choosing a file, comes as a button in the answer that opens the place and lights it up.
3. Claude is told what the Brain and Mix Doctor already know: the song they love, the findings, the sung notes of a recording.

With it: a change is heard as soon as the work on it is done, and a setting that cannot be limited to some bars says so.

Leave out: several wishes at once, plans with steps, things to press inside answers, @, mixing two ideas by words.

**There when.** - 100 sentences, the 40 in coder/phrases.cjs and 60 by somebody who has not seen the list: 90 end in the right state of the page (tool open, part repeating, instrument renamed, file offered). 50 of them need no question and take under 0.3 s.
- The 45 FL words in maker/g5.cjs: 42 are right at the first place (today 18).
- '808 louder in the hook', 'kick louder in hook 2', 'mute the hats in verse 1': at once, only in those bars, only that drum.
- 'My vocals sound off, fix it' with the artificial singer: the voice ends 0 to +6 dB against the others, its notes within 15 cents of the key (today it sinks from +1.6 to -14.1 dB).
- Every operation that is given a field it does not use refuses in words.
- With the stand-in at 9 s a round, the change sounds within 0.5 s of the call that finishes it.

**Risk.** - Claude presses the wrong thing: entries that delete, restore or send are only shown, never pressed. Everything else can be undone.
- The list adds some 2,000 tokens to each question, so it goes in short and grouped. What the page answers itself pays for it.
- Order 5 owns the operation for words.

### 5. Words that lie on the notes

now, weight 8; from: clip: My own hook has no words, and there is nowhere to write them; coder: The words of a song have no home; phone: My line of text has nowhere to go; for: new: words

**Why.** Three of the five hit the same wall, and it stands between a beat and a song. I tried it. The menu of a sung note has 24 entries, none for its word. A double click on the note that carries 'day' deletes it: 5 notes became 4 (judge-person/05-word-click.cjs). 'lyrics', 'words' and 'text' find nothing.

None of the 16 styles has a word in its hook, so without this the clip of order 2 has nothing to sing for any song of their own.

FL Studio has the notes, Cursor has the text. Here they are one thing.

**What the person would say.** I typed the line under the tune, and it sat on the notes.

**Build.** A panel 'Words' beside Notes: the song as text, section by section, one line for each sung line, with the rhythm of the tune as marks above it (da da DUM).
- Type, and the syllables lie on the notes. One too many splits a note, one too few holds the last one, nothing is refused. A hyphen typed by hand wins.
- Click a line to hear it. The word that sounds is lit.
- The first line typed into a hook without words goes onto its tune.
- In Notes a double click on a word changes the word, never the note.
- Words go along with their section, into MIDI, into the clip and into the question to Claude. What Claude writes may have line breaks and strokes.
- One button asks Claude for three ways to go on that fit count and stress.

Leave out: the singing screen, rhyme colours, tunes for a line without notes, dictation, captions.

**There when.** - Weeks 1 and 12: the text of the panel equals lyrics.md line by line, apart from punctuation.
- New songs in pop, trap and R&B: a typed line is on its notes in 0.1 s, in one step of Undo, with the keyboard alone and at 390x780 with touch.
- 100 lines typed over sung ones with up to 4 syllables more or fewer: every syllable has a note, the bars keep their length, the first and the highest note stay, none is refused.
- 97 of 100 words are split right, tested on the 803 words that are hyphenated in the songs' song.rb (a ten-line counter reaches 93.4 %: phone/49-syllables.mjs).
- The lit word is the one whose note sounds, within 50 ms.
- A double click on a sung note leaves the number of notes as it was.
- Section copied, moved, page loaded again: every word is where it belongs, in all hooks that play the loop.

**Risk.** - One loop plays in several sections. That is right for hooks and wrong for a second verse with words of its own. A verse that gets other words becomes a loop of its own by itself, and the panel says so.
- Syllables are split for English first; other languages by hyphen.

### 6. What Claude makes arrives finished

now, weight 9; from: coder: Nobody hears Claude's work before the person does; for: takediff

**Why.** The first wishes to Claude are big ones: 'this is boring', 'make it hit'. In the coder's trial the festival hook lost half its low end and buried the tune. Mix Doctor, one panel further, would have said so: 0 findings before, 3 after.

I repeated the second trial. The ready settings make an instrument 7.4 to 9.9 dB quieter when Claude sets them, and stay within 1 dB when the Mixer's own menu sets the same ones (coder/named2.cjs).

In Cursor the person finds the mistakes by reading. Here the page can find them before the person hears them. That decides whether they trust Claude with a song they like.

**What the person would say.** I asked for huge, and it got huge without burying my tune.

**Build.** Behind the one call through which every tool hands over a change (app.takes.propose), so that it serves all tools and leaves the chat's files alone.

The change opens and plays at once. Unheard, the page renders the touched bars with every instrument apart and puts right what is new:
- ready settings fitted as the Mixer does it (fitted() in studio/src/mixer/names.js)
- a new instrument at the level its part needs (studio/src/tune/seat.js does this for a voice)
- Mix Doctor's findings before and after compared, and the new ones mended with its own proven fixes

Each repair is a piece of the same change, with a switch. The bar says it in one line with one measured sentence: 'Checked: bass is back, tune in front. The hook is now 5 dB above the verse.'

Leave out: sending it back to Claude, judging taste, changes made by hand.

**There when.** - 20 wishes by the stand-in (scenes in coder/scenes/, festB.js among them) on songs of five styles: Mix Doctor finds no more after than before (festB today 0, then 3).
- Ready settings move the level by at most 1 dB. A line doubled with each of the 17 sounds of coder/levels.cjs lies 3 to 10 dB under the tune (today from 5 dB above to 15 under).
- The share below 250 Hz falls by at most 5 points unless the words ask for it.
- Heard at once. Put right within 10 s for 8 bars on an idle machine, while the song plays, without a gap and without a question to Claude.
- What was asked for stays: 'drums quieter' and 'less bass' are as far down after the check as before it.
- With every repair switched off the song is exactly Claude's version.

**Risk.** - It could take away what was asked for. So it mends only what is new and not named in the wish.
- It computes while the song plays: it has to stop when the machine is slow.
- Firefox cannot render the instruments apart; there it says so.

### 7. Drop a loop and it fits, or the song follows the loop

now, weight 9; from: maker: A loop that is dropped in does not fit: wrong tempo, wrong key, and no tool hears its chords; for: sounds

**Why.** Somebody from FL drags a loop in within the first hour. I did, with a file called 'chords Am 100bpm' (judge-person/06-loop.cjs).
- In the trap song it lay there 22.7 beats long, in A minor over a beat in F minor. No entry in its menu fits it to the song.
- In an empty song 120 BPM and C minor stayed. Next offered 'Chords over the beat' for a loop that is nothing but chords. Of the piano notes it wrote 42 of 84 lie in the loop's key, of the bass notes 14 of 44.

That is the moment to close the page. Yet the page knows better: its own functions got the tempo of ten loops right, and Next only needs to be told.

**What the person would say.** I dropped my loop in, and everything else played along with it.

**Build.** 1. The empty song, which needs no new sound work and covers most beginnings. The song takes tempo and key from the loop: its file name first, then what is heard. The loop stays as it is. Its chords stand in the Brain, and Next writes beat, bass and answer to them.
2. The song that already has music. The block becomes as long as its bars, in the song's tempo and key. A tag on it says '100 to 142, A minor to F minor' and offers half, double, as it is, and 'the song follows'. The stretch was tried in maker/pv.mjs: dirt 22 to 28 dB under the notes, 1 to 2 s for 9.6 s of sound.

'Start from a loop' stands on the start page and in Find anything.

Leave out: hits on pads, MIDI files, slicing, a new stretch for voices.

**There when.** - 'chords Am 100bpm.wav' dropped once into the trap song, nothing typed. Within 3 s the block is 16 beats long, within 0.01 (today 22.72). Its strong partials lie within 15 cents of the chords moved to F minor. Everything else is at least 17 dB under them (today 7 to 13, by the one way there is). Hits lie within 10 ms of the beat.
- Tempo from 142 to 120 afterwards: the same limits, and the pitch moves by less than 5 cents.
- Dropped into an empty song: 100 BPM, A minor, samples unchanged. Then Tab three times: at least 90 % of the new notes lie in the loop's key (today 56 of 128), and no chords are offered over a chord loop.
- Ten loops (maker/snd/): the tempo is right, or right by half or double, in all. Where no key is clear nothing is shifted, and the tag says so.
- One step of Undo.

**Risk.** - Nobody has tried real sample packs. A wrong shift is worse than none, so it shifts only when it is sure.
- The files of Recording that take a dropped file are under repair now: this order changes only that one place and comes after the repair.

### 8. Hum it, then hear your tune in sixteen styles

now, weight 9; from: phone: Hum first: the tune in my head has no door, and comes back as another tune; phone: My own tune in sixteen styles, by swiping; phone: A new tune for the second verse lands on top of the old one; for: new: sketch

**Why.** 'You play a rough melody' and 'hum one' are how their own brief begins, and this is what a friend would want to try. Today the doors lead astray.
- 'Sing or play into it' and 'Play on keys' on the start page put me into 'Day One (Again)', a finished song (judge-person/07-hum-door.cjs).
- A new empty song offers only 'Beatbox it' (judge-person/10-hands.cjs).
- A tune hummed in its own key is bent into the song's: 340 of 1,632 tunes came out as hummed when I ran phone/09-key-bend.mjs again.

The second half is nearly there. The page's own code dressed one tune in all 16 styles in under 3 s, and nothing rubs (phone/45-feed.mjs). In FL Studio that would be sixteen projects.

**What the person would say.** I hummed it once and then flicked through sixteen versions of my own song.

**Build.** 1. 'Hum it' is the first button on the start page and in New song. One press listens at once, without song, count-in or tempo. The second press keeps it as a song of its own, in the tempo and key it was hummed in. The key is named and never moves a note; one switch corrects half or double time. When the permission loads the page again, the same sheet stands open.
2. Then, and for every song with a tune ('Another style'): each press of an arrow key, or each swipe, plays the tune in the next style from the same beat, without a gap. Enter or two taps keep it, and Next goes on with 'Make it a song'.
3. Hummed into a song that exists, the tune moves as a whole into its key and comes as a change: before, mine, both.

Leave out: a list of sketches, tapping on the glass, telling a beat from a tune by itself, other chords by swiping sideways.

**There when.** - First visit at 1366x768 and 390x780: one press to listening, one to keep. Week 1 stays untouched.
- The 48 tunes in random keys by the made-up singer (phone/23-free-hum.mjs): at least 95 % of the notes keep their distances to each other (today a quarter is changed). The tempo is right, half or double in 46.
- The 16 styles in the page (phone/46-feed-page.cjs as a test): the next one sounds within 0.2 s when two are loaded ahead, with no silence over 50 ms. The tune has the same notes in all 16, the Brain's checks find nothing on strong beats, levels lie within 2 dB, and at least 12 kick patterns differ.
- Hummed over Verse 2: in 'mine' none of the old tune sounds there, and all other sections are the same note for note. One step of Undo.
- The page loaded again by the permission: the sheet is open, one press goes on.

**Risk.** - Every voice so far was made up. The person should hum five tunes into the first handover.
- In the Claude app on a phone pages get no microphone. There the button says so and takes a file from the phone's recorder.
- Humming belongs to Recording, which has seven repairs open: settle who touches it first.
- Start page and New song are shared with orders 3 and 7.

### 9. Tab knows the next edit

later, weight 8; from: coder: Tab knows the next bars and the next step, but not the next edit; for: ghostwriter

**Why.** It is what people love in Cursor, and the count holds; I ran coder/twins.mjs again. 65 % of 7,829 instrument bars have a twin that an edit by hand leaves behind, 5.5 each. When a chord changes, 2.4 other instruments should follow.

Later for two reasons only: the same hands write the hooks of order 3 first, and in the first evenings people make songs more than they retouch them. It starts when order 3 is handed over.

**What the person would say.** It knew what I was going to change next.

**Build.** Two kinds of offers, nothing more: the same edit at the twins ('Same in bar 9'), and the others following a changed chord ('Keys and Choir follow to Bbm'). Ghost notes stand where it belongs. H plays it, Tab takes it and jumps on, Shift+Tab takes all, Esc drops it. After two refusals it keeps quiet. The page's own code already gets the chord right in 82 of 82 cases (coder).

Leave out: fills before the last hook, the same figure on other pitches.

**There when.** - 300 single edits replayed in the 18 songs of twins.mjs: within 0.1 s the first offer is the same edit at a twin in 95 %.
- After a changed chord and Tab the bar has one chord in all instruments, and the Brain's checks find nothing new.
- Where there is no twin nothing is offered.
- One step of Undo for each Tab. Ghost notes, Next and this offer never stand there at the same time.

**Risk.** Tab gets a third meaning, and an offer that nags is switched off for good.

### 10. The next song begins with what is mine

later, weight 7; from: maker: Nothing of mine comes along to the next song; coder: Neither of us can point: no @, and answers one cannot touch or hear (only: copying from song to song); for: rack

**Why.** Felt from the second song on. I tried it: Ctrl C says '1 block copied', and in the next song Ctrl V says 'Nothing copied yet' (judge-person/10-hands.cjs). 'template' finds nothing.

Later, because 'Copy this song' helps for now and nobody leaves on the first evening for it. It gets in nobody's way, so it is the first to start if a session is free.

**What the person would say.** My kit and my lead were already there when I started the next song.

**Build.** Nothing to save and nothing to name.
- Sound Finder gets 'From my songs': every instrument, kit and loop of theirs, with the song's name, heard in the song that plays.
- Copy in one song and paste in the next, moved to its key and tempo.
- New song shows 'Like My Trap song' beside the styles: same kit, sounds, mixer and tempo, without the notes.

Leave out: stars, names of their own, folders, reaching other songs by @ in the chat.

**There when.** - Song 1 has a shaped melody with delay, EQ and send, and a kit of eight own files. In song 2 'melody trap' lists it first within 0.1 s, and it is heard within 1 s. After 'Use it' the same notes rendered in both songs differ by at most 0.5 dB in level and 1 dB in any third octave.
- Ctrl C in song 1 and Ctrl V in song 2 give the same notes in the new key.
- 'Like My Trap song' brings all eight rows in 3 clicks (10 today for the kit alone).
- The same after a reload and in a second browser with the same account. Deleting song 1 takes nothing from song 2.

**Risk.** Times inside sounds are counted in beats, so another tempo needs the conversion the library already does. Own files have to travel with the sound.

### 11. What my hands do stays: every knob, every roll

later, weight 7; from: maker: Only volume, balance and one filter can move over the song; every other knob stands still; maker: A step knows soft, usual and loud, and the hands of a beat maker are missing; phone: What my thumb does while the song plays is not kept; record: The band plays like a machine; for: mixer, then rack

**Why.** Daily bread for hands from FL, and the gestures proposed are better than FL's: nothing to arm, one pull for a climbing roll. But all of it is felt by somebody who already stays.

The mixer's session has groups and meters in hand. And beats should first differ from song to song (order 3) before they are refined: today 9 % of a song's drum bars are not a copy of another one (judge-person/18-unique.mjs).

**What the person would say.** I turned the knob while it played, and the song remembered.

**Build.** Two steps, one session each.
1. Mixer: turn any knob while the song plays and let go. Beside it stands 'Keep the movement, bars 5 to 8'. It becomes a few points on the instrument's row. For the 43 sliders of the effects, the EQ, the compressor and the send.
2. Rack: press on a step and pull for a roll of 2 to 8 hits that climbs and swells; one lane under the chosen row for Level, Pitch, Side and Late; a dial Feel from Machine to Loose. That function was tried in record/js/compile-patch.cjs.

Leave out: LFOs, the thumb pad and tilting, strum, flam, legato, chord pictures, recorded drum kits.

**There when.** - A slider moved along a known line over 4 bars, then one press: at most 12 points, within 3 % and 50 ms of the hand. Live equals the file.
- A climbing roll of four that wanders from left to right takes one gesture (more than 20 clicks today). In the file each start is within 2 ms and each pitch within 10 cents.
- Feel on Live: at most 5 % of the drum hits copy the hit before (today 60 %), with a spread of 4 to 10 ms in played styles. On Machine every event is as today.
- Songs that use none of it: sample for sample as before.

**Risk.** Both steps touch the code that turns notes into sound events. Curves have to go along with copied and moved sections, and the list of curve kinds is fixed in several places.

### 12. Not in this round, except three small repairs

no, weight 3; from: maker: No sound of my own: the synth is in the page, but it has no face; maker: What I made cannot become a sample; maker: On the timeline I cannot name, cut or glue, and a song has only one tempo; maker: FL's keys do damage here (the keys); coder: 'The first one was better, but keep the bass'; coder: Neither of us can point (things to press in answers, @); coder: One long silent wait (several wishes at once, plans); phone: While I sing I see settings, afterwards I hear nothing; phone: One thumb is not enough; clip: I am not in the picture; clip: The clip is on the laptop, TikTok is on the phone; record: All songs have the same hollow, boxy colour; record: General MIDI instruments and drums with one single hit (new recordings); for: shell

**Why.** Worth having, but none of it decides the first evenings.
- The synth: 427 sounds and four knobs carry further at first than another panel.
- Flipping a part into a sample needs the stretch of order 7 first.
- The phone's lower edge: in the pictures Next and the tools already lie under the thumb, and it would touch the lead's files while eight sessions use them.
- The singing screen stands on the words of order 5 and on a repaired Recording.
- Own film, sending to the phone, cover: once a clip has been posted and the person says what was missing.
- Several wishes at once, mixing ideas by words, things to press in answers: after order 4 has shown how they really talk to it.
- New recordings: about 5 MB of room are left for sounds.

**What the person would say.** I did not miss it in the first weeks.

**Build.** Nothing big. Three small repairs on the side:
1. A letter pressed with Alt never changes the song. Alt S cut a block and Alt M muted two when I tried (judge-person/10-hands.cjs).
2. 'Kind of section: Chorus' also gives the section its name and colour. Today it stays 'Part 1' in grey (judge-person/15-section.cjs).
3. A new 808 opens its notes where it sounds low, not at C4.

**There when.** - Every letter with Alt, in the timeline and in Notes: the song is unchanged.
- After 'Chorus' the strip shows the name and the hook's colour, in one step of Undo.
- A note drawn in the middle of the view of a new 808 has 90 % of its energy under 100 Hz (0 % today: maker/d1.cjs).

**Risk.** The singing screen is the one most likely to be missed. If a session is idle once the words are handed over, it comes first.

### What does not hold

- record, 'better': 'The arrangement varies instead of copying patterns' (82 % of bars unlike any other). That holds only for all instruments taken as one. Instrument by instrument 21 % of the bars are unlike every other bar of the song, in the drums 9 %; for the whole band I get 63 % in the songs as the first Tab builds them (judge-person/18-unique.mjs).
- record: the single trials do not add up. Sides of 10.8 % (trap), 14.7 (folk) and 16.7 (R&B) were measured with places and room alone. In its own finished versions they are 5.7, 8.1 and 7.4, and in its excerpts for listening I measured 4.6, 6.8 and 6.7 (judge-person/ab.py). The hook gained 0 to 0.8 LU over the verse in the finished songs, against about 1 LU in the trial. The finish takes much of it back, so 'wide' and 'lands' are not solved by the recipe alone.
- coder: 'Mute the hats in verse 1 it cannot do either.' Claude can, by writing the drum bars again without the hats: 285 characters for 16 bars, hats 108 to 0, kick, clap and rim untouched (judge-person/19-hats.mjs). What holds: level, mute, clear, balance and EQ refuse a single drum.
- coder: five different hooks do not need five questions to Claude. The page's own tune writer made 60 tunes over one trap beat in 7.8 s, 49 without a clash, 13 of those clearly different (judge-person/13-tunes.mjs). What is missing is a door to it. Whether the tunes are catchy nobody here can say.
- phone: 'four of five tunes come back changed' is calculated for tunes in a random key. It holds for an empty song or an idea from outside. Somebody who has just heard the song probably hums in its key, and nobody measured that case.

### What none of the five saw

- Two songs of one style are nearly the same song. Eight new trap songs by clicks gave two tunes, one beat, one key and one tempo. Two built songs share 47 to 67 % of all bars and 90 to 100 % of the drum bars, and the start page gives everybody the same tune. Without order 3 the program is used up after a few evenings.
- Nobody sings. Even with words on the notes, the hook stays a synth tune unless the person sings it. I tried a way that uses what is there: a free speech voice (flite, on this machine) says the words, and the page's own code for voices (studio/src/tune/voice.js) puts them onto the notes. Week 1, Chorus 1: 25 words on 31 notes, 5 cents beside in the median, 90 % within 35, at least one note an octave off, 3 s of computing for 24 s (judge-person/11-sung.mjs). To hear it over the band: judge-person/sung/sung-over-band-01.mp3 and judge-person/sung/sung-over-band-12.mp3. The voice is an old one and will sound like a robot. A small modern voice could run on the runtime that Stem separation already loads; its licence and size have to be checked. Ask the person with these two files. If they smile, it is worth a session of its own after order 5, before anything marked 'later'.
- What an evening costs. By the coder's numbers eight wishes were 24 turns of about 9,500 tokens, some 230,000 tokens; forty wishes would be over 900,000. If the person's plan is used up in the middle of an evening, the heart of the program stops, and the page never warned them. Nobody has held this against a real plan. It decides how much has to work without Claude, which speaks for orders 3 and 4.
- Nobody owns the whole evening. Eight sessions will each prove their own part. One script should run after every handover, from a first visit to a saved clip: own tune or loop, five hooks, four lines of words, two wishes to Claude, finish, clip. No error, no silence, no dead end, clicks counted. That chain is what the person will judge.
- The two finished songs, which the person knows best, have the same weakness: sides 4.0 and 2.1 %, about -15.5 LUFS (record). 'Unchanged' is right as a rule, but the page should offer 'make this one sound like that, too' as a change to hear before and after.
- All comparisons with FL Studio are from memory, mine too. As far as I know, newer versions have a starter that lays down loops by genre and an assistant that answers questions about the program; nobody mentions them. The difference to stress would then be a whole arranged song, and a Claude that does the thing instead of explaining it.

## builder

### 1. The hook as a finished video, three presses from the song

now, weight 10; from: clip: The hook as a finished video to post; clip: One hook, three clips: sing it, built up, your turn; clip: Only this part as a sound file, and it closes; phone: Sending a song to a friend ends at "is saved"; for: a new one (clip)

**Why.** This is what the person asked for by name, and the way is proven. Five MP4 files came out of the page's own engine; I checked them with ffprobe: h264, 1080x1920, 30 pictures a second, AAC, 16 to 24 s. Beside the running song a picture costs the page 0.7 ms (measured by the lens). The page already runs workers from its own files for the MP3, so the frame should allow this too. The service's documentation says that saving mp4 is allowed and opens the share sheet in the Claude app on an iPhone.

**What the person would say.** I press Clip, see my hook move with its words, press Save, and it is ready for TikTok.

**Build.** First, a panel Clip at the edge, also in the menu of a section and in Export, with one kind, 'Sing it': the fullest hook, whole bars, 15 to 30 s, the line with the title first, words lit on their notes. Where a song has no words, the notes of the tune are lights. H.264 comes from the browser's encoder in a worker, AAC from the WebAssembly encoder in every browser. Start from clip/js/ (scene, paint, worker, make). Hand over a five-second version after the first hours, so that the lead can try it in the real page on a laptop and a phone.
Second, 'Only the sound' of the same stretch as MP3 or WAV, closed at the seam.
Third, 'Built up' and 'Your turn' from kinds.mjs.
Leave out: films of oneself, covers and captions, clips kept for another device, more than two looks.

**There when.** Weeks 01 and 12 and the 16 built songs, with the mouse at 1366x768 and a finger at 390x780:
- At most 3 presses from the open song to a saved mp4; moving picture with sound within 1 s of the first press.
- ffprobe: h264, 1080x1920, 30 a second, aac, 15 to 30 s, whole bars within one picture, under 32 MB, no decoding error.
- Every word is lit within 33 ms of its note's start in the file's own sound; letters at least 110 px, inside x 60 to 940 and y 130 to 1560.
- -14 LUFS within 1, true peak at most -1 dB; the jump at the seam below the 99.9th percentile of the steps inside.
- Built up: one more instrument above -50 dB at every step. Your turn: the voice below -60 dB in the second half.
- model.changed stays false; nothing is loaded before the panel is opened. Without an encoder the panel says so and offers the sound alone.

**Risk.** Never seen in the real frame, in Safari, on a phone or with a graphics card; without one a 24 s clip took 58 s of processor time here. The proof files carry full-range colours (yuvj420p), so write limited range and look at black on a real phone. Fall back to 720x1280 if an encoder refuses. Some Claude apps on Android cannot save files at all. renderParts comes 882 samples late.

### 2. Every song arrives mixed like a record, and the hook lands

now, weight 10; from: record: Everybody stands in the middle of a dry room; record: The hook does not land; record: Parts that play seldom jump out (levels of the styles); record: On a phone the bass is gone (overtones in the built basses); record: All songs have the same hollow, boxy colour (as far as levels go); clip: On a phone the bass is gone (the built basses); for: mixer, with rack/styles.js, rack/voices.js and arrange/build.js for this round

**Why.** The person judges by ear, and all 16 built songs have no balance, no send, no effect slot and no curve on any instrument (I read the projects). The recipes are tried and use only what the song format has, but two of them need correcting:
- Cost: with the lens's settings the engine needs up to 60 % more processor time (trap 22 to 36 % of real time), because a channel with any setting computes the whole strip. With a small light channel and one shared room, the staging costs no more than today and still gives 10 to 20 % sides instead of 2 to 7.
- Lift: curves on the instruments do not survive the finish (trap stays at 1.9 LU over the verse). One volume curve of the whole mix lies behind the finish's limiter and does. Hook over verse: pop 3.1 to 5.2, trap 1.9 to 4.2 LU. Step into the hook: pop -0.5 to 2.5, house 0.4 to 2.4 LU. The hook itself is as loud as before.

**What the person would say.** My song sounds big now, not like a karaoke track, and when the hook comes it really opens up.

**Build.** In this order.
1. A light channel synth (balance, send, make room, curve, level) wherever a channel has nothing else; the full strip only with equalizer, drive, compressor or filter. Trial: judge-builder/defs/studio_place.py and dsp2.cjs.
2. Built songs: places left and right for all but tune, bass, kick and snare; one shared room in place of the 5 or 6 reverbs inside the instruments; the width effect on two instruments at most; levels by loud moments; overtones in the deep bass voices.
3. The Arranger writes project.mix.lines.vol: verses about 2 dB down, the build climbs, half a bar of breath, the hook full. One handle on the hook, 'How hard should it hit', scales it (mke.mjs).
4. 'Give everybody a place' in the Mixer for songs that exist already, as a change heard before and after at equal loudness.
Leave out: the picture of a stage with figures (next, once the sound is right), doubled guitars, an equalizer in every channel, own transition sounds per style, recorded drums.

**There when.** All 48 beginnings, and the 16 built songs after the finish:
- Sides of the hook 8 to 20 % (now 2.4 to 8.8); at most 1 dB lost on one loudspeaker; no pitched instrument except bass and tune with left = right.
- Hook at least 3.5 LU over the verse, and at least 2 LU over the two bars before it wherever it starts in full (now 1.4 to 3.0, and often about 0).
- Loud moments of every supporting instrument at least 3 LU under the tune.
- In the ten songs whose bass vanishes on a phone it comes at least 5 LU nearer; its level below 150 Hz stays within 0.5 dB.
- Processor time for 16 bars at most 5 % above today (dsp.cjs).
- The handle moves the measured step by at least 3 LU and is one step of Undo.
- Mix Doctor finds nothing new in the 48 loops.
- Weeks 01 and 12 and every saved song stay identical, sample for sample, until the person presses the button.

**Risk.** Nobody here hears. Let the person choose first between pairs at equal loudness: judge-builder/listen/ (pop, trap, house; today and staged). Pop punk is at the edge on one loudspeaker (-0.97 dB). All 48 beginnings have to be levelled and measured again. The new synth must behave in reshape, meters and time effects as the old mixer does. rack/styles.js belongs to this order alone in this round.

### 3. Claude knows every button, and the page checks its work

now, weight 9; from: coder: Claude sits in the studio but does not know it; coder: Nobody hears Claude's work before the person does; coder: One long silent wait, one wish at a time, and work that is thrown away (only: nothing is thrown away); maker: FL's keys do damage here, and FL's words lead nowhere (the words); for: chat

**Why.** Claude inside the studio was the person's first sentence, and today its changes can make the song worse. I repeated one measurement: the same ready setting comes out 7.4 to 9.9 dB too quiet when Claude sets it and within 1 dB when the Mixer's own menu does. Everything needed to catch this is there: fitted(), Mix Doctor's check() and mend(), and entries() behind Find anything. It is mostly joining.

**What the person would say.** I say 'my vocals sound off, fix it', and a few seconds later they sit in the song.

**Build.** First the check, because it repairs what exists. A change by Claude plays at once. Beside it the page fits ready settings as the Mixer's menu does, sets a new instrument to the level of its part against the tune, compares Mix Doctor's findings for the changed bars before and after, and mends what is new. The bar says 'Checked: bass back, tune in front', each a piece with a switch.
Then the names: one list from find.js plus the best one-press jobs (Make it sit in the song, Fix everything, Finish the sound, Three other takes, Hum it, Groove like). A sentence that names one is done at once. What the page is not sure of goes first to the quick model with the list alone (ask() has a tier, Live Jam uses it; one to two seconds by the documentation). Only musical wishes go to the big question. Claude gets one more tool, 'do'. What needs the person's own press (microphone, choosing or saving a file) comes as a button in the answer.
Also: fields an operation does not use are refused in words; single drums by name; a finished change is put onto the song as it is by then (frame() of Take Diff); the 45 FL words of maker/g5.cjs.
Leave out: several wishes at once, plans to tick off, chips and @, five hooks.

**There when.** - 100 sentences, the coder's 40 and 60 by somebody who has not seen the list: at least 95 end in the right state of the page; those that name a command take under 0.3 s and no big question.
- 'My vocals sound off, can you fix it' over the artificial singer: voice 0 to +6 dB against the others between 300 Hz and 5 kHz (now -14), notes within 15 cents of the key.
- Twenty wishes by the stand-in, festB.js among them: Mix Doctor finds no more after than before; ready settings within 1 dB; a doubled line on the 17 sounds of levels.cjs between -10 and -3 dB against the tune (now -15 to +5); the share below 250 Hz falls by at most 5 points unless that was the wish.
- The change sounds no later than today; the check is through within 10 s for 8 bars while the song plays, without a question to Claude.
- In 30 runs in which sections are copied, moved or removed meanwhile, the result is lost only when its own bars are gone.
- 42 of the 45 FL words at the first place (now 18).

**Risk.** The real Claude cannot be reached here: trials go through test/tools/ask.mjs with fresh agents. A tool runs without a click, so microphone and files fail there unless they come as a button. The names make every question longer. On a slow computer the check has to wait until it is quiet and must never hold the change back.

### 4. Words: the song as text beside its notes

now, weight 9; from: coder: The words of a song have no home; phone: My line of text has nowhere to go; clip: My own hook has no words, and there is nowhere to write them; for: a new one (words)

**Why.** Three of five asked for it, and the clip needs it: a hook from a style is yellow dots without words. Notes, MIDI export and the finished songs carry syllables already (field w), so nothing in the core changes. One thing was overlooked: in none of the 16 built songs do all hooks play the same loop of the tune. It lies in 2 or 3 loops, and in Amapiano only a third of the later hooks' bars equal the first (hookloops.mjs). Words typed on one hook have to be carried to the others, or the last hook stays silent.

**What the person would say.** I type my line and it lies on the tune, in every hook, and I can see which word is sung now.

**Build.** A tab 'Words' beside Notes: sections as headings, one line per sung phrase (cut at rests, else every two bars), with the marks of its notes under it, long and high ones strong. While one types, the text falls into syllables on the notes; hyphens typed by hand win. Too many or too few is said in numbers, with one key that puts it right: split a long note, hold the last, leave one out. Words spread to the other hooks wherever notes begin at the same place, and the line says where they did not fit. The lit word runs along; a click plays from there; a double click on a word in the piano roll changes the word. Other words over the same tune get a loop of their own by themselves.
Repair on the way: a stroke between lines counts as a syllable in score.js (I checked), and the refusal of the operation 'words' names only totals.
Leave out: rhymes and endings by Claude, a tune made for a line, the singing screen, captions.

**There when.** - Weeks 01 and 12: the text equals lyrics.md line by line apart from punctuation.
- 'On the roof with a stolen song' typed on the hook of all 16 built songs, by keyboard and at 390x780: syllables on the notes within 0.1 s, one step of Undo, and the same syllable in every other hook on every note that begins at the same place in its bar.
- 100 typed lines with up to four syllables more or fewer: none refused; after the one key every syllable has a note, bars keep their length, the first and the highest note stay.
- 97 % of the 803 words of the songs split right (a ten-line counter has 93.4 %).
- A changed word changes only its own notes; the lit word is the sounding one within 60 ms.
- After a reload, after moving or copying a section and in the MIDI file the words are in place.
- From a section to its words in 2 presses; letters at least 18 px on a phone.

**Risk.** Made for English; other languages need hyphens by hand. Words that differ between hooks split one loop into two, so a later change of the tune reaches fewer places; the order for the next edit makes up for that. ops.js is also open in the Claude order: here only the operation 'words'.

### 5. Drop a loop and it fits: tempo, key, chords

now, weight 9; from: maker: A loop that is dropped in does not fit: wrong tempo, wrong key, and no tool hears its chords; for: stems (it owns the listening and the workers), with takeFiles in record/index.js

**Why.** Many beats in FL begin with a loop; here that is a dead end. I tested the two things that could have made it fail.
- Tempo: of 288 loops from the 16 styles (2, 4 and 8 bars) today's functions get 259 and 244 right, half or double. With the rule that a loop is a whole number of bars long, all 288 are.
- Stretch: the lens's method comes as near as rubberband to the same music played at the new tempo, with hits 0 to 4 ms beside (stretchtest.py, real instruments instead of sine waves).

**What the person would say.** I drop my loop in, it just runs with the song, and the bass that comes after it fits.

**Build.** First the timeline: a file that is a loop (name, whole bars, hits) becomes a block as long as its bars, in the song's tempo and key. Tempo comes from the file name when it says so (many packs write '128' and 'Am'), else from whole bars plus split/find.js, the reading nearest to the song's tempo first. Key from the name, else keyOf; drum loops have none and never change pitch. The stretch runs in a worker (start from maker/pv.mjs) and makes a new recording out of the original, as a tuned voice does (samples[].of, due), always from the original again when tempo or key change. A small tag on the block shows what was done, with half or double, three keys to choose from, 'As it is', and 'The song follows the loop'. In an empty song the song takes over tempo and key and the loop is untouched. The loop's chords are written bar by bar as chords of the Brain, so that Next fits beat and bass. Then the same when a loop is tried in 'My own sounds'.
Leave out: pads, warping by hand, live stretching, MIDI files.

**There when.** - The 288 loops of judge-builder/loops.cjs, dropped once, nothing typed: tempo right, half or double in at least 280; key or its relative right in at least 80 % of the chord, tune and full loops of 4 and 8 bars (today 78 of 96) and always among the three on the tag (today 96 of 96); no drum loop changes pitch.
- mkloop.py, 100 BPM in A minor into 142 BPM in F minor: within 3 s 16 beats long within 0.01; strong partials within 15 cents, everything else at least 17 dB under them (now 7 to 13); hits within 10 ms of the beats. The same after the tempo goes to 120.
- stretchtest.py: distance at most 10 % above rubberband's.
- Empty song: it shows 100 BPM and A minor, samples unchanged. After three times Tab at least 90 % of the bass and chord notes are in the loop's key (now 26 % of the bass).
- 40 usual file names are read right. Recordings of a voice are treated as before.

**Risk.** Real packs were not tried: swing, tails, vocals and chops will be harder, so 'As it is' stays one press away. The shape for tuned recordings in model.js needs an optional form for loops, and songs with it must open again. About ten seconds of sound take 1 to 2 s here and longer on a phone.

### 6. Tab for the next edit: changed here, so also there

now, weight 8; from: coder: Tab knows the next bars and the next step, but not the next edit; for: ghostwriter

**Why.** This is the Tab Cursor is loved for, and here it also repairs something of our own: a built song has many nearly equal loops, so an edit that FL carries everywhere stays in one place. 65 % of 7,829 bars have a twin that stays behind (I ran twins.mjs again), and in no built song do all hooks share one loop of the tune. It is cheap and certain: a prototype of 40 lines repeated the edit at every twin in 213 of 215 cases, in 0.3 ms (nextedit.mjs).

**What the person would say.** I change one note, press Tab twice, and it is changed everywhere it belongs.

**Build.** After an edit by hand, or one kept from Claude, the next place stands there as ghost notes with a few words: 'Same in bars 9 and 25'. H plays it with the band, Tab takes it and goes to the next, Shift and Tab takes all, Esc drops it; after two refusals it keeps quiet. It is worked out from the song before and after (app.model.on gives both). An offer changes a loop, so its words name every bar in which that loop plays: in 11 of the 215 cases a bar went along that had looked different.
Second step: when a bar's chord changed in one instrument, the others follow with moved() from compose.js, offered only when brain.checks finds nothing new afterwards (53 of 82 cases today).
Leave out: the same figure on other pitches, fills, guesses without an edit.

**There when.** - 400 edits replayed in the 18 songs (note moved, shortened, deleted, shifted in time): an offer within 0.1 s wherever there is a twin, none where there is none. After all were taken at least 98 % play alike at every twin, and no bar changed that the words did not name.
- After a changed bass root, Tab leaves one chord in all instruments and checks() finds nothing new, or nothing is offered.
- Every Tab is one step of Undo.
- In the page with a real mouse: drag a note, then Tab three times, each done within 0.1 s.
- Nothing appears before the hand has rested for half a second.
- Ghost notes for the next bars, Next, and Tab between the panels work as before (ghost.cjs, next.cjs).

**Risk.** Tab then means three things: next bars, next step, next edit. Only one at a time, the edit first, and the line says which. A deliberate difference, such as a varied last hook, must stay after one refusal. Whether it nags shows only in use, so count in the Brain how often it is kept.

### 7. Everything of mine, in every song

now, weight 8; from: maker: Nothing of mine comes along to the next song; coder: Neither of us can point: no @, and answers one cannot touch or hear (copy and paste between songs only); seen by none of the five: a whole sample folder; for: sounds

**Why.** The person asked for sounds 'from your own samples and presets', and there are no presets: only the settings of one mixer channel cross into another song. It hurts from the second song on and needs nothing new in the engine, because every song is stored whole. The folder is nearly free: 119 one-shots went in within 12.4 s, and with all of them in the list a search took 11 ms (pack.cjs). But I found no way in the code to choose or drop a folder.

**What the person would say.** My kit, my lead and my samples are just there when I begin the next song.

**Build.** 'From my songs' in Sound Finder: every instrument, kit and loop of the own songs with its song's name, found by words like the rest, heard in the running song and used with its effects; times in its voices follow the new tempo as voiceAt does. A star keeps it on top. Copy in one song and paste in the next, for blocks and notes, in this song's key and with their sounds (the clipboards in actions.js are tied to one song today; adopt() in takes/sections.js already carries instruments over). 'Like My Trap song' in New song: same kit, sounds, mixer and tempo, with or without the beat. 'Choose a folder', and a folder dropped on the panel: read in the background, searchable as the sounds come in.
Leave out: a preset manager, sharing, MIDI files.

**There when.** - Song 1: a shaped melody with delay, equalizer and send, and a kit of eight own files. Song 2: 'melody trap' lists it first within 0.1 s and it is heard within 1 s; after 'Use it' effects, equalizer and send equal those of song 1, and the same notes rendered in both songs differ by at most 0.5 dB in level and 1 dB per third octave.
- 'Like My Trap song' brings all eight rows in at most 3 clicks (now 10).
- Ctrl C in one song and Ctrl V in the other bring the same notes, moved to the key, with the same sound. The same after a reload.
- Deleting song 1 takes nothing from song 2.
- A folder of 500 files: at most 0.15 s each, no standstill of the page over 0.1 s (now up to 1.4 s), search under 50 ms, still there after a reload.

**Risk.** 2,000 sounds are about 350 MB in this browser: say so first, stop when the browser refuses, and never drop a file that a song uses. Measuring has to move into a worker. Own files used in another song must reach the other device as well (keep.fresh).

### 8. My tune in sixteen styles, and a hum that stays my tune

now, weight 8; from: phone: My own tune in sixteen styles, by swiping; phone: Hum first: the tune in my head has no door, and comes back as another tune; phone: A new tune for the second verse lands on top of the old one; for: jam (it owns the beat finder)

**Why.** What does my hook want to be? In FL that is sixteen projects. The parts exist: addPart() dresses one tune in 5 to 400 ms (up to 1.3 s on a busy machine), and the player changes over within 13 ms once the sounds are loaded (measured by the lens). One correction: today it is fourteen styles. R&B and Afrobeats bring none of their own parts, because ghost/compose.js, line 25, compares 'R&B' with 'r&b'. With one word changed all 16 work (feed2.mjs). Hum it exists too, but pulls single notes into the song's key, so by calculation four of five tunes come back changed.

**What the person would say.** I hum my hook, go through the styles with the arrow keys, and stop at the one that makes me grin.

**Build.** First the styles, for any section with a tune, because they need no microphone: 'In another style' in the menu of a section, in the Arranger, and for words like 'make it lo-fi'. The tune stays note for note. Up and down (a swipe on the phone) change the style from the same beat; two are loaded ahead. Enter keeps it as a change with Before, and Next goes on with 'Make it a song'.
Then the hum: in an empty song and on the start panel one button that listens at once, without count-in or tempo. Tempo and key come from the hum (weigh() in jam/pulse.js, hearKey() in brain/keys.js; the way is shown in phone/32-proto-sketch.cjs); half or double is one press. In a song the tune moves as a whole, never note by note, and over bars that already have a tune it comes as a change: Before, Mine, Both. A sound file with a hum takes the same way.
Leave out: other chords by swiping sideways, a list of sketches, tapping on the glass. Good to follow with the same cards: five tunes by Claude over the same beat (coder 5).

**There when.** - 16 styles with the memo tune and the tunes of three built songs: at least 3 of 4 parts from the style itself, tune identical, brain.checks empty on strong beats, levels within 2 dB of each other.
- In the page: the next style sounds within 0.2 s when loaded ahead, no silence over 50 ms (46-feed-page.cjs as a test, with keys and with a finger).
- Keeping is one step of Undo, the song has the genre, Next says 'Make it a song'.
- Hum, made-up singer, 48 tunes in random keys: at least 95 % of the notes keep their distance to the next (now 25 % of the notes are changed); tempo right, half or double in at least 46; an empty song takes the hum's tempo and key.
- Over Verse 2 a change with three versions opens, and no two tunes sound together (now 50 of 60 notes).

**Risk.** Only made-up voices were ever heard: ask the person for three real hums before the second half counts as done. The Claude app on the phone gives a page no microphone, so a file is the way there. A style that was never opened needs up to 7 s the first time; the one before plays on. All styles share nearly the same chords for one tune: the difference is beat, bass and sound.

### 9. Loud and clean, and heard as on a phone

later, weight 7; from: record: The finish loses 2.5 dB because its limiter comes too early; record: On a phone the bass is gone (the button and the finding); clip: On a phone the bass is gone; record: Parts that play seldom jump out (Mix Doctor's sentence); for: mixdoctor

**Why.** True and certain: I put a limiter behind everything else in the page's own engine (last.cjs). At the same peak and the same damage the hooks are 1.8 to 3.5 dB louder; at about today's loudness they are 5 to 12 dB cleaner. It is later only because songs built after order 2 no longer lose their bass, and streaming services turn louder songs down again. It is nearly independent of the eight, so it is the first to take if a ninth session is free.

**What the person would say.** I press the little phone, hear what my friends will hear, and one press brings the 808 back.

**Build.** 1. The finish's limiter as a small synth behind Sonic Pi's own output (outlet() in session.js), only in songs with a finish; finish.js reckons in the new order.
2. 'Listen on: phone' beside the volume: filters and one speaker in the browser's own sound path behind the engine (player.js), so that no file can get it.
3. Mix Doctor says 'On a phone nobody hears the 808' and 'The harp jumps out in bar 27', each with a fix.
Leave out: car, club and earbuds, and a choice between loud and punch.

**There when.** - Hooks of the 16 songs at true peak -1 dB: on average at least 1.5 dB louder than today at the same damage, or as loud with at least 5 dB less; the step into the hook changes by at most 0.5 dB.
- Songs without a finish stay identical, sample for sample.
- With the button on, everything below 150 Hz is at least 20 dB down and both sides are equal; switching makes no gap or click; an export made meanwhile is identical.
- A bass turned into a pure sine is reported, and the fix brings at least 5 LU.
- A harp turned up by 6 dB is named with its bars.

**Risk.** True peaks came out up to 2.7 dB over the new limiter's own ceiling: it has to look between the samples or keep that much room. The finish's forecast (limited, equalized, leaving in finish.js) must follow the new order. outlet() is one for all sets of an engine, so the synth has to come and go with the song. session.js is also open in order 2, at another place.

### 10. The band plays like people

later, weight 8; from: record: The band plays like a machine; record: General MIDI instruments and drums with one single hit (three drum kits only); for: rack, after order 2

**Why.** Worth it: 60 % of the drum hits are exact copies of the one before. But right after order 2, not beside it. Both have to level the same 48 beginnings again (rack/styles.js). This one changes how every note is played. And the person's ear should say first, with the pairs in record/listen/, whether it sounds more like a record.

**What the person would say.** The drums breathe. It sounds like somebody is playing.

**Build.** The feel as a field of the song, with one dial beside Swing in the Channel Rack: Machine, Tight, Live, Loose. It is added at play time in compile(), so page, files and MIDI agree while the notes stay on the grid. The trial lacks three things:
- It must act before the sounds of a note are chosen, so that the strength picks the recorded take.
- A note entered midway keeps the offset it was given at its start.
- Comparisons (takes/diff.js, takes/sections.js) compile without it, or every moved section counts as changed.
Then three recorded kits with four strengths and three takes for the played styles (record/an/mkkit.py, CC0).
Leave out: basses, guitars, grand, the choir from one's own voice, 'Play it like me'.

**There when.** - At most 5 % exact copies of the hit before, for every drum of every style.
- Played styles spread 4 to 10 ms; in house, trap, drill, drum and bass and synthwave the kick 0 and the others at most 3 ms.
- Machine, and every song without the field: events identical to today's.
- Two renders identical; live equals file; the notes stand on the grid in both editors.
- Moving a section by 8 bars shows no changed notes in Take Diff.
- New kits as loud as the old ones within 1 dB; at most 2 MB more; the same take never twice in a row.

**Risk.** Nobody here hears it. The kits come from GitHub and need their licences noted. MIDI gets the shifted times by itself, and the Sonic Pi script most likely as well, but it becomes longer.

### 11. What my hand does to a knob stays

later, weight 7; from: maker: Only volume, balance and one filter can move over the song; every other knob stands still; phone: What my thumb does while the song plays is not kept; for: mixer, after order 2

**Why.** The way holds: the trial changes six lines in lines.js and session.js, and by its measurements the filter's edge follows the drawn curve. It is later because the moves used most (volume, balance, a filter) can be drawn already, and because it changes the same channel code as order 2.

**What the person would say.** I turned the echo up into the hook while it played, and now the song does it by itself.

**Build.** Curves for every slider of the effects, then the equalizer and the send. 'Keep the movement, bars 5 to 8' appears beside a knob that was turned during playback; nothing has to be armed. A right click on a knob offers 'Draw it' and 'Different in the hook'.
The trial leaves out what a builder must do: the channel of the whole mix (mixSlots, turnMix) and every place with the fixed list KINDS (linesOver, bentIn, takes/pieces.js, takes/sections.js, curves.js, op.js, export/leftout.js).
Leave out: swinging knobs, ready movements, a full-screen pad, tilting the phone (the page gets no motion in the Claude apps).

**There when.** - A slider moved along a known line over 4 bars: one press gives at most 12 points, within 3 % and 50 ms of the hand.
- A low-pass from 14 kHz to 180 Hz: the edge measured in the file within 5 % of the drawn one at ten places; live equals file.
- Songs without curves stay identical, sample for sample.
- One step of Undo; copied, moved and removed sections take their curves along; every mix of pieces in Take Diff stays a valid song.

**Risk.** Glides are sent ahead, so a knob touched during a glide must not jump back: the volume curve needed care for exactly that. Arguments in FIXED (session.js) need a new chain and cannot follow a curve.

### 12. Not in this round, except an hour of small repairs

no, weight 3; from: maker: A step knows soft, usual and loud, and the hands of a beat maker are missing; maker: No sound of my own: the synth is in the page, but it has no face; maker: FL's keys do damage here, and FL's words lead nowhere (the keys); maker: What I made cannot become a sample; maker: On the timeline I cannot name, cut or glue, and a song has only one tempo; coder: One long silent wait, one wish at a time, and work that is thrown away (several at once, plans); coder: Ask for five hooks, get two; coder: 'The first one was better, but keep the bass' breaks as soon as I touch a fader; coder: Neither of us can point: no @, and answers one cannot touch or hear (chips and @); phone: While I sing I see settings, afterwards I hear nothing, and the screen may go dark; phone: One thumb is not enough: Play is out of reach, and results lie behind the tool; clip: I am not in the picture; clip: The clip is on the laptop, TikTok is on the phone; clip: What do I write, and what is the cover; record: General MIDI instruments and drums with one single hit (everything but the kits); for: shell (the lead)

**Why.** - Side, pitch and rolls on a step: good, the next after the feel, in the same files. A new field on a note is lost when a song is saved until pack() and unpack() know it (field.mjs).
- Own synth panel: only 62 of 427 sounds come from it; order 7 first gives own sounds a home.
- Flip into a sample: after order 5, which brings the worker. It is not needed as relief: the engine played 36 instruments without a hole (many.cjs).
- Names, cuts and glue on the timeline: small, any time. Tempo changes inside a song: no, they touch compiler, player, recordings and exports for little use.
- Several wishes at once, five hooks: only a couple of questions run at once; wait for real waiting times. Five hooks fits behind order 8.
- 'Keep the bass', chips and @: after order 3, same files.
- Singing screen: after Words. The lower edge for the thumb: the lead's own files, not while eight sessions work.
- Own film, captions, covers, clip to the phone: once the first clip has really been posted.

**What the person would say.** I do not miss these yet, but Alt S no longer cuts my block.

**Build.** Nothing as an order. The lead repairs in about an hour: a letter with Alt that is not on a list changes nothing (main.js looks only at Ctrl and Cmd, so Alt S splits a block); T sets the tempo only while the Channel Rack has the keyboard (rack/index.js, line 259); 'Add it' in the instrument picker is in sight at 360x640 and 844x390 (seen by the phone lens). '808' as a name for the bass and a third version in the chat belong to order 3.

**There when.** - All letters with Alt, tried in the timeline and in Notes: the song stays the same.
- T five times with Notes open: the tempo stays.
- 'Add it' is hit by a tap at its middle in both sizes.

**Risk.** Whoever got used to T outside the rack loses it: the tempo field can say so once.

### What does not hold

- Record, 'The hook does not land', tried with curves on the instruments (hook over verse 2.4 to 3.5 LU): this does not survive the finish. The lens's own whole songs gained +0.8, 0, 0, +0.3 and +0.4 LU; my trial in trap stayed at 1.9. A volume curve of the whole mix does survive, also when the finish is made afterwards (judge-builder/mke.mjs, finish.cjs, reach.py: trap 4.2, pop 5.2).
- Record, 'Everybody stands in the middle', tried 'with settings that exist': correct for the sound, silent about the cost. The engine needs trap 22 to 36 %, house 27 to 42 %, pop 44 to 55 % of real time (dsp.cjs). The full channel strip causes it, not the room or the width effect.
- Record, 'On a phone the bass is gone': the acceptance of at most 15 LU under the mix was not reached by its own trial (-17.2 to -19.0 LU in the six songs tried). I ask for an improvement of 5 LU instead.
- Phone, 'My own tune in sixteen styles': in 45-feed.mjs, run again, R&B and Afrobeats got 0 of 4 parts from their own style. The cause is a comparison of upper and lower case in ghost/compose.js, line 25; with it repaired all 16 work.
- Maker, loops: 'find.js already finds tempo and key' holds for the one test loop. Over 288 loops the tempo is exactly right in 199, right or half or double in 259 (Sound Finder: 191 and 244). The key is right at the first go in 78 of 96 chord, tune and full loops of 4 and 8 bars, and in 26 of 48 single tunes.
- Clip and phone, words 'in every hook that plays this loop': in none of the 16 built songs do all hooks play one loop of the tune; there are 2 or 3 (hookloops.mjs).
- Coder, five hooks 'after 15 s when asked at once': the service's documentation says that only a couple of calls run at once and a few more wait. Five answers of 10 s take about 30 s. That three wishes give three results still holds, one after the other.
- Phone, tilting the phone while the song plays: by the documentation a page gets no motion in the Claude apps. Keeping the screen on: wake locks are refused in the installed desktop app; in a browser it is unproven. Sending: on an iPhone in the Claude app the ordinary save already opens the share sheet, so navigator.share is not needed there.
- Checked and right: ready settings set by Claude are 7.4 to 9.9 dB too quiet; 65 % of the bars have twins; the limiter's place costs 1.8 to 3.5 dB, now also shown in the real engine; the built songs have no balance, send, slot or curve; knobs can follow curves (I read the trial's code and its result, I did not run it again).

### What none of the five saw

- The person's own ear. Order 2 and the later order for the band rest on numbers alone. Pairs at equal loudness are ready: judge-builder/listen/ (pop, trap, house: today and staged) and record/listen/. Ask 'which one sounds more like a record?' before the sessions go deep.
- What only the real page can show. Nobody could look into the frame of claude.ai: video encoder, share sheet, MIDI keyboard, staying awake. A small 'What works here' list in the help window, opened once by the person on laptop and phone, would settle orders 1 and 8 and the singing screen before hours go into them.
- A sample folder. I found no way to choose or drop a whole folder, although the person named their own samples. It is now part of order 7.
- The studio as an app of its own. The page can declare 'desktop' and be installed from the Claude desktop app, with its own window; with the person's permission it can then read a sample folder in place and write WAV files without a zip. The documentation says nothing about MIDI keyboards there. Five minutes with a keyboard plugged in would answer that, which matters to somebody from FL.
- Songs that exist already. Places, levels, voices and kits are stored in every song, so better styles reach only new ones. Every order about sound needs a one-press way for old songs, heard before and after.
- Room on the page. The edge has eleven tools and Find anything about 290 commands, and this round adds more. Decide the places before the sessions start. My proposal: Clip at the edge beside Doctor, Words as a tab, 'In another style' in the menu of a section and in New song, nothing new in the header.
- The first sound. A style plays 3.3 s after the press on a computer and 7.6 to 15.7 s on a slowed page (measured by the lenses, one of which left it in its notes). It is felt at every start. Two bars of each style as a small sound file would cover it.
- The way in from FL Studio. A MIDI file is refused, so old ideas cannot come over. Small, and testable without ears: our own MIDI export read back must give the same notes. After order 5.
- For PLAN.md, part 3: a new field of a song or an instrument is not refused but kept, also through saving. A new field on a single note is silently lost on saving (judge-builder/field.mjs).
- Not checked by me: anything by ear, the real Claude, real devices, Safari, and the published page itself. All scripts named here are in judge-builder/ unless another folder is given; its large sound files are deleted, and pack.cjs needs its folder of WAV files made again. Nothing outside that folder was changed.
