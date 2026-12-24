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

### words-7: The tune under a sung take is silenced once and for good: it plays on where the take is copied to, and stays silent when the take is deleted.

silence or a wrong sound; arrange

**The person.** Sings Chorus 1 and presses "Put it in every Chorus": in Chorus 2 and 3 the synth plays the same tune loudly under the voice. Or deletes the take with the Delete key: Chorus 1 has neither a voice nor a tune.

**Shown by.** NODE_PATH=$(npm root -g) slot.sh node words/p17.cjs (picture p17-deleted.png)

**Seen.** Rendered and measured: "Chorus 1: voice -12 dB, synth -120 dB | Chorus 2: voice -12 dB, synth -16 dB | Chorus 3: voice -12 dB, synth -15 dB". After Delete the page says "1 block deleted Undo", and "Chorus 1 now: Melody: silent block, Recording 1: nothing".

**Cause.** sing/screen.js:65 with record/recorder.js:66 (hushed) mutes the blocks of the tune in the bars that were sung, once. arrange/build.js:131 (everywhere) copies only the recording, and actions.js:53 (remove) only takes the recorded block away.

**Settled for "Put it in every ..."** (`everywhere` in arrange/build.js, a test in arranger.test.mjs). Open: in actions.js, when a recorded block is deleted, un-mute the muted blocks of notes under it if no other recording lies there.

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

### words-14: A song built from a loop with words sings torn lines.

looks or reads wrong; arrange

**The person.** Writes four lines on the loop and builds the song. In Chorus 1 the last line stands as two, "I hear the same" and "old song", in Words. In R&B the outro sings "I left the light" and stops.

**Shown by.** NODE_PATH=$(npm root -g) slot.sh node words/p13.cjs dnb, and the same with rnb. Counts in Node: i2.mjs.

**Seen.** dnb, Chorus 1: [...,"and every single night","I hear the same","old song"]. rnb, Outro: ["I left the light","DUM"]. i2: "45 of 144 built songs sing torn lines".

**Cause.** The Arranger gives the changed last bar of a doubled hook a block of its own, in the middle of the sung line (arrange/build.js), and score.js:204 never lets a line go over the edge of a block. The outro plays the first bar of the loop with its words (arrange/forms.js:81).

**Repair.** Not tried: when a changed bar lies inside a sung line, let the new loop begin where that line begins (br); in intro and outro leave the words out unless whole lines fit.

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

### format-11: "Make it a song" drops the volume and knob curves of instruments without saying so, and puts hits back to the middle where it rebuilds bars.

loses or changes work; arrange

**The person.** In the loop the bass fades, a filter on the pad opens over eight bars, and the hats stand to the right. In the song made from it both curves are gone, and the hats are in the middle in intro, bridge and outro but to the right in the verses. Nothing is named, although arrange/README.md says that what is left out is named in the panel.

**Shown by.** node format/s_arrange.mjs

**Seen.** "the same curve on one instrument: undefined | named in what is left out: []"; "knob curve on the pad after Make it a song: undefined left out, in words: []"; "hats of the loop that stand to the right: 94 of 94 ... Intro: 0 of 44 ... Verse 1: 126 of 126 ... Bridge: 0 of 31 ... Outro: 0 of 24".

**Cause.** arrange/build.js:111-113 throws `lines` away unless every section is carried over; left() (136-139) names only instruments, recordings and time effects. arrange/cast.js:66 and arrange/build.js:86 copy notes without p.

**Repair.** left() also names the curves that went ("the volume curve of Bass"). Add ...(m.p ? { p: m.p } : {}) in cast.js:66 and build.js:86. The second was tried on a copy: 44 of 44, 31 of 31, 24 of 24.

### format-14: "Own channel for one sound" gives the new instrument the sound list of the whole kit, so a clap is shown and treated as "Trap kick".

looks or reads wrong; mixer

