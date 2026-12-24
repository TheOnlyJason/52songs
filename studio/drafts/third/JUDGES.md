# What the judges made of the findings

They read `FINDINGS.md`, checked the claims that mattered to them in the page, and put the orders in their own sequence. Their scripts are in `judge-person` and `judge-builder`. What the sessions were given is in part 9 of `studio/PLAN.md`; where a judge corrects a finding, the judge is right.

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
