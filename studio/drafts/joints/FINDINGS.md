# Faults at the joints

Six reviewers tried on 24 December (commit 208a210) how the parts that came together in one night get on with each other. Every finding was shown by a run; the scripts are in the folder of the reviewer beside this file (paths in them point to the lead's own machine: set them to your checkout). Three sceptics try to disprove the findings; what they said stands below a finding as soon as it is there.

**Who settles a finding takes it out here, with its scripts, in the same commit.**

## words

### words-3: "My tune in 16 styles" keeps the tune but throws its words away.

loses or changes work; feed

**The person.** Has words on an eight-bar tune, swipes through the styles and presses "Keep this one". The loop is replaced by the new style and the lines are gone. From a finished song the new song starts without words.

**Shown by.** NODE_PATH=$(npm root -g) slot.sh node words/p5.cjs pop loop. In Node, all styles: node ac1.mjs ./lib.mjs in that folder.

**Seen.** Before: Part 1 ["I left the light on","in case you came back home",...]. The page says: "Your tune is Disco funk now Undo". After: My tune ["da da da DUM da DUM DUM","da da da DUM da DUM DUM",...]. ac1: "0 of 16 kept styles have the words".

**Cause.** feed/dress.js:30 (tuneOf) copies time, pitch, length, level and voice of a note, but not its word (w), line mark (br) or sp. ghost/compose.js:77 (kept, used by lay in dress.js:37) drops them a second time.

**Repair.** Pass w, br and sp through in both places. Tried in a copy: 16 of 16 kept styles have the words, and the feed tests pass.

### words-4: A verse by Claude is thrown away when anything in the song changed while it was being written.

loses or changes work; words

**The person.** Presses "Write a verse", is told it can take a minute, and turns the bass down meanwhile. The answer comes and is dropped. They have to ask, wait and pay again.

**Shown by.** NODE_PATH=$(npm root -g) slot.sh node words/p6.cjs

**Seen.** After moving only the bass volume: "asked Claude 1 time; the page says: The song changed while Claude was writing. Ask again for the new one.", Verse 1 still "DUM da da da ...", no change waiting. After a word typed in the chorus: no verse either. With nothing changed: "Verse 1 has words from Claude".

**Cause.** words/sheet.js:170: `if (this.p !== p) return app.say(...)`. Any edit at all makes a new project. The Claude panel puts its answer on top of the song as it is by then.

**Repair.** Lay the answer onto the song as it is when it arrives: take the lines of that section again (found by section number and copy) and put line after line onto them. Say "changed meanwhile" only when the section is gone.

### words-6: The clip cuts the lines in other places than Words, so it can begin in the middle of the title line and leave the words before it out.

silence or a wrong sound; clip

**The person.** Calls the song "Roof" and writes "Monday morning on the roof / nobody knows my name / ...". The video begins with "roof nobody knows", then "my name you said you". "Monday morning on the" is neither shown nor sung. The text to post begins "roof nobody knows".

**Shown by.** NODE_PATH=$(npm root -g) slot.sh node words/p4.cjs rnb (pictures p4-rnb-1.png, p4-rnb-2.png). Counts in Node: h3.mjs, h1.mjs.

**Seen.** Words: ["Monday morning on the roof","nobody knows my name","you said you would be here by eight","and I believed it again"]. Clip: ["roof nobody knows","my name you said you","would be here by eight","and I believed it again"]. h3, title in the first line: "36 hooks of eight bars: 19 clips begin in the middle of a line, 13 leave words out", for example "28 syllables written, 22 shown, 22 heard". h1: 46 of 96 clips put two lines into one picture.

**Cause.** clip/scene.js:23-31 (phrases) finds lines by its own rule (rests, two bars) and ignores the line marks (br) that Words writes. clip/stretch.js:38 (opening) then starts the clip at such a half line.

**Repair.** In phrases(), begin a new line at br when the loop has any, or take the lines from linesOf in score.js. Tried in a copy: 19, 13 and 46 all become 0, and the 14 clip tests pass.

### words-8: A clip of a hook that the person has sung has no words.

a dead end or a wrong promise; clip

**The person.** The clip panel itself says "With your own voice on it, people stop for it". They sing Chorus 1, keep it and press "Make a clip": falling notes instead of words, "what would you sing over this?" on top, and "A new hook of mine" with #beatmaker to post.

**Shown by.** NODE_PATH=$(npm root -g) slot.sh node words/p3.cjs pop (picture p3-3-clip.png). In Node: d1.mjs (all three kinds of clip), d2.mjs (tune muted with M).

**Seen.** "Clip of { section: 'Chorus 1', lines: [], look: 'falls', first: 'what would you sing over this?', post: 'A new hook of mine. F major, 118 BPM. #newmusic #beatmaker #pop #producer' }". Sing it, opened again, still shows all four lines. The clip README promises that a recorded voice keeps the words of the guide.

**Cause.** Sing it mutes the blocks of the tune, not the instrument. clip/stretch.js:19 leaves muted blocks out, and clip/scene.js:18 counts words only in blocks that play. scene.js also takes only instruments of the role vocal for a muted guide, but in songs of one's own the tune has the role lead.

**Repair.** Keep muted blocks that have words in lay(), and read words through awake() from sing/lines.js in voiceOf and phrases. Tried in a copy: all three kinds show the four lines, and the clip tests pass.

### words-9: Words shows a section that was sung as empty, and "Copy the text" leaves it out.

a dead end or a wrong promise; words

**The person.** Sings Chorus 1 and keeps it. In Words the chorus now reads "Nothing is sung here. Add a line". Whoever wants to mend a word there types the line again and gets a synth under the own voice.

**Shown by.** NODE_PATH=$(npm root -g) slot.sh node words/p3.cjs pop (picture p3-2-words.png). In Node: aa1.mjs (the line typed again).

**Seen.** Before: Chorus 1 with its four lines. After Keep: Chorus 1 ["Nothing is sung here. Add a line"], and the copied text begins with "Chorus 2". aa1: "after typing the line again: the synth plays 5 notes under the recorded voice".

**Cause.** linesOf reads sounding(), which leaves out muted blocks (score.js:44, 204). words/sheet.js:32 and app.words.lines take that as it is. Only sing/lines.js:13 (awake) knows that the words of the silenced tune still count.

**Repair.** Put the rule of awake() into all() in score.js, so every reader has it. Tried in a copy: Words shows all four lines, a word changed there also goes to Chorus 2, the tune stays silent, and the words tests pass.

### words-10: Words typed into the first hook do not reach the last hook, and the clip often takes just that one and has no words.

a dead end or a wrong promise; words

**The person.** Builds an R&B song, writes the whole chorus in Chorus 1 and reads "Also sung in Chorus 2". Chorus 3 stays "DUM da da DUM". The clip opens on Chorus 3 without a word. It is the same when the words were there before the song was built.

**Shown by.** NODE_PATH=$(npm root -g) slot.sh node words/p1.cjs rnb (pictures p1-rnb-words-last.png, p1-rnb-clip.png); other order: p13.cjs rnb. Counts in Node: a5.mjs, g1.mjs.

**Seen.** p1: Chorus 3 ["DUM da da DUM da DUM da da DUM",...]; Clip: section 'Chorus 3', lines [], "A new hook of mine." a5: "48 songs. The last hook: all lines have words in 0, some in 22, none in 26. Songs in which a line with exactly the same notes stays without words: 38. Clips without any word: 19". g1: in house, pop punk and drum and bass only the first typed line reaches the second round of the hook.

**Cause.** words/fit.js:110: isSame wants the same loop. The last hook has a loop of its own (the style's part for the last time). Where a block of the hook is cut, the first typed line also splits the loops apart, so the next lines no longer find each other.

**Repair.** Compare lines by their notes (time from the start of the line, pitch, length), not by loop. Tried in a copy: 38 becomes 0, last hooks without any word 26 becomes 8, clips without words 19 becomes 1, and the words tests pass. For last lines with other notes, lay the line of the same place in the round with fit().

### words-12: Words does not find a tune that was hummed into an empty song: "No tune yet".

a dead end or a wrong promise; words

**The person.** New song, Empty, "Hum a tune": 16 notes land on a Piano. In Words the button of the singer is grey and says "No tune yet", and the page offers to write a line and get three other tunes for it. In the simulated built song Words finds nobody either.

**Shown by.** NODE_PATH=$(npm root -g) slot.sh node words/p18.cjs (picture p18-1.png). In Node, also after building: y1.mjs.

**Seen.** "16 notes from what you hummed", instruments "Drums (drums), Piano (chords)". Words: { sung: 'No tune yet', off: true, first: 'Write the first line below. Three tunes for it come with it.' }. At the same moment Next offers "Finish the melody", the Brain says "Piano=lead" (y1), and Sing it knows the tune with its 16 notes.

**Cause.** words/sheet.js:27-31: singer takes only instruments with words, with the role vocal or lead, or with a name like "melody". record/hum.js adds a Piano, whose role is chords. sheet.js:40 switches the button off when nobody is found. The only way round is "Write words" in the menu of a note.

**Repair.** As a last step in singer, ask voiceOf of sing/lines.js over the whole song (it finds the piano), and never switch the button off while an instrument has notes.

### words-13: A chosen clip stays at its old bars when sections are copied, moved or removed, and still carries the name of the chorus.

a dead end or a wrong promise; clip

**The person.** Has made a clip of Chorus 1, then adds a copy of Verse 1 before it. The clip now shows the words of the second verse and is still called Chorus 1. Without Pre-Chorus 1 it begins in the middle of the chorus and runs into Verse 2.

**Shown by.** NODE_PATH=$(npm root -g) slot.sh node words/p8.cjs (pictures p8-1.png, p8-2.png)

**Seen.** After the copy: {"panel":"Chorus 1","bars":"25-32","reallyThere":"Verse 1 (2)","words":"the neighbour plays his / radio and I / am not alone / ..."}. After removing Pre-Chorus 1: "reallyThere":"Chorus 1 + Verse 2","words":"and every single night / I hear the same old song".

**Cause.** clip/panel.js:40-42 (fresh) keeps the stretch in beats and only checks that a section with that name still exists. The repeated part and the playhead go along with follow() in model.js; the clip does not use it.

**Repair.** In fresh(), move the stretch with follow(the project before, the project now, [from, to]); when that gives null, choose again. Checked in Node (ad1.mjs): follow() gives bars 41-48 and 21-28, which is where Chorus 1 is.

### words: held

These held, in all 16 styles unless said otherwise (scripts in words):
- Copying, removing and moving sections: 0 of 596 edits change what is sung, also none in weeks 1 and 12 (j1.mjs).
- As long as nothing is recorded or muted, Words, Sing it and the clip have the same words in 312 sections, apart from the line breaks. 2 differ, both sections with two singers (n1.mjs).
- MIDI lyrics are the words of Words, and the Sonic Pi script has them too (k1.mjs). A saved song and its Undo steps keep words, line marks and split notes after a reload (o1.mjs).
- Undo: each typed line, a kept tune, a change by Claude, a take and its tuning are one step each.
- The instrument that sings renamed, its block given to another instrument, the instrument removed and brought back: Words follows (p19.cjs).
- Claude writing bars again keeps words and lines (158 bars, f2.mjs). Finish the melody keeps the words of the first bars. Pasting a sung block into another song, taking a chorus over from another version and switching a piece off all work.
- Other shapes and other takes keep the words when no voice was recorded, except that Festival drops the verse in trap. Of 470 other takes on a section, 4 change the words and 15 tear or join lines (s1.mjs).
- Claude's verse sung while its change is still open, then taken back: the voice stays, the old tune plays again, and the page says what stays and what went.
- I found no message that says "Hook 1" where the section has another name.

tried-repairs.diff in the same folder holds the small changes I tried in a copy to prove the causes. The tests of words, ripple, hooks, arranger, clip, sing, next and feed pass with them. It is not reviewed code. Nothing outside my folder was changed.

### words: not reached

Smaller faults, each seen in a run, that did not fit into the 14:
- "Kind of section: Chorus" is known to Five tunes, but not to the clip and Words. The clip took "Part 1" instead of the section that was just called the chorus (p12.cjs, r1.mjs; clip/stretch.js:44, words/fit.js:110).
- The clip's best first line, the line sung just before the hook, never comes in songs of one's own, because only the role vocal counts (q1.mjs, clip/say.js:7).
- After "Again" in Sing it, the second Undo leaves a chorus with neither voice nor tune; the third brings the first take back (p10.cjs twice).
- Words and Sing it show "Fiftythree!" and "fiftytwo"; the clip writes "fifty-two".

Not tried: a finished video file (only the running clip and its data), a phone, Firefox and Safari, a real voice (an artificial singer was used), a film in the clip, a melody out of Stem separation, words in a song kept from Live Jam, other languages than English, and two devices with the same song. Claude was always the stand-in. The claim that Words stays empty in a built song with a hummed tune was checked in Node only, as were the counts over all styles.

## format

### format-1: A volume curve on a group stays at its old bars when the song is put together anew: after "Longer" drums and bass are silent through the whole last chorus.

silence or a wrong sound; arrange (also clip, takes, sounds)

**The person.** Puts Drums and Bass into a group, lets the group fade out over the outro, then takes "Longer" from "Three versions to compare" in the Arranger. From beat 524 to the end (656) there are no drums and no bass, last chorus included. Same fault in "Make it a song" (a loop whose group fades out at its end: silent for the rest of the song), in a clip (it starts with the fade-in of the song's beginning).

**Shown by.** cd format && slot.sh node format/b_group.cjs (page, sound measured). Without a page: node on s_arrange.mjs, s_clip.mjs, s_adoptgroup.mjs, s_takegroup.mjs in the same folder.

**Seen.** before: "last chorus {drums and bass: -4.2, guitars: -9.1}". "version 3, 656 beats, group curve [[500,1],[524,0]] last chorus at beat 564: {drums and bass: -120, guitars: -9.1} | start of Outro: {drums and bass: -120, guitars: -11.4}". Make it a song: "level of the group at beats 0, 32, 100, 200 = [1, 0, 0, 0]". Clip: "group Rhythm 0.00 0.20 0.40 0.75 | in the song at that place: 1.00 1.00 1.00 1.00". Take Diff: "fade of the pad [[500,1],[524,0]] | fade of the group [[436,1],[460,0]]".

**Cause.** arrange/build.js:111-113 curves() moves the lines of tracks and mix, never those of groups[]. Same omission in clip/stretch.js:27-30 and sounds/bag.js:98-100 ("New song like" keeps the group's old curve).

**Repair.** Run the same step over groups in each place, e.g. in build.js after the mix: if (r.groups?.some(g => g.lines)) r = { ...r, groups: r.groups.map(bend) }. Tried on a copy for arrange, clip and sections.js: the curve goes with its bars. (takes/sections.js and takes/pieces.js are settled.)

### format-4: "My tune in 16 styles": when a style is kept, the words, slides and left/right places of the tune are gone.

loses or changes work; feed

**The person.** Makes a pop loop, types two lines of words on the melody, opens Styles, swipes and keeps one. The loop becomes that version, and the words are gone. The message only says "Your tune is Boom bap now".

**Shown by.** cd format && slot.sh node format/b_feed.cjs; counted: node format/s_feed.mjs

**Seen.** typed: ["every window in the city keeps a","light on for the late ones"]; kept: "Mine, boom bap hip-hop"; "words now: []". Counted: "before: 34 notes, 27 with a syllable, 2 slides, 4 to the side"; "kept: 34 notes, 0 with a syllable, 0 slides, 0 to the side".

**Cause.** feed/dress.js:30: tuneOf() copies only t, n, l, v and x of the tune's notes.

**Repair.** tuneOf() hands on w, br, sp, s and p as well. It needs the change of kept() from the Tab finding, because bare() writes the tune with the same lay(). Tried on a copy: all 27 syllables, 2 slides and 4 sides stay.

### format-9: A clip leaves out stutters, gates and tape stops that lie on the whole song.

silence or a wrong sound; clip

**The person.** Puts a stutter and a tape stop on the whole song in the last chorus and makes a clip of it. In all three kinds of clip both are missing; only an effect on a single instrument is there. clip/README.md says that time effects are taken along.

**Shown by.** node format/s_cliptimes.mjs

**Seen.** week 1: "time effects in the song: stutter at 444 on the whole song, gate at 452 on vocal, stop at 498 on the whole song"; "Sing it: gate at 17 on vocal"; "Built up: gate at 48 on vocal"; "Your turn: gate at 17 on vocal". Week 12 the same.

**Cause.** clip/stretch.js:25: an effect without a track is taken only by a part without `only` (`e.track ? plays(e.track) : !s.only`), but stretch() (line 57) gives every part an `only` as soon as somebody sings.

**Repair.** `: !s.aside` instead of `: !s.only`. Tried on a copy: both are there, once each, at the right beats.

### format-10: After "Split" the parts sound drier and louder than the recording: shared reverb, group and self-moving knobs stay behind.

silence or a wrong sound; split

**The person.** Has a recording with shared reverb and a filter that moves by itself, in a group that is turned down, and splits it. The recording is muted, and the new parts play without the reverb, outside the group (so 6 dB louder here and without its low cut), with the filter standing still. Equalizer, own effects, curves and balance do go along.

**Shown by.** node format/s_split.mjs (calls placed(), which the Split button uses in split/index.js:115)

**Seen.** "the recording: {vol: 0.8, pan: -0.3, shared reverb: 0.5, group: Voices, effects: [studio_filter], moves by itself: [fx0.hz]}"; "Vocals: Me and my guitar: {vol: 0.8, pan: -0.3, effects: [studio_filter]}"; "the recording is muted now: true | group turned down to 0.5".

**Cause.** split/place.js:7: ROW = ['vol','tr','pan','strip','rack','duck','lines'] lacks 'send', 'group' and 'moves'.

**Repair.** Add 'send', 'group' and 'moves' to ROW. Tried on a copy: all parts have them.

### format: held

All scripts are in format. fixed/ is a copy of the code with the proposed changes and tried/ the same scripts run against it; no original was changed.

What held, with random songs that carry all new fields at once (everything.mjs):
- Saving and loading: 300 songs, same project, same sound (f1).
- Undo and Redo after the page was closed: 923 steps, all the same (f8).
- 60 songs each through: a section twice and out again, later and earlier and back, empty bars in and out, key and tempo there and back, a group made and taken apart, blocks cut everywhere. Same sound and curves (f2).
- Take Diff: 120 songs. All pieces on is after, all off is before, random switches can always be saved (f3). Only group curves are wrong, see above.
- Blocks to another song: words, slides, sides, breaths, fades, levels and time effects stay (f4). Only fitted loops fail.
- Claude's way: 933 stretches read as text and written back unchanged lose nothing; sections copied onto others are the same (f9b).
- Arranger: 160 finished songs in three versions and 60 loops in three shapes: no throw, all can be saved (f6, f7). Waiting loops go along with a new key.
- MIDI: 80 songs, 144,441 notes at the right time and pitch (f10b). Sonic Pi: 30 songs played in the real Sonic Pi, no error; slides are off by at most 0.02 beat (sp.mjs).
- Project file with a fitted loop, tuned drum, group curve and final limiter opened on another device: identical, and the loop follows a new tempo there (b_file.cjs).
- A fitted loop through tempo, key, cutting, shortening, groups, Make it a song and a section from the other direction (s_loopdoors).
- A recording with an upbeat through every section door (s_upbeat).
- "Makes room for" and "moves with" when drums are moved, removed or get an own channel (s_refs).
- Buttons pressed to extremes: everything I found reachable in the page can be loaded again (s_limits).

Small and left out: pulling Swing to 80 % or more and back to 0 leaves hits that were laid back by hand by 30 % at 10 % (s_swing2); in week 12, 6 notes move by up to 61 ms (s_swing).

### format: not reached

Not tried:
- What somebody who opens a link sees and hears of a song with all new fields (I only read the link code).
- Split in the page with its real networks: I ran only the function that puts the parts into the song.
- Songs kept from Live Jam, and Pitch and time on recordings, with the new fields.
- MP3 and WAV of songs that carry everything, compared by sound with the page.
- Two devices saving at the very same moment, and the list of earlier versions.
- Firefox and Safari: all page runs were in Chromium.

The finding about clips, the ones about split, Make it a song, kits and instruments from other songs were shown with the parts' own functions, not by pressing in the page.

## claude

### claude-2: Opening "Find anything" makes the last section of the song "this" for Claude and for the field at the selection, so "delete this" deletes the Outro.

loses or changes work; chat

**The person.** Presses F (even with Esc right after), or asks "where is ..." / "how do I ...". Later, with nothing selected, says "this is too loud" or "delete this" and means what is playing. The Outro gets quieter, or is gone.

**Shown by.** slot.sh node claude/this-is-outro.cjs (only real keys and clicks)

**Seen.** Before: "The whole song". After F, "mixer", Enter: "About: Outro, bars 126–131". "this is too loud" -> "7 instruments, Outro: 3 dB quieter"; "delete this" -> "Outro taken out". After F, Esc, Ctrl K: "Outro, bars 126–131". For "make this less busy" Claude reads "SELECTED: the section Outro (bars 126–131)".

**Cause.** src/find.js:21 lists the menu of every section. src/chat/index.js:215 (chat.mean(i)) and src/chat/spot.js:62 (spot.clicked(i)) remember the section inside the functions that only list menu entries, so the last one wins.

**Repair.** Remember the section where its menu is really opened (playlist.js:229), not while entries are listed. Tried on a copy: "The whole song" stays, and both sentences go to Claude.

### claude-4: What Claude presses or changes happens the moment its answer arrives, whatever the person has done since or is doing: undo takes back the wrong step, a recording breaks off or lands in another section, five tunes lose their sound.

loses or changes work; chat

**The person.** (1) "That thing with the bass was better before", then "drums louder" while waiting: the answer undoes the drums, and the bass stays muted. (2) Sings while an older question is still open: the answer plays something and the recording ends. (3) Listens to Five tunes: the song plays instead, and the chosen tune is refused.

**Shown by.** slot.sh node claude/undo.cjs ; the same with rec2.cjs

**Seen.** undo: Claude was told "1. Bass, Part 1: muted"; answer "The bass is back.", "Undone, 1 step: Drums, Part 1: 3 dB louder.", "bass muted". rec2: press "play", Verse 1: "the recording HAS ENDED" (1.8 s kept); a tempo change does the same; "Verse 1 taken out": sung in Pre-Chorus 2, "lies in bar 68 (Chorus 2)". Tunes: screen "You hear The big leap", the player has the song at 96 BPM; Enter: "The song has changed meanwhile. Open the tunes again".

**Cause.** src/chat/index.js:148 arrive() and :173 afterwards() do not look at the song the question was about, at app.record.rec.phase, or at an open stage. src/app.js:25 gives every changed song to the player, although the tunes (and the 16 styles) hold it.

**Repair.** While a recording runs or a stage is open, hold the answer's changes and presses until it is over. When the song has changed since the question, make "undo" and "redo" a button instead of pressing them.

### claude-5: Keeping a style in "My tune in 16 styles" writes over the change that Claude made while the styles were open.

loses or changes work; feed

**The person.** Asks Claude something, tries styles while waiting, and presses "Keep this one". Claude's change is gone from the song, but its card and the bar still say it is in.

**Shown by.** slot.sh node claude/feed-loses.cjs

**Seen.** Claude's change came: "Bass 50 % ... tempo 110". Kept: "Your tune is Amapiano now", "Log drum 109 % ... tempo 118". The open change and the card still read "Bass softer, 110 BPM: in".

**Cause.** src/feed/stage.js:35 keep() builds the new song from this.from, the song as it was when the stage opened, without looking whether it has changed. Five tunes checks this (ghost/five.js, keep()).

**Repair.** The same check as in Five tunes: when app.project !== this.from, say so and open again, or build from the song as it is now. The check was tried on a copy: Claude's change stays.

### claude-6: Asked for another pitch of a recorded voice, the operation tells Claude to use "write", and "write" cuts the recording down to one short note.

loses or changes work; ops.js in studio/src (belongs to chat)

**The person.** Says "put my voice up a whole tone". The card says "Voice a tone higher"; most of what was sung can no longer be heard.

**Shown by.** slot.sh node claude/voice.cjs (first part; a dropped loop: loops.cjs)

**Seen.** transpose: 'My voice has hits, not notes: change the hits with "write"'. write: "My voice, bar 5: 1 note changed". Measured in the sound, beats of bars 5 to 8 in which the voice sounds: xxxxxxxxxxx----- -> xxxx------------. A fitted loop of 16 beats became a note of 4.

**Cause.** src/ops.js:198 melodic() calls everything that is not a note instrument "hits", recordings too. ops.js:208 write() takes a recording without a word.

**Repair.** melodic() names recordings as recordings and points to Pitch and time; write() refuses tracks of kind audio. Tried on a copy: the recording stays whole and Claude reads why.

### claude-8: In songs begun with a style an instrument is called "Answer", so sentences about Claude's answer delete, mute or solo it.

loses or changes work; chat (or rack, by another name for the instrument)

**The person.** Reads an answer from Claude and types "delete your answer", or gets none and types "no answer". The page does it at once: the instrument is taken out of the song, or switched off.

**Shown by.** slot.sh node claude/answer.cjs

**Seen.** "delete your answer" -> "Answer taken out of the song" (56 notes); "get rid of the answer" -> the same; "no answer" -> "Answer, the whole song: muted"; "just answer" -> "Only Answer can be heard now". In all of about 900 sentences this was the only group that deleted something nobody had named.

**Cause.** src/chat/plain.js:45 names() takes every instrument name as a word of the wish, and :9 FILLER drops "your". The styles name an instrument "Answer" (rack/seeds.js, seeds-more.js, seeds-last.js).

**Repair.** In read() of plain.js, give sentences with "your / no / just / the answer" to Claude, or call the instrument something that means nothing in a conversation ("Second tune").

### claude-9: In a new song the loop that repeats by itself counts as a selection, so the simplest wishes do something else or cost a question.

silence or a wrong sound; chat

**The person.** Makes a new song, clicks nothing, opens Claude: "About: Part 1, bars 1–8". "faster" goes to Claude. "delete the bass" only mutes it. "transpose up 2 semitones" moves the notes but not the key, and a loop dropped after that is fitted a whole tone off.

**Shown by.** slot.sh node claude/newsong.cjs (New song, Pop, as a person clicks it)

**Seen.** "faster" -> "CLAUDE IS ASKED"; "delete the bass" -> "Bass, Part 1: muted"; "transpose up 2 semitones" -> "6 instruments, Part 1: 2 semitones up", "the song says it is in F major", the Brain hears "G major", then the dropped loop: "A minor to D minor" (for G major it would be E minor).

**Cause.** src/chat/digest.js:82 aim() takes state.loop as marked by the person. It comes from chat/index.js:51 and chat/atonce.js:11, which pass it on although its third entry means "nobody marked it" (app.js:17).

**Repair.** Pass s.loop?.[2] ? null : s.loop in both places. Tried on a copy: "faster" -> "Tempo: 118 to 125 BPM", "delete the bass" -> "Bass taken out of the song", the transposition goes to Claude.

### claude-11: In a song with a dropped loop, the Undo under an answer disappears after a change of tempo or key, and "less than that" no longer starts from the song before.

a dead end or a wrong promise; chat

**The person.** Says "a bit faster": Undo and "Ask Claude instead" stand under the answer and are gone within seconds. After Claude's change of tempo the card says it was "changed further", though nobody did anything.

**Shown by.** slot.sh node claude/loopundo.cjs

**Seen.** Without a loop: buttons "Undo, Ask Claude instead" stay; card "Hear it, Take back"; "less than that": "Tempo 118 to 124", taken back: 118. With a loop: buttons gone 3.5 s later; card "Hear it | Changed further since. Undo goes back step by step."; "less than that": "Tempo 130 to 124", taken back: 130.

**Cause.** src/loop/index.js:89 puts the remade loop in with model.swap, which makes a new project object without a step. src/chat/index.js:93, :102 and :124 compare song objects with === to know whether their change is still the last one.

**Repair.** On a "swap" that leaves the steps as they are, let the chat (and the field at the selection) replace the old song object in its before / after / changed by the new one.

### claude-12: "Make the chords fit my voice" listens to a dropped loop instead of the voice.

a dead end or a wrong promise; chat

**The person.** Sings over the beat, drops a chord loop from a collection, and asks for chords that fit the voice. The page says they fit already. Without the loop it finds new chords for every bar.

**Shown by.** slot.sh node claude/chordsvoice.cjs

**Seen.** Only the voice: "New chords under what you sang: 4 of 4 bars, bars 1-4". The same after dropping "dusty keys" at bar 1: "The chords fit what you sang already.", notes changed: none.

**Cause.** src/chat/fit.js:31 sungIn() takes every recording that is not drums, bass or percussion as sung, and of those the last one on the timeline. A fitted loop (samples[..].of.loop) is one of them.

**Repair.** Leave fitted loops out in sungIn() and prefer the roles vocal and backing, as recordings/sung in press.js do.

### claude-13: Claude is told nothing about the whole mix, about a drum that is switched off or turned down, or about filter and balance curves; a dropped loop is called a tuned recording.

a dead end or a wrong promise; chat

**The person.** Has switched the hats off, put "old radio" on the whole mix or let it fade out, and later asks "why can't I hear the hats" or "why does it sound so thin". Claude reads a song in which all of that is normal.

**Shown by.** node claude/told.mjs ; in the page: loops.cjs and voice.cjs (last part) in the same folder, with slot.sh

**Seen.** "the whole mix like an old radio: Claude reads not one word of it"; the same for a final limiter, a fade of the whole mix to nothing, the kick 20 dB softer, a closed filter, all left, 80 % shared reverb. With the hats off the notes still read "Hat x-x- x-x- x-x- x-xo". A dropped loop: "Tuned recordings: dusty keys". Only the names of the last six steps can give a hint.

**Cause.** src/chat/digest.js:20-45 channel() and overview() never read p.mix, lines.tone, lines.pan, track.send, voice.mute/vol, facts.part (the person's correction in the Brain) or samples[..].of.loop. src/chat/press.js:84 standsNow() takes every sample with "of" for a tuned voice.

**Repair.** One line "Whole mix: ..." from facts.mix and mix.lines; "off" or dB behind the names of the rows; the other curves and the shared reverb in channel(); for a fitted loop its key and tempo instead of "tuned".

### claude-14: Some operations report as done what did not happen: "no longer muted" for a part that stays silent, "6 dB louder" where the instrument does not play.

a dead end or a wrong promise; ops.js in studio/src (belongs to chat)

**The person.** Muted the bass in Verse 1 earlier, asks Claude for something that brings it back, reads "Bass, the whole song: no longer muted", and hears no bass there.

**Shown by.** node claude/unmute.mjs ; node claude/absent.mjs

**Seen.** "mute Bass, on: false => Bass, the whole song: no longer muted | notes heard now: 0" (113 before it was muted). "DONE nothing changed {level, Glockenspiel, Verse 1, db 6}: Glockenspiel, Verse 1: 6 dB louder"; the same for transpose and groove, while mute, clear and copy say "does not play in Verse 1".

**Cause.** src/ops.js:258 mute() for the whole song only sets the switch of the instrument, not its muted blocks or drum rows (the page's own answer does: deed.js heardAgain). level, transpose and groove do not check whether any block was touched.

**Repair.** With on: false for the whole song, do what heardAgain does; in level, transpose and groove say "does not play in ..." when nothing was touched, as mute does.

### claude: held

- Help lines: every example and every value they name, 188 lists on 7 songs (week 1; week 12 in 6/8; a whole pop song; a trap loop; 3/4; 6/8; empty). Only "move" is refused wrongly; everything made can be saved and loaded (examples.mjs).
- About 5,300 random operations on songs with everything in them (fitted loop, voice, own kit, loop cut into pads, group, moving knobs, final limiter, time effects), on only drums and on an empty song: nothing crashed, everything saved, loaded and compiled (fuzz.mjs).
- What Claude reads of an instrument, written back unchanged, changes nothing: 304 of 311 instruments, words with split notes and slides included (noop.mjs).
- "press": about 60 presses each in the finished song, its original, an empty song, a song of one's own, and with a change open; 17 while recording. The original stays protected; deleting, saving, links and other songs wait for the person; "fix voice" and "raw voice" refuse a loop with a true sentence.
- About 900 sentences with nothing, a section, an instrument, a block, notes or bars selected: not / never / don't, questions, moods, typing errors. None recorded or sent anything; apart from "Answer" and the wrong "this", none deleted anything nobody had asked for.
- The fixes marked "tried on a copy" were run in claude/fixed.

### claude: not reached

Real but smaller, left out because of the limit of 14 (scripts in the same folder):
- With Channel Rack, Mixer or Words in front, "zoom in" says "Closer now." and nothing moves: press.js:67, their zoom() is empty (zoom.cjs).
- Basic questions open the wrong place: "how do i stop" -> Tape stop, "how do i go back" -> Time effects, "how do i close this" -> Closed hat, "how do i play" -> Live Jam (talk.cjs with how.json).
- A section renamed while Claude works: its change is left out as if the place were gone (voice.cjs).
- Changing the key says "recordings stay as they were sung" although a fitted loop moves along (loops.cjs).
- "check mix" in an empty song reports "Claude has answered in the Claude panel." as its result (press.cjs empty).
- "Copy this song" is offered as a button for a finished song and then refuses (press.cjs original).
- Notes loosened to just before a bar line are shown as count 5 and refused when written back (noop.mjs).

Not reached: the real Claude service (only the stand-in and its documentation), Safari and Firefox, the phone layout, "fix mix", "finish sound" with an instrument on solo, a film in Clip, and two windows of the same song.

## hands

### hands-1: On the page Words the arrow keys, Backspace and Ctrl A, V, X still work on the blocks of the timeline, mostly without a word.

loses or changes work; words

**The person.** I click a line on Words, press "Hear it over and over" (or Play), then Arrow down for the next line: the vocal block chosen in the timeline goes a semitone down, silently. After Play, Backspace deletes that block although my line is still marked. With no line chosen, Ctrl A and Backspace empties the whole song, and Ctrl V with a lyric in the clipboard pastes a block.

**Shown by.** slot.sh node hands/words4.cjs ; the same with hands/words3.cjs. By hand: choose a block of Lead vocal, tab Words, click a line, "Hear it over and over", Arrow down.

**Seen.** words4: after "Hear it over and over", ArrowDown: block pitch 0 -> -1, same line still chosen, steps ["pitch down"], no message. After Play: ArrowDown twice -> pitch -2, Backspace -> block "gone", "1 block deleted". words3: Ctrl V: blocks 252 -> 253; ArrowRight twice: chosen block at beat 156 -> 157 -> 158, no message; Ctrl A, Backspace: blocks 0, "252 blocks deleted". Picture hands/pics/words4-t.png: line marked, vocal block at -2.

**Cause.** studio/src/words/sheet.js:185: key() only takes Up and Down, and only when no line is chosen. Everything else falls through to main.js:158-163, where every panel except Notes means the blocks. main.js:148 takes the keyboard from each clicked button, so the field of the chosen line no longer has it. Channel Rack (rack/index.js:142-149) and Mixer (mixer/panel.js:109-111) hold these keys, Words does not.

**Repair.** In key(): with a line chosen, give the keyboard back to its field and let that handle the key; without one, return true for arrows, Delete, Backspace and Ctrl A, C, X, V, D.

### hands-3: A line typed on Words but not ended with Enter is not in the song when a menu is opened next: clip and files have the old words, and another song chosen there loses the line.

loses or changes work; words

**The person.** I type a new hook line and choose Export, "The hook as a video to post": Words shows "Zebra time again", the clip beside it sings "It's day one again!". Or I type a line and choose another song in the song menu: when I come back the line is gone, without a word. "Copy the text" gives the old line, too.

**Shown by.** slot.sh node hands/typed.cjs ; also typedclip.cjs and typedcopy.cjs in the same folder

**Seen.** typed: another song chosen: kept here false, online false, no message; back in week 1: "Fireworks in the gutter, sky still black and blue". Export, Project file only: sung false, still being written true, "Done: ... is saved". typedcopy: button "Copy the text" gives "Fireworks ..." while the song a moment later has "Yellow zebra ..."; from the menu of the section the song never gets it. Picture hands/pics/typedclip-menu.png shows both texts side by side. With Clip pressed at the right edge the new words are there.

**Cause.** studio/src/words/sheet.js:83: when the field loses the keyboard it waits 120 ms and then does nothing if any menu is open (meant for "Rhymes with"); nothing makes up for it later. sheet.js:19 forgets the field when another song opens. copied() (sheet.js:160) reads the song before the 120 ms are over.

**Repair.** Skip only for a menu opened from a button inside the line; otherwise sing the line at once. Call leave() first in copied() and before another song opens.

### hands-5: With FL Studio's keys on, C cuts a block inside an open change, S in the Mixer does not solo, and L says the opposite of what it does.

loses or changes work; src (keys.js)

**The person.** A change is open and Help says "C leads to the next one". With FL keys on, C cuts the chosen block instead (Shift C still steps back). In the Mixer S only says "To cut a block at the playhead, press C". L switches to the open loop and says "The whole song plays".

**Shown by.** slot.sh node hands/flc.cjs ; also flrack.cjs and fll.cjs in the same folder

**Seen.** flc: FL off, C: "1 of 7: Bars 1-5 taken out", blocks 150 -> 150. FL on, C: blocks 150 -> 151, step "split block". flrack: FL on, S in the mixer: solo false -> false, says "To cut a block at the playhead, press C"; FL off: solo true. fll: switch stands on "Loop", message "The whole song plays"; switch on "Song", message "Only the open loop plays", at every press (picture hands/pics/fll.png).

**Cause.** studio/src/keys.js:50: FL's table goes before the keys of Take Diff (takes/index.js:185) and of the panels; only B has an exception. keys.js:39: S is the live state, so S.mode is read after app.set has already changed it.

**Repair.** In keys.js:50 leave C to an open change as B is, and S to the Mixer while it has the keyboard. In L choose the text before app.set.

### hands-8: On a phone the tabs Song, Notes, Words, Rack and Mixer light up but show nothing while a tool is open; what Find anything and New song open stays behind it, too.

a dead end or a wrong promise; src (shell.js)

**The person.** Sound Finder is open. I tap Words: the tab lights up, Sound Finder stays. The same with every tab, with "Mixer" chosen in Find anything, and after New song: my new beat plays, its Channel Rack is lit but not to be seen. Only the cross of the tool helps.

**Shown by.** slot.sh node hands/tabs.cjs ; also phonego.cjs in the same folder (390x780, real taps)

**Seen.** tabs: Words tapped: lit "Words", tool "sounds", in the middle of the page "16 sounds ...". phonego: Find anything, Mixer: lit "Mixer", in front: the tool "Sound Finder"; New song made: lit "Channel Rack", in front: the tool "Sound Finder". Pictures tabs-phone-song.png and phonego-newsong.png in hands/pics.

**Cause.** studio/src/shell.js:36 go() and the tab Song (shell.js:64) only set the panel; below 700 px an open tool fills the whole place (style.css:190). Only tune/index.js:34 and 94 hide the tool themselves.

**Repair.** Where the tool fills the place, go() and the tab Song hide it.

### hands-9: The bar of an open change lies on buttons and a row that no scrolling brings out from under it.

a dead end or a wrong promise; src (style.css)

**The person.** A change is open and I want to hear one instrument alone: all M and S in the Mixer are under the bar (1366x768, 1200x660, 844x390), and so are Level, Pitch, Side, Late and Hands in the Channel Rack. Sideways the last instrument of the timeline stays hidden however far I scroll. On the upright phone the whole strip of tools is gone, also Changes, where the bar says my old song is kept.

**Shown by.** slot.sh node hands/lastrow2.cjs ; the full list: the same with cover.cjs big,low take and cover.cjs phone,side take

**Seen.** lastrow2, 844x390, scrolled to the end: bar 333 to 385, "Effects: 339 to 385, behind the bar"; M of Harmony pressed where it is: mute false -> false. cover, 1366x768: "Bass: solo" covered by button "Idea 2", "Level" covered by the bar; phone: button "Changes" covered by button "Idea 2", also when scrolled there. Pictures cover-take-big-desk-mixer.png, lastrow2-side-week1.png and cover-take-phone-desk-notes.png in hands/pics.

**Cause.** studio/src/style.css:153-164: the bar is fixed over the lower edge, and no panel gets room for it while a change is open. The README says that it lies over the page, not that something becomes unreachable.

**Repair.** While a change is open add room of the bar's height at the end of what scrolls (moves nothing), put M and S of the Mixer above the fader, and on the phone set the bar above the strip instead of on it.

### hands-10: After a click on a line of Words, and in every text field, FL's F5 to F9 and Ctrl S, Ctrl R, Ctrl Y are left to the browser.

a dead end or a wrong promise; words, and src (main.js, keys.js)

**The person.** FL keys are on. I click a line on Words to hear it and press F6 for the Channel Rack: nothing. F5 (the timeline) and Ctrl R are then the browser's own keys for loading the page again, which would lose a line I am typing. Ctrl S, which the page promises to answer, is the browser's save window.

**Shown by.** slot.sh node hands/fkeys.cjs ; other fields: fields.cjs in the same folder (some minutes; may stop at its time limit)

**Seen.** Timeline: F6 opens the rack, F9 the mixer, Ctrl S says "Already saved". "Words, a line clicked": F5 to F9, Control+s, Control+r, Control+y: "nothing LEFT TO THE BROWSER"; the same while writing on Words and to Claude. fields: "Ctrl S taken by the page: false" in all fields tried. What the browser then does cannot be seen in this headless one.

**Cause.** studio/src/words/sheet.js:87: typed() stops every key, also those that are no text, although the line only looks chosen (its unseen field has the keyboard). main.js:155 returns for every field before the page's keys are asked.

**Repair.** Ask for F5 to F9, Ctrl S and Ctrl R before the check for a text field, and let typed() pass on what it does not use.

### hands-12: The window All keys promises two things that are not so: R records, and what is not listed never changes the song.

a dead end or a wrong promise; src (keys.js), and record

**The person.** FL keys on, a new trap song, its Channel Rack is open. I press R to record: the kick gets another pattern. In the panel Play R plays a note, while the button "Record notes" still says R (and Z, X for the octave buttons, "The letters A to L play notes"). Shift S cuts a block, Shift M mutes it, N adds a note, ] fades it: none of them is listed.

**Shown by.** slot.sh node hands/rrack.cjs ; also flplay.cjs and unlisted.cjs in the same folder

**Seen.** rrack: "Record | R | R"; Kick X-----x---x----- -> x---x-x---x-----, "A new idea for Kick, in all 2 bars of the loop", recording idle. flplay, FL keys on: R: note [53], idle -> idle; tooltips "An octave lower -> Z; Record notes -> R". unlisted, FL keys on and off: Shift S "split block", Shift M "mute block", Ctrl Shift D "duplicate 1 block", Ctrl Shift X "delete 1 block", ] "fade out", N "add note": all "not listed".

**Cause.** studio/src/keys.js:17 lists R without the exceptions in rack/index.js:149 and record/piano.js:25; record/piano.js:39 and 46 write Z, X and R whatever keys are on. keys.js:58 makes the promise, but main.js:156-164 ignores Shift, and Shift or Alt beside Ctrl.

**Repair.** Say "not in the Channel Rack" at Record, as is done for T; take the tooltips from the keys that are on; list N, [ and ]; ignore letters with a modifier that is not listed, or drop the sentence.

### hands: held

Held, all at 1366x768 unless said:
- Letters, digits, Space, Delete, arrows, Home/End, signs, with and without Shift, Alt, Ctrl, FL keys off and on: in the fields tempo, loop name, Words, the word over a note, Clip's first line, Sound Finder, Claude and Ctrl K they only type (Ctrl S and the F keys are finding 10). Brain and the Arranger's wish: with FL keys off only, the run then hit its time limit.
- On the screens Five tunes, 16 styles, Sing it, All keys, Help, Find anything, Ctrl K and an open menu (Enter and Escape were left out of the key list): no key reaches the song. Escape closed each one and gave the keyboard back.
- Mixer and Channel Rack keep Delete, Ctrl X and Ctrl V away from the timeline (only Alt Delete slips through the Mixer).
- Escape closes one thing at a time: note, slides, curve, pads, trial sound, several blocks.
- Menus of block, note, section, knob, Words, Export, More, rack Ideas and Add stay inside the window in four sizes. The bar for drawing a knob's curve fits in all four.
- Clip: Space, and new words when opened at the right edge. The Start page in four sizes: nothing covered. No page errors in any run.

Seen as well, too small for the list:
- "What changed" opened with the mouse does not close with Esc; the chosen block is let go instead (esc1.cjs).
- The block of a fitted loop cannot be dragged by its tag (looptag.cjs).
- With Clip open, a click on the bar numbers inside the bracket does nothing (clipkeys.cjs).
- Only with the keyboard one cannot get past the timeline in a song of one's own: Tab builds a whole song there (tabwalk.cjs).
- "Clip" in the Arranger cuts the song from 3:07 to 0:30, the tool Clip makes a video. Help says "Take Diff" where the edge says "Changes", and has no entry for the Mixer (twoclips.cjs).
- Sideways "Guide tune: soft" (Sing it) and "Ask Claude for one more" (Five tunes) are wider than their buttons.
- With Play open, letters on Words play notes when no line is being written (wordsplay.cjs).
- Undo pressed while a line is being typed takes back the line before it (typed.cjs, case 1).

My matrix runs (matrix.cjs, readm.cjs) list every key that changes the song on seven surfaces.

### hands: not reached

- A real phone: its on-screen keyboard (only a smaller window was tried) and the back gesture. The page adds no steps to the browser's history, so I expect that back leaves the page even with a tool or Sing it open; not tried.
- Safari and Firefox. In Safari on a Mac a clicked button gets no focus as far as I know, so on the friend's page the keys may leak right after the first click on Play; not tried.
- What the browser itself does on F5, Ctrl R and Ctrl S cannot be shown headless; only that the page leaves these keys to it.
- Not tried: the menu key and Shift F10 on each surface, the tab Voice with recordings, Live Jam with FL keys, the dialogs for own kits and sounds in small sizes, the kit menu on the two phone sizes (my script could not open it there), two windows at once.
- The claim that my own link on another computer saves over my song rests on the stand-in database, where the visitor may write.
- Claude was only a stand-in with fixed answers. Nothing about sound was judged, only places, volumes and which song the player holds.

## sound

### sound-1: Work that ends later (Claude's words, Claude's own Play, Mix Doctor) starts the song by itself. That cuts off a recording that is running, or plays over a jam.

loses or changes work; words (also doctor, chat)

**The person.** Asks Claude for the words of Verse 2 ("That can take a minute") and sings Verse 1 meanwhile. When the words come, the singing is cut off. In Live Jam the song starts on top of the band. Space does not stop it, and it plays on after Esc. The same happens when "Finish the sound" was pressed before recording, or when Claude answers a question by pressing Play.

**Shown by.** Each through slot.sh node: sound/i01.cjs sing | i01.cjs jam | e02.cjs | g01.cjs record 0.6 (the last one takes 2 to 4 minutes)

**Seen.** i01 sing: singing {"step":"on","beat":14.2}, after the words have come {"step":"saving","beat":16.4,"whole":64}, screen "You were cut off in bar 14. What you sang before is kept." i01 jam: peak 0, then 0.613 from the song at bar 54; Space: still on; jam closed: still on at bar 56. e02: recording at 4 s, answer, "saving" at 4.2 s, the song plays at bar 78. g01: "98800 edit Finished sound, 99282 loop [432,464] true, 99402 [null saving new]".

**Cause.** words/sheet.js:170 (song.to(lines[0].from, true)), doctor/final.js:28 and doctor/index.js:65 (loop() at line 69 sets the repeat and plays), chat/press.js:55. record/recorder.js:16-17 takes every jump and every new repeat for the person's wish and ends the recording. Nobody asks whether something is being recorded or a full-screen page is open.

**Repair.** One question in app.js: engaged = a dialog[open] or #singing is there, or the phase of record.rec or record.hands is not idle. The four places neither play nor set the repeat while it is true. Tried in a copy: the takes ran on and the jam stayed silent.

### sound-2: "Keep it" writes the movement of a fader or knob into the wrong bars while the clip plays, or while only the open loop plays.

loses or changes work; mixer

**The person.** Listens to the clip, or to the open loop alone (Loop), rides a fader in the Mixer and presses "Keep it". The ride lands in the first bars of the song. The lead vocal there gets quieter, and the hook that was heard gets nothing.

**Shown by.** slot.sh node sound/c03.cjs clip lead (or: loop lead)

**Seen.** Clip: playhead at bar 110.2, message "Volume was moved Keep it, bars 1 to 12", curve "bar 1.7: 100 % ... bar 6.4: 19 % ... bar 12.9: 100 %". Loop: the open block stands at bar 35.75, message "Keep it, bars 1 to 2". With the song playing normally it is right ("bars 35 to 40").

**Cause.** mixer/moving.js:28, 60, 64 and 68 use player.position. That counts from the start of the clip or of the loop. The place in the song is app.spot.

**Repair.** Use app.spot ?? app.player.position in these four places. Tried in a copy: "bars 108 to 125" and "bars 35 to 37".

### sound-3: Opening Five tunes puts a change into the song that the person had turned back to Before.

loses or changes work; ghost

**The person.** Hears a change, presses Before because the old one was better, and opens "Five tunes for this hook". The change is in the song again and counts as kept, also when Five tunes is closed with Esc.

**Shown by.** slot.sh node sound/m01.cjs before

**Seen.** Before pressed: {"shown":"Before","asItWas":true}. Five tunes opened: {"shown":"no open change","asItWas":false}. Closed with Esc: asItWas false, message "Kept Undo", steps ["Chorus 1, played differently"].

**Cause.** ghost/five.js:64 calls app.takes.keep() whatever is on the screen. The rule of Take Diff is: a version is kept, Before means taken back. The hook is also worked out before that call, from the other version.

**Repair.** At the top of open(), before hookOf: takes.settle(open.shown < 0 ? 'back' : 'kept', { quiet: true }). Tried in a copy: the song stays as it was.

### sound-4: When something arrives in the song by itself (Claude's answer, a loop that has been fitted), Five tunes and My tune in 16 styles lose the player. Keep then fails, or throws away what arrived.

loses or changes work; ghost and feed

**The person.** Asks Claude for something and opens Five tunes. The answer comes: the old tune is heard while the screen still says "You hear The big leap", and Enter closes the page without keeping it. In 16 styles the intro of the song plays under "Drum and bass". A style that is kept takes the tune from before Claude's change, while the bar still says that the change is in the song. The same happens in Five tunes when a loop has been fitted after a tempo change.

**Shown by.** slot.sh node sound/e01.cjs tunes (or: feed, feedtune); f01.cjs tunes for the fitted loop

**Seen.** tunes: lead 66 71 76 76 71 64 73..., after the answer 64 68 71 73 76..., "is it the song itself: true", screen "You hear The big leap"; Enter: "The song has changed meanwhile. Open the tunes again". feed: screen "Drum and bass", heard "Lead vocal, Harmony, Gang shouts, Synth answer, Guitars...". feedtune: tune 67 72 76 74, after Claude 71 76 80 78, style kept 67 72 76 74, bar "Claude: The tune a third higher / In your song now. It stays unless you undo it".

**Cause.** app.js:25 gives every new version of the song to the player. rack/preview.js:10 puts its own version back, ghost/five.js and feed/stage.js do not. five.js:42 refuses because app.project is another object; feed/stage.js:37 builds from the song as it was when the page opened.

**Repair.** Both listen to app.model as rack/preview.js:10 does: put their own version back into the player and work from app.project from then on. Tried in a copy for Five tunes: the tune plays on, and Keep leaves both changes in the song.

### sound-5: When Claude's change moves the sections while somebody records or sings, the recording lands in another section.

loses or changes work; record

**The person.** Asks Claude for four more bars before the intro and sings Verse 2 while it thinks. The change arrives in the middle. Afterwards the voice lies four bars early, over the end of Chorus 1, and the page says only "Recorded".

**Shown by.** slot.sh node sound/y01.cjs record (or: sing)

**Seen.** While recording: {"verse2":"bar 52"}. Claude did: "4 empty bars at bar 1". Afterwards: {"verse2":"bar 56","recording":"bar 52, in Chorus 1"}. The same in the panel Recording and in Sing it.

**Cause.** record/recorder.js:17 ends a recording for another tempo or repeat, but not when sections move. recorder.js:112 places the take at this.from, the beat from before the change; sing/screen.js:60 does the same.

**Repair.** End the recording as for a new tempo when project.sections changes, and place it at follow(song at the start, song now, [from, from + 0.01]). Tried in a copy for the panel Recording: "bar 56, in Verse 2".

### sound-6: After a style is kept in My tune in 16 styles, a song whose tune is shorter than the song goes round with four bars of silence.

silence or a wrong sound; feed (the line is in studio/src/model.js); loop for Start from a loop

**The person.** New song (8 bars, goes round), a hummed tune of 4 bars, then 16 styles, where it goes round without a gap. After "Keep this one" the song is 4 bars long, but Repeat still covers 8: four bars of music, then nothing, every round. "Start from a loop" with a loop of 4 bars gives the same silence.

**Shown by.** slot.sh node sound/bb01.cjs empty (or: pop); bb02.cjs for Start from a loop

**Seen.** "the tune is 4 bars long, repeats [0,16]"; kept: "4 bars", loop [0,32], looping true. Loudest moment in bars 1 to 7: 0.65 0.71 0.78 0.84 0.11 0.0001 0. Start from a loop, bars 1 to 7: 0.48 0.47 0.48 0.34 0 0 0.

**Cause.** model.js:477, follow(): the new section has the number of the old one, so a repeat up to the end of the old section stays at beat 32 although the section now ends at 16 (called after feed/stage.js:37). For Start from a loop: loop/index.js:48 takes over tempo and key, but the empty song stays 8 bars long.

**Repair.** In follow(): a stretch that ended with its section ends with it afterwards, too. Tried in a copy: Repeat becomes [0,16] and all bars sound. In drop() for an empty song: make the song as long as the loop (not tried).

### sound-7: With the Clip panel open, playing or paused, other parts that play go wrong: "Play before, then after" never comes to After, Five tunes runs out of the hook, 16 styles falls silent on a phone, "Hear without" plays the intro.

silence or a wrong sound; clip (one line each in mixer and rack)

**The person.** Has the clip on the screen and tries something in the panels below. Before and after: only Before, on and on through the song. Five tunes: the tune once, then the rest of the song. On a phone, 16 styles: the tune once, then silence. Hear without in the Mixer: the intro sounds while the playhead shows bar 111. Play it in on the pads: the song plays, but taps are not written. The other way round, opening the Clip while before/after or a recording runs plays the song from bar 1 under a picture that stands still.

**Shown by.** Each through slot.sh node: sound/c02.cjs compare (and: compare without) | c01.cjs clip | u01.cjs | c04.cjs without | c04.cjs pads | h01.cjs compareclip | ee01.cjs

**Seen.** compare: loop null, "You hear Before" from beat 139 to 220 in 28 s; without the clip "You hear Idea 1" after 10.5 s. Five tunes: loop null, beats 140 to 184 without going back (without the clip it returns at 168). Phone: "33.94, 0 silent, 0 silent", button still "Pause". Hear without: at 111.3, sounding section "Intro". Pads: after a tap {"depth":0}. compareclip: Clip opened, plays the song at bar 1.3, panel "0.0 of 24.3 s".

**Cause.** clip/live.js:22-23: whoever calls play(beat) ends the clip through forget(), which replaces the repeat the caller has just set with the song's own (none). clip/live.js:15 sets clip and repeat before play(), where the comparison or the recorder end themselves and put the song back. mixer/panel.js:175 and rack/pads.js:56 do not end the clip at all.

**Repair.** forget() leaves pattern and repeat alone when the player no longer has the clip, and Live.play() first pauses what plays. Hear without, the pads and Five tunes call app.clip?.panel?.live.end() first, as rack/preview.js:17 does; that also keeps the playhead, which otherwise ends at bar 3. Tried in a copy: before/after, Five tunes, the phone, the pads and opening the Clip all work; Hear without ends the clip and stays silent instead of playing the intro.

### sound-8: A loop of one's own that is tried in the Sound Finder sounds in another key and at another speed than what "Add" puts into the song.

silence or a wrong sound; sounds

**The person.** Has a chord loop (100 BPM, A minor) and a song in F minor at 142 BPM. Tried in the list, it sounds in E flat minor and at half the speed, out of tune with the song. After Add it is in F minor at 142 BPM. By ear one would throw it away.

**Shown by.** slot.sh node sound/n01.cjs

**Seen.** The file, first chord: A3 C5 E4. Tried: Bb3 Eb4 F#3, rate 0.71. After Add: "fits: 100 to 142 BPM, A minor to F minor", first chord Ab3 Ab4 C4.

**Cause.** sounds/panel.js:34 tries it with trial(), which plays the file faster or slower (sounds/library.js:37, looped()), so the pitch moves with it. Add (panel.js:48) goes through app.loops.use, which stretches it and moves it into the key.

**Repair.** For an own loop without a place of its own, let app.loops make the fitted sound first and try that one. Until it is there, say "Fitting it to the song". Not tried.

### sound-9: The keys of the panel Play are silent after another song has been opened, until the song is played once.

silence or a wrong sound; record

**The person.** Has the panel Play open, chooses another song and presses keys, on the computer or on the screen: nothing is heard and nothing is said. After Play was pressed once they sound.

**Shown by.** slot.sh node sound/o01.cjs

**Seen.** Play opened: 0.2357, 0.2219, 0.2152. Week 12 chosen: "three keys: 0, 0, 0 {status: ready, session: false}", a key pressed with the mouse: 0. After the song was played once: 0.1357, 0.1346, 0.1384.

**Cause.** player.js:25, load() takes the instruments away but leaves the status at ready. record/piano.js:19 wakes the player only when the status is not ready, so player.press() finds no session and returns null.

**Repair.** In piano.js: call awake() also when there is no player.session, and once when another song opens while the panel is shown. Tried in a copy: the keys sound at once.

### sound-10: With the finished sound on the whole mix, one's voice right after Stop in Sing it is much too soft and jumps up when the engine takes over.

silence or a wrong sound; sing

**The person.** Has pressed "Finish the sound", sings a hook and presses Stop. For one to three seconds the voice is far behind the band, then it is suddenly 7.5 dB louder.

**Shown by.** slot.sh node sound/j01.cjs finish 3 (hook), j01.cjs finish (verse), j01.cjs plain

**Seen.** Engine against page: plain -1.3 dB, finished sound in a verse 4.4 dB, in a hook 7.5 dB (0.131 before, 0.310 after). The finish had a Final limiter with push 8.3 dB and a volume curve of the whole mix.

**Cause.** sing/echo.js:19 counts only the volume of the mix and the song's own level. The push of a limiter (mix.rack) and the curve of the whole mix (mix.lines.vol) are missing.

**Repair.** Multiply the level by the push of studio_end and studio_limit in mix.rack and by lineAt(mix.lines.vol, beat). Tried in a copy: -0.6 dB.

### sound-11: In My tune in 16 styles the tune is silent when a volume curve is drawn for its instrument at the start of the song.

silence or a wrong sound; feed

**The person.** The lead comes in slowly: its volume is drawn from zero at the start to full in the hook. In 16 styles only the bands are heard, never the tune, and a kept style is without it, too.

**Shown by.** slot.sh node sound/s01.cjs

**Seen.** No curve: {"theTuneAlone":0.7018,"everything":0.5168}. With the curve [[0,0],[40,0],[136,1]]: {"theTuneAlone":0,"everything":0.5168}. The tune is taken from Chorus 1, where the curve is at 1.

**Cause.** feed/dress.js:35, bare() moves the tune from the hook to beat 0 and drops the settings of the whole mix, but leaves the curves (lines) of its instrument at the beats of the song.

**Repair.** Take lines and moves off the instrument in bare(). Tried in a copy: 0.7018 again.

### sound-12: A tap on the pads is 7 to 9 dB louder than the same hit in the loop afterwards.

silence or a wrong sound; rack

**The person.** Taps a beat on the pads and hears it strong. When the loop comes round, the same hits are much weaker than they were under the finger.

**Shown by.** slot.sh node sound/cc01.cjs trap

**Seen.** Both at the usual level, measured where they leave the page. Kick: tapped 0.4222, in the loop 0.1410 (9.5 dB). Clap 7.9 dB, Hat 7.3 dB, Open hat 7.5 dB.

**Cause.** rack/kit.js:7 inherits the outlet of Live Jam: jam/stand.js:22 mixes with amp 2.4 (7.6 dB), made for the band on its own stage.

**Repair.** Give the pads an outlet of their own with amp 1 instead of 2.4. Tried in a copy: 0 to 2.3 dB apart.

### sound-13: After a sound was tried or used, or while an idea of Next is heard, a click on another bar only starts the same few bars again.

a dead end or a wrong promise; sounds (the line is in studio/src/actions.js)

**The person.** Tries a sound in the Sound Finder, presses "Use it" and clicks on bar 52 to hear it there. The song jumps back to bar 11 and goes round bars 11 to 14, although Repeat is off. "Play from here" in the menu of a section does the same. Only stopping frees it.

**Shown by.** slot.sh node sound/d01.cjs use use (or: use try); m01.cjs ripple for an idea

**Seen.** used: loop [40,56], looping false. A click on bar 52: at 11.2. Play from here, in the menu of Verse 2 (bar 52): at 11.3. Idea heard in bars 51 to 58, a click on bar 41: at 51.2.

**Cause.** sounds/panel.js:36 and ghost/line.js:91 put a repeat of their own into the player. After Use it, panel.js:54 leaves it there. actions.js:154, to(), knows only the repeat of the page, and player.js:70 pulls every start back into the player's repeat.

**Repair.** In actions.js to(): when player.loop is not the repeat that the page shows, put that one back before going there. Tried in a copy: the click goes to bar 52, and to bar 41 with the idea still heard.

### sound-14: In Five tunes and My tune in 16 styles, Space after a click presses the clicked button again instead of Pause.

a dead end or a wrong promise; ghost and feed

**The person.** Clicks "Five others", hears a good one and presses Space to pause. Five other tunes come, the good ones are gone, and the music plays on. In 16 styles Space goes to the next style. After "Other chords", Enter changes the chords again instead of keeping the style.

**Shown by.** slot.sh node sound/q01.cjs

**Seen.** Five others clicked: "chant-4 leap-2 answer-1 tumble-1 off-1". Space: plays true, "chant-5 leap-3 answer-2 tumble-2 off-2", button "Pause". 16 styles: Next style clicked "Drum and bass", Space: "Lo-fi", plays true. Other chords, then Enter: "still open".

**Cause.** ghost/five.js:46 and feed/stage.js:59 leave Space and Enter to a focused button, and the clicked button keeps the focus. The page's own rule (main.js: a clicked button leaves its keys to the song) leaves out dialogs.

**Repair.** After a click with the mouse or a finger (e.detail > 0), put the focus on the list or the card. Tried in a copy: Space pauses and goes on, Enter keeps.

### sound: held

All runs were in Chromium, with every loudspeaker output of the page measured. Scripts are in sound; the changed copy for the fixes is its folder fixed/ (put FIXED=1 before the command).

What held:
- Song, loop alone, before/after, a tried sound, Hear without, clip, pads, each crossed with: another song, Space, Esc, an edit, Original, a click on the bar numbers, New song opened and closed, jam opened and closed (r01.cjs). Apart from the findings, the player is the song's again, silent when it should be, with playhead, repeat, volume and tempo as before.
- 511 chance presses in 4 runs, with a Final limiter and an effect on. After Esc and Stop nothing hung and nothing sounded, 87 times out of 87 (monkey.cjs).
- Count-in of Record notes, Record and the pads, broken off in 7 ways: the clicks stop (dd01.cjs).
- A running recording and New song, another song, jam, Five tunes, 16 styles, Original, Loop, Repeat, tempo: the take is kept, in its place or under "Not in this song" (ff01.cjs).
- A held key of Play while another panel opens; a fitted loop with tempo, key, three times Undo and Redo while it plays; a voice sung while a change is open, then "Undo this change"; a note clicked while the clip is paused; opening another song while the finished sound is open.

Smaller faults, shown but left out for room:
- With an instrument on solo, all five tunes are silent while the screen says "You hear ..." (aa01.cjs).
- With a finished sound not yet kept, the styles in New song play 5 dB softer; the new song then jumps up (h01.cjs evened new).
- "Hear without" stays lit while the effect is heard again, after a sound was tried or New song was closed (k01.cjs without).
- With Loop on, opening and closing the Clip leaves Song mode at bar 1. After 16 styles, switching back to Song puts the playhead at bar 3 instead of 76 (h01.cjs loopclip, v01.cjs songat).
- "Original" pressed while the clip plays: the original plays from bar 3 (r01.cjs original).
- A sound that is being tried, and before/after in turn, end by themselves when a fitted loop arrives (f01.cjs sound, compare).

### sound: not reached

Firefox, Safari and a real phone; a real microphone or headphones; a band that is really playing in Live Jam against the other parts (only an idle jam was crossed); the stems' own playback in Stem separation; Hum it and Beatbox it when something arrives in the middle; lock-screen buttons; two windows. The machine was busy with other agents (load 3 to 28), so waiting times are not those of a laptop: fitting a loop of 38 s took 29 to 44 s here. "Finish the sound" cutting off a recording was shown in the panel Recording only; in Sing it the recording was over before the finish came. Untried fixes: the own loop in the Sound Finder, the length of the song in Start from a loop, 16 styles when something arrives, the place of a take in Sing it.

## world

### world-1: With a fitted loop in the song, a second window or device that nobody touches asks 'Changed in two places', and closing that question puts its old state over the newer work.

loses or changes work; src (store.js)

**The person.** I have the song open in two windows, or on laptop and phone. I change the tempo in one and work on there. The other one asks which version I want, although I did nothing in it. Later I press Esc there (or the highlighted button), and in the window I worked in everything since the tempo change is gone from the screen, without a word. Undo and 'Earlier versions' still have it.

**Shown by.** S=/tmp/claude-0/s/704629355729/scratchpad/joints; $S/slot.sh node $S/world/t3b-two-lost.cjs (the loss); $S/slot.sh node $S/world/t3-two.cjs 8 (how often); $S/slot.sh node $S/world/t13-devices-loop.cjs (two devices)

**Seen.** 'window B asks after 1 change(s) of the tempo in window A: Changed in two places | Another version of this song was saved on ...'. A before: title 'Two windows, much better', 18 blocks. After Esc in B, A shows title 'Two windows', 9 blocks, last step 'saved version', message ''. How often in two windows: asked 2 of 3, 2 of 5, 3 of 8 tempo changes. Also seen in the one run with two devices.

**Cause.** src/loop/index.js:87-89: every open window makes the loop's new sound itself and swaps it in. src/store.js:30 takes that swap for unsaved work, and arrived() (store.js:61-68) asks without looking whether both versions are the same song. src/tune/voicing.js:97-102 works the same way for a tuned voice; one run with a voice gave no question.

**Repair.** In arrived(), before ask(): if the version that came is the same song as the one on the screen (same(), as take() already does), take over its time and ask nothing. Tried in a copy (world/fix/studio/src/store.js, 'twin'): 0 questions in 8 changes.

### world-2: A tab that still runs the older page (0de00a3) cannot read a song with a fitted loop, and one change made there throws the loop and all later work out of the song.

loses or changes work; loop and src (model.js, store.js)

**The person.** An older tab is still open. I drop a loop in the new page; the old tab says the song could not be read. I change the tempo in the old tab, and in the new one the loop and the new title are gone, without a message. Undo and 'Earlier versions' still have them. If I open the song in the old page, it says 'This song could not be found'.

**Shown by.** S=/tmp/claude-0/s/704629355729/scratchpad/joints; $S/slot.sh node $S/world/t4b-old-edit.cjs; $S/slot.sh node $S/world/t4-old.cjs reopen; node $S/world/t33-field.mjs

**Seen.** Old tab: 'The saved version of this song could not be read. You see the original; a backup of the saved version is kept.' New tab before: tracks '...,Bell,chords 100bpm', loops 1. After one tempo change in the old tab: tracks '...,Bell', loops 0, last step 'saved version', message ''.

**Cause.** src/model.js:494-495: the loop's facts stand in samples[x].of, where the older check demands 'notes', so it refuses the whole song. Then store.js:84 unread() lets that tab go on and save over the version it could not read. The new code has the same unread(), so the next new field will do this to today's tabs.

**Repair.** Put the loop's facts under a field of their own (checked: the older page reads the song with samples[x].fit). In unread(): do not save over that version, offer 'Load the page again' instead.

### world-4: In Safari's engine (every iPhone) a file that was lost once is never asked for again: Play stays silent for the whole visit, and 'Try again' or 'Close it and open it again' cannot help.

silence or a wrong sound; src (engine.js, main.js), clip

**The person.** On the iPhone the connection drops one file while the page loads. Later the connection is fine. I press Play: 'The sounds could not be loaded. Is the connection working? Try again'. I press Try again as often as I like, nothing plays. The Clip panel says 'Close it and open it again', and that never works either; the same with 'MP3 file'.

**Shown by.** S=/tmp/claude-0/s/704629355729/scratchpad/joints; $S/slot.sh node $S/world/t17-play-retry.cjs webkit; $S/slot.sh node $S/world/t11-retry-others.cjs webkit (with 'firefox' the second try works, in Chromium too)

**Seen.** WebKit: 'press 1: playing false, status failed, ... file asked for: 0', the same for press 2 and 3. Clip: 'line back, closed and opened again (2): This panel did not arrive. Is the connection working? Close it and open it again. file asked for: 0'. MP3 again (2): file asked for: 0.

**Cause.** WebKit remembers a failed import() as long as the page is open. src/engine.js:9 library() repeats the same import, and so do clip/index.js:7 and 10 and main.js:194, 197, 221.

**Repair.** When an import fails, offer 'Load the page again' (location.reload(); the song is saved), as find in main.js:239 does. For the engine's one file also try again under another address (supersonic.js?2).

### world-5: When the connection breaks for a second while the page loads, tools are missing for the whole visit and the page says nothing.

a dead end or a wrong promise; src (tools.js), jam, feed

**The person.** My phone changes from Wi-Fi to the mobile net while the studio opens. The song is there and plays, but the strip at the side is empty, and Words, Channel Rack and Mixer are gone. No message. Even one lost file takes a tool away: no Record, or 'Start a jam' does nothing. A new person reads 'Click steps to change the beat' and has no steps.

**Shown by.** S=/tmp/claude-0/s/704629355729/scratchpad/joints; $S/slot.sh node $S/world/speed/outage.cjs song 1 (built page, connection gone for 1 s; picture world/shots/outage-song.png); $S/slot.sh node $S/world/speed/once.cjs (one request lost once); $S/slot.sh node $S/world/t23-hang.cjs; $S/slot.sh node $S/world/t23b-hang-start.cjs

**Seen.** Gone for 1 s: missing at the edge: all 12 tools; missing tabs: Words, Channel Rack, Mixer; 'the page says': ''. One lost request: record/mic.js -> Record, Play missing; rack/index.js -> Channel Rack; sounds/library.json -> Sounds; jam/stage.js -> 'Start a jam' pressed: stage false, says ''. library.json that hangs: only Changes and Brain after 55 s, and a style on the start panel still waits after 40 s.

**Cause.** src/tools.js:7-9 writes a failure only to the console, and install() has no time limit. jam/index.js:10 and feed/index.js:3 load their stage once at the start, keep the failed promise, and start() then fails unseen.

**Repair.** In tools.js collect the names that failed or took too long (install included) and say 'Recording and Channel Rack did not arrive. Is the connection working?' with 'Load the page again'. In jam and feed import inside start(), with a catch that says so.

### world-6: While 'My tune in 16 styles' or 'Five tunes for this hook' is open, a loop's new sound that gets ready in the background puts the song itself into the player: the card says one thing, another plays, and the tune I choose cannot be kept.

silence or a wrong sound; feed, ghost

**The person.** I change the tempo of a song with a loop and open the styles right away. 'Disco funk' plays, seconds later my own song plays under the same card, until I swipe. In 'Five tunes' it says 'You hear One note, one twist' while the song plays; I pick another tune and press Keep, and it says 'The song has changed meanwhile. Open the tunes again', although I changed nothing. A change from my other device does the same to the styles.

**Shown by.** S=/tmp/claude-0/s/704629355729/scratchpad/joints; $S/slot.sh node $S/world/t26-styles-one.cjs; $S/slot.sh node $S/world/t27-five.cjs; $S/slot.sh node $S/world/t25-styles-two.cjs

**Seen.** Styles: at 3.5 s 'what plays is the card': true; at 6.0 s card 'Disco funk', 'what plays is the song itself': true. Five tunes: at 13.5 s says 'You hear One note, one twist' and 'the song itself': true; Keep -> 'The song has changed meanwhile. Open the tunes again', no new step. Two devices: laptop sets 118 BPM, the phone keeps a style, the song is back at 104.

**Cause.** src/app.js:25 gives the player the song at every change, also those the page makes itself (loop/index.js:89). feed/stage.js and ghost/five.js do not listen while they are open and never put their version back. five.js:42 refuses because app.project is no longer this.from.

**Repair.** Both stages listen to app.model.on while open and give the player their version again (tried for the styles in a copy: the card plays on). Five tunes builds its cards anew over the changed song instead of refusing.

### world-7: A friend who is not signed in to Claude opens the link and reads 'This song is not here. It was deleted, or the link is not complete'; for a finished week they silently hear the original, not the sender's version.

a dead end or a wrong promise; src (main.js, listen.js), export

**The person.** I press 'Send a link', which says 'Whoever opens the link sees the name of the song and a large Play button'. My friend has no Claude account and is told my song was deleted. If I sent week 1 at 150 BPM, the friend hears it at 168 and neither of us learns of it.

**Shown by.** S=/tmp/claude-0/s/704629355729/scratchpad/joints; $S/slot.sh node $S/world/t5-friend.cjs out; $S/slot.sh node $S/world/t5b-outside.cjs week. Picture world/shots/friend-out.png

**Seen.** 'signed out: This song is not here | It was deleted, or the link is not complete. | Look at the studio'. Week 1 sent at 150 BPM: the friend's page plays with bpm 168, no message. The platform's own description says: 'A signed-out visitor has no data at all', use("db") gives null.

**Cause.** src/main.js:263: 'no database here' and 'no such song' both end as found: false. listen.js:7 then says it was deleted. export/link.js:21 promises it to everybody.

**Repair.** When store.db is null, listen.js says 'Sign in to Claude to hear this song', and for a week that this is the original. The send dialog says that friends have to be signed in to Claude, and to save the MP3 for the others.

### world-8: The listening page comes only once: when the friend loads the page again or opens the same link a second time, the whole studio opens.

a dead end or a wrong promise; src (main.js)

**The person.** My friend listens on the phone and opens the link again in the evening. Instead of the name and the large Play there is the full studio: it calls my song 'My song', and offers 'Make it a song: Build'.

**Shown by.** S=/tmp/claude-0/s/704629355729/scratchpad/joints; $S/slot.sh node $S/world/t14-friend-twice.cjs. Pictures world/shots/friend-1.png and friend-2.png

**Seen.** 'first time: Rain on the roof | Made in the 52songs studio | 0:00 of 0:18 | Open it in the studio'; 'the page loaded again: NO LISTENING PAGE, studio true'.

**Cause.** src/main.js:256 marks somebody as no longer new as soon as a song of one's own kind is loaded, and the sender's song counts as one. main.js:258 shows the listening page only to somebody new.

**Repair.** Do not set that mark when the song was opened through a link. Tried in a copy (flag 'guest' in main.js): the listening page comes again. Better still: always show it to somebody who may not write and comes with a song in the address.

### world-9: Where the page may not save files (always so for a friend from outside), Clip, its covers and 'Save as a sound file' still do the whole work and then only say 'The file was not saved'.

a dead end or a wrong promise; clip and src (main.js)

**The person.** I open a friend's link, go into the studio and press 'Make the video'. After more than a minute it is ready, I press 'Save the video' and read 'The file was not saved'. No reason, no other way. The same with one section as MP3 and with the cover. The Export menu does hide its files in that case, but still offers 'The hook as a video to post'.

**Shown by.** S=/tmp/claude-0/s/704629355729/scratchpad/joints; $S/slot.sh node $S/world/t2-downloads.cjs nodownloads (or: none, refuses)

**Seen.** 'the part as an MP3 is made in 17.1 s; pressing Save the MP3' -> 'The file was not saved'; 'the video is made in 97 s; the button says Save the video' -> 'The file was not saved'. The platform's description: 'Outsiders with the link always get null' for downloads.

**Cause.** src/main.js:180 give() calls downloads.save without looking whether downloads is there. clip/index.js:11-13 and clip/panel.js:164 offer the files without asking.

**Repair.** Let main.js tell whether files can be saved. Clip then hides 'Make the video', the covers and 'Save as a sound file', or says before the work: 'This page cannot save files here. The clip plays here all the same.'

### world-10: A friend who goes from the link into the studio finds, by name, every recording the sender ever kept, takes thrown away with 'Again' included, and can play them.

a dead end or a wrong promise; record, export

**The person.** I send a friend one song. They open the panel Recording and see 'Not in this song (2): Recording 2, Recording 1', or 'voice memo for mum', each with 'Put it in' and 'Delete'. The send dialog only told me that they can find my other songs.

**Shown by.** S=/tmp/claude-0/s/704629355729/scratchpad/joints; $S/slot.sh node $S/world/t31b-guest-takes.cjs; $S/slot.sh node $S/world/t31-guest-recordings.cjs

**Seen.** 'the friend sees: ... Not in this song (2) | Recording 2 | 4.7 s | Put it in | Delete | Recording 1 | 4.7 s | Put it in | Delete'; 'put in and played alone, loudest: 0.38'. Delete asks '... is deleted here and on your other devices, for good', but nothing of the sender's is deleted: 1 recording still with the page.

**Cause.** src/record/panel.js:25 look() lists blobs.shelf() (blobs.js:32), every document under recordings/, whoever looks.

**Repair.** For somebody who may not write, list only the recordings of the open song and no Delete. Until then the send dialog should say that recordings can be found and heard as well.

### world-11: When the page's database refuses for another reason than the connection (full, access withdrawn, a guest from outside), the page says the wrong thing.

a dead end or a wrong promise; src (store.js)

**The person.** The database is full: I read 'There is no connection. Your changes are saved online as soon as it is back.' and wait for something that never comes. A friend from outside who tries something reads 'Saving online did not work. Your changes are kept in this browser, and the next change tries again', although they can never save here.

**Shown by.** S=/tmp/claude-0/s/704629355729/scratchpad/joints; $S/slot.sh node $S/world/t6-quota.cjs; $S/slot.sh node $S/world/t5b-outside.cjs outside

**Seen.** quota_exceeded, revoked and resource_exhausted all end as 'No connection: kept in this browser' and 'There is no connection. ...', with 4 to 5 writes tried in 24 s. Guest: 'Saving online did not work. ... the next change tries again.' The sender's song stays unchanged (104 BPM).

**Cause.** src/store.js:157-162 knows only invalid_argument and too_large; every other code counts as no connection and is tried for ever. store.js:28 trusts user.can('data.write') === false, but the platform answers null for people from outside.

**Repair.** quota_exceeded: 'The page has no more room online. Your song is kept in this browser; save it as a file', and no more tries. revoked and not_granted: 'can no longer be saved online'. When can() is null, ask canEdit(): false means a guest, who gets the sentence 'You can try things out here. Your changes stay in this browser.'

### world-12: The first 'Hum a tune' ends in the wrong panel: after claude.ai has asked for the microphone, the page comes back with Recording open, not Play.

a dead end or a wrong promise; record

**The person.** I am new, choose 'Hum a tune' on the start panel and press 'Hum it'. Claude asks for the microphone, I allow it, the page loads again. Now the panel Recording is open, and its Record makes a sound recording, not notes. The hint 'switch it on in the panel Recording' is covered by 'Ready to play'.

**Shown by.** S=/tmp/claude-0/s/704629355729/scratchpad/joints; $S/slot.sh node $S/world/t20-mic-first.cjs hum. Picture world/shots/mic-hum.png

**Seen.** Before: tool 'play', panel '... Record notes | Hum it ...'. 'allowed, the page was loaded again': tool 'record', panel 'Record | Sing, or plug in a guitar or a keyboard ... Switch the microphone on', message 'Ready to play'. 'Sing it' does come back by itself.

**Cause.** src/record/index.js:65 always opens Recording after that reload. hum.js:33 does not note what was wanted, as sing/screen.js does with its wish.

**Repair.** hum.go() notes the wish in sessionStorage before mic.open(). After the reload the panel Play opens with the same instrument and says 'The microphone is allowed now: press Hum it'.

### world-13: When the browser's small store is full of my own songs, the page says that my work is not being kept although it is saved online, and the next visit opens Week 1 instead of tonight's song.

a dead end or a wrong promise; src (store.js)

**The person.** After many evenings I start a new song and read 'Your changes are not being kept: this browser has no room left for the page. Save them to a file before you close it', while the header says 'Saved'. The next day the page opens Week 1; tonight's song is only in the menu.

**Shown by.** S=/tmp/claude-0/s/704629355729/scratchpad/joints; $S/slot.sh node $S/world/t21-full.cjs

**Seen.** 'own songs that fit into this browser: 64' (each as large as week 1; a whole song from the Arranger is about half as large). New song: save 'Saved', message 'Your changes are not being kept: ...'. 'opened again, address without a song: week 01', menu: 'My songs | Tonight | 127 BPM'.

**Cause.** src/store.js:10-15 makes room only from older versions and the chat's way back, never from copies of other songs that are safely online. here() (store.js:140) speaks before the database has answered. main.js:38 cannot write which song was last.

**Repair.** In local.keep() let copies of other songs go, too, whose 'seen' equals 'at' (they are online), oldest first, down to some free room. Say 'not being kept' only when the online save is impossible or has failed.

### world-14: When a file for MP3, WAV, MIDI or the link does not arrive, the person reads program words with an address in them.

looks or reads wrong; src (main.js)

**The person.** I press 'MP3 file' on a bad connection and read 'The file could not be made: Failed to fetch dynamically imported module: http://.../export/sheet.js'. There is no button and no hint that the connection is the reason.

**Shown by.** S=/tmp/claude-0/s/704629355729/scratchpad/joints; $S/slot.sh node $S/world/t1-missing.cjs mp3 link midi

**Seen.** mp3: 'The file could not be made: Failed to fetch dynamically imported module: http://127.0.0.1:43621/export/sheet.js'; link: 'That did not work: Failed to fetch dynamically imported module: .../export/link.js'; midi: 'The files could not be made: Failed to fetch ...'. Safari's engine: 'Importing a module script failed.'

**Cause.** src/main.js:194, 199 and 221 put e.message of the failed import into the sentence.

**Repair.** For a failed import use the sentence that find has (main.js:239): 'This could not be loaded. Is the connection working?' with a button that loads the page again.

### world: held

All scripts and pictures are in world. Nothing outside that folder was changed; the repairs I tried are in world/fix/studio/src.

SPEED (built page, Play pressed as soon as the song shows; the machine was busy, so read these as rough):
- 80 Mbit/s: seen 0.2 s, first press works 0.55 s, song 0.7 s, tools 1.6 s, sound 1.7 s after Play.
- Phone (9 Mbit/s, processor four times slower): 0.5 / 1.2 to 1.3 / 1.7 to 1.9 / 3.2 to 4.8 s, sound 3.7 to 5.3 s after Play.
- 1.6 Mbit/s: 0.4 / 2.7 / 2.8 / 6.4 to 7.1 s, sound 15.2 to 15.8 s after Play.
- A press on Play before main.js is there (at 0.9 s on the slow line) is lost without a sign.
- The older page (0de00a3) is equally fast. Now 280 files and 3.4 MB, then 249 files and 3.2 MB.
- Loaded at every start although nobody uses them: 159 tool files (617 kB packed), the sound list (73 kB), and the stages of Jam (12 files, about 50 kB) and Styles (2 files, 7 kB). The words table and Clip's libraries wait until they are wanted.

HELD:
- Page closed 0, 0.15, 0.5 or 1.2 s after Stop in 'Sing it': the take is offered again after about 20 s, and 'Get it back' puts it at its beat. Closed after 2.5 s: it is in the song. It then sounds together with the synth lead, which is no longer silent there.
- Page closed while a loop is being fitted: the file is under 'Not in this song'. Closed after a tempo change: the sound is made at the next visit, Undo intact.
- Singing on one device while the other changes words or the tempo or takes the section out: the recording is kept.
- Typing a line of words while another device changes the song: text and cursor stay. A line only half typed is lost when the page is loaded again.
- A change that is still open (Before/After), decided in a second window: both windows agree.
- Loop dropped on the laptop: heard on the phone, equally loud.
- Window without any storage: loops, tempo, Clip, Sounds, Styles and Undo ran without an error, and the page says that nothing is kept.
- No microphone (three kinds): plain words. 'Hum it' within a second of opening its panel: the reason is covered by 'Ready to play' after 0.2 s.
- Older songs in the new page: w01, w12 and the styles I looked at give exactly the same events in both versions.
- Safari's engine and Firefox: loop fitted, follows the tempo and sounds; MIDI file, one section as WAV, cover, reload; the friend's listening page plays after one press. 315 of 333 entries of 'Find anything' pressed once in Chromium, WebKit and Firefox: no error.
- Lost helper files (MP3 writer, clip pictures, Mix Doctor): the page says so, and a second try works in Chromium.

### world: not reached

- The real claude.ai page: what I say about services that are missing or refuse rests on the platform's own description and the stand-in. Real answer times of the database decide how often the needless question of the first finding comes.
- A real iPhone or Safari on a Mac (only WebKit on Linux, which has no video encoder, so the video itself was not made there).
- Closing the page while a video is being made: not run.
- Making a video or a file in a hidden tab, or on a phone short of memory.
- Safari clearing a page's storage after some days.
- A new version being published while somebody sings or a video is made.
- Two windows with knobs that move over the song, kits and sounds from other songs, or Live Jam's vote.
- How much sooner the first sound would come on a slow line if the tools gave way to it: my attempt measured the limit on simultaneous requests, not that.
- How much data coming back to the window costs with many songs: the page reads all songs each time (8.3 MB in the stand-in with 60 songs), but the stand-in is too slow to time it.