**The person.** New trap song, Mixer, Drums, "Own channel for one sound", Clap. It still sounds like a clap, but the Channel Rack writes "Trap kick" under it, and the Sound Finder says "Use it changes Clap, now Trap kick" and offers kicks first.

**Shown by.** cd format && slot.sh node format/b_channel.cjs

**Seen.** before: "Clap: 808 clap"; after: "Clap: Trap kick"; Sound Finder: "Use it" changes Clap, now Trap kick; first results "Punchy kick, Tiny kick, Dusty kick, 909 kick, Fat kick, Afro kick".

**Cause.** mixer/apart.js:7: rowOut() copies kit.sounds whole ({0: 'kick-trap', 1: 'clap-808', ...}) while the new instrument has only row 0.

**Repair.** In the addTrack() call: sounds: kit.sounds?.[row] ? { 0: kit.sounds[row] } : undefined.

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

### claude-1: The tool "press" describes itself to Claude in 2,930 bytes, but the service allows 1 KB per tool: if it keeps its own rule, every question in the Claude panel fails.

a dead end or a wrong promise; chat

**The person.** Types any wish the page does not answer by itself, presses Send, and reads "Claude did not answer properly. Try it again.", each time.

**Shown by.** slot.sh node claude/strict.cjs (in this run the stand-in for Claude keeps the documented rule)

**Seen.** What the page offers: {"name":"press","bytes":2930}; the other five tools have 117 to 394. The person reads: "Claude did not answer properly. Try it again.", the next question the same. PLAN.md:315 says "description 1 KB"; the service's own text says "at most 1 KB" and "invalid_request ... nothing was sent ... tools not an array of well-formed" tools. NOT tried against the real service: please check this before publishing.

**Cause.** src/chat/turn.js:26 writes all of NAMES (src/chat/named.js:10) into the description. test/tools/chat.test.mjs:52 checks the limit only on a Turn made without "press", and the stand-ins check nothing.

**Repair.** Move the list of names into the standing instructions (prompt.js) and keep the description under 1 KB. Give the test a Turn with "press", and let the stand-in refuse longer descriptions.

### claude-2: Opening "Find anything" makes the last section of the song "this" for Claude and for the field at the selection, so "delete this" deletes the Outro.

loses or changes work; chat

**The person.** Presses F (even with Esc right after), or asks "where is ..." / "how do I ...". Later, with nothing selected, says "this is too loud" or "delete this" and means what is playing. The Outro gets quieter, or is gone.

**Shown by.** slot.sh node claude/this-is-outro.cjs (only real keys and clicks)

**Seen.** Before: "The whole song". After F, "mixer", Enter: "About: Outro, bars 126–131". "this is too loud" -> "7 instruments, Outro: 3 dB quieter"; "delete this" -> "Outro taken out". After F, Esc, Ctrl K: "Outro, bars 126–131". For "make this less busy" Claude reads "SELECTED: the section Outro (bars 126–131)".

**Cause.** src/find.js:21 lists the menu of every section. src/chat/index.js:215 (chat.mean(i)) and src/chat/spot.js:62 (spot.clicked(i)) remember the section inside the functions that only list menu entries, so the last one wins.

**Repair.** Remember the section where its menu is really opened (playlist.js:229), not while entries are listed. Tried on a copy: "The whole song" stays, and both sentences go to Claude.

### claude-3: A ready setting ("up front", "warm vocal", "round bass", "glue") put in by Claude makes the instrument 6 to 13 dB softer; the same setting from the Mixer keeps its loudness.

silence or a wrong sound; mixer

**The person.** Says "the singer drowns in the chorus, bring her up front". Claude takes the setting of that name, the card says "Lead vocal: up front", and the voice is buried.

**Shown by.** slot.sh node claude/names2.cjs ; the same with upfront.cjs, and with glue.cjs for a finished mix

