# What an independent review of the seams found

Seven reviewers read and tried the joined studio (commit 2b3deb3, 2026-12-23) where the parts of different sessions meet. Every finding was reproduced
by the reviewer, most repairs were tried in a copy. Sorted by who repairs it; the number is the one to name in a commit or a message. A finding that is
settled is taken out of this file by the session that settled it, and the file goes when it is empty.

Not listed, because settled since: the sung voice that was missing in built songs, for the Arranger, the Brain and the chat; the pick-up that came late when the intro was cut out.

## chat

### keys-8: After a wish typed to Claude, B, Space and Ctrl Enter go into the chat: "Keep" sends a new question

**confusing**. Claude's change is there, and the bar above the song says B switches between before and after and Ctrl Enter keeps it. You press B and Space: a "b" appears in the text field and nothing plays. You press Ctrl Enter to keep the change, and the "b" goes to Claude as a new question, which counts towards your usage.

- Steps: Claude panel, type a wish, Enter, wait until the change is there, then B, Space, Ctrl Enter.
- Seen: bkey.cjs, with a stand-in for Claude: after the answer the focus is in the text field. After B and Space the field holds "b ", After is still heard and nothing plays. After Ctrl Enter the change is still undecided and the questions asked are ["why is the second verse so crowded?", "b"]. Script in (reviewer's scratch) keys.
- Cause: The cursor stays in the field when the change arrives (chat/index.js:134), and main.js:152 is silent while somebody types. chat/index.js:54 sends on Enter whether or not Ctrl is held.
- Repair: chat/index.js:134, after propose: `if (take && this.field && !this.field.value && document.activeElement === this.field) this.field.blur();`. In the copy B then plays Before, Ctrl Enter keeps the change, and nothing more is asked.

## ghostwriter

### time-6: Next takes a recording for the note C and changes the key of the song, and moving the song to another key leaves recordings behind without a word

**wrong sound**. My song is in A major. I drop in a sung file and press Next, "Chords under the melody": the song is suddenly in C major, "as your notes sound", and the chords clash with my voice. When I press "Whole song: Higher" in the Brain ("For a voice that needs it lower or higher"), the band moves and my voice does not.

- Steps: 1. New empty song, A major.
2. Drop a sound file at bar 1.
3. Next: "Chords under the melody", Add.
4. Project Brain, click the key, "Higher".
- Seen: Real page, b4.cjs: the key goes from A major to C major with the note "in C major, as your notes sound". After "Higher" the page says "The whole song is 1 semitone up, in Db major", with the recording moved by 0 and the chords by 1. The panel only says "Drums stay as they are."
t18.mjs: the same from E major and F# minor.
t19.mjs: even in C major the new chords lose their B's (4, 2 and 2 become 0, 0 and 2), because a B rubs against the supposed C.
- Cause: studio/src/ghost/compose.js:32 (keyFor) and 104 (apart) also read tracks of kind 'audio', whose placeholder note is 60. Key: studio/src/ops.js:243-246 moves only 'notes' tracks and says "(drums and effects stay)"; brain/panel.js:36-40 mentions only drums.
- Repair: compose.js:32 and 104: only tracks with kind === 'notes' (tried: the key stays, next and ghost tests pass). ops.js:246 and brain/panel.js:36: when the song has recordings, add "Recordings stay as they were sung" and offer the panel Voice. Fix this together with finding 2, or recordings with an offset will count as a C too.

### layout-1: The line Next goes away under a pressed mouse button: notes change their pitch, blocks their instrument

**wrong sound**. In a song of one's own, a note that is only pressed for a moment jumps two semitones up. A block pulled a little to the side ends up on another instrument. Every change between timeline and notes makes both panels jump by 23 px.

- Steps: 1366x768, new visitor: Start, Trap, Stop. Double-click the 808 block (notes open, ghost notes appear, Next is hidden). Click a block in the timeline (Next comes back). Press a note, hold it 0.35 s or longer, move 1 px sideways, let go. For the block: notes have the keyboard, press a block in the lower half of its row, hold 0.6 s, pull 4 px sideways.
- Seen: s8c.cjs, mouse only: pitch 32 -> 34 after 350 and 500 ms, unchanged after 200 ms. Same with House at 1280x720 (33 -> 35) and Lo-fi at 1100x700 (41 -> 43). The notes panel's top moves 477 -> 454 -> 477. s8b.cjs: a Voice lead block goes to Pad in 2 of 3 press positions. s8d.cjs: a change by Claude arriving while a note is held does the same (33 -> 34). With the line keeping its place (fix1.cjs): 29 -> 29, no jump. Scripts in (reviewer's scratch) layout/
- Cause: studio/src/ghost/line.js:22, 41, 45 and 89: 0.3 s after the notes get the keyboard, now() hides the line because ghost notes are there. It only waits for a drag, not for a pressed button. view.js:123 and 128 compare the pointer with the place of the press before the panel moved, so 1 px of movement becomes a drag of 23 px; roll.js:147 and playlist.js:184 turn that into rows.
- Repair: line.js: while ghost notes speak, keep the line's place (visibility hidden instead of hidden), and never show or hide it while a button is down. view.js: when the panel has moved or changed size since the press and nothing is dragged yet, take the press anew from the new place; that also covers a change that arrives.

### keys-2: In the Mixer and the Channel Rack, Tab adds instruments or builds a whole song instead of going to the next control

**broken**. In a song of your own you go from a balance slider to the fader and to Mute with Tab, the only key that does that. Each press adds a part instead: a guitar, a bass, a beat. In the Channel Rack one Tab from a volume knob arranges the whole song. The keyboard never reaches the next control.