**Seen.** Week 1: "Lead vocal up front ... by Claude -12.8 dB, by the button in the Mixer 1.5 dB", "Bass round bass ... -13.5 dB ... 0.0 dB"; own song: melody -8.2, bass -10.0, drums -6.0. Claude's own "listen": voice "+4.4 dB against all others" -> "-10.4 dB". On a mix after "master it", "glue" also throws the finished sound away: -9.3 -> -22.4 LUFS, card: "Whole mix: held together"; Claude is still told "has been finished (mastered)" (finish.cjs).

**Cause.** src/mixer/op.js:11 calls named() without a measurement. names.js:11 and :15 then set the compressor for a sound at -20 dB, while the instruments stand at -6 to -12, and nothing makes up for it. The mixer README says the chat takes usual values, not that this makes things so soft.

**Repair.** In named(), leave the compressor out when nothing was measured (tried on a copy: -0.3 to +2.5 dB instead, voice +6.5 dB against the others). Better: let the chat run fitted() before the change goes in. On a finished mix, keep the finish or say that it goes.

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

### claude-7: When Claude rearranges or shortens a song, a recorded voice can drop out of it completely, and nobody is told.

loses or changes work; arrange

**The person.** Has sung over Verse 2 and says "make it shorter" or "make a song from the first four bars". The new song has no trace of the voice; answer, card and bar do not mention it.

**Shown by.** node claude/left2.mjs ; in the page: slot.sh node claude/voice.cjs (second part)

**Seen.** "week 1, sung over Verse 2, \"short\": blocks of My voice 0; the Arranger would name: [\"My voice\"]; the answer names it: false". In the page: "blocks of My voice in the song: 0", card "Arranged: Intro, Verse 1, ... Outro (2:26)".

**Cause.** src/arrange/op.js:34 does not ask left() (arrange/build.js:136), with which the Arranger's panel and its takes name what a new song leaves out, as its README promises.

**Repair.** Add left(p, q) to the text of the operation ("No longer in it: My voice"). Tried on a copy: Claude and the card both have it.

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

### claude-10: Claude cannot let a knob move over the song: "move" refuses the fields that its own help line gives, and "group" too.

a dead end or a wrong promise; mixer

**The person.** Says "open the guitars slowly before the first chorus, like a filter". The filter goes in, its movement is refused, and the guitars are dull in the whole song.

**Shown by.** slot.sh node claude/move.cjs

**Seen.** "1. Guitars: low-pass filter 50 %" ... 'Not done: 2. move: "move" takes no "from". It takes tracks, or, to, start, end, stay, knob, every, by, ...'; '5. move: "move" takes no "group", "from"'. Curves in the song: [].

**Cause.** src/ops.js:345 fields() reads the names in the first braces only at commas; the help in src/mixer/index.js:12 has semicolons and "..." there. The mixer's tests register "move" with an empty help, which switches the check off. The same registration also replaced the older operation move {tracks, bars, by}: Claude can no longer shift notes by counts.

**Repair.** Write the help as move {tracks (or "mix"), group?, knob, from: bar, to: bar, start, end, stay?} with the examples behind the braces (tried on a copy: works, also for a group). Give the knob operation a name of its own, so that the old one is back.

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

### hands-2: On the page a friend gets from "Send a link", keys reach the hidden studio as soon as the slider was clicked.

loses or changes work; src (listen.js, main.js)

**The person.** A friend opens the link, clicks Play and then the slider to jump. From then on T four times makes the song almost three times as fast, L repeats one section for ever, F opens the studio's search, Ctrl A and Delete empties the song. Nothing on the page says why. It is kept in their browser, and the link then opens the studio instead of the page with Play. With the right to save (I try my own link on another computer) it is saved over my song.

**Shown by.** slot.sh node hands/listen2.cjs ; for a friend who may not save online: hands/listen3.cjs

**Seen.** listen2: slider clicked: keyboard on the body, "0:46 of 2:39", bpm 52; L: looping true; F: dialog find-box; T four times: bpm 145, "0:13 of 0:57"; Ctrl A, Delete: blocks 143 -> 0; saved online ["songs/w12"]; the link opened again: listening page false, blocks 0. listen3 (saving refused): saved online [], here w12; opened again: listening page false, bpm 141.

**Cause.** studio/src/main.js:152-164 stops for an open dialog or menu, but not for the listening page, which is a div (inert does not stop a handler on the window). listen.js:18 stops keys only while the focus is inside the page, and main.js:148 takes it from the slider after a click. The same handler lets N on the Start page open the menu of a hidden button in the top left corner (startkeys.cjs).

**Repair.** While the listening page is there, take keys on the window in the capture phase, as sing/screen.js does: Space plays, everything else stops there.

### hands-3: A line typed on Words but not ended with Enter is not in the song when a menu is opened next: clip and files have the old words, and another song chosen there loses the line.

loses or changes work; words

**The person.** I type a new hook line and choose Export, "The hook as a video to post": Words shows "Zebra time again", the clip beside it sings "It's day one again!". Or I type a line and choose another song in the song menu: when I come back the line is gone, without a word. "Copy the text" gives the old line, too.

**Shown by.** slot.sh node hands/typed.cjs ; also typedclip.cjs and typedcopy.cjs in the same folder

**Seen.** typed: another song chosen: kept here false, online false, no message; back in week 1: "Fireworks in the gutter, sky still black and blue". Export, Project file only: sung false, still being written true, "Done: ... is saved". typedcopy: button "Copy the text" gives "Fireworks ..." while the song a moment later has "Yellow zebra ..."; from the menu of the section the song never gets it. Picture hands/pics/typedclip-menu.png shows both texts side by side. With Clip pressed at the right edge the new words are there.

**Cause.** studio/src/words/sheet.js:83: when the field loses the keyboard it waits 120 ms and then does nothing if any menu is open (meant for "Rhymes with"); nothing makes up for it later. sheet.js:19 forgets the field when another song opens. copied() (sheet.js:160) reads the song before the 120 ms are over.

**Repair.** Skip only for a menu opened from a button inside the line; otherwise sing the line at once. Call leave() first in copied() and before another song opens.

### hands-4: While a clip plays, a fader moved by hand is kept at the wrong bars, and Page Down jumps to the wrong place.

loses or changes work; mixer, and src (actions.js)

**The person.** The clip plays bars 109 to 125. I pull the Guitars down in the Mixer and the page offers "Keep it, bars 2 to 13". I press it: the guitars now fade out in intro and verse, and in the hook, where I did it, nothing is left of it. Page Down at bar 125 leads to bar 17.

**Shown by.** slot.sh node hands/clipknob.cjs

**Seen.** Before 110.3, while pulling 121.4 (clip playing); message "Volume was moved Keep it, bars 2 to 13"; kept curve in bars [1,2,2,3,3,4,4,5,5,5,5,7,9,13,13], back at 1 from beat 48.5 on; "Page Down: from 125.2 to 17.1".

**Cause.** studio/src/mixer/moving.js:28, 60, 64, 68 and actions.js:159 read player.position. While a clip plays that counts the beats of the clip; app.elsewhere translates it, as main.js:79 and app.js:39 do.

**Repair.** In these places use app.elsewhere?.(position) ?? position.

### hands-5: With FL Studio's keys on, C cuts a block inside an open change, S in the Mixer does not solo, and L says the opposite of what it does.

loses or changes work; src (keys.js)

**The person.** A change is open and Help says "C leads to the next one". With FL keys on, C cuts the chosen block instead (Shift C still steps back). In the Mixer S only says "To cut a block at the playhead, press C". L switches to the open loop and says "The whole song plays".

**Shown by.** slot.sh node hands/flc.cjs ; also flrack.cjs and fll.cjs in the same folder

**Seen.** flc: FL off, C: "1 of 7: Bars 1-5 taken out", blocks 150 -> 150. FL on, C: blocks 150 -> 151, step "split block". flrack: FL on, S in the mixer: solo false -> false, says "To cut a block at the playhead, press C"; FL off: solo true. fll: switch stands on "Loop", message "The whole song plays"; switch on "Song", message "Only the open loop plays", at every press (picture hands/pics/fll.png).