- Steps: A song of one's own with a melody of 8 bars, so that the line "Next" is shown. Open the Mixer, focus the balance of an instrument, press Tab three times. Open the Channel Rack, focus a volume knob, press Tab. Separately: ghost notes are visible in Notes, click "Metronome" in the panel Play, press Tab.
- Seen: nexttab.cjs: the focus stayed on "My tune: balance" while the instruments went My tune -> +Guitar -> +Bass -> +Drums, 3 undo steps. In the rack one Tab took "Make it a song", the instrument Transitions came in and the focus was lost. Tab after the click on "Metronome": 8 -> 14 notes, 2 -> 4 bars, "keep the idea". Scripts in (reviewer's scratch) keys.
- Cause: ghost/line.js:70: `inside` is true for every control within a panel's scroller (all mixer channels, all rack rows), so Tab is taken there. ghost/index.js:69 accepts focus on the body, which is where main.js:146 puts it after any mouse click, also one in a panel at the side.
- Repair: ghost/line.js:70: return false for Tab when `el.closest('button, input, select, [role=slider]')`. In the copy Tab then goes balance -> volume -> mute -> solo and the song stays as it is. ghost/index.js:69: with focus on the body also ask `this.next?.near`, as the line "Next" does (this part not tried).

### layout-4: Phone held sideways: the small Next button lies on the kick pad, the Level switch and the instrument names

**broken**. Playing the kick on the pads opens the line Next instead of making a sound. The level bars under the notes can be opened but not closed again. The mute lamps of the lower rows and the last instrument's name are hidden. Messages lie in the middle of the panel.

- Steps: 800x390, touch, own song. Rack, Pads: tap the lower left corner of Kick. Notes: tap the Level strip, then Level at the left to close it. Song: scroll to the last instrument. With the parts of a change open: change something by hand, switch that part off and read the message.
- Seen: s6.cjs: Next at 8-66 x 334-384; two taps on Kick at 47,358 and 47,343 gave no hit and opened and closed Next; after the tap on Level the bars stay open and Next opens; the last instrument's name is 61 % under it. s1.cjs: mute lamps of Hat (or Clap) 100 % covered. s23.cjs: the message at 275-312 lies behind the list of parts (104-307), 17 % readable.
- Cause: studio/src/ghost/style.css:13: at 500 px and lower the line is fixed at the lower left, over the panels, which have no room to scroll below it. Line 14 lifts messages by 78 px for a line that takes no height there.
- Repair: At max-height 500px put the small button over the lower end of the strip of tools (left: auto; right: 2px; .nexted #rail { padding-bottom: 58px }) and leave messages at bottom: 8px. Tried in fix4.cjs: three taps give Kick, Kick, Kick, and the last tool can still be reached.

### keys-9: Esc does not leave Slide or let go of a time effect: it skips ideas instead, up to seven presses

**confusing**. Slide is on in a song of your own and you press Esc to get out. Another idea flashes by, then the line "Next" changes, again and again. Only the seventh Esc ends Slide. On the way the ghost notes go quiet for two minutes, and the studio has learned that you do not want "Make it a song".

- Steps: Song in the style House, open the bass in Notes, switch Slide on, click an empty place in the notes, press Esc until it is off. Then choose a time effect in the timeline and press Esc.
- Seen: esc.cjs: Esc 1 to 3 went to the ghost notes, 4 to 6 to "Next" (learned: song refused 3 times, which moves it to the end of the list), and 7 ended Slide. With a time effect chosen it took 4 presses. Script in (reviewer's scratch) keys.
- Cause: ghost/line.js:71 gives way for selected blocks, selected notes and the pencil, but not for what came with Pitch and time: `state.slide` (tune/index.js:102) and `state.times` (tune/bands.js:13). By reading, the same holds for sung notes selected in Voice (tune/sheet.js:91).
- Repair: ghost/line.js:71: `S.panel === 'song' ? S.sel.size > 0 || S.times?.length : S.notes.size > 0 || S.draw || S.slide`. In the copy the time effect goes with the first Esc, and Slide ends right after the ghost notes, on the fourth press, with nothing learned. Adding S.slide to the condition in ghost/index.js:70 would make it the first (not tried). Voice needs `app.tune.voice.sel.size` as well (not tried).

## lead

### layout-8: Beside an open tool the timeline no longer says which block is selected, and the zoom buttons are cut off

**small**. With Claude open on a 1280 px wide laptop, the name of the selected block is missing above the timeline. At 1200 px "Zoom in" is gone, at 1100 px it is cut.

- Steps: Week 1, 1280x720 (or 1200, 1100): open Claude or any other tool, click a block in the timeline.
- Seen: s10b.cjs: "Chorus A" gets 0 of the 57 px it needs at 1280, all 57 at 1366. s10.cjs: at 1100, 1200 and 1240 px the name has 0 px and the row is 13, 42 and 13 px too wide. Picture: (reviewer's scratch) layout/shots/c1100-s10-1200.png
- Cause: studio/src/style.css:156 and 161 shorten this row by the width of the window, not of the row. The container rules in line 159 do nothing for "Level", "New loop", follow and zoom, and Claude's button came into the same row.
- Repair: Add @container (max-width: 900px) { .slide > span, .slide output, #new-loop span, #follow, #song-out, #song-in { display: none } }; the grid menu offers zoom and follow then. Tried in fix.cjs at 1100, 1200 and 1280: name 57 px, nothing cut.

## mixer

### files-10: The zip does not name everything its MIDI and Sonic Pi files leave out: recordings, replaced sounds, volumes of drum rows

**confusing**. In the music program the singing is missing, the grand piano is a synth, the own bass is another sound, and the kick turned down to 20 % is at full strength again. No text in the zip mentions any of it.

- Steps: 1. New song with a recording, a recorded piano and an own sample. 2. Set the kick's row volume to 20 % in the Channel Rack. 3. Export, MIDI, Sonic Pi and project files.
- Seen: t2.mjs: both lists of missing things are empty; the script plays "Real piano" with `synth :piano` and "My own bass" with `synth :tri`. b2.cjs and b4.cjs: with a recording the zip has no text about missing things at all; only a remark at the end of the .rb mentions recordings. t5.mjs: the MIDI strength of the kick is 103/90 at 100 % and at 20 %, although it sounds at a fifth of the level.
- Cause: export/leftout.js `mixerOnly` knows only mixer settings, and main.js:188 adds only time effects. sounds/plain.js replaces own, recorded and studio sounds without telling. export/midi.js:70 measures each row against its own level after the row volume, which cancels it.
- Repair: In leftout.js add a line for each track of recordings ("a file of its own in the folder recordings") and, for the script, for each instrument that `plain()` changes ("plays with a similar sound of Sonic Pi"). In midi.js divide the usual level by `t.voices[x].vol ?? 1`, so that the row volume reaches the notes.

## rack

### files-9: A drum loop on a kit row falls out of time after a tempo change, as soon as its row volume is touched

**wrong sound**. The loop runs with the beat, also after the tempo was changed. Then the person turns the row up or down in the Channel Rack, and from that moment the loop drifts away from the drums.

- Steps: 1. Song at 90 BPM, put a loop from the Sound Finder on a new row of the drum kit. 2. Row volume 50 %. 3. Tempo 120. 4. Row volume 80 %, or back to 100 %.
- Seen: t4.mjs, length of the loop: 10.667 s at 90 BPM (right), 8.000 s after the change to 120 (right), 10.667 s again after step 4, where 8.000 s is right.
- Cause: model.js:71 `retimed` corrects the speed in `v.layers`, but not in `v.raw`, the copy without the row's settings that rack/steps.js `dressed()` starts from. The next turn of the knob brings the old speed back.
- Repair: In `retimed` treat `raw` like `layers` when the voice has one, as sounds/shape.js `lasting()` already does. One line, and a test with volume, tempo, volume.

### keys-3: With the pads open in the Channel Rack, Live Jam and Play do not hear the computer's keys

**broken**. You tried the pads, then start a jam. You play on the letters shown on the keys and hear drums. The band goes on saying "Play something that goes round. The band listens." The first Esc closes the pads behind the stage, not the jam. In the panel Play the keys also show letters, and those hit the drums too.

- Steps: New song, "Pads" in the Channel Rack, Jam, "Start a jam", play Q W E N B X D J, then Esc. Or: pads open, open Play, choose the bass, press A S D F G, then R ("Record notes").
- Seen: jampads.cjs: 8 letters, 0 notes heard by the band, 6 drum hits. The digit 5 and P, which the pads do not use, were heard. Esc closed the pads and the jam stayed. After that the letters arrived. padsplay.cjs: 5 letters gave 0 bass notes and 5 drum hits, R gave a sixth hit and no recording, while "Computer keys" was switched on. Scripts in (reviewer's scratch) keys.
- Cause: rack/pads.js:69 only checks `#dialog`, not the stage of Live Jam. Its listener (line 22) was put on window before that of jam/stage.js:29 and ends with stopImmediatePropagation. That the pads win over other shortcuts is intended (rack/README.md), but nothing closes them when Play or a jam opens.
- Repair: rack/pads.js:69: `document.querySelector('dialog[open]')` instead of `document.querySelector('#dialog').open`. In the copy the band heard 8 of 8 and Esc left the jam. For Play: close the pads when `app.state.tool` becomes 'play' (not tried).

### layout-7: With the pads open, the row a tap goes into is out of sight

**confusing**. One taps a beat and does not see it appear in the grid. At 125 % zoom not a single row of steps is visible while the pads are open.

- Steps: Own song (Trap), Rack, Pads, then tap A, S, D, F, G on the keyboard or the pads one after the other.
- Seen: s25.cjs, how much of the tapped drum's row can be seen: 1366x768: Open hat 6 %, Rim 0 %. 1280x720: Hat, Open hat and Rim 0 %. 1100x700: the same, Clap 24 %. 1093x614 and 1024x576: 0 % for all five. With a change open it is less still.
- Cause: studio/src/rack/pads.js:43 chooses the row, but the list only scrolls when rack.seek is set (studio/src/rack/index.js:244). In low windows the tool row in two lines and the pads leave 12 to 16 px for the list.
- Repair: Set this.rack.seek = true before choose() when the row changes. Tried in fix7.cjs: all rows in sight at 1366x768, 1280x720 and 1100x700, except Kick with a change open (66 % and 37 % at the two smaller sizes). For lower windows, hide the second line of tools while the pads are open, or give the lower panel more height as for the Start panel (usual() in main.js:168). That second part was not tried.

### layout-10: Channel Rack: the arrow to the next bars runs away when the section changes

**small**. Clicking through a song with the arrow, suddenly 32 steps stand there instead of 16, because the arrow has moved and the click hit another button.

- Steps: Week 1, 1366x768, Rack at the Intro: click "The next bars" again and again at the same place.
- Seen: s14b.cjs: ten presses arrive, the eleventh hits "32" and switches the view. From Pre-Chorus 1 the ninth hits "Turn the pages while it plays". s14.cjs: the arrow stands at x 323 in the Intro and at 226 in Verse 1; at 1366 px the tool row also shrinks from 68 to 35 px, so the steps jump up.
- Cause: studio/src/rack/style.css:1: the button with the section's name (.part) is as wide as the name, and the arrows stand behind it.
- Repair: Give .rack .part a fixed width (about 170 px, on a phone about 100 px). Not tried.

## recording

### recordings-3: The panel Recording lists a sound that this very song plays under 'Not in this song', with Delete

**loses work**. My own kick plays in the drums. The panel Recording says 'Not in this song (1): zork kick.wav' with Add and Delete. Tidying up there deletes the kick for good on all devices, and the drums lose it.

- Steps: 1. Sound Finder: add a kick and press 'Use it' for Kick. 2. Panel Recording, open 'Not in this song'. 3. Delete, confirm.
- Seen: b1.cjs, picture b1-list.png: the list shows the kick while Kick plays it. After Delete the bytes are gone from the browser and the page, and the message is 'Zork kick is not on this device. The rest plays.' Sound Finder's own 'Remove it' is careful with used sounds ('Songs that use it keep it'); this list is not.
- Cause: record/panel.js:17 and 20: `mine` is used(project), which knows only recordings on audio rows, and the filter lets everything with `seconds` through, own sounds included.
- Repair: In panel.js:20 leave out what has a `sound` field (0 or 1: Sound Finder looks after those) and everything in ownFiles(app.project). This also closes the way into finding 1.

### recordings-5: The first recording behind a tuned one cannot be found any more

**loses work**. I tune my take and later delete its block. The panel Recording then says 'None yet' and has no list 'Not in this song', although both sounds are still in the browser. Once Undo is used up I cannot get the take back or delete it from this song. The other way round: when only the first recording is missing, Voice says 'The panel Recording can look for it', but that panel shows nothing to look for.

- Steps: A: record, 'Fix it to the key', delete the block, open the panel Recording. B: tune a recording; open another song and delete the first recording there under 'Not in this song'; go back and open Voice.
- Seen: A, b5.cjs: 'None yet.' and no other list, also after loading again; the browser still holds 'Verse take' and its version. An untuned recording does appear in the list. B, b2.cjs (the recording was deleted by the call that the Delete button uses): Voice says 'This recording is not on this device. The panel Recording can look for it.'; the panel shows 'Verse take, 4.9 s. Saved with the song' without 'Find it'.
- Cause: record/panel.js:20 hides roots(app.project), and roots() (model.js:133) counts every entry in `samples`, also those that no block plays. record/panel.js:17-18 lists only what blocks play. The text is in tune/tuning.js:26.
- Repair: Hide only the roots of recordings that blocks play. When such a root is missing, show it as a line of its own with 'Find it'.

### files-4: "Project file only" leaves out recordings and own sounds without a word, and the page recommends exactly this file for keeping the work

**loses work**. In a browser that stores nothing the page says: "Save them to a file before you close it: Export, Project file only." The person does that, comes back, opens the file, and the singing is gone for good.

- Steps: 1. Browser without storage. 2. New song, add or record a sound. 3. Follow the message: Export, Project file only. 4. Load the page again and open the file.
- Seen: b8.cjs: the message appeared as quoted; the file has 6,628 bytes; the page said only "Done: My beat.json is saved". After opening it: "A recording of this song is not on this device", missing: "my singing". b2.cjs: the file holds only the name `own:77f8...` of the recording, and it is silent on another computer, too. By reading: a song too large to save online gives the same advice (store.js:121), and the text in the zip says "The project file has everything, too".
- Cause: main.js:202 saves `pack(app.project)`, which only names the recordings. The advice stands in store.js:103 and 121, the promise in main.js:188.
- Repair: When `app.record.files(p)` finds something, let "Project file only" save a zip with the project file plus recordings/ and sounds/, or at least say that they are missing and point to the big zip. Change the two messages and the sentence in the zip for such songs.

### keys-7: In Play the letters beside the playing keys edit the song, also while recording

**wrong sound**. You record notes with the letters, and a finger lands on N, M or / beside the playing keys. N adds a note to the loop or opens a menu, M mutes the block you are recording into, / opens Find anything in the middle of the take. The tip on "Computer keys" says you must switch it off to use the letters as shortcuts.

- Steps: Open Play with "Computer keys" on, Notes in front, R to record, press N, M or /. The same with the timeline in front and N.
- Seen: playkeys.cjs, while recording: N 24 -> 25 notes ("add note"); M mutes the block; / opens Find anything; N with the timeline in front opens the "New loop" menu. Script in (reviewer's scratch) keys.
- Cause: record/piano.js:24 returns false for every letter that is not one of its keys, so it goes on to the shortcuts in main.js:160. The pads and Live Jam keep all letters to themselves.
- Repair: record/piano.js:24: `if (i < 0) return /^(Key|Comma|Period|Slash|Bracket)/.test(code);`. In the copy none of these presses changed or opened anything. This also takes B from Take Diff while the letters are on, as the pads do.

### keys-10: On a Mac a held note in Play goes on sounding after Cmd

**wrong sound**. You hold a key in Play and press Cmd Z to undo. You let go of everything and the note keeps sounding, up to 32 beats, or until you press that key again.

- Steps: Play, an instrument with a held sound such as Synth chords in week 1. Hold D, press Cmd Z, let go of both.
- Seen: cmd.cjs sends the events as a Mac does, with no key up for a letter released while Cmd is down. No Mac was used. 3, 6 and 10 s later one key still counts as held and the level is 0.0113, against 0 three seconds after a normal release. jam/stage.js:63 already handles exactly this, and jam-hands.cjs tests it ("Cmd ends what is held"). Script in (reviewer's scratch) keys.
- Cause: record/piano.js:25 ends notes only on key up and when the window loses focus.
- Repair: record/piano.js:25: `addEventListener('keydown', e => { if (e.key === 'Meta') hands.release(); }, true);`. In the copy nothing is held after the same events.

### keys-5: R overwrites the kick with a random pattern instead of recording when the Channel Rack is below

**broken**. A new song, the panel Recording is open and the microphone is on. The button and the help say R records. You press R and your kick pattern is replaced: "A new idea for Kick". Pressed again, it is replaced again. Nothing is recorded.

- Steps: New song (the Channel Rack has the keyboard afterwards), Record, "Switch the microphone on", press R twice.
- Seen: rkey.cjs, with a stand-in microphone: the button reads "Record", its tip "R". Kick X---x---X---x--- -> x---x---x---x--- -> x---x-x-x---x---, 2 undo steps, recorder idle throughout. With the timeline in front the same key starts the count-in. Script in (reviewer's scratch) keys.
- Cause: record/index.js:55 leaves R to the rack whenever the rack has the keyboard and nothing is being recorded, even with Recording open. rack/index.js:137 then calls surprise(). record/deck.js:34 still promises R.
- Repair: record/index.js:55: add `&& app.state.tool !== 'record'` to the condition about the rack. In the copy R then starts the count-in, stops on the second press, and the kick stays.

### files-8: MP3 and WAV are made without a missing own instrument, and nobody says so

**broken**. On a second device the MP3 lacks the bass or the kick. For a missing recording the page asks first; for a missing own sound it does not.

- Steps: 1. Song with an own sample as an instrument. 2. Open it on a device that does not have the sound. 3. Export, MP3 file.
- Seen: b7.cjs: the export begins at once with "Playing the song through at high speed" and ends with "Mine.mp3, 0.2 MB". `app.record.absent()` returns []. Peak of each instrument in a render of the same song: my-bass 0, pad 0.39. b4.cjs: when a recording is missing as well, the first message names only the recording; the silent instrument is never mentioned.
- Cause: record/index.js:52 `absent` goes through `used(q)`, which knows only tracks of recordings. The other own sounds are in `ownFiles(q)`. record/keep.js:20 and 23 share one mark for each song (`told`), so the message about a recording suppresses the one about sounds.
- Repair: Let `absent` also go through `M.ownFiles(q)` and name the instrument or the sample. In keep.js use separate marks for recordings and sounds, or one message that names both.

## shell

### keys-1: After a click in a panel, Space presses a button instead of playing: it stops Mix Doctor, Claude and the stem separation

**loses work**. You click "Check the mix", a question suggested by Claude, or "Split it" (the panel says you can go on working meanwhile), then press Space to hear your song. Nothing plays and the work is thrown away. In the Arranger, Space does not pause: it builds new shapes over the ones you hear. When a separation is ready, Space puts four recordings into the song.

- Steps: 1. Mix Doctor, click "Check the mix", Space. 2. Claude, click a suggestion, Space. 3. Stem separation, choose a file, click "Split it", Space. 4. Arranger in a song of one's own, click "Three shapes to compare", Space. 5. While a song is being split, click steps in the Channel Rack, wait until it is ready, Space.
- Seen: Scripts in (reviewer's scratch) keys. doctor.cjs: state busy -> new, player off. claude.cjs: the question is stopped ("Stopped. Nothing was changed."), player off. split.cjs with the real separation: "Stop" gone, "Split it" back. arrange.cjs: takes 1 -> 2 -> 3, song 92 -> 84 -> 92 bars, the music never pauses. splitdone.cjs (separation replaced by a 3 s stand-in): the keyboard was still on "Stop" after a click on a step, then on "Put in the song"; Space took the song from 5 to 9 instruments. small.cjs: the same for an effect's name in the Mixer (card closes or opens), "Darker" in Sound Finder (word removed), "Show the chords" in the Brain, and "Take back" in Changes (the change comes back).
- Cause: main.js:146 wants the keyboard to belong to the song after a click, but blurs only the clicked copy (e.target). These panels draw themselves anew and put the focus on the new copy or on "Stop": doctor/index.js:85, chat/index.js:149, split/index.js:25, 56 and 71, arrange/panel.js:52, mixer/panel.js:116, brain/panel.js:25, sounds/panel.js:66, takes/list.js:15. main.js:151-152 then leaves Space and Enter to any focused button.
- Repair: main.js:151: `button = el && el.tagName === 'BUTTON' && el === held`. `held` (line 140) is already the control that got focus from the keyboard. Asking `:focus-visible` at key down does not work, Chromium says true by then. The Arranger also needs the blanket stopPropagation in arrange/panel.js:22 removed. In the copy all cases then play or pause; ui.cjs keys, mixer-panel, arranger and next pass. takes.cjs "Space turns the switch" sets the focus by script after a mouse click and fails; it would have to press Tab first.

### keys-6: Behind Live Jam the page still takes keys: Tab adds ghost notes to the loop, arrows in "Your sound" transpose it

**wrong sound**. In a jam you hit Tab beside Q, or change "Your sound" with the arrow keys. The sound does not change. When you leave the jam, the loop you had open has bars you did not write and stands three semitones lower.

- Steps: A song of one's own with ghost notes visible in Notes. Start a jam, click "Keys an octave higher", press Tab. Then focus "Your sound" and press the down arrow three times. Leave the jam.
- Seen: jamtab.cjs: Tab took the loop from 8 to 14 notes and 2 to 4 bars. Three down arrows left the sound at "electric", and the first notes went 67 72 70 68 -> 64 69 67 65. Both were still there after leaving. Script in (reviewer's scratch) keys.
- Cause: main.js:151 is silent only for #dialog and Find anything, not for `dialog.stage`. jam/stage.js:63 lets Tab through and returns before stopPropagation when the list has the focus. ghost/index.js:69 accepts focus on the body.
- Repair: main.js:151: `$('dialog[open]')` instead of `$('#dialog').open || $('#find-box')?.open`. In the copy the loop stays at 8 notes, Tab goes on to the next button, and the arrows change the sound to "piano".

### keys-4: Lists, tick boxes, folds and the tabs below the timeline do not get their keys: arrows move or transpose the notes instead

**broken**. You choose "Time effects" in a block's menu, the panel opens with the keyboard on "Where", and you press the down arrow. The list does not move, but your block sinks by a semitone each time, unnoticed. When Notes has the keyboard, the whole loop is transposed. Space on a tick box starts the song. Enter on a fold such as "What to expect" can jump to the notes. The Channel Rack and Mixer tabs cannot be reached with Tab and arrows, and an arrow there moves the selected block.

- Steps: Right-click a block, "Time effects", down arrow twice. Or: focus "Instrument" in Play while Notes was used last, down arrow. Or: focus the tab "Notes" below the timeline, right arrow.
- Seen: where.cjs: "Where" stays, block pitch 0 -> -2. select.cjs: "Instrument" stays on bass, notes 40 40 40 40 -> 39 39 39 39; tab "Notes" and right arrow: block from beat 4 to 5, the other tabs have tabIndex -1. matrix.cjs: of 24 control and key pairs only 2 did what they should (the Arranger's list and the tabs inside Pitch and time). Affected: Play, Recording, Project Brain, Pitch and time, Stem separation, Sound Finder, and the conversation with Claude, which arrows cannot scroll. Scripts in (reviewer's scratch) keys.
- Cause: main.js:151-152 knows only text fields, buttons and sliders. Anything else that has the focus is treated as if the song had it (lines 158 to 161, with preventDefault). shell.js:60 gives the unselected tabs tabIndex -1, and nothing handles arrow keys on #desks.
- Repair: main.js:152: `if (el?.matches?.('select, summary, input[type=checkbox], input[type=radio], [role=log]') && /^( |Enter|Arrow|Home|End|Page)/.test(k)) return;`. In the copy the lists, folds and ticks then work and none of them changed the song. The tabs in #desks need the arrow keys that `radio('#tabs')` has (not tried).

### layout-5: Find anything reaches beyond the lower edge of windows under about 640 px

**broken**. Going down the list with the arrow keys, the chosen entry disappears. The last entries cannot be seen at all.

- Steps: 1280x720 at 125 % zoom (1024x576), or 1366x768 at 125 % (1093x614): press F, then Arrow up for the last entry, or scroll to the end.
- Seen: s11.cjs: at 1024x576 the window of the finder is 69-621, the chosen entry 580-620, the last one scrolled fully up still 575-615, all below 576. At 1093x614: finder 74-634, chosen entry 593-633.
- Cause: studio/src/style.css:140: max-height is min(560px, 100% - 24px), but the finder begins min(12vh, 90px) below the upper edge.
- Repair: max-height: min(560px, calc(100% - min(12vh, 90px) - 12px)). Tried in fix.cjs: finder 69-564, chosen entry 523-563, all in sight.

### layout-9: Tablet: the names Notes, Channel Rack and Mixer are 26 px high, and their upper part does not react

**small**. Taps on the names of the lower panels often do nothing.

- Steps: 1024x768 or 820x1180, touch: tap Channel Rack in its upper half.
- Seen: s24.cjs at both sizes: taps 3, 7 and 10 px below the upper edge do nothing, 16 and 22 px open the panel. Both sizes are beyond the ones asked for; the phones have their own row of tabs and are fine.
- Cause: studio/src/style.css:69 has one height for mouse and finger, and in line 85 the divider's touch zone (#split::after, inset -13px, z-index 2) lies over the names.
- Repair: @media (pointer: coarse) { #desks button { height: 40px } } and let the divider's zone reach upwards only (inset: -13px 0 0). Not tried.

## sounds

### sound-6: "Hear it first" plays the song without the new part when a sound of the Sound Finder was playing

**wrong sound**. The line says "Hearing it, not in your song yet: A bass under the melody", but there is no bass: the song plays as it is. One judges an idea that was never heard.

- Steps: Own song with a melody, Sound Finder open. Click a sound so that it plays, then press the play button in the Next line for a step that brings an instrument whose sounds are not loaded yet.
- Seen: (reviewer's scratch) sound/web/next.cjs. From silence it plays "My tune, Guitar", bars 1 to 8 repeating. After a sound of the list the line claims to be hearing the bass, but the player has only "My tune", exactly the song on the screen, and no repeat.
- Cause: studio/src/sounds/panel.js:48. 30 ms after a stop the list tidies up with end() if nothing plays. Next has put its version into the player by then and is still loading, so end() replaces it with app.project and removes its loop.
- Repair: In that timer, call end() only while app.player.project === on.project. Otherwise just set on = null and mark().

### sound-5: The mouse passing over the sound list takes the sound away from Compare or a recording, and can start the music again after Space

**broken**. Compare says "You hear After" and shows Stop, but never changes sides again. While singing, the song jumps back four bars. After Space the music sometimes begins again by itself.

- Steps: Sound Finder open. (a) Press Compare, move the pointer over a sound and away again. (b) Choose "A new instrument", record with R, rest the pointer on a sound. (c) Press Space while the pointer moves over the list.
- Seen: In the page, scripts in (reviewer's scratch) sound/web. hover.cjs: after half a second on the list the loop is gone and there are 0 turns in 9 s, where one round lasts 2.9 s. rechover2.cjs: the recorder is at beat 156.7 and the song at 140.7, and it stays 16 beats behind for the rest of the take. hover2.cjs: music again after Space in 3 of 5.
- Cause: studio/src/sounds/panel.js:83. Pointing starts hear() after 160 ms whenever something plays, without asking who is playing. hear() (line 26) puts its own song and loop into the player and starts playback when nothing plays any more. end() (line 34) then sets the loop of the page, not that of Compare.
- Repair: Hear on pointing only if, when the 160 ms are over, the player still plays, the version is the list's own or app.project, takes.compare.on is null, and record.rec and record.hands are idle.

### files-5: Notes of an own sample used as an instrument have the wrong length at every tempo except 60 BPM

**wrong sound**. A person drops in a bass, 808 or piano note of their own and plays it. Short notes are only a click, longer ones hang over into the next, live and in every file.

- Steps: 1. Song at 120 BPM. 2. Sound Finder, add an own file that becomes a pitched sound ("my bass.wav"), use it as an instrument. 3. Write notes of 1/2, 1 and 2 beats. 4. Listen or make an MP3.
- Seen: b3.cjs renders in the real engine and measures. At 120 BPM: 1/2 beat sounds 0.03 s instead of 0.25 s, 2 beats 1.50 s instead of 1.00 s. At 168 BPM: 1 beat 0.10 s instead of 0.36 s, 2 beats 1.10 s instead of 0.71 s. At 90 BPM: 0.25 s instead of 0.33 s, 1.75 s instead of 1.33 s. At 60 BPM all are right. t3.mjs gives the same numbers from `compile()`.
- Cause: sounds/mine.js:25 gives the layer sustain 0.44 and release 0.05 in seconds, because the sample players take seconds. compile.js:47-49 `layerEnvelope` adds the difference of the note lengths in beats to it. Recorded instruments of the library are not affected; their player has these arguments in beats.
- Repair: In compile.js `noteLayers`, for a sample layer with m 's' whose player does not have `sustain` in `project.scale`, set sustain to note.l * spb - attack - release (at least 0, then a shorter release). The same in sounds/plain.js `near()` for the script. Add a test at 120 BPM.

### recordings-6: The files in the exported zip do not bring a song's sounds back

**broken**. On another device the song says 'Zork kick is not on this device. Add the file again and it is back.' I add sounds/zork kick.wav from my own zip; the page says 'is in your sounds', but the song stays without its kick.

- Steps: 1. Use an own sound louder than half scale in a song. 2. Export 'MIDI, Sonic Pi and project files (zip)'. 3. On a device without the sound, open the project file and add the file from the zip through 'Find it'.
- Seen: b1.cjs: the exported file is the kept one, byte for byte (30914 bytes). Added again it becomes own:22c6... instead of own:191e..., and the state stays 'missing'; the very first file brings it back. Also in the zip: the first recording behind a tuned one is not in it (b2.cjs), and stems are called .flac but begin with RIFF, so they are WAV (b7.cjs).
- Cause: sounds/own.js:20 names a sound by the bytes of a newly written WAV. dsp.js:21 writes with 32767, the browser reads negative values as 1/32768 (measured: -20000 comes back as 19999), so loud sounds get another name each time. record/index.js:61 (files) goes through used() and ownFiles() only and always writes '.flac'.
- Repair: In addFiles (and take() in record/files.js) first look at the file's own bytes: if their name is one the song lacks, keep them as they are. In files() add the roots, and take the ending from look(bytes).kind.

### files-7: An own sound from the zip is not recognised on another computer, so the instrument stays silent

**broken**. The page says "My bass is not on this device. Add the file again and it is back." The person adds the very file the studio exported, reads "My bass is in your sounds", and the instrument is still silent.

- Steps: 1. Song with an own sample as an instrument, export the big zip. 2. On another computer open the project file from it. 3. Find it, choose sounds/my bass.wav from the zip.
- Seen: b4.cjs: after adding the file the page says "My bass is in your sounds, as a bass", and `own:bba8b64e...` is still missing. b3.cjs: the same sound added from its own exported bytes gets another name (own-43a0... instead of own-72d6...). The test sound peaks at 0.9 of full scale; samples below half of full scale should not change. A recording from the zip does come back, because there a file of the same length is accepted.
- Cause: The name is the hash of the bytes. sounds/own.js:20 decodes and writes the file anew. dsp.js:21 multiplies by 32767, decoding divides by 32768, so every sample above half of full scale changes by one step and the hash is another one.
- Repair: In `addFiles`, first hash the file as it is. If the open song misses exactly that name, keep these bytes unchanged. Otherwise go on as now. That keeps all names already in use.

### layout-3: Sound Finder shows no sounds when a change is open or its knobs are open

**broken**. The search field and the wishes are there, but not one sound below them, however far one scrolls.

- Steps: 360x640 or 390x664, touch: own song, open Sounds while a change is waiting (Keep or Take back). Or on a laptop at 125 % zoom: Sounds, a change open, unfold Shape.
- Seen: s21b.cjs, whole results in sight before and after scrolling: 360x640 with a change 0, 0, 0 (panel 186 px or 136 px, fixed head 213 px); 390x664 with a change 0, 0, 0; 360x640 with only Next 0, 1, 1. With a change and the knobs open: 1024x576 and 1093x614 0, 0, 0 (panel 334 and 372 px, head 383 px); 1100x700 0, 1, 1; 1280x720 1, 1, 1; 1366x768 1, 2, 2.
- Cause: studio/src/sounds/style.css:3: the head (.sounds .top) is sticky. The exceptions in lines 38 and 39 ask for the height of the window, but the change bar, Next and the phone's strips take the height from the panel.
- Repair: Ask the panel instead of the window: container-type: size on #tool-body and @container (max-height: 420px) { .sounds .top { position: static } }, a higher limit when the knobs are open; or keep only the search field fixed. Tried in fix.cjs with a change open: 3 sounds in sight after scrolling at both phone sizes.

## stems

### recordings-4: Stems put under a block that begins after the seventh minute of a long recording make the song impossible to open

**loses work**. I trim a 15-minute rehearsal to the good part at minute 8 and put its part 'Without vocals' into the song. Next time the page says 'This song could not be found' and opens another one.

- Steps: 1. A recording longer than 7 minutes, block trimmed so that it begins behind minute 7. 2. Menu: 'Split into vocals, drums, bass and rest', choose 'Without vocals', 'Put in the song'. 3. Load the page again.
- Seen: b3.cjs: recording of 900 s, block 480 s in, part of 420 s. The new block has len -120, the status says 'Saved', and after loading 'This song could not be found'. The network was not run; placed() got what split/index.js:115 gives it. Rare: the ROOM check allows only one to three parts for such long recordings.
- Cause: split/place.js:12: Math.min(from.len, c.len - (from.off || 0)) goes below 0, because only the first 7 minutes are split (MOST in run.js). checked() refuses negative lengths when the song is loaded.
- Repair: placed(): when the block begins behind the end of the parts, change nothing, and let the panel say 'Only the first 7 minutes were split, and this block begins later'. Tried.

### recordings-9: Stems come in at another level than the recording they replace

**wrong sound**. I split a recording in the song. The parts lie under it and it is muted, but together they are clearly louder or softer than it was.

- Steps: Drop a song on the timeline, choose 'Split into vocals, drums, bass and rest' in its menu, 'Put in the song', and compare with the recording before.
- Seen: a2.mjs: for a loud master (-8 dB) the four parts together are 4 dB louder, for a quiet voice (-26 dB) 14 dB softer. a9.mjs with the studio's own MP3s of weeks 01 and 12 (-18 dB): 6 dB softer.
- Cause: split/place.js:9-12 takes over only `scale` and the level of the block. The level a recording gets when it is placed (levelled() in record/files.js:9) is in `amp` of its voice and is left out. Volume and mixer settings of its row are not carried over either.
- Repair: In placed(), when there is a block above, give addAudio amp = that recording's layer amp / 1.4142. Tried: 0 dB difference in all three cases.

## takediff

### time-4: Take Diff: with "Tempo" switched off or taken back, recordings are cut short and start late, and loops run at the wrong speed

**wrong sound**. Claude makes the song slower and the drums softer. I keep my tempo and only the drums: my voice now starts half a second late and breaks off 18 seconds early, and I cannot pull the end out again.

- Steps: 1. Week 1 with a sung recording of 62 s.
2. A change with tempo 168 to 120 and drums 3 dB quieter.
3. Parts: switch "Tempo" off, keep.
Also: tempo change kept, voice sung afterwards, older tempo change taken back in the list.
- Seen: t24.mjs: the pieces are "Tempo 168 to 120 BPM", "Drums: 3 dB quieter" and "My voice, bar 11: 1 recording changed". With "Tempo" off, the voice is heard up to second 44.3 instead of 62.0. The downbeat of the verse is at second 1.43 of the sound instead of 2.00, so the voice is 0.57 s late. Pulled as far as it goes, the block still ends at 44.3 s. Taking back the older change cuts a voice of 21 s at 15.0 s.
t7.mjs: the library's Tabla loop shows up as "another sound" and plays at rate 0.667 instead of 0.934.
- Cause: studio/src/takes/pieces.js:211 sets p.bpm directly. The lengths and offsets of recordings (in beats) and the speed of loops, which M.setSong changes with the tempo (model.js:70), are compared as if they were changes of their own (pieces.js:56).
- Repair: In make(): when the tempos differ, first A = M.setSong(A, {bpm: B.bpm}), so that both songs are compared at one tempo. In build(): when "tempo" is off, return M.setSong(result, {bpm: old tempo}). Tried: only "Tempo" and "Drums" remain as pieces, 62.0 s are heard, takes tests pass.

### layout-2: Small phone: with a change open and the line Next, nothing is left of the panels

**broken**. Somebody taps Build on a small phone and cannot see the song that was just made: no instrument is in sight. Claude can be written to but not sent to, because the Send button is out of reach.

- Steps: 360x640, touch: Start, Trap, Stop, Build in the line Next, tab Song. Then Claude, type a wish, look for Send. Also: Rack, Notes, Play.
- Seen: s16.cjs with real touches: timeline 82 px high, its own strips take 84, so 0.0 of 5 instruments in sight. Send 0 of 48 px, Enter only makes a new line, pulling with a finger does not help, nothing was asked. s5.cjs: 0 of 16 steps usable in the Rack, 1.1 rows of notes. s17.cjs: in Play the keys fill the panel and no finger scrolls past them, so Record notes cannot be reached. At 390x664 with one version: 1.6 instruments, Send 16 of 48 px. 390x780 is fine.
- Cause: The change bar takes 154 px in three rows (studio/src/takes/style.css:13, 21, 22), Next another 58 (studio/src/ghost/style.css:8 and 10); neither gives way to the other. studio/src/chat/style.css:1: .tool.chat has overflow hidden, so what does not fit is lost.
- Repair: In phone windows under 700 px high: hide Next while a change is open (.taking #next), and give the bar's buttons less padding so that it stays in two rows at 360 px. Let .tool.chat scroll when it is too low. Tried in fix.cjs: bar 103 px, 2.3 instruments in sight, Send can be reached.

### layout-6: Laptop at 125 % zoom: with the parts of a change open, the lower panel lies over the line Next

**confusing**. After Build, opening "16 parts" pushes the notes or the mixer over the line Next. Its buttons are hidden under them, and the timeline shows less than one instrument.

- Steps: 1024x576 or 1093x614: own song, Build in the line Next, then "16 parts", with Notes or Mixer below.
- Seen: s26.cjs: 1024x576: panel 58 px over the 36 px high line, 4 of 5 buttons covered, 0.9 instruments in sight. 1093x614: 31 px, 4 of 5. 1366x650: 6 px, none covered. From 700 px on there is no overlap. Picture: (reviewer's scratch) layout/shots/z1280-s1-4.png. s1.cjs: in the Mixer, M and S of all instruments are cut off in this state from 1280x720 down.
- Cause: studio/src/takes/style.css:10: the list takes up to 30vh, while studio/src/style.css:66 insists on 120 px for each panel; together with Next that is more than the window has.
- Repair: Let the list take only what is left: max-height: min(30vh, 260px, max(90px, 100vh - 465px)). Tried in fix6.cjs: no overlap at any of the six sizes.

## tune

### time-10: Stutter, gate and other time effects run against the beat in 6/8 and 3/4

**wrong sound**. In week 12 (6/8) Stutter and Gate sound out of time as soon as I click them. "Gate in a pattern", which "comes round every bar", drifts in a waltz.

- Steps: 1. Open week 12.
2. Time effects, Stutter or Gate before a chorus, or a stutter from Claude for the piano in bar 16.
3. Listen, or read the steps.
- Seen: t23.mjs: in 6/8 (2 beats a bar) Stutter and Gate use steps of 0.25 beat. The repeats begin at 0, 0.25, 0.5, 0.75 ... (8 in a bar), while the eighths of the song are at 0, 0.333, 0.667 ... (6 in a bar). "Faster and faster" starts with 0.5. "Gate in a pattern" and "Half speed" come round every 4 beats: 2 bars in 6/8 and 1.33 bars in 3/4. A step that fits (1/6 or 1/3 beat) can be chosen by hand for some of them, but none is the default.
- Cause: studio/src/times.js:5-16 and 22: the default step is the first one in the list whatever the meter is, and the pattern always has 16 steps. studio/src/tune/time.js:45 (use) and studio/src/tune/ops.js:31 set no step.
- Repair: Choose the step where the effect is made, in use() and in time_effect: in 6/8, 9/8 and 12/8 take 1/6 instead of 0.25 and 1/3 instead of 0.5. Let the pattern be as long as the bar (bar / step signs of the row), and use a bar-long cycle for Half speed in 3/4. Effects already in a song keep their step. Not tried.

### recordings-10: Every version of a tuned recording stays with the page for ever and fills the list on other devices

**confusing**. After an evening of tuning one take, another device shows 'Not in this song (15)': fifteen entries, all called 'Recording, 4.9 s'. The page's room fills up, and at some point new recordings stay in one browser only.

- Steps: Pull notes in Voice, listen for more than 20 seconds after each change, and do that a dozen times. Open the panel Recording on another device.
- Seen: b2.cjs, with the 20 seconds shortened to 0.4: 16 changes leave 17 sounds with the page, of which the song needs 2; the second device lists 15 entries called 'Recording' (picture b2-list.png). b7.cjs: on the same device 6 of them show after 18 changes, with 19 files kept. The room of the real page was not tested.
- Cause: record/keep.js:17 sends every version that is still in use after 20 s. tune/voicing.js:94-97 (sweep) takes old ones away only in the browser; blobs.erase is called only by the Delete button. blobs.js:43-45 does not write `draft`, so elsewhere a version looks like a recording.
- Repair: Let sweep() erase versions no longer in use from the page as well, since they can be sung again from the first recording. Write `draft` into the page's document, so that the list leaves them out.

## arranger

### time-5: The Arranger leaves time effects at their old bars and drops those that sit on blocks

**wrong sound**. I have a tape stop just before the first chorus. After "Shorter" the whole song grinds to a halt in the fifth bar of the chorus. Effects I put on single blocks are gone. In choruses that are played differently, the slides of my tune are gone too.

- Steps: 1. Week 1: Time effects, Tape stop, "Just before Chorus 1".
2. Arranger, Rearrange, Shorter (or Hook first, Clip), make the song.
Loop: an 8-bar beat with a stutter in bar 8, "Make the song".
- Seen: t2.mjs: the tape stop stays at bar 34 in every shape. In Shorter, Chorus 1 is bars 30-46, so it hits its 5th bar. In Hook first it falls in the middle of the Pre-Chorus. The Clip has only 21 bars. The loop's stutter lands in the last bar of the Intro. A tape stop on a guitar block is gone even with the unchanged plan.
t4.mjs: the list of takes of a recording (tk) is dropped as well.
t3.mjs: a lead with 26 sliding notes has 26 of 26 in Chorus 1 and 2 and 0 of 47 in Chorus 3.
- Cause: studio/src/arrange/build.js:90 spreads the old song, so project.times keeps its old beats. build.js:68 (put) copies only some fields of a block; `e` and `tk` are missing. arrange/cast.js:64 and build.js:20 read notes without their pitch line `s`.
- Repair: put(): take `e` along, cut to the piece with X.clear, and `tk`. After build.js:90: for sections that are taken over (S.same), move X.taken(p.times, from, len) to the new place, and leave time effects out for sections made anew, as curves() does. Tried: the tape stop lies in the bar before Chorus 1 in all four shapes, arranger tests pass. For slides: carry `s` in material(), text() and the new loops (not tried).

## mixdoctor

### sound-2: "Hear only these two", then Keep: the song stays reduced to two instruments

**wrong sound**. After Keep, only bass and kick are heard. The button is no longer pressed, no solo light is on, and Stop, Play and other panels do not help. Only the next edit or another song brings the rest back.

- Steps: Mix Doctor: "Try this fix" on one card, "Hear only these two" on another, then Keep in the bar above the song. Stop, and Play from bar 1.
- Seen: (reviewer's scratch) sound/web/only.cjs uses the real panel and buttons with a made-up check result. Before: 9 instruments heard. After Keep, after Stop and Play from bar 1, and after opening another panel: "bass drums", the player does not have the song on the screen, and 0 buttons are pressed.
- Cause: studio/src/doctor/index.js:23. follow() clears `alone` on every 'project' message, assuming the player has just been given the whole song. takes/index.js:105 close() sends that message without any change of the song, so the player keeps the reduced version and together() no longer does anything.
- Repair: In follow(), call this.together(); instead of clearing `alone` by hand. It gives the player the song and does nothing when the player has it already.

## jam

### sound-9: Going straight from one best moment of a jam to another loses its first beat, and the first key after listening is silent

**small**. "Hear it" on a second moment while the first plays: the kick, bass and chord on the one are missing. Playing a key to go back to the band makes no sound the first time.

- Steps: Live Jam, Best moments: "Hear it" on one, then on another while it still plays. Or press a key while a moment plays.
- Seen: (reviewer's scratch) sound/web/best.cjs, in the page. From silence the moment's first hit comes 0.18 s after the press; while another one plays, the first hit comes after 1.16 s, so the downbeat is missing. best.mjs (simulated engine): 16 instead of 25 synths, and a key pressed in that moment makes no sound.
- Cause: studio/src/jam/stand.js:42. hush() takes the session away and opens a new one only after the purge. jam/best.js:26-27 play() and stage.js play() go on in the same moment, and replay() and press() return without a session.
- Repair: Keep the promise of hush() (this.hushing). In Best.play wait for it before t0 is set and the first go(), and in press() play the note when it is done.