**Cause.** studio/src/keys.js:50: FL's table goes before the keys of Take Diff (takes/index.js:185) and of the panels; only B has an exception. keys.js:39: S is the live state, so S.mode is read after app.set has already changed it.

**Repair.** In keys.js:50 leave C to an open change as B is, and S to the Mixer while it has the keyboard. In L choose the text before app.set.

### hands-6: In a finished song the offer after an edit ("Same in bars ...") lies on Send and Make the video, and behind the bar of an open change, where Tab still carries it out unseen.

loses or changes work; ghost

**The person.** I move a bass note with Claude's panel open, type a question and click Send: the click lands on "Other" of the offer and nothing is asked. With Clip open, "Make the video" and "Make all three" are covered. With a change open the offer is hidden behind its bar; I press Tab and two other bars of the bass are changed without a word.

**Shown by.** slot.sh node hands/ripplesend.cjs ; also rippletool.cjs, rippletab.cjs and rippletake.cjs in the same folder

**Seen.** ripplesend (1366x768 and 1200x660): middle of Send is BUTTON "Other"; a click there: asked 0 -> 0, offer "Same in bars 15 and 56" -> "Same in bars 23 and 64". rippletool: button "Make the video" covered by #next. rippletab: where the offer is written lies BUTTON "Keep it"; Tab: steps 2 -> 3, "Same in bars 6 and 14"; Esc refuses the hidden offer instead of letting go of the note. Pictures ripplesend-big.png, rippletool-big-clip.png and rippletake-big.png in hands/pics.

**Cause.** studio/src/ghost/style.css:17: this kind of line is fixed at right 12px, bottom 12px, z-index 6, whatever is there: the foot of a side panel, or the bar of a change (z-index 8, style.css:153), which only moves up for body.nexted, and line.js:105 does not set that here. line.js:86 asks only whether the line has a height, not whether it can be seen.

**Repair.** Put it above the bar while a change is open and left of an open side panel; take Tab, H and Esc only when the line really lies on top.

### hands-7: On a phone held sideways the line Next stays open over Keep, Undo it and What changed of the change it has just made.

a dead end or a wrong promise; ghost

**The person.** In my own song I tap Next, then Build. The song is built, but I can neither keep nor undo it: the next offer lies on these buttons. A tap where "Undo it" is means "Other". The cross clears the way, and switches Next off for this song.

**Shown by.** slot.sh node hands/sidenext.cjs (844x390, real taps)

**Seen.** After Build: What changed and Play in turn lie under "Hook 3: two bars almost alone ...", Keep under the play button of Next, Undo it under "Other". Tap where "Undo it" is: change still open, blocks 79 -> 79, offer -> "Check the mix ...". Cross tapped: this song is stored under next/away, and only then can all four be pressed. Picture hands/pics/sidenext-built.png.

**Cause.** studio/src/style.css:164 puts the opened line (z-index 9) above the bar of a change, and ghost/line.js:63 take() leaves it open; only a tap on its name closes it (line.js:102).

**Repair.** take() removes the class open.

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

### hands-11: In a song of one's own Esc does not lead back from the notes to the song, as Help says; it throws away the offers of Next, "Make it a song" first.

a dead end or a wrong promise; ghost

**The person.** Help: "Enter, Esc: from a block to its notes, and back". In my own song I open a block with Enter and press Esc: I stay in the notes, and "Make it a song" is replaced by another offer. After three times Esc no offer is left; only the fourth leads back.

**Shown by.** slot.sh node hands/escback.cjs

**Seen.** Week 1: Esc 1: keyboard on the song. Own song: Esc 1: still notes, next "Another shape: Hip-hop", learned {"song":[0,1]}; Esc 2: "Another shape: Slow burn", [0,2]; Esc 3: next null, [0,3]; Esc 4: keyboard on the song.

**Cause.** studio/src/ghost/line.js:87: Esc means "Other" whenever something is offered and nothing is selected, also in the notes, and counts as a refusal. The help text is in main.js:234.

**Repair.** While the notes have the keyboard, leave Esc to the way back; "Other" has its button.

### hands-12: The window All keys promises two things that are not so: R records, and what is not listed never changes the song.

a dead end or a wrong promise; src (keys.js), and record

**The person.** FL keys on, a new trap song, its Channel Rack is open. I press R to record: the kick gets another pattern. In the panel Play R plays a note, while the button "Record notes" still says R (and Z, X for the octave buttons, "The letters A to L play notes"). Shift S cuts a block, Shift M mutes it, N adds a note, ] fades it: none of them is listed.

**Shown by.** slot.sh node hands/rrack.cjs ; also flplay.cjs and unlisted.cjs in the same folder

**Seen.** rrack: "Record | R | R"; Kick X-----x---x----- -> x---x-x---x-----, "A new idea for Kick, in all 2 bars of the loop", recording idle. flplay, FL keys on: R: note [53], idle -> idle; tooltips "An octave lower -> Z; Record notes -> R". unlisted, FL keys on and off: Shift S "split block", Shift M "mute block", Ctrl Shift D "duplicate 1 block", Ctrl Shift X "delete 1 block", ] "fade out", N "add note": all "not listed".

**Cause.** studio/src/keys.js:17 lists R without the exceptions in rack/index.js:149 and record/piano.js:25; record/piano.js:39 and 46 write Z, X and R whatever keys are on. keys.js:58 makes the promise, but main.js:156-164 ignores Shift, and Shift or Alt beside Ctrl.

**Repair.** Say "not in the Channel Rack" at Record, as is done for T; take the tooltips from the keys that are on; list N, [ and ]; ignore letters with a modifier that is not listed, or drop the sentence.

### hands-13: Text marked with the mouse cannot be copied with Ctrl C: the page copies the chosen block instead.

a dead end or a wrong promise; src (main.js)

**The person.** In Clip I mark the text to write under the video, or in Claude's panel a piece of the answer, and press Ctrl C. The page says "1 block copied", and what I paste elsewhere is what was in the clipboard before.

**Shown by.** slot.sh node hands/words2.cjs

**Seen.** Clip: marked "It's day one again!" From; Ctrl C gives "BEFORE", message "1 block copied". Claude: marked "The bass sits under the voic"; Ctrl C gives "BEFORE", message "1 block copied". Picture hands/pics/words2-clip-copy.png. When the button Copy is refused, Clip itself says "The text is marked: copy it by hand" (clip/panel.js:131).

**Cause.** studio/src/main.js:161 takes Ctrl C for blocks or notes without looking whether text is marked.

**Repair.** When text is marked (getSelection() is not empty), leave Ctrl C to the browser.

### hands-14: Find anything cannot find the panel Play while the song stands still, and lists every section as "Bridge: words of".

a dead end or a wrong promise; src (find.js)

**The person.** I look for the keys to play on: "play", "piano", "keyboard" and "keys" do not lead to the panel Play. While the song plays, "play" does. "words" lists "Bridge: words of", "Verse 1: words of" and so on for all ten sections.

**Shown by.** slot.sh node hands/findplay.cjs

**Seen.** stopped, "play": "Play / Command / Space", "Play the whole song", ... no tool Play among the first nine, nor in the whole list (names.cjs); stopped, "piano": "Notes / Panel", "Pencil: draw notes", ... no Play; playing, "play": "Play / Tool". "words": "Words / Panel", "Bridge: words of / Section", "Outro: words of / Section", ...

**Cause.** studio/src/find.js:27 drops entries with the same label: the command Play and the tool Play share one name (while it plays the command is called Pause). WORDS (find.js:8) has nothing for this tool. find.js:12 cuts " it" out of "Words of it" (words/index.js:29).

**Repair.** Compare label and kind in find.js:27, add words for play (piano, keyboard, keys, pads, hum), and cut " it" only when more words follow.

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
