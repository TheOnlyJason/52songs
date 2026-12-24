# What five testers found on the page of 2026-12-24, 02:05 UTC (313650b)

Each tried the real page from one chair. Nobody could listen. The scripts they name are beside this file (`maker coder phone clip record`), as they were written: paths in them point into the machine they ran on (`online` = a checkout of 313650b), `slot.sh` only kept three browsers at a time. A session that builds one of these takes what it can use, and removes what it has settled here and in its folder. The whole of `studio/drafts` goes when it is empty.

## maker: somebody who has used FL Studio every day for ten years

With the mouse this is FL: steps, pencil, pulling, rows behind. My hands were at home in a minute. My own track by hand, 16 bars and four instruments with side chain and a filter curve, took 76 clicks.

What I would miss in FL: trying sounds inside the running song with the arrow keys, before and after with one key, the Arranger's plan, side chain from one drum of a kit.

What sends me back after a week: I begin beats with a loop, and no loop fits here in tempo and key. Knobs stand still over the song. My kit, sounds and settings do not come along to the next song. A step has no side and no quick pitch. I cannot build a sound of my own, although a full synth is already in the page without a panel. And FL's keys do damage: Alt S cuts the block, T changes the tempo.

Already better here:

- **Every change is heard before and after with one key while the song plays, and all ideas stay in reach. FL has nothing like it.** i2.cjs: B switched the running song six times, 38 to 81 ms each. The bar shows Before, Idea 1, 2, 3 and 'Play before, then after' (picture h1-after.png). Undo still worked after the page was loaded again.
- **Finding a sound: say it in words, then go through the results inside the running song with the arrow keys.** bar.cjs: 'a darker 808 that fits this kick' was heard in the song after 539 ms. i1.cjs: eight sounds in a row by arrow key while it played, each result with its reason in Hz.
- **Side chain from one single drum out of the kit, with a picture of what it takes away.** e1.cjs and z1.cjs: five clicks from opening the mixer, 'Steps back for: Drums: Kick' (picture e1-ducked.png). In FL the kick first needs a mixer channel of its own, then routing and a limiter: about nine clicks, from my memory of FL.
- **From a loop to a whole song that one can take apart: the Arranger's plan with length, order and a way of playing for each instrument in each section.** l1.cjs, picture l1-verse.png: 9 sections, each with length, copy, earlier, later, other takes, more than ten ways for each instrument, and 'Add a section'. bar.cjs: three shapes in 1.0 s, and from two bars to a finished song with 8 times Tab in 35 s.
- **The piano roll under the mouse feels like FL, and slides are quicker.** j1.cjs: click adds, pull moves, the edge makes longer, the next note takes the last length, Ctrl and pull selects, a right click deletes with the pencil on. b3.cjs: a slide is G and one pull and stands there as a line. The key is marked and the others' notes are shown from the start.
- **My own samples know where they belong.** e4.cjs: eight files at once were there after 5 s with 'For Kick', 'For Snare', 'For a new row in Drums', and one click each used them. c8.cjs: a drum loop was cut into its 17 hits, all 17 right, in four clicks.

### maker-1: A loop that is dropped in does not fit: wrong tempo, wrong key, and no tool hears its chords

Weight 10 of 10, two sessions.

**Today.** Most of my beats begin with a melody loop from a pack. I pull it in and it runs beside the song, at its own speed and in its own key. The bass and chords the program then adds are in a third key. No entry helps: one plays the loop half as fast and six semitones lower, one sounds rough, one asks me what I sang. A MIDI file is refused.

**Seen.** My test loop: 100 BPM, A minor, 16 beats. The song: 142 BPM, F minor.
- Dropped on the timeline: 22.7 beats long, still A minor (c6.cjs).
- Sound Finder, 'Use it': 'in the song, still without notes', so silent. After 'Add the notes you heard' it runs at 71 BPM and 5.9 semitones lower, in E flat minor and 7 cents beside the song (c5.cjs, c6.cjs, pitch.py).
- Pitch, Voice, 'Stretch it to the song': it says 'Sung at 142', so I must know and type 100. Then it is in time, but the artefacts lie only 7 to 13 dB under the notes. A good stretcher (rubberband) leaves them 17 to 24 dB under (c7.cjs, dirt.py).
- 'Make it sit in the song': 'You sang this in E minor' (c9.cjs).
- Dropped into an empty song: 120 BPM and C minor stay, and Next writes a bass of which 53 of 72 notes are outside the loop's key (h1.cjs).
- MIDI file: 'no sound file this browser can read' (e3.cjs).
- A recording on the timeline has no entry to cut it into pads; only the list of own sounds has one.

**Idea.** Drop it anywhere and it fits.
- Within 2 to 3 s the block is as long as its bars, in the tempo and key of the song, and it stays in tune when the tempo changes.
- A small tag on the block says '100 to 142 BPM, A minor to F minor'. A press on it offers half or double, 'As it is', and 'The song follows the loop'.
- In an empty song the song takes over the loop's tempo and key, and nothing is bent.
- Its chords stand in the Brain. So one drops a loop, presses Tab three times, and beat, 808 and answer fit it.
- 'On pads' puts its hits on the letters. In 'My own sounds' a loop is heard already fitted over the running beat. A MIDI file becomes instruments. The start panel gets 'Start from a loop'.
FL stretches by hand and leaves key, chords and bass to me. Here one drop does all of it.

**There when.** Loops made by mkloop.py, dropped once, nothing typed.
- Within 3 s the block is 16 beats long (±0.01).
- Strong partials lie within 15 cents of the loop's notes moved to F minor.
- Everything else is at least 17 dB under them (now 7 to 13).
- Hits lie within 10 ms of the beats.
- Tempo 142 to 120: the same limits, and the pitch moves less than 5 cents.
- Empty song: it shows 100 BPM and A minor, samples unchanged.
- Then three times Tab: at least 90 % of the bass and chord notes are in the loop's key (now 26 % of the bass).
- A MIDI file with four chords gives its twelve notes at their beats.

**Where.** src/split/find.js already finds tempo and key: right for my loop in 0.5 s, though it needs about 3 s of sound; for shorter loops beatsOf in src/sounds/mine.js worked. Also src/sounds/own.js, src/record/files.js and index.js (takeFiles), a worker for the stretch with samples[].of and `due` as in src/tune, src/brain (chords of a recording), src/ghost/compose.js and next.js, src/start.js. Trial of the stretch: pv.mjs.

### maker-2: Only volume, balance and one filter can move over the song; every other knob stands still

Weight 9 of 10, two sessions.

**Today.** Before the hook I want the echo to swell, the tune to drown, and everything dry again on the one. Here a knob has one position for the whole song. When I turn it while it plays, only the last position stays. In FL this is a right click, and it is in every track I make.

**Seen.** - c2.cjs: a delay on the melody, its Amount pulled for 1.6 s during playback. No curve came out, only the last value stayed. The right button on an effect slider or a fader opens nothing.
- count.mjs: 17 effects with 51 knobs, 43 of them sliders. None can be drawn.
- What exists is good: a filter curve takes 4 clicks and stays visible on the row (e2.cjs).
- Moving by themselves: only tremolo, gate, auto-pan and filter sweep.
- 'automation' and 'lfo' in Find anything lead to a search for sounds.

**Idea.** 'Keep the movement'.
- Turn any knob while the song plays and let go. Beside it stands 'Keep the movement, bars 5 to 8'. Nothing has to be armed: the studio remembered it, as with 'Keep what I just played'.
- It becomes a curve of a few points on the instrument's row, and the knob then turns by itself. Hold it to overrule it.
- The right button on any knob offers 'Draw it', 'Let it swing' (up and down, ramp, steps, chance, with the kick; always in time) and 'Different in the hook', one value for each kind of section in two clicks.
- For one word or note: 'Throw it into the echo'.
- Ready movements to hear before and after: Build, Wash out, Telephone to open.
- Claude gets the same as one operation.
FL wants recording armed beforehand and a clip for each knob.

**There when.** - The test moves a slider along a known line over 4 bars. One press gives at most 12 points, within 3 % and 50 ms of the hand.
- A low-pass drawn from 14 kHz to 180 Hz: the edge measured in the rendered file is within 5 % of the drawn one at ten places (within 3 % at most places in my trial).
- Live playback equals the file.
- Every slider of the 17 effects, the equalizer, the compressor, 'Make room' and the send accepts a curve.
- Songs without curves stay bit-identical.
- One step of Undo. Copied and moved sections take their curves along.

**Where.** src/mixer/lines.js, src/session.js (bend, slots), curves.js, panel.js, tone.js, op.js. The trial needed five changed lines in lines.js and session.js (copy in proto/studio/src, measured by k1.cjs), and the song format already accepts such a curve. Careful: src/takes/pieces.js, src/takes/sections.js and linesOver go through the fixed list KINDS, and src/export/leftout.js must name what MIDI cannot hold.

### maker-3: Nothing of mine comes along to the next song

Weight 9 of 10, one session.

**Today.** I have built my kit, my lead with its echo, my settings for the 808. The next song begins with the same five drums as on the first day. I copy a block, the page says '1 block copied', and in the next song it says 'Nothing copied yet'.

**Seen.** - d7.cjs: blocks and notes cannot be pasted into another song.
- d7b.cjs: only the settings of a mixer channel cross over, and only until the page is loaded again.
- e4.cjs: my kit of eight files took 10 clicks; the next song has the usual five drums again.
- c3.cjs, c4.cjs: a sound has no star, no name of my own and no way to be saved, neither after shaping nor with its effects.
- g6.cjs: 'save sound' and 'template' find nothing in the page.
- 'Copy this song' is the only template, with everything in it.

**Idea.** Nobody has to save anything, because everything is kept already.
- Sound Finder gets 'From my songs': every instrument, kit, loop and channel setting of my songs, with its name and the song's name. It is found by words like the rest and heard in the song that plays now, in its key.
- 'Use it' brings the sound with its effects. The dots offer 'with its notes' and 'only the settings'. A star keeps it at the top.
- New song shows my own beside the styles: 'Like My Trap song', with the same kit, sounds, mixer and tempo, empty or with the beat.
- Copy in one song and paste in the next works, and notes move to the key.
- The Brain puts first what I keep going back to.
In FL each of these is a file that I must save and name beforehand.

**There when.** - Song 1: a shaped melody with delay, equalizer and send, plus a kit of eight own files.
- Song 2: typing 'melody trap' lists it first within 0.1 s, and it is heard within 1 s.
- After 'Use it', voices, effects, equalizer and send equal those of song 1 apart from the tempo. The same notes rendered in both songs differ by at most 0.5 dB in level and 1 dB per third octave.
- 'Like My Trap song' gives all eight rows in at most 3 clicks (now 10 for the kit alone).
- Ctrl C in song 1 and Ctrl V in song 2 bring the notes, moved to the key.
- The same after a reload and in a second browser with the same account.
- Deleting song 1 takes nothing away from song 2.

**Where.** src/sounds/library.js, find.js, panel.js; src/rack/songs.js and store.own(); src/actions.js (blocksCopied and notesCopied are tied to the week, lines 63 to 105); src/mixer/panel.js (copied settings); src/brain habits. Times in voices are beats, so they need another length at another tempo, as voiceAt does.

### maker-4: A step knows soft, usual and loud, and the hands of a beat maker are missing

Weight 8 of 10, two sessions.

**Today.** My hats live on rolls that climb, swell and wander from left to right. Here a step has three levels. For its pitch I go to Notes, hit it and press plus. Its side cannot be set at all. There is no flam, no loosening by hand and no strum downwards, and chords are only stacked thirds.

**Seen.** - b1.cjs: the right button changes a step between loud, soft and usual.
- d8.cjs: three semitones up take 5 clicks. A roll of four takes 4 clicks. Pulling across the levels while the roll is selected gives all four the same level instead of a ramp. No control for left and right exists.
- b4.cjs: 'Make a chord of it' has three or four notes; 'Play the chord as' has 'Strummed' (always from the low note) and 'One note after the other'. A pull with the pencil makes one long note, so there is no brush in Notes.
- m1.cjs, m2.cjs: one drum has volume and balance, but no pitch and no length.
- Not in any menu: flam, humanise, legato.
- g1-808.png: the kick is not shown behind the 808's notes.

**Idea.** Under the chosen row lies a lane with four words: Level, Pitch, Side, Late.
- Pull across it and all steps follow the hand while the beat plays.
- Roll: press on a step and pull. To the right come 2, 3, 4, 6, 8 hits; upwards they climb and swell; let go and it stands. One gesture for what takes FL a dialog and two lanes. The same gesture paints in Notes.
- Hands, one slider each, heard while the loop runs: Looser, Flam, Strum down or up, Joined, Thinner.
- Chords as pictures: a dozen shapes that fit the harmony at that place, turned so that the hand hardly moves, heard on pointing.
- Kicks stand as thin lines behind the 808.
- Every drum gets a pitch and a length.

**There when.** - One pull on a step gives four hits with pitch 0, 2, 4, 6, rising level and side −0.6 to 0.6.
- In the rendered file each start is within 2 ms, pitch within 10 cents, right against left within 0.5 dB (exact to 0.01 dB in my trial).
- 16 sides are drawn in one pull.
- With a roll selected, a pull across the levels gives a ramp.
- Looser at 30 %: starts spread by 8 ms (±2), the first beat stays within 3 ms, the same again after a reload.
- A climbing roll takes one gesture (now more than 20 clicks and presses).
- Loops without the new values render bit-identical.

**Where.** src/rack/steps.js and index.js, src/roll.js (levels), src/tune/notes.js (strum, chord, chop), src/compile.js noteLayers (one line gave a step its side in my trial, k2.cjs), the note shape in src/model.js, src/score.js, src/export/midi.js and sonicpi.js.

### maker-5: No sound of my own: the synth is in the page, but it has no face

Weight 8 of 10, two sessions.

**Today.** There are 427 sounds and four knobs: brighter, longer, dirtier, wider. I cannot pull an attack, let a filter close, or lay a sub under a lead. A second layer is a second instrument, and when I change a note it stays behind. The lead that people know me by cannot be built here.

**Seen.** - c3.cjs, picture c3-shape.png: four knobs and nothing else.
- count.mjs: 62 of the 427 sounds come from one synth of the studio's own, studio_synth. It has four saws, two pulses, triangle, sub, noise, a filter with envelope, vibrato and drive. No panel shows it. 412 sounds have a single layer.
- d2.cjs: layering takes 6 clicks; after a note of the melody was moved, the layer still played the old one.
- m2.cjs: with 'For Clap' chosen, the knobs say 'Shape all of Drums'.

**Idea.** 'Open the sound' under the four knobs.
- Up to three layers as cards: a wave that one pulls from round to sharp, its octave, its width.
- One filter over the living spectrum: pull its corner. One line for how the sound begins and dies, pulled over its own picture. No number has to be read.
- Then what no synth has. 'Cousins': eight near ones that the arrow keys play in the song. 'Between': a slider from this sound to any other. 'Like this': drop or hum a sound and it looks for the settings, measured. Words do the same at once: 'hollower, slower, an octave below'.
- Single drums open the same way: pitch, length, backwards.
- It gets a name and stands in 'From my songs'.

**There when.** - All 62 sounds of this synth open and stay bit-identical until something is pulled.
- Filter corner from 2.6 kHz to 500 Hz: the measured edge is within 10 %.
- Attack from 5 to 400 ms: measured within 10 %.
- A pulled knob runs within 50 ms (24 ms in f1.cjs).
- Loudness stays within 1.5 dB while one turns.
- A layer is one instrument with one loop: moving a note moves both, seen in the rendered partials.
- Eight cousins in 0.5 s, none silent, none over the peak, each at least 15 % different in one measured feature.
- In the next song the spectrum is the same within 1 dB.

**Where.** src/sounds/shape.js, panel.js, measure.js; studio/data/defs/studio_synth.py has all settings already, and the song format allows 32 layers in a voice. f1.cjs shows that new settings in the song are enough, live and in files: nothing in the engine has to be built.

### maker-6: FL's keys do damage here, and FL's words lead nowhere

Weight 7 of 10, one session.

**Today.** My hands know FL. Alt S should strum my chord; here it cuts the block in two. I press T for mute, a few times, and the song has another tempo. Ctrl B does nothing. I type 'sidechain' and the page offers to look for sounds called sidechain. And the first 808 I add whistles.

**Seen.** - g2.cjs: Alt S cuts the block (7 blocks became 8), Alt M mutes it, Alt N adds a note, Alt L ends the repeat, and T five times changed the tempo from 142 to 76.
- g1.cjs: F5 to F9, Ctrl B, Ctrl Q, Ctrl L and Ctrl S are not taken by the page, so F5 and Ctrl S are left to the browser.
- g3.cjs: in Play the letters are laid out from A, W, S. Live Jam uses Z, S, X and Q, 2, W as FL does (read in the code).
- g5.cjs: of 45 FL words for things that exist here, 18 lead there at the first place and 26 not at all, among them sidechain, automation, ghost notes, velocity, swing, color, reverse, gross beat, distortion, limiter.
- d1.cjs: a new 808 opens at C4. A note drawn in the middle of the view sounds at 277 Hz, with nothing under 100 Hz.

**Idea.** The page notices FL's keys and asks once: 'You press keys as in FL Studio. Shall they do here what they do there?'
- One press, and F5 to F9 open the panels, Ctrl B repeats, Ctrl Q straightens, Alt S strums, Alt U cuts, and the letters play as in FL and in Live Jam.
- A combination nobody knows never changes the song, and Ctrl S says 'Already saved'.
- Find anything knows a hundred words from FL and does the thing at the spot: 'sidechain', Enter, and the 808 makes room for the kick, heard before and after. It also says what it is called here, so one learns by doing.
- A new low instrument opens where it sounds low.
No other program takes in somebody who comes from FL like this.

**There when.** - The 45 words of g5.cjs: at least 42 right at the first place (now 18), each within 50 ms.
- All letters with Alt and with Ctrl tried in the timeline and in Notes: only listed ones change the song.
- T five times leaves the tempo at 142 while Notes are open.
- With FL's keys on, 20 of its keys do the same as there.
- A note in the middle of the view of a new 808 has at least 90 % of its energy under 100 Hz (now 0 %).
- Play and Live Jam give the same note for the same letter.

**Where.** src/main.js (the keys ignore Alt), src/rack/index.js (T), src/find.js (WORDS, effects as entries) and src/names.js (SAID), src/record/piano.js line 7 against src/jam/stage.js line 16, src/roll.js usual() (60 for an empty loop). Fault keys-7 in studio/SEAMS.md is about stray letters in Play, not about the layout.

### maker-7: What I made cannot become a sample

Weight 7 of 10, one session.

**Today.** Half of my ideas grow from the last one: I render the bars, turn them round, chop them, play them lower. Here I would have to save every instrument as a zip, leave the page, unpack it and drop the file in again.

**Seen.** - The menus of blocks, instruments and sections have no such entry (a5.cjs, c6.cjs).
- 'bounce' leads to the MP3 file; 'freeze' and 'resample' to a search for sounds.
- f2.cjs: it can be done with calls that are there. Eight bars of the melody became a recording, and the difference to the instrument was −35.9 dB. The recording was placed 3.5 dB louder and 1.3 ms beside.
- Cutting into pads works well, but only for files added in the Sound Finder (c8.cjs).

**Idea.** 'Flip it' on a block, a section, an instrument or the whole mix.
- In its place stands a recording. The notes sleep beneath it and come back with one press.
- When a note is changed, the recording is made anew by itself. FL gives a dead file that knows nothing of its notes.
- Beside it are ways to go on, each heard on pointing: On pads (its hits or beats on the letters, every pad in the key), Backwards into the hook (a reversed tail that ends on the one), Half speed, An octave down, Grains.
- A muted instrument that sleeps also costs the computer nothing.

**There when.** - Instrument against its recording: difference under −35 dB, level within 0.1 dB, start within 1 ms.
- A note changed beneath: the recording is new within 3 s.
- 'Back to the notes' gives the song from before, byte for byte.
- 16 pads from four bars: every pad starts within 5 ms of a hit or beat, and a letter is heard within 40 ms.
- The reversed tail ends within 10 ms of the bar line.
- On an idle machine it takes at most a quarter of the time the music lasts.

**Where.** src/render.js renderParts, src/record/index.js store and place (without the common level), src/sounds/mine.js hits and cut, src/record/piano.js pads, src/times.js. It shares the pads with the first gap.

### maker-8: On the timeline I cannot name, cut or glue, and a song has only one tempo

Weight 5 of 10, two sessions.

**Today.** I have arranged in a playlist for ten years. I put a mark, call it hook, glue two pieces, shift what is inside a block. Here I choose 'Chorus' for a section and the timeline goes on saying 'Part 1' in grey. A beat switch in the middle of the song is not possible.

**Seen.** - d4.cjs: 'Kind of section: Chorus' is known to the Brain only; name and colour on the timeline stay.
- d3.cjs: no field for a name, no way to cut a section in two, no empty bars. Claude's list of operations has these, so it is possible only by asking.
- g4.cjs: with two blocks selected there is no entry to join them. Pulling with Alt, Ctrl, Cmd or Shift copies or moves; nothing shifts the content inside a block. No colour or group for blocks.
- The song format has one tempo.
- To be fair: length, order, copy and new sections are very good in the Arranger's plan (l1.cjs).

**Idea.** The strip of sections becomes the handle.
- A double click cuts there and opens the name, with Verse, Build and Hook to press. The name gives colour and meaning to all tools at once.
- Pull the edge of a section and bars come or go in all instruments, with everything behind it moving along.
- 'Glue' makes one loop of the selected pieces. A pull in the lower half of a block shifts what is inside.
- A section can have a tempo of its own: 'Beat switch, 142 to 95', at once or gliding, and the transition is offered with it: stop, tape stop or fill.
In FL a marker is only a word. Here it is what the Arranger, Mix Doctor and Next work by.

**There when.** - A double click at bar 5, 'Hook', Enter: two sections, the second yellow and a hook for the Brain.
- An edge pulled by two bars: every block behind lies exactly two bars later, all notes unchanged.
- Glued pieces compile to the same events as before.
- Content shifted by one beat: the block's edges stay, its notes move by one beat.
- Tempo change at bar 9: hits in the rendered file within 3 ms of the reckoned times, recordings and loops in step, and the change is in the MIDI file.
- Songs with one tempo stay bit-identical.

**Where.** src/playlist.js, src/model.js, src/brain/corrections.js setKind, src/ops.js (rename_section and insert_bars exist). Tempo changes touch src/compile.js (one spb for all), session.js, player.js, times.js, record and export/midi.js; leave them out if only one session is free.

### maker: notes

**Scripts, pictures and sounds**
All are in maker (pictures in pics/, sounds in snd/). The names in the gaps are files there. Nothing outside that folder was changed.

**What builders can use**
- maker/kit.cjs: helpers for driving the page (coordinates of notes, hits and blocks; dropping a file; one instrument as WAV; a stand-in for Claude that only counts).
- maker/mkloop.py: drum loop (2 bars) and chord loop (A minor, 16 beats), both 100 BPM. pitch.py: strongest partials in cents. dirt.py: artefacts against notes. onset.py: where the hits are.
- maker/pv.mjs: trial of a stretch to another tempo and key (phase vocoder with locked peaks, fresh phases at every hit). 9.6 s of sound in 1 to 2 s.
- maker/hearloop.mjs: what the page's own functions say about a loop. find.js named the chord loop C major with A minor second; the shift to F minor is the same.
- maker/proto/studio: copy of the sources with two trials. k1.cjs: an effect knob follows a curve, stored as `lines: {'fx0.hz': [[beat, share], ...]}`. k2.cjs: a side for one step, `note.p`, which still needs its place in the note shape of model.js.

**Artefacts under the notes, dB, for the four chords (100 to 142 BPM)**

| | chord 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| the page now | 8.5 | 8.3 | 13.4 | 7.1 |
| ffmpeg atempo | 13.8 | 13.2 | 18.0 | 14.3 |
| rubberband | 19.8 | 20.5 | 23.7 | 17.0 |
| pv.mjs | 24.9 | 22.4 | 28.3 | 22.7 |
| pv.mjs, also to F minor | 24.3 | 21.9 | 26.8 | 23.7 |

The loop is made of sine waves; real loops will be harder for all of them.

**What I do every day** (FL's clicks are from memory, there is no FL here)

| what | here | FL |
|---|---|---|
| Step on or off | 1, or one pull over the row | 1 |
| Level of a step | 1 to 2, three levels; exact in Notes | 1 pull |
| Pitch of a step | 5, through Notes | 2 to 3 |
| Side of a step | missing | 2 to 3 |
| Roll of four | 4, ramp apart | 2 to 4 |
| Swing | 1 pull, whole song | 1 |
| Loops of different length | per instrument, 2 | 3 |
| Others' notes behind | from the start, drums not shown | 2 |
| Straighten, half way | 1 key, 2 clicks | 1 |
| Cut a note | 3 | 1 to 3 |
| Strum, one after the other | 3, only upwards, no settings | 1 to 3 |
| Humanise, flam, legato | missing by hand (Claude has 'loosen') | 1 each |
| Chord stamps | 3, thirds of the key only | 2, many shapes |
| Notes of the key marked | from the start, with a lock | 3 once |
| Brush | in the rack, not in Notes | 1 |
| Slide | G and one pull | 2 to 3 |
| Loop into pads | 4 for own sounds, missing for recordings | 1 to 2 |
| Loop to the tempo | about 5 and typing, rough with chords | 2 to 3 |
| Curve for volume, balance, filter | 2 and the points | 2 |
| Curve for any other knob, recording it, LFO on it | missing | 2 |
| Send, side chain | 1 slider, 5 | 3, about 9 |
| Instrument into audio | missing | 2 to 3 |
| Layers | 6, not linked | 4 to 5, linked |
| Own synth sound, own preset | missing | 1 to 2 |
| Slip, merge, group, colour of a block | missing | 1 to 3 |
| Unique, mute | 2, 1 key | 2, 1 |
| Tempo change inside the song | missing | 2 |
| Markers | sections, no name of one's own | 2 |
| Template | only 'Copy this song' | 2 |
| Out | whole song: MP3, WAV, stems, MIDI in 2 to 3; one stretch or loop missing | 3 |
| Browser | words and arrow keys: better; no favourites | |

**How the work could be cut**
- Gap 1: fitting and chords; MIDI files.
- Gap 2: curves for every knob; 'Keep the movement' and ready movements.
- Gap 4: lanes and roll in the rack; hands and chord shapes in Notes.
- Gap 5: opening a sound; Cousins, Between and Like this.
- Gap 8: names, cuts and glue; tempo changes.
- Gaps 3 and 5 need one common form for a sound of one's own.

**Small things found on the way**
- While the song plays, a click on a note is silent (g1.cjs).
- 'strum' in Find anything finds 'Play with another instrument', because 'instrument' contains it; 'chop' finds 'Copy this song'.
- Loops made with 'Draw its notes' are all called 'Part 1', whatever the instrument.
- With no words typed, Sound Finder lists no sounds (in the trap song, which already had bass, chords and drums).

**Could not be checked**
- Nobody listened; everything about sound is measured.
- Claude's answers: only a stand-in. In d4.cjs, 24 everyday wishes, among them 'sidechain the 808 to the kick', 'humanize the hats' and 'rename this section to Hook', were not simple ones for the page and would go to Claude.
- What F5 and Ctrl S really do in the browser: only seen that the page does not take them.
- A MIDI keyboard: PLAN.md says pages inside claude.ai cannot read one. Whether an installed copy of the page can is worth asking.
- Firefox, Safari and real sample packs were not tried.
- Times: the load was about 13 on four cores, so rendering is slower here than on an idle computer (13.5 s of music took 9 to 15 s).
- 'Own channel for one sound' as a way to a length of its own for one drum: read, not tried.
- Nothing here comes from the memory notes.

## coder: somebody who knows Cursor and makes music in the evenings

From a style to a whole song takes one Tab and one second. A wrong note is named in 0.4 s and Tab mends it. Claude has the whole song before its eyes, its change falls into pieces I can switch and hear, and I can take back one old change and keep the later ones. Cursor cannot do that. But Claude is a guest here: it knows none of the 291 things the page can do, so "my vocals sound off, fix it" made the voice vanish while the right button sat one panel away. Nobody checks its work: its festival hook lost half its low end. It takes one wish at a time, in silence, and throws work away when I go on. And Tab, the reason people love Cursor, guesses the next bars, never the next edit, though two edits in three have an obvious one.

Already better here:

- **One key turns a beat into a whole song, with three shapes to compare** good.cjs: pressing the style Trap plays after 3.3 s; Tab makes 88 bars, 9 sections and 3 shapes in 0.98 s. FL Studio and Cursor have nothing like it.
- **A mistake is named while you work, and Tab repairs it** good.cjs and bugs.cjs, own trap song, real mouse: a melody note dragged from F to Gb. 372 ms after letting go the line reads 'Melody has Gb over Fm in bars 5, 33, 41, 85: it rubs against the F of Dark choir'. Tab put exactly the F back.
- **Review of a change piece by piece, by ear** pieces.cjs: a change by Claude made of ten steps becomes 16 named pieces, each with a switch and a play button (pieces-1.png). In the piano roll new notes are outlined green and old ones dashed (inline-3.png).
- **One old change can be taken back alone** checkpoints2.cjs: of three kept changes only the oldest (strings) was taken back in the panel Changes. The later hat rolls, the higher last hook and a fader moved by hand all stayed. Cursor goes back to a point and loses what came after.
- **Claude sees the whole song at once and writes in a very short language** scene.cjs with my wishes: 88 bars of 8 instruments fit into one question of about 9,400 characters of song. Only the follow-up needed another look at notes. A new tune for 16 bars is about 340 tokens; two clearly different ideas arrived in one round and the page found no clash.
- **Much happens without Claude, even while Claude works** phrases.cjs and wait.cjs: 'bass louder in the hook' found the 808 in all three hooks (+3 dB) at once; 'bass louder' also worked during a running question. three.cjs: 'Three other takes on this section' stands there after 0.63 s.

### coder-1: Claude sits in the studio but does not know it

Weight 10 of 10, two sessions.

**Today.** I say 'my vocals sound off, can you fix it' and the voice is gone. I say 'record my voice here', 'turn the metronome on', 'export the stems', 'rename the melody' or 'undo the last 3 changes', and Claude has no way to do it, although the button is right there. 'Mute the hats in verse 1' it cannot do either, because it only knows 'Drums'. A friend at the desk would just do it.

**Seen.** voice.cjs and voice2.cjs (artificial singer, about 35 cents flat, over Hook 1): with what Claude has, the ready setting 'tuned vocal', the voice went from +1.6 dB to -14.1 dB against all others between 300 Hz and 5 kHz. The page's own 'Make it sit in the song' tuned 22 of 22 notes and put it 3.6 dB in front in 9 s. Claude cannot press that and is only told 'a recording, no notes'. phrases.cjs: of 40 everyday sentences the page did 3 itself and 37 went to Claude, at about 9,300 tokens each. 15 of those ask for something the page has a button for and Claude has no way to do (list in the notes). findall.cjs: Find anything has 291 commands by name; Claude is told of none, only of Export, and there only MP3, MIDI and Sonic Pi, not WAV or stems. guide.cjs: the Brain had measured the song I love after 8.7 s; 'make my hook feel more like the song i love' reaches Claude without a word about it. guesses.cjs and guesses2.cjs: level, mute, clear, EQ, groove, balance and effects for 'Drums: Kick' or another single drum are refused. If 'bars' is given to an effect, EQ, compressor, balance, ducking or tempo, it is swallowed: the whole song changes and 'done' is reported.

**Idea.** One list of everything the studio can do: the one behind Find anything, plus the best one-press job of every tool (Make it sit in the song, Fix everything, Finish the sound, Three other takes, Hum it, Finish this loop, Groove like). It is used in three ways. 1) A sentence that names one of them is carried out at once, without Claude: 'record me over hook 2' goes there, marks the bars, opens Recording and counts in. 2) Claude gets the names and two new abilities: do it (changes to the song arrive as a change to keep or take back) and show it. 3) What only the person can do, such as allowing the microphone or choosing a file, comes as a button in the answer that opens the place and lights up the control. So you learn the program by talking to it. Claude is also told what Brain and Mix Doctor already know: the guide song, the findings, the sung notes of a recording. Every setting takes a single drum by name and 'only in these bars', or says plainly that it cannot. FL Studio has the buttons without the words; Cursor has the words but never shows you where.

**There when.** 100 sentences written by somebody who has not seen the list (my 40 are in phrases.cjs): at least 95 end in the right state of the page (tool open, part repeating, instrument renamed, file offered). Those that name a command take under 0.3 s and no question. After 'my vocals sound off, fix it' the voice is 0 to +6 dB against the others (chat/listen.js) and its notes lie within 15 cents of the key (Pitch and time). For every operation, a field it does not use is refused in words, never swallowed. 'Kick louder in hook 2' changes the kick in bars 33-48 and nothing else.

**Where.** src/chat (prompt.js, turn.js, digest.js, plain.js, atonce.js), src/find.js (entries), src/ops.js and the operations of mixer, sounds and tune; one line of registration each in tune, doctor, record, arrange, ghost, rack

### coder-2: Nobody hears Claude's work before the person does

Weight 9 of 10, one session.

**Today.** I ask for a hook that hits like a festival. Big synths arrive, but the bass is gone and my tune is buried. I am the tester, and I have to find the words for what is wrong.

**Seen.** scenes/festB.js, where I answered as Claude: synth stabs, impact, riser, one beat of silence, ducking, 'punchy drums'. The energy below 120 Hz fell from 34 to 15 % and the Melody from -2.8 to -6.1 dB against the rest. doctorsees.cjs: Mix Doctor finds 0 things before and 3 after (808 and kick clash at 59 Hz, Melody gets lost behind Festival synth, Impact rumbles below 36 Hz). That check sits one panel away, but Claude only got 'Done' and a remark about a note outside the key. named2.cjs: the ready settings make an instrument 7.4 to 9.9 dB quieter when Claude sets them ('up front': -7.6 dB) and stay within 1 dB when the Mixer's own menu sets them. levels.cjs: the same line on 17 new sounds lands between -15 and +5 dB against the tune it doubles. Claude is told not to measure just to make sure, because every round costs.

**Idea.** The page listens, not Claude. The change can be heard as soon as it is there. In the background the page plays the touched bars unheard. Ready settings are fitted the way the Mixer already does it. A new instrument gets the level its part needs against tune and kick. Mix Doctor's findings before and after are compared, and what is new is put right with the Doctor's own proven fixes. The bar then says 'Checked: bass back, tune in front, 3 things put right', each one a piece with a switch and a play button. Only what the page cannot solve goes back to Claude, once, with the numbers. The answer closes with something measured: 'The hook is now 5 dB above the verse.' In Cursor you wait for the agent to run the tests and pay for every run; in FL Studio nobody tests at all.

**There when.** Twenty wishes by the stand-in on own songs of five styles, festB among them: Mix Doctor finds no more after than before. Ready settings stay within 1 dB. A doubled line on all 17 sounds of levels.cjs lies between -10 and -3 dB against the tune. The share below 250 Hz does not fall by more than 5 points unless the wish asks for it. Ready within 6 s for 8 bars, while the song plays, without a further question to Claude.

**Where.** src/chat/turn.js and index.js (take), src/mixer/op.js with names.js (fitted() exists), src/tune/seat.js (does this for a voice already), src/doctor/checkup.js, src/takes (pieces)

### coder-3: One long silent wait, one wish at a time, and work that is thrown away

Weight 9 of 10, two sessions.

**Today.** I press Enter and look at 'Asking Claude'. There is nothing to hear until the very end. When the next idea comes to me, it tells me to wait. When I copy a verse meanwhile, the finished answer is thrown away: 'Send your words again if you still want it.' How long it will take, or how much it used, I never learn.

**Seen.** wait.cjs, with 9 s for every round (PLAN.md says 5 to 60 s; the real service was not tried): three lines of progress and the first change after 38.0 s. The finished change already stood ready at 27.3 s and only waited for Claude's closing sentence. A second wish is refused in the panel and in the field at the selection. meanwhile.cjs: a fader moved meanwhile is kept, but after 'Add a copy right after it' on Verse 1 the finished change was left out. My first eight wishes needed 16 rounds of tools and 8 closing answers, each reading about 9,000 to 10,000 tokens again, although only about 230 to 890 tokens had to be written. About cost there is only 'Every question counts towards your Claude usage'; about time only 'This can take a minute', after 20 s.

**Idea.** Something to hear within a second: for a wish about a section, the page puts its own three other takes into the bar at once (they exist, 0.63 s), and Claude's version joins them as the next idea. Every wish is a small card over its bars on the timeline ('calmer 808, Verse 1, about 25 s'). Several run at once, or in turn, while you go on; a finished one lights up and waits for your ear. A large wish begins with a plan of three to seven short lines. Each is ticked off and can be heard as soon as it is done, and a line you strike out is not made. Results are carried onto the song as it is by then, because Take Diff already knows which bars are the same. Fewer rounds: a sound can be asked for by description in the same breath ('huge festival lead'), measuring needs no round (gap 2), and the change plays before the closing sentence. The page learns from its own clock: 'about 25 s', and afterwards 'took 31 s'.

**There when.** With the stand-in at 10 s a round: after 'this is boring' on a section an alternative can be heard within 1 s. A change sounds within 0.5 s of the tool call that finishes it. Three wishes sent within 5 s give three results, none refused. In 30 runs in which sections are copied, moved or removed, or tempo and faders change meanwhile, the result lands in the right bars every time and is lost only when its own bars are gone. A plan of five steps has its first step audible after 40 % of the time. My first eight wishes need at most 12 turns of Claude instead of 24. After ten questions the announced time is right within half.

**Where.** src/chat (index.js, settle() in turn.js, prompt.js), src/takes (several changes waiting, frame() in pieces.js), playlist.js (a layer for the cards), src/sounds/index.js (sound by description), src/arrange/three.js

### coder-4: Tab knows the next bars and the next step, but not the next edit

Weight 9 of 10, two sessions.

**Today.** I move the bass of one bar to another root. Choir and keys go on playing the old chord. I shorten the first note of bar 5; bar 9 has the same figure and stays as it was. In Cursor I would press Tab a few times. Here I do it all by hand, and often I will not even notice what I forgot.

**Seen.** nextedit.cjs and nextedit2.cjs (real mouse, own trap song): after each of three edits nothing was offered within 8 to 10 s. The line went on saying 'Check the mix', and there were no ghost notes. The Brain had understood at once: bar 6 now read Bbm7 instead of Db. inline.cjs: a change by Claude in bar 5 stays in that one block, while the same edit by hand changes all six places, and nobody says so or offers the rest. How often it matters, twins.mjs: in 18 songs (16 styles built with Next, weeks 1 and 12) 65 % of 7,829 instrument bars have an identical twin elsewhere that an edit by hand leaves behind, 5.5 each. When a chord changes in one instrument, 2.4 others have to follow. By reading only: offers of this kind exist just for the two finished songs (everywhere() in ghost/next.js).

**Idea.** After every edit, by hand or kept from Claude, the next one stands where it belongs as ghost notes, with a few words: 'Same in bar 9', 'Keys and Choir follow to Bbm', 'Hook 2 and 3, too', 'Same fill before the last hook'. H plays it with the band, Tab takes it and jumps to the next, Shift+Tab takes all of them, Esc drops it. After two refusals it keeps quiet. It is worked out in the page from what the last step changed: the same bar elsewhere, the same figure on other pitches, the same place in the sister section, the harmony of the others. Cursor guesses text that you have to read; this one you hear in time with the beat before you say yes.

**There when.** Replay in the 18 songs of twins.mjs: 300 single edits at bars with a twin (note moved, shortened or deleted, hit added). Within 0.1 s the first offer is the same edit at the twin in at least 95 %. After a changed chord, Tab leaves the bar with one chord in all instruments (brain/harmony.js) and brain.checks finds nothing new. follow.mjs shows that what is there (moved() in ghost/compose.js) gets the chord right in 82 of 82 cases in about 1.5 ms, but only 53 are free of new faults, so the tune has to be looked after as well. No offer where there is no twin.

**Where.** src/ghost (next.js, line.js, compose.js, the ghost layer in index.js), src/brain/checks.js, app.model.on (gives the song before the edit), roll.js

### coder-5: Ask for five hooks, get two

Weight 8 of 10, one session.

**Today.** The hook decides whether anybody posts the song. I want five different tunes over my beat, one after the other, and then the first half of one with the end of another. Claude may give me two at most, and the page has no button for another tune.

**Seen.** five.cjs: the tool takes version 1 or 2. When I sent five, versions 3 to 5 were written over the first without a word; the answer said 'Five tunes' and the bar offered two. The same five tunes given straight to Take Diff stood in the bar as Idea 1 to 5 after 0.29 s and could be switched while the song played (five.png). ghostmenu.cjs: no menu offers another tune for a loop that is full. 'Three other takes on this section' makes the section fuller, emptier or half time, not a new tune. small.mjs: a question that holds only the hook (its chords, tune, bass, drums) is about 800 tokens instead of 9,300. From that alone I wrote five tunes of 107 to 256 tokens each, and the page found no clash in any.

**Idea.** 'Five hooks' on every hook: in its menu, in Next, and for 'give me five hooks'. Five small questions with five different briefs: a one-note chant, a big leap on the title, call and answer, triplets, off the beat. Each lands in the bar the moment it is written, while the beat goes round. Keys 1 to 5 switch in time. A drag joins the first half of 2 with the second half of 4. 'More like 3' asks for five more from there. Under each stands what can be measured: how many notes there are to remember, how often the figure comes back, where the highest note lies, whether it can be sung. The one you keep goes into all hooks. All five together cost less than one question costs today. Cursor lets several agents write the same thing, but then you have to read it all; here you hear five over your own beat.

**There when.** With the stand-in at 10 s a question: the first tune can be heard after 11 s; all five after 15 s when asked at once, after 55 s one by one. brain.checks finds nothing new in any, and any two share less than 60 % of their note beginnings. Switching leaves no gap (measured as in takes-turns.cjs). Two halves join at the bar line. The five questions together are smaller than one of today. After Keep, every hook has the same tune.

**Where.** src/chat (version in turn.js, a small prompt of its own), src/takes/bar.js, src/ghost/next.js (the offer), playlist.js sectionMenu

### coder-6: The words of a song have no home

Weight 8 of 10, two sessions.

**Today.** Claude wrote me two verses. I can read them once, in the chat, as one block without lines. In the notes I see 9 of 33 syllables; the others are too short to show. I cannot change a single word by hand, not even in the finished songs, and nothing shows me the lines while the song plays.

**Seen.** scenes/verse3.js and out/verse3/1-after.png (9 of 33 syllables readable). words.cjs: the menu of a sung note has 25 entries, none for its word, and a double click does nothing for it. find.cjs: 'lyrics' finds only 'Look for sounds' and 'Ask Claude'. verse.js, verse2.js, verse3.js: it took three tries to get words onto the tune. 66 notes want exactly 66 syllables, and the refusal names only the totals, not the line. In the second try my count was right, but the 7 strokes between the lines were counted as syllables (73 = 66 + 7, and 81 = 74 + 7 in the other verse; syllables() in score.js).

**Idea.** 'Lyrics', a page beside Notes, Channel Rack and Mixer: the song as text, section by section, one line for each sung line, running along like karaoke. Click a line and it plays. Type over it and it is sung: too many syllables split notes, too few hold them, nothing is refused. Small dots show the beats, rhymes share a colour, and a line too full to sing is marked. Tab finishes the line with three endings that fit count and rhyme; one press asks Claude for the next verse. In a song without words, the first typed line goes onto the tune that is there. One line is marked as the title: it belongs on the highest or longest note of the hook, and the page says when it does not. The same text can go out as captions for a clip. Cursor is at home in text, FL Studio in notes; here they are the same thing.

**There when.** Weeks 1 and 12: the text of the page equals lyrics.md of the song line by line, apart from punctuation. 100 lines typed over sung lines with up to 4 syllables more or fewer: every syllable gets a note, bars keep their length, the first and the highest note of the line stay, none is refused. A changed word changes only its own notes. The lit word is the one that sounds, within 50 ms. The words of verse.js, with strokes or line breaks between the lines, are in the song at the first try.

**Where.** a new desk (shell.desk), score.js (syllables, wordsOf), ops.js (words), src/chat/turn.js, src/takes

### coder-7: 'The first one was better, but keep the bass' breaks as soon as I touch a fader

Weight 7 of 10, one session.

**Today.** Two ideas stand in the bar. I like the tune of one and the bass of the other, and both are right there. But I have to hope that Claude writes all the notes again, and once I have moved a fader it cannot even read the other idea. 'Go back to how it was before the strings' does not work in words either.

**Seen.** scenes/followA.js: right, but it takes two rounds in which Claude reads the other idea and writes 16 bars again. scenes/followB.js: the 808 fader moved from 100 to 83 %, then the same words. The question still promises that 'look' with other: true reads idea 1, but the tool no longer has that field and returns the notes of idea 2 without an error. checkpoints.cjs: 'go back to how it was before the strings' becomes a question to Claude, who has no tool for it, while the panel Changes can do exactly that (checkpoints2.cjs).

**Idea.** The page understands versions itself: 'the first one but keep the bass', 'the drums from before', 'idea 2 only in the second half', 'without the strings again'. The parts are taken over note for note with what Take Diff already has (graft, mixed, adopt), at once, for open, kept and older changes alike. And without words: 'What changed' becomes a small table, instruments down, Before, 1 and 2 across. Tap a field and that instrument plays that version while the song goes on. Claude gets the same as one operation, so it never writes notes again that exist already; also 'give the tune to the strings'. In Cursor you pick one answer or the other; here you mix them by ear.

**There when.** 20 sentences in four states (at once, after a fader, after Keep, after loading the page again): every named instrument has exactly the notes of the named version (toText in score.js), everything else is untouched, and at least 16 of 20 need no question to Claude and under 0.2 s. A tool never answers with another version than the one asked for. Any field of the table switches within 0.1 s while the song plays.

**Where.** src/takes (bar.js, pieces.js, sections.js, list.js), src/chat (plain.js, atonce.js, 'other' and 'instead' in turn.js and index.js), ops.js (copy to another instrument)

### coder-8: Neither of us can point: no @, and answers one cannot touch or hear

Weight 7 of 10, two sessions.

**Today.** I ask why my hook feels weaker than the verse. The answer is good, but it is a wall of text. I have to find bars 33, 37 and 41 myself, solo the instruments myself, and listen. I cannot point either: 'use the drums from Day One in my first verse' is impossible, because my songs do not know each other. Even by hand it says '1 block copied', and in the other song 'Nothing copied yet'.

**Seen.** explain.cjs and explain.png: no button in the answer. A suggestion I had written as Claude, 'Let me hear just the Melody and the 808', became a new question, and Claude has no way to play anything. inputs.cjs: '@' does nothing; a sound dropped on the conversation becomes a block in the song and not something to talk about. between.cjs: copied in Week 1, pasted in my song: 'Nothing copied yet', 93 blocks before and after. The question to Claude names no other song.

**Idea.** Every bar, section, instrument and chord in an answer is a chip. Rest on it and it lights up in timeline and notes; press it and you hear exactly that, only these bars and instruments. 'Show me' plays the evidence in a row, hook against verse. In the field, @ or simply a click on a thing while you write puts it into the sentence: @Hook 2, @808, @my voice, @idea 2, @Day One's drums. What comes from another song is brought over exactly, with notes, sound and groove, in this song's tempo and key; copy and paste between songs does the same by hand. A rule said once ('always dark 808s') can be kept for all songs, which today works only by typing it into the Brain. So the tenth song has the first nine to draw from.

**There when.** In 30 answers from the trials at least 98 % of the bars, sections and instruments named are chips. A press plays those bars within 0.2 s with only those instruments sounding (the peak of the others is 0), and the song is unchanged. '@Day One drums in verse 1': the hits of the other song stand there one for one, in this tempo. Ctrl C in one song and Ctrl V in another gives the same notes and the same sound. A rule told to Claude stands in the question of a new song (rules2.cjs checks it).

**Where.** src/chat (bubble() in index.js, aim() in digest.js, prompt.js, remember in turn.js), actions.js (copy, paste), store.js (reading another song), src/brain (state()), the layers of timeline and notes

### coder: notes

HOW I TESTED
Everything is in coder. lab.cjs opens the page with a stand-in that records exactly what Claude gets and plays my answers. own.cjs builds a song of one's own (Trap, Tab, Keep). scene.cjs plays the files in scenes/ and writes question, log, picture and song to out/NAME/. Run them through slot.sh. I played Claude from the recorded question alone.

THE WISHES (own trap song; a question is 24,400 to 26,100 characters, about 9,200 to 9,900 tokens; week 1 is 29,300 characters, about 12,000 tokens; the fixed instructions are about 3,400 of that)
1. 'this is boring' (Hook 2): 1 round, two clearly different ideas, no clash found. Good.
2. 'make the hook hit like a festival': 3 rounds, and it still needed a repair. Low end and tune lost (gap 2).
3. 'write me a second verse that answers the first, with words': 3 rounds, 2 of them refused (gap 6). The song had no words, so I wrote both verses.
4. Drums out for 2 bars, riser, strings an octave above the tune, last note echoes: 3 rounds, all done. The strings came in 8 dB below the tune they double. The echo had to be typed as notes, because effects cannot be limited to some bars.
5. 'sing this with a real female voice and make it sound like this one <link>': 0 rounds, honest refusal. It could not mention Recording, Hum it or 'A song you love', because Claude is not told of them.
6. 'nah, the first one was better, but keep the bass': 2 rounds, right; impossible after a fader move (gap 7).
7. 'my vocals sound off, can you fix it?': 3 rounds, voice gone (gap 1).
8. 'why does my hook feel weaker than the verse? explain it so i get it': 1 round, good reasons, nothing to touch (gap 8).
Also: 'use the drums from Day One in my first verse' (impossible), 'give me five different hooks' (two at most), 'make me a 20 second version for tiktok' (1 round; it replaces the whole 88-bar song by 10 bars, 17 s, instead of making a copy).

THE 15 SENTENCES THAT END NOWHERE WITH CLAUDE (phrases.cjs; the page has a button for each)
loop the hook; play from the drop; turn the metronome on; record my voice here; set the grid to 32nds; open the mixer; export the stems; rename this song to Three Dots; rename the melody to Vocal; make a copy of this song; undo the last 3 changes; tune my voice; how do i record my voice; where are my samples; pan the hats left. The sorting is mine, by comparing with Claude's manual and commands.txt.

READY SETTINGS, change of level in dB, set by Claude / by the Mixer's menu (named2.cjs)
Drums, punchy drums -7.7 / 0; Drums, big room drums -7.9 / -0.1; 808, growling bass -9.0 / -0.6; 808, round bass -7.4 / 0; Melody, up front -7.6 / +1.0; Melody, clear vocal -9.9 / -0.3. 'punchy drums' also takes 11 dB below 120 Hz (named.cjs). Cause, by the README: the chat cannot listen first and uses USUAL; fitted() needed 5.6 to 7.7 s here.

NEW INSTRUMENTS doubling the hook tune, dB against that tune (levels.cjs)
lead-voice +5.4, lead-whistle +2.1, lead-super +1.3, lead-saw +1.3, wind-flute +0.2, choir-ah -1.0, real-choir -1.2, real-flute -1.4, brass-stab -5.0, bell-pretty -5.2, piano-soft -5.7, real-violin -5.9, guitar-clean -6.0, real-strings-fast -6.4, pluck-soft -7.2, pluck-string -10.7, pad-warm -12.3, pad-glass -15.1.

WHERE THE REAL CLAUDE WOULD BE
Slow: a round only to look for a sound (let add_track take a description); a round to measure; refused words; writing out notes that exist already (no copy from one instrument to another: copy with an unknown field reports 'Hook 3 copied to Hook 3'); the finished change waits for the closing sentence.
Wrong: ready settings; levels of new instruments; 'bars' swallowed; the other idea after a fader move; WAV and stems missing from its instructions.
Speechless: recordings, single drums, other songs, the guide song, Mix Doctor's findings (the last by reading only), playing or showing anything.

SMALL REPAIRS FOUND ON THE WAY
- '808' is not understood as a name: 8 of 8 simple wishes with it go to Claude, the same with 'bass' are done at once (phrases808.cjs).
- After Build the page itself selects the Melody block of Hook 1, so the first 'this is boring' is about 'Melody, bars 5-12' (end of p-own-boring.txt, before the tools).
- turn.js turns version 3 and up into version 1 (five.cjs).
- syllables() in score.js counts '/' as a syllable.
- 'remember' holds for this song only (rules.cjs). A rule typed into the Brain does reach Claude in every song (rules2.cjs).
- Find anything has only 'Look for sounds' and 'Ask Claude' for: export mp3, record my voice, sidechain, reference song, half time (find.cjs).
- An answer appears above what was said while Claude worked (wait-5.png).
- 'listen' took 7 to 24 s on this shared machine; its description promises 5 to 15.

WHAT CAN BE REUSED
entries() in find.js; fitted() in mixer/names.js; tune/seat.js and app.tune.finish; checkup.js in doctor; graft, mixed, grafted in takes/pieces.js; adopt in takes/sections.js; moved in ghost/compose.js; app.model.on, which gives the song before the edit.

NOT CHECKED
- The real Claude: its waiting times, its usage, whether it answers several questions at once (gaps 3 and 5 need that or fall back to one after the other), whether tools run while it is still writing. The 5 to 60 s and the limit of about 130 s are from PLAN.md.
- Tokens are my rough count of words, digits and signs; there is no tokenizer here.
- I gave one answer per wish. Another Claude may choose other means, for instance no ready settings.
- Nobody listened. The voice was an artificial singer.
- Only Chromium at 1366 x 768; no phone, no Firefox or Safari.

## phone: somebody who writes songs on a phone

A lot of studio fits in one hand: I hummed, pressed one button eight times and had a three-minute song. Three other second verses took three taps. But the first minute is made for somebody who wants a beat, not for somebody with a tune. The start page sings me into a finished song, and an empty song cannot be hummed into. Where humming works, notes are pulled into a key I did not choose: by calculation four of five tunes come back changed. My line of text has no place. While I sing I see settings, then hear nothing, and the page does not keep the screen on. Play is beyond my thumb, and sending ends at "is saved". The parts for something better are already there: put together by script, a free hum was a song in its own key and tempo in two seconds, and one tune played in different styles without a gap.

Already better here:

- **From a hummed line to a whole song with one button under the thumb** 13-journey-tune.cjs: 8 taps on the line Next (melody finished, chords, bass, beat, song, break, second voice, highest note) made 92 bars, 3:04, 8 sections, 6 instruments. Each step came with ideas to compare and a way back.
- **It writes down my voice, also in a bus** 24-memo.cjs: a voice memo gave 18 of 18 pitches right. 05-hum-into-pop.cjs: 8 of 8 notes caught in time, one of them then pulled into the key. 21-bus-noise.mjs: 16 of 16 right down to 15 dB above made-up bus noise. All voices are made up.
- **A band that finds tempo and key of my humming without a click** 10-jam-hum.cjs, 390x780: 96 BPM and A minor found from a hummed riff. Eight taps later it was a song of its own at 96 BPM in A minor.
- **Another second verse the next day in three taps** 44-other-takes.cjs: tap the strip, tap Verse 2, "Three other takes on this section": three versions with Before after 1.8 s (processor slowed 4 times). Play begins at bar 33 by itself, and switching while it plays goes on.
- **What I did is still there** 14-next-day.cjs: the page opens again with the same song at its hook. 25-lock.cjs: a take that a dark screen cuts off is kept as far as it was sung (3.09 bars).
- **The whole studio on a phone, upright and sideways** 19-sizes.cjs, 20-pads.cjs: song, notes, rack, mixer and all 11 tools at 390x780, 360x640 and 844x390. The pads are 113x114 px upright and 145x212 px sideways, with loud and soft by where the thumb lands.

### phone-1: Hum first: the tune in my head has no door, and comes back as another tune

Weight 10 of 10, two sessions.

**Today.** I open the page on the bus with a tune in my head. The start page offers beats. "Sing or play into it" and "Play on keys" put my voice into the chorus of a finished song I did not write. In an empty song I cannot hum, only beatbox. Where humming works I need 11 taps, must follow a tempo somebody else chose, and single notes are pulled into that song's key: my happy tune comes back sad. In the Claude app on the phone a page gets no microphone, and Hum it offers no next step.

**Seen.** 03-sing-into.cjs and 48-keys-door.cjs (newcomer): the take lies in "Day One (Again)" at bar 35; the hummed notes lie inside its lead vocal. 07-empty.cjs: Play knows only Drums, and the button reads "Beatbox it". 13-journey-tune.cjs: 9 taps plus 2 for the instrument list, about 27 s; G B D B C A G F# became G Bb D Bb C Bb G G and landed at bar 8. 09-key-bend.mjs (pure): over all styles and 12 keys only 1 tune in 5 survives and 25 % of the notes change (cause: src/record/hum.js:20). 41-first-permission.cjs: after the first microphone question the page comes back in Recording and the wish to hum is lost. 37-no-mic.cjs: without a microphone Hum it shows a message with no button. 24-memo.cjs: a voice memo gives the right pitches, but the song stays at 120 BPM in C minor.

**Idea.** One big round button "Hum it", first on the start page and always at the thumb. One tap: it listens at once, without song, count-in, tempo or sound engine. Second tap: kept as a sketch, named by day and time, with its sound and its notes. Seconds later it plays back in its own tempo and key. The key is only named; it never moves a note. A switch corrects half or double tempo. Below it: "With a beat", "Make it a song", "Again". The same door takes a voice memo from the phone, beatboxing (told apart by itself) and two thumbs tapping on the glass, which works without a microphone. After the permission reload the sheet stands open again. Sketches come first in the song menu. Proof that the parts are there: 32-proto-sketch.cjs turned a free hum into 92 BPM, G major, 18 of 18 notes in place in 2.2 s; 5 taps on Next made a 2:47 song of it.

**There when.** 390x780, processor slowed 4 times, first visit: 1 tap from the start page to recording, 1 tap to keep, at most 4 to the tune with a beat; week 01 stays untouched. Made-up singer, the 48 tunes of the styles in random keys (23-free-hum.mjs): at least 95 % of the notes keep their distances to each other, tempo right or half/double in at least 46, beat in at least 40. The page loaded again by the permission: the sheet is open, one tap goes on. The file "Voice memo 12.mp3" gives the same song as the live hum. Free taps (43-free-taps.mjs): 56 of 56 right or half/double. Network off after loading: the sketch is still kept.

**Where.** src/start.js, src/record/hum.js, src/split/listen.js, weigh() in src/jam/pulse.js, hearKey() in src/brain/keys.js, src/rack/songs.js, src/record/index.js (after the permission), src/blobs.js

### phone-2: My own tune in sixteen styles, by swiping

Weight 9 of 10, one session.

**Today.** I have a tune and want to know what it wants to be: trap, lo-fi, house? Today I choose the style before I hum. Afterwards I can only ask Claude or begin again.

**Seen.** 47-restyle.cjs: "style", "genre", "lo-fi", "another beat" in Find anything lead only to sounds and to Claude; five plain wishes such as "make it lo-fi" all go to Claude. The better way was tried. 45-feed.mjs (pure): one hummed tune in the clothes of all 16 styles, in its own key and tempo, made by the page's own addPart() in 10 to 390 ms each, 5 instruments, nothing found by the Brain's checks. 46-feed-page.cjs (real page, 8 styles): while it plays, the next one takes over within 13 ms and without silence once its sounds are loaded. The first time took up to 7 s, while the one before played on.

**Idea.** After a hum, or for any song with a tune, one card fills the phone: the tune as a line, the name of the style, moving with the beat, and it plays. Swipe up: the same tune as the next style, from the same beat, without a gap, like a feed in which every post is my own song. The first cards are those that fit the tempo and what I kept before (Brain). Two cards ahead are loaded already. Swipe sideways: other chords. Tap twice: kept, and Next goes on with "Make it a song". On a computer the arrow keys do it. In FL Studio this would be sixteen projects.

**There when.** 46-feed-page.cjs as a test with all 16 at 390x780, by touch only: the next card sounds within 0.2 s when two are loaded ahead, no silence over 50 ms. The notes of the tune are identical in all 16, checks() finds nothing on strong beats, levels lie within 2 dB of each other, at least 12 of 16 kick patterns differ. A double tap is one step of undo, the song has the style as its genre, and Next offers "Make it a song".

**Where.** new src/feed/, src/ghost/compose.js (addPart, stylesFor), src/rack/styles.js, src/engine.js (load ahead), src/player.js (update), app.brain.learn

### phone-3: My line of text has nowhere to go

Weight 9 of 10, two sessions.

**Today.** I have a melody and one line of words. The page has no place for words. I need a second app for the text and hold two apps while I sing.

**Seen.** 08-find.cjs: "lyrics", "words", "text" find nothing but "Look for sounds: lyrics" and Claude. 38-menus-stop.cjs: all seven menus of a song of one's own (block, loop, note, section, instrument, more, export) have no entry for words. 27-more.cjs, picture 27-b-week1-notes.png: the finished song shows its syllables on the notes, so the format has them (field w), and MIDI exports them. By reading: only Claude's operation "words" can write them.

**Idea.** "Words": a sheet with the sections of the song as headings, two taps away on the phone. I type or dictate a line. The page counts its syllables and lays them on the notes of the tune there: a filled dot is a sung note, a hollow one still wants a syllable, "2 too many" says it plainly. Tap a word to hear it from there; the lit word runs with the song. No tune yet: "Three tunes for this line" with as many notes as syllables. Tune without words: it shows how many syllables each line needs. A second verse has words of its own over the same tune, and words travel with their section. Claude only when asked: "a rhyme for this, seven syllables". The singing screen, MIDI and a clip take the words from here. Neither FL Studio nor Cursor connects text and tune.

**There when.** 390x780: from a section to its words in 2 taps. "Left my keys in your blue car" on a line of 7 notes: 7 notes carry a syllable; on 5 notes it says 2 too many. Section moved, copied, page loaded again: the words are where they belong. While it plays, the lit word equals the syllable of the sounding note within 60 ms. Syllable count right for at least 97 % of the 803 words written with hyphens in the songs' song.rb (a ten-line counter reaches 93.4 %, 49-syllables.mjs). Type at least 18 px. "Lyrics", "words" and "text" in Find anything open it.

**Where.** new src/words/, src/score.js (syllables, wordsOf), src/ops.js (words), src/ghost/melody.js, sectionMenu in src/playlist.js, src/names.js, src/export/midi.js

### phone-4: While I sing I see settings, afterwards I hear nothing, and the screen may go dark

Weight 9 of 10, one session.

**Today.** I sing holding the phone in front of me. It shows the name of the microphone, count-in, metronome and "Sound files", not my words and not how much of the verse is left. After Stop it is silent. Play goes on behind my take, so my voice comes about 20 seconds later, when the part has gone round. The page never keeps the screen on, and when it goes dark the take ends in the middle of the verse. The message says only "Recorded".

**Seen.** 17-sing-verse.cjs, picture 17-4-singing.png: the text on the screen while recording. Afterwards the take lies at bars 33 to 38.3 of a part that repeats 33 to 48; Play goes on at bar 38.7, and there is no button to hear it. 25-lock.cjs: the page asked 0 times to keep the screen on. The 16-bar verse lasts 34.6 s with its count-in, and many phones switch the screen off after 30 s without a touch. Screen dark after 6 s (played by stopping the sound context): the take ends at 3.09 bars, message "Recorded. Make it sit in the song". Lock screen: no title, no Play.

**Idea.** "Sing it" in the menu of every section: the whole screen for singing. The line I sing now stands in big letters, the next one below, a bar runs through the verse, the tune is a thin line and my own pitch is drawn on it live. The count-in is a big number, on Android also felt in the hand. One big button at the thumb: Stop. In the same moment my take plays from its first word with the band, already made to sit. Below: "Again", "Keep", "As I sang it". The screen stays on while I sing or listen. If something cuts me off, it says at which bar and offers "Go on from there", one bar earlier. Upright and sideways.

**There when.** 390x780 and 844x390 with the made-up singer: the current line at least 24 px and changed within 100 ms of its first beat; Stop at least 64 px high and within 75 mm of the lower corner. After Stop, without a tap: position inside the first beat of the take and peak above 0.01 within 1.5 s. wakeLock stand-in: asked once at the start, given back at the end. Sound context stopped after 6 s: the message names the bar, and "Go on from there" gives one take without a gap over 30 ms.

**Where.** src/record/recorder.js, src/record/deck.js, new src/record/sing.js, app.tune.finish in src/tune, sectionMenu in src/playlist.js, src/player.js (screen on, lock screen buttons)

### phone-5: A new tune for the second verse lands on top of the old one

Weight 8 of 10, one session.

**Today.** The next day I have a better idea for the second verse. I tap its melody, hum, and now two tunes play at once. Nothing lets me compare before and after. If Drums are chosen, my tune becomes drum hits.

**Seen.** 30-new-verse.cjs: "Melody, second verse" had 36 notes, after humming 60, and 50 of them sound together with another one; no change to keep or take back is open; the panel says "What is in it stays". 06-hum-where.cjs: over a style the hummed tune lies over the style's melody in the same bars. 12-journey.cjs: I had just added a piano, Play still showed Drums, and my hum became "4 hits from what you beat".

**Idea.** "Hum a new tune here" in the menu of sections and blocks. What I hum is a change like every other: Before; Mine, moved as a whole into the song's key; Mine as hummed, with the chords going along; Both, mine as a second voice. It plays at once from the start of the place. Whether it was a tune or a beat the page hears by itself and takes the right instrument. With headphones the chords of the place play softly while I hum, so I am in key from the first note. Every other place stays as it is.

**There when.** Made-up singer hums 8 bars over Verse 2: a change opens with at least 3 versions. In the first, none of the old melody notes sound in those bars and at least 95 % of the distances between hummed notes are kept. Verse 1 and the choruses are unchanged note for note. With Drums chosen, a hummed tune goes to Melody; a beatboxed bar goes to Drums (14 of 14 told apart by listen(..., 'auto'), 31-one-button.mjs). One undo step.

**Where.** src/record/hum.js, src/record/hands.js, src/record/piano.js, src/chat/fit.js, app.takes.propose, sectionMenu in src/playlist.js. Same files as the first gap: one builder, or one after the other

### phone-6: One thumb is not enough: Play is out of reach, and results lie behind the tool

Weight 8 of 10, two sessions.

**Today.** I hold a bar in the bus and have one thumb. Play, Undo and the tabs are at the top edge. When a tool has done its work, what it made is hidden behind its own panel. A message covers the tools I need next. With a change open, two rows of the song are left to see. To say a wish I tap three times and the music stops.

**Seen.** 35-thumb.cjs, for a phone 65 mm wide: Play is 124 mm from the lower right corner, Undo 115, the tab Song 117; 18 of 31 controls lie beyond 75 mm (the reach of a thumb, my assumption). Blocks have 38 % of the height, about 9 % with a change open (44-1-takes.png). After "Use it" and "Three versions" the song is in sight at 0 of 3 points; after Hum, Record and jam to song it is behind the panel, too (05-7-done.png, 03-4-after.png, 10-A-song.png). A message with a button covers Sounds, Jam, Record and Play for 9 to 12 s. 33-say-it.cjs: a spoken wish took 3 taps, the music stopped and stayed off.

**Idea.** On a phone the lower edge is the instrument: Undo, a big Play, the round listening button, Next, Tools. On top one thin row: song, search, more. Tools open as a sheet that can be pulled down. When a tool has done its work, its sheet slips down to a strip by itself, and what is new glows in the song. Messages stand above this row and never on a button. One tap while the song plays, and I say "bass louder in the chorus": the music only goes quieter, the wish is done, I hear it at once, and Undo lies under the thumb. A switch turns it round for the left hand.

**There when.** 390x780 and 360x640: Play, Undo, listening and Next within 450 px of the lower corner. Blocks at least 50 % of the height, 35 % with a change open. After Hum, Record, jam to song, "Use it" and "Three versions" the new block is hit by elementFromPoint within 0.5 s and without a tap. While a message stands, every visible button is still hit at its middle. Spoken wish with a stand-in for dictation: 1 tap, playing never stops, done within 0.5 s of the last word.

**Where.** index.html, style.css, src/shell.js, src/ui.js (say), src/main.js, src/ghost/line.js, src/takes/bar.js, src/chat/atonce.js

### phone-7: Sending a song to a friend ends at "is saved"

Weight 8 of 10, one session.

**Today.** I want my friend to hear the hook, now. I choose "MP3 file", look at a bar for more than a minute, read about LUFS and press Save. The page says it is saved, and my friend has nothing. I have to find the file myself, and it is the whole three minutes.

**Seen.** 18-send.cjs: 3 taps, 70 s until "Save the file" for a song of 3:03 (main thread slowed 4 times, machine busy), then "Done: My Pop song.mp3 is saved". 29-cpu.cjs: 60 s of processor time. The export menu has only the whole song. 08-find.cjs: "send", "link", "whatsapp" find nothing useful. 42-hook-file.cjs: only the hook, 17 s of MP3 with 406 KB, was made in 12.6 s under the same conditions.

**Idea.** "Send" as the last step of Next and in the menu, with two cards: "The hook, 0:17" and "The whole song, 3:03". Both are ready before I ask: the hook is made quietly when nothing plays and nothing has changed for a while, the whole song is kept while I listen to it once. The hook begins exactly on its bar, ends with a short fade, and is as loud as other songs, without a word about LUFS. A tap opens the phone's own list of friends and apps. Where the page may not use that list, it saves the file and says where to find it. FL Studio leaves me with a file; here the friend is one tap away.

**There when.** 15 s without playing after the last change: 2 taps, and a stand-in for navigator.share gets an audio file of 12 to 35 s within 0.5 s. Its first sound lies within 10 ms of the hook's bar, loudness -14 LUFS plus or minus 2, true peak below -1 dB. After the song has played through once, the MP3 of the whole is there within 3 s. The work in the background stops as soon as something plays or changes. Without the share call the file is saved and the message names its place.

**Where.** src/export/sheet.js, src/render.js (renderParts, encodeMp3), src/tape-worklet.js, src/doctor/finishing.js, src/main.js (give, export menu), src/ghost/next.js (last step)

### phone-8: What my thumb does while the song plays is not kept

Weight 6 of 10, one session.

**Today.** I pull the volume down before the chorus and let it come back, as I would with a knob in FL Studio while recording. It sounds that way once, then it is gone. Curves can only be drawn, point by point, on a small screen. Yet the glass is the best knob there is.

**Seen.** 36-ride.cjs: while the song played, a finger pulled the fader of the whole mix to -50 dB and back; afterwards the song holds nothing of it. By reading: src/mixer/curves.js offers drawing only, and nothing records moves. The sound for it is there: a filter curve on the whole mix, set by script while it played, took the share above 2 kHz from 3.6 % to 0 %.

**Idea.** "Ride": the whole screen becomes a pad while the song plays. Thumb to the left: darker, to the right: thinner, down: quieter. A second thumb stutters the beat as long as it lies there. Let go, and everything is back on the next bar: my own build and drop before the hook. If the page may use the phone's motion, tilting does the same. What I did comes as a change: Before, As I played it, Pulled to the bars. Next offers it before a hook: "Play the build with your thumb". In the Mixer a small red button "Keep moves" does the same for every fader, as people know it from FL Studio.

**There when.** A finger path over 4 bars while the song plays: project.mix.lines follows it within 5 % and 30 ms. The share of sound above 2 kHz falls below a fifth at the left edge and is back within one bar after letting go, live and in the MP3. A second touch leaves one stutter of the same length in project.times. One change with 3 versions, one undo step. Made-up deviceorientation events give the same curve. A fader pulled with "Keep moves" on leaves a curve, with it off none.

**Where.** new src/ride/ or src/mixer/, src/mixer/lines.js, src/mixer/curves.js, src/times.js (stutter), src/mixer/panel.js, src/ghost/next.js

### phone: notes

WHERE: scripts in phone/ and pictures in phone/shots/. lib.cjs has the phone (390x780, touch, main thread slowed 4 times unless a script sets less), withSong() (a song opened again as on the next day), audit() and the made-up singer. pop.json and song.json are songs built by thumb; memo.wav and "Voice memo 12.mp3" are the free hum. Run with slot.sh node NAME.

WHAT THE DAY COST TODAY
- Melody in: 11 taps (More styles, Empty, plus, An instrument, Piano, Soft piano, Add it, Play, instrument list 2, Hum it), about 27 s.
- Beat and whole song from there: 8 taps on Next.
- Sing a verse: 7 taps including Stop. Words: not possible. Send: 3 taps, 70 s, ends in a file.
- Other second verse, ready-made: 3 taps, 1.8 s. With a tune of my own: two tunes at once.

WHAT CAN BE READ FROM A FREE HUM (23-free-hum.mjs, 48 tunes of the styles, made-up singer, 25 ms loose, 25 cents beside, moved by 0 to 11 semitones, only code of the page: listen, weigh, hearKey)
- Tempo right 37, half or double 11, wrong 0.
- Beat right 41. Scale right 40. Notes about 96 %.
- With only nine notes (23b-short.mjs): tempo right 31, half or double 12, wrong 5; beat 43; scale 28. So offer half and double, and never let the key change notes.
- Chords for such a tune come from its notes, so a key named wrongly does little harm.

CHEAP WIN FOR THE BUS: a low cut before listening (four gentle stages at 130 Hz). Made-up bus noise 10 dB below the voice: 13.8 becomes 16 of 16 notes. 5 dB: 7.4 becomes 14.8 (21-bus-noise.mjs, 22-bus-cut.mjs; line of 185 to 330 Hz, low male voices not tried). Other people talking adds many wrong notes. Spoken words are read as a tune (6 of 6, 31-one-button.mjs), so words need their own button.

FIRST SOUND, left out of the list but felt at every start: a tap on a style promises "It plays at once". Until it sounds: 7.6 s in studio/test/bar.cjs phone (14.2 s from opening), 11.5 to 15.7 s in 28-first-sound.cjs on a busier machine, 3.2 s of processor time. Suggestion: each style brings its first two bars as a small sound file that starts with the finger, and the engine takes over at the next bar line. For own songs, keep four bars from the playhead when the page is left.

SMALL FAULTS, quick to repair
1. Rack, plus, "An instrument" or "A drum": the only button that adds, "Add it", is out of sight at 360x640 and 844x390 (0 of 44 px) and half hidden at 390x780 (40-addit.cjs, 40-picker-360.png). On a small phone this looks like a dead end.
2. Play keeps Drums chosen after an instrument was added in the Rack.
3. "At the playhead" while the song runs: the hum landed at bar 8, and the song grew to 9 and then 15 bars.
4. After the first microphone permission from Hum it, the page opens Recording.
5. Live Jam's text on the phone speaks of the keys of a computer and does not mention humming; "Guitar or humming" is behind "More". After "Make it a song" the panel stays over the new song.
6. Find anything: "hum" leads to Recording and Live Jam, "beatbox" to sounds.
7. While it loads, the message says "Pop: press Play", though it starts by itself.
8. Sideways, "Next" covers "Stems" at the edge.

DEPENDENCIES
- Gaps 1 and 5 share src/record/hum.js. Gap 2 needs a tune, so it follows 1 but can be built on any song with a melody.
- The singing screen takes its words from gap 3 and works without them at first.
- Gap 6 touches the lead's files and gives 1, 4 and 7 their place at the lower edge: agree on that row first.
- A hum's sound is thrown away today once notes were found (read in src/record/recorder.js, finish). A sketch should keep it.

COULD NOT BE CHECKED
- No real phone, voice, bus or Bluetooth headphones (delay; many fall to telephone quality when their microphone is used).
- Whether the frame of claude.ai lets the page use the share list, keep the screen on, read motion or vibrate. Ask this before gaps 4, 7 and 8 are ordered. Each has a way without: a silent looping video to keep the screen on, saving the file, the pad instead of tilting.
- That a page gets no microphone in the phone app is from studio/PLAN.md, part 7. I only played that case with a stand-in.
- Seconds: the machine had a load of about 9 to 14 on four cores all the time, so they are upper limits. The slowing should reach the page's main thread but not its sound thread (my understanding of the tool, not measured), so rendering on a real phone can take longer than measured.
- Without a net (26-tunnel.cjs) Find anything, Play, Hum it and the jam failed. The test server forbids keeping files, so this may be better online. An open page should still be able to record a sketch in a tunnel.
- Nobody listened to anything. "Nothing rubs" means the Brain's checks found nothing.

Nothing was changed outside my folder. No memory notes were used.

## clip: somebody who posts hooks on TikTok, Reels and Shorts

From my chair: the studio makes the hook and then leaves me alone with it. Export knows only the whole song; "tiktok", "video", "lyrics" or "cover" in Find anything end in "Look for sounds: tiktok". The nearest thing, the Arranger's Clip, takes 6 clicks and 18 to 22 s, turns my song into the clip and gives an MP3 whose hook begins after 7 s. Picture, words in time and cover I would make by hand elsewhere. A song from a style has no words, and no place to write any. Yet this page has what no video editor has: notes, words, colours, hook, sound. My proof makes finished 1080x1920 MP4s inside the page, words in time within one picture, nothing leaves it. Week 12 and the instrument-by-instrument clip I would post today; week 1 needs something new to see in its second half.

Already better here:

- **The song itself knows where its hook is and which syllable sits on which note. No video editor has that, and it is what makes words in time free.** hooks.mjs, run over the song files: the hook of week 1 carries 31 syllables, week 12 carries 28. In 14 of 18 songs (both weeks and 16 styles built into songs) the hook lasts 15 to 30 s as it is.
- **From nothing to a whole song with several hooks in three presses** style.cjs, a new visitor: Pop on the start panel, Arrange, Make the song. Result: 183 s, 12 sections, 4 of them hooks. It plays from the first press.
- **Any version of the hook can be computed in the page without a server: without the voice, instrument by instrument, title first** speed.cjs: the 24.3 s hook of week 1 in 5.5 s on a machine with load 14 on 4 cores. The three kinds in js/kinds.mjs are only rearranged blocks of the same song.
- **A short song around the hook in two clicks, heard before and after, undone with one** way3.cjs and shots/arrange-clip-made-01.png: Arrange, Clip, Make the song gives 0:30 with Before, After and Undo this change. For songs from a style the hook comes at 0.0 s in all 16 (shortclip.mjs), though a 5 to 13 s outro follows.
- **Export says in plain words whether the file is loud enough** way3.cjs: "Loudness -14.2 LUFS, highest peak -1.0 dB. Streaming services play songs at about -14 LUFS: this one is right there."
- **The phone has the same export menu as the desktop** way4.cjs, 390x780 with touch: the same nine entries, no errors.

### clip-1: The hook as a finished video to post

Weight 10 of 10, two sessions.

**Today.** The hook is done, and all I get is an MP3 of the whole song. For TikTok I need only the hook, a picture and the words in time. So I move the file to another app, cut it, look for a picture, type 25 words and time 31 syllables by hand. Most evenings I would not post.

**Seen.** Real clicks in week 1 and week 12, on desktop and phone. Export offers only whole-song files, also with a part marked, and no menu of a section or a marked part makes a file (way1.cjs, way4.cjs). 'tiktok', 'video', 'reel', 'visualizer' in Find anything give 'Look for sounds: ...'. The nearest way is Arrange, Clip, Make the song, Export, MP3, Save: 6 clicks, 18.4 s for week 1 and 21.7 s for week 12 (way3.cjs). My song is then the clip until I undo it. The hook's first word comes at 7.0 s, the title of week 12 at 13.8 s (from the song data).

Proof that the page can do it alone: H.264 and AAC MP4s at 1080x1920 from week 1, week 12 and a style (proof.cjs, checked with check.py). In the 10 s proof the count-in clicks at 0.36, 0.71 and 1.07 s light frames 11, 22 and 33. Live beside the timeline a picture costs the page's thread 0.7 ms, and the first one stands after 1.1 s (live.cjs, shots/live.png).

**Idea.** A tool 'Clip' at the edge. It is also in the menu of every section ('Make a clip of it'), under Export, as the last step of Next, and behind tiktok, reel, video, lyrics in Find anything.

One press, and a phone-sized picture plays beside the timeline in time with the song. Every instrument is a band of lights that is on while it plays, and the kick runs up the wall. The words stand on blocks as high as they are sung and fill while they sound.

The studio has already chosen: the fullest hook, whole bars, 15 to 30 s, title line first. What stood before the title goes to the end, so week 12 says 'No results found' at 0.0 s instead of 4.6 s (sheets/s10.png). A bracket on the timeline shows the stretch; I drag it or its ends, it snaps to bars and says '24.3 s'. Look and colour come from the song: lights for loud ones, dots for quiet ones, two others a click away.

The file is made in the background while I go on working; one more press saves it. In FL Studio I choose a scene in a plugin, type the words and time them. Here there is nothing to type and nothing to time.

**There when.** Week 1, week 12 and all 16 styles: at most 3 clicks from the open song to a saved .mp4, and a moving picture with sound within 1 s of the press. ffprobe: h264, 1080x1920, 30 fps, AAC, 15 to 30 s, whole bars within one frame, at most 32 MB, decodes without errors. The first frame shows the first words. Every word lights within 33 ms of its note's onset in the file's own sound. Letters at least 110 px, all inside x 60-940 and y 130-1560 (my proof: 140 px and more, x 64-936, y 412-1308). Loudness -14 LUFS within 1, true peak at most -1 dB. Two songs of different kinds give clearly different pictures. A 24 s clip takes at most 24 s with a graphics card and at most 60 processor seconds without (now 59). `model.changed` stays false. The same at 390x780 with touch. A browser without an encoder says which one has it.

**Where.** New: studio/src/clip/ (scene, paint, worker, make, panel). Changes: studio/src/tools.js, shell.js (RAIL), main.js (app.menus.export, give), playlist.js (section menu, a layer for the bracket), find.js, names.js, ghost/line.js (last step), and tools/studio_build.py (two libraries). Start from clip/js/{scene,paint,worker,make,kinds}.mjs

### clip-2: My own hook has no words, and there is nowhere to write them

Weight 9 of 10, one session.

**Today.** A beat from a style becomes a whole song in three presses, but its hook is a synth tune without a word. I cannot put 'on the roof' onto the notes. Nobody can sing back a tune without words, and a clip of it is yellow dots.

**Seen.** All 16 styles have 0 notes with a word in the hook (hooks.mjs). The menu of a note and of a block has no entry for words, and a double click on the note that carries 'day' deletes the note (words.cjs, shots/note-menu.png). 'lyrics', 'words', 'write lyrics', 'syllable' in Find anything give 'Look for sounds' (way1.cjs, way4.cjs). Read in the code: only Claude can do it in the chat, with the operation `words`, and only if the syllables match the notes. By script I put four lines on the pop hook, and the same clip turned from dots into something one can sing: compare sheets/s7.png with sheets/s9.png.

**Idea.** A line 'Words' under the notes of every tune. It shows the rhythm the way singers feel it, da da DUM da da DUM da DUMM: one mark for each note, long and high ones strong.

I type 'on the roof with a stolen song'. It falls apart into syllables while I type and lies on the notes, in the piano roll, in the clip and in every hook that plays this loop. What does not fit turns orange, and one key puts it right: hold the last note, split a long one, or leave a note out.

Tab offers three ways to go on that fit the count, the strong beats and the rhyme, with one question to Claude for the whole hook. Without Claude everything can be typed by hand. A double click on a word changes the word and never the note. FL Studio has the notes and Cursor has the words; here they are one thing.

**There when.** New songs from pop, trap and R&B: a typed line with as many syllables as notes sets `w` on all of them in under 0.1 s, as one undo step, with the keyboard alone and on a phone. At least 95 of 100 everyday English words from a fixed list are split right, and hyphens typed by hand win. One syllable too many or too few is said in words, with a remedy that takes one key. After a reload the words are still there, in all hooks with this loop, in the MIDI file as lyrics and in the clip.

**Where.** studio/src/roll.js (a layer on app.views.notes), ops.js (`words`), score.js (`syllables`, `wordsOf`), ghost/ (Tab), chat/ (three lines in one question)

### clip-3: One hook, three clips: sing it, built up, your turn

Weight 9 of 10, one session.

**Today.** One video is one try. What spreads are clips that others can answer and clips that show how something is made. I would have to arrange both by hand.

**Seen.** Nothing like it is in the page. I made both from the same data (kinds.mjs, about 45 lines).

week01-built.mp4, 22.9 s: drums, + bass, + guitars, + synth chords, two bars each with the name in its colour, then the hook with words.

week01-turn.mp4, 22.9 s: 8 bars with the voice, then 8 without, saying 'your turn'.

They took 47 and 45 s on this overloaded machine. The repeat is clean: the jump at the seam is 0.003 to 0.009, while steps inside the sound reach 0.23 (check.py). What is weak: eleven seconds of 'your turn' with a still text are dull (sheets/turn.png).

**Idea.** Three small pictures side by side, all moving; 1, 2, 3 switch while it plays.

'Sing it': the words on the tune.

'Built up': instrument by instrument, each with its name and its colour, then the whole hook with words. It is the clip producers post, without any arranging.

'Your turn': the hook with the voice, then the same without it. A count of 4 3 2 1 leads in, empty blocks show the rhythm of the words, and key and tempo stand on the picture for whoever answers.

All three close: what rings on after the last bar lies under the first, so the replay does not limp. 'Save all three' gives three tries for one hook. The song is never touched. Later the same way: 'Before and after' from a kept change of Take Diff.

**There when.** Week 1, week 12 and at least 14 of 16 styles give three clips of 15 to 30 s in whole bars. Built up: `renderParts` on the clip's project shows exactly one more instrument above -50 dB at every step, the name on the picture is that instrument, and the last bars match the hook's own render within 0.5 dB. Your turn: in the second half the voice is below -60 dB and all others within 0.5 dB of the first half. Seam: the jump is below the 99.9th percentile of the steps inside. Changing the kind while it plays takes at most 0.3 s without silence. No stretch of 4 s in which only the lights change.

**Where.** studio/src/clip/kinds.js (new), rack/preview.js (how another project plays for a while), takes/ (later: before and after)

### clip-4: I am not in the picture

Weight 8 of 10, two sessions.

**Today.** The clips that work show a face or hands. I film myself singing along, and then I need another app to lay the clean sound under it, find the right moment and put the words over it.

**Seen.** The page takes no film: 'camera' gives 'Look for sounds', 'film me' gives the export entries (way4.cjs). I tried the hard part, finding the place. I took three clips of weeks 1 and 12 as a phone hears them in a room (low cut at 350 Hz, reverb, noise, a made-up voice as loud as the song) and began them at 12 random moments. They were found again within 6 to 21 ms, which is less than one picture (align.py). Reading a film in the browser I did not try.

**Idea.** 'Put yourself in it': I choose a film made with my phone's own camera while the studio played, of any length. The studio hears where in the song I am, takes the shaky sound away, lays the clean song under it, cuts to the hook and puts the words over it in time. The words go above my head or below my chin, and the lights become a frame.

With two films it changes between them on the bars. I drag to move myself, and the arrow keys shift by one picture. For people who cut elsewhere there is 'Words only, on green'.

It is an ordinary file choice, so it needs no camera permission, and everything stays on the device. In a video editor this lining up is done by eye.

**There when.** Films made by the test: a moving picture with the hook's sound through a loudspeaker model, noise and another voice, 10 to 60 s, upright and sideways, MP4 and WebM, begun at 10 random moments. At least 9 of 10 are lined up within 33 ms; when it is not sure it says so and lets me choose. At most 5 s for one minute of film. The saved file has the clean song (correlation with the song's own render above 0.99), the film's picture and the words. Memory stays below 500 MB. A film the browser cannot read is named as such, with what to do.

**Where.** studio/src/clip/film.js (new), record/timing.js (it already finds the song in a microphone recording), the reading half of mediabunny

### clip-5: On a phone the bass is gone

Weight 8 of 10, one session.

**Today.** I post what sounds big on my headphones. Most people hear it on the loudspeaker of a phone, and there the 808 is missing and the beat is thin. Nothing here tells me.

**Seen.** I rendered four bars of the hook with every instrument apart, before and after a steep low cut at 250 Hz, weighted like loudness (phone.cjs). Against the mix the bass falls by 15.5 dB in week 1, 12.9 in week 12, 13.7 in trap, 20.3 in R&B, 17.6 in house, 7.5 in drill and 7.0 in Afrobeats. The hook as a whole loses 1.7 to 2.4 LU. Read in the code: neither Mix Doctor nor the Mixer looks at this. 'phone' in Find anything gives Recording. The cut is a model of a small loudspeaker, not a measured phone.

**Idea.** A small phone beside the volume. Press it and the song plays as from a phone, press again and it is back, while it plays and never in a file.

Mix Doctor says it in words: 'On a phone your 808 is 14 dB behind the rest'. Its fix is heard before and after on exactly that loudspeaker: overtones above the bass, from which the ear adds the low note itself, while the low end for headphones stays as it is.

A clip gets this by itself ('Loud on a phone: on'). Elsewhere I would send the file to my phone, listen, go back and guess.

**There when.** With the button on, measured at the output: everything below 150 Hz at least 20 dB down, both sides equal, no gap or click when switching, files unchanged. The finding appears for week 1, trap, R&B and house, and stays quiet for a bass that loses less than 6 dB. After the fix the loss is at most 6 dB in all of them, the level below 120 Hz has moved by at most 1 dB, the whole mix by at most 0.5 LU, and Mix Doctor finds no new fault.

**Where.** studio/src/player.js (behind everything, live only), main.js (button), doctor/examine.js and remedy.js, studio/data/defs/ (an effect for overtones)

### clip-6: Only this part as a sound file, and it closes

Weight 7 of 10, small.

**Today.** For another app, for a sample or for a friend who sings I need these 8 bars. I get three minutes, cut them myself, lose the echo at the end, and the loop limps.

**Seen.** With bars marked, Export still offers only the whole song, and the menu of the marked part has Play from here, Repeat, Paste (way4.cjs). Nor does the menu of a section offer a file (way1.cjs). The whole MP3 of week 1 took 91 s on this busy machine (way3.cjs), while the 24.3 s hook alone is computed in 5.5 s (speed.cjs). The seam closed cleanly in my clips once the tail was laid under the beginning (check.py).

**Idea.** 'Save as a sound' in the menu of a section, a marked part and blocks. With a part marked, Export begins with 'Only Chorus 1, 24.3 s'. MP3 or WAV; everything, without the voice, or one instrument alone.

'Closes when it repeats' is on: what rings on after the last bar lies under the first. The song stays as it is.

The name says what a singer or producer asks first: 'Day One (Again), Chorus 1, E major, 168 BPM'.

**There when.** At most 3 clicks, and at most 5 s for 8 bars. The WAV is exactly bars x beats x 60 / tempo long, within 1 ms, and its first onset lies within 2 ms of its beat. Played twice in a row, the jump at the seam is below the 99.9th percentile of the steps inside, and 50 ms on both sides are within 1 dB of the same place when the song repeats this part live. `model.changed` stays false. Muted instruments and missing recordings are asked about as today.

**Where.** studio/src/main.js (app.menus.export), export/sheet.js, export/audio.js, playlist.js (menus of section and marked part), render.js (`renderParts` has what is needed)

### clip-7: The clip is on the laptop, TikTok is on the phone

Weight 6 of 10, one session.

**Today.** I make music on the laptop and post from the phone. A file in the laptop's download folder still has to get there.

**Seen.** By reading the page's services, not by trying: `downloads` takes mp4 and webm and opens the phone's share sheet in the Claude app on an iPhone. `assets`, which the page already declares for recordings, keeps videos up to 32 MB. My clips of 16 to 24 s have 14 to 27 MB (check.py), so they fit. By reading, today the page keeps no finished file, and on the phone I would have to compute it again.

**Idea.** 'Send it to my phone' beside Save. The finished video stays with the song, and the studio on the phone greets me with it: 'Your clip of Day One (Again), 24 s'. It plays, and one press opens the share sheet with TikTok, Reels and Photos in it.

A short list 'Clips' keeps the last ones with picture and day. The other way round, a clip begun on the phone goes on at the laptop, because stretch, kind, look and first line belong to the song.

Nothing is stored without this press, and one press deletes it.

**There when.** Two windows on the same stand-in for the page's storage, one 1366 wide and one 390 with touch: after the press the clip is offered in the other within 5 s and saved with 2 taps, without rendering, with the same checksum. 30 s always fit into 32 MB because the bit rate follows the length. No room, no answer or no storage is said in words, and the file can still be saved here. A deleted clip is gone from the store. The song's document grows by less than 1 KB.

**Where.** studio/src/clip/, store.js, record/keep.js (how recordings are kept with the page), model.js (`checked`: a small new field for the clip's settings)

### clip-8: What do I write, and what is the cover

Weight 6 of 10, one session.

**Today.** The clip is there and I stare at an empty text field. The first line on the picture decides whether somebody stays, and my profile shows a random frame.

**Seen.** 'caption', 'hashtag', 'cover', 'artwork', 'text' in Find anything end in 'Look for sounds' (way1.cjs, way4.cjs). In my clips the line on top changed most how they read: 'the song my mum never wrote down' above 'No results found' (sheets/s10.png). I invented that line. The story of the finished songs stands in the repository, not in the page.

**Idea.** Above the picture is a field with three first lines to choose from. They stand there at once from title and words, or with one press from Claude, who reads the words: a confession, a question, a dare. I type over one and the picture changes while it plays.

Below it stands the text to post: one sentence, key and tempo ('E major, 168 BPM, the second half is yours'), three to five tags, Copy.

The cover is the moment when the title lights up, as a PNG at 1080x1920 and as a 3000x3000 square for streaming, in the same look, moved along the clip with a finger.

**There when.** Three first lines stand there within 0.1 s without Claude; with Claude one question gives all three plus the text, and nothing is asked without a press. Typing changes the running picture in the next frame, and a line of 60 characters still fits inside the safe area. The post is at most 150 characters plus tags and names the key and tempo of the song as it is now. Both PNGs come within 1 s and show the title word lit, inside the area that a square crop leaves. Works with the keyboard and at 390x780.

**Where.** studio/src/clip/ (field, cover), ask.js, main.js (`give` with png), week-XX/studio.json and tools/studio_export.py if the story of a finished song should come along

### clip: notes

Scripts, clips and pictures are under clip: js/ (scripts), out/ (videos), sheets/ (frames), shots/ (the page), lib/ (packages from npm). Nothing here came from memory notes.

**To look at**
- out/proof-w01-10s.mp4: the proof that was asked for, 10 s
- out/week01-sing.mp4 (24.3 s), week01-built.mp4 (22.9 s), week01-turn.mp4 (22.9 s), week12-sing.mp4 (18.5 s), pop-words.mp4 (16.3 s, a style with words of mine)
- shots/live.png: the clip playing beside the timeline
- sheets/w12.png, built.png, sing.png, turn.png: frames of the finished files

**How long it took.** This machine had load 12 to 16 on 4 cores and no graphics card, so processor seconds are the better number.

| clip | press to file | processor |
|---|---|---|
| 24.3 s | 58 s | 59 s |
| 22.9 s, built up | 47 s | 52 s |
| 22.9 s, your turn | 45 s | 51 s |
| 18.5 s | 30 s | 33 s |
| 16.3 s | 51 s | 47 s |
| 10 s | 34 s | 30 s |

Real laptops and phones draw and encode in hardware and should be faster than the clip lasts. That is an expectation, not measured.

**Encoders.** Versions from MDN's compatibility data 8.1.14 (17 Dec 2026, from npm). developer.mozilla.org and caniuse.com cannot be reached from here.

| browser | VideoEncoder | AudioEncoder | AAC |
|---|---|---|---|
| Chrome, Edge (159 now) | 94 | 94 | not on Linux |
| Safari, iPhone (27.3 now) | 16.4 | 26 | yes, with two reported faults: WebKit 302253 and 328491 |
| Firefox desktop (162 now) | 130 | 130 | no |
| Firefox for Android | no | no | no |

- Chromium 158 here: H.264 High 4.0 at 1080x1920 in software yes; VP8, VP9, AV1 yes; Opus yes; HEVC and AAC no (codecs.cjs).
- Firefox 162 here: H.264 yes, AAC no (codecs2.cjs). The same H.264 and AAC MP4 was made there too, with a simple test picture (others.cjs firefox).
- WebKitGTK here has only VP8 and VP9, which says nothing about Safari.
- MediaRecorder is everywhere but only in real time. Firefox gives WebM only, and MP4 with AAC is refused by this Chromium. At most a last resort.

**Recommendation:** encode AAC in WebAssembly everywhere. One path, the same file in every browser, and Safari's faults do not matter. Settings that worked: avc1.640028, 30 fps, 9 Mbit/s, key frame every 2 s, AAC-LC 192 kbit/s at 44.1 kHz.

**Libraries**

| package | licence | size, gzip |
|---|---|---|
| mediabunny 1.66.8 | MPL-2.0 | whole 199 KB; cut to what was needed 64 to 73 KB; packets only 35 KB |
| @mediabunny/aac-encoder 1.66.8 (FFmpeg's encoder) | MPL-2.0, LGPL 2.1 inside | 286 KB |
| mp4-muxer 5.2.2, webm-muxer 5.1.4 | MIT | 9 KB and about 12 KB |

mp4-muxer's README says it is deprecated in favour of mediabunny. Load all of it only on use.

**What `downloads` allows (read)**
- mp4, webm, png, jpg, gif, mp3, m4a, zip and others. A .mov that the page encodes itself is refused.
- No size limit, except 200 MB in the Android app.
- One question at a time, only from a press. After the rendering a second press is needed, as with the MP3 today.
- iPhone app: share sheet. Some Android app versions cannot save at all (`host_unavailable`).
- `camera` works in browsers but not in the phone apps, so an own film should come as a chosen file.

**Frame without other sites (frames.cjs, others.cjs frame).** In a sandboxed frame with an origin of its own and a strict content policy, the whole chain works. Without an own origin the page has VideoEncoder but a worker made from a blob does not, so encode on the page there. The studio's workers load from files, which such a frame would refuse, so the real one should have an origin. I could not look at it.

**Traps I fell into**
1. `renderParts` comes 882 samples late (the limiter; AHEAD in export/audio.js). Cut them off, or the sound is 20 ms behind. The 10 s proof still has this; the five others do not.
2. Draw in a worker. On the page's thread the sound had to wait for the pictures: 164 s instead of 5.5.
3. The worker does not have the page's fonts. I drew each word block once on the page and handed it over; all of them take 37 to 46 MB, so make them line by line on phones.
4. No blurred layer: it cost 24 to 82 ms per frame, all 112 lights together 7 ms.
5. More than 8 syllables need two pictures; before that a row had tiny, unreadable letters. The second picture then has no reading time, so show the next line small beneath.
6. In a style, one loop holds 8 bars and 32 notes: cut it into lines at rests or every two bars.
7. Upbeats: "It's" begins before the bar, and the "I" of the next line hung in at the end of a clip.
8. Chromium writes full-range colours (yuvj420p). Look at black on a real phone.
9. 1080 is not a multiple of 16; a Firefox for Android bug report describes refusals because of that. Fall back to 720x1280.
10. Firefox has no `renderParts`: a clip there is a cut project through `renderSong`, in real time.
11. Trap and drill hooks last 13.5 s (play them twice), house 31.0 s and disco 33.1 s (take half).

**From web searches, not tried**
- FL Studio's manual describes ZGameEditor Visualizer with a TikTok preset at 1080x1920 and text objects. So FL Studio can make vertical video, but nothing I found puts sung words in time.
- Guides disagree on TikTok's safe area: top 108 to 120 px, right 120 to 150, bottom 250 to 320. File limit about 287 MB, MP4 with H.264 at 30 fps.
- The "open verse challenge" (hook, then the beat alone for others to sing over) is documented as a format of its own.

**Not checked:** Safari, iPhone and Android devices, hardware encoders, the share sheet, what TikTok's own compression does to the picture, real phone films (often HEVC in .mov), and how any of it sounds.

**Left out of the gaps:** a "making of" clip from the steps Undo keeps. The last 60 are there with names, but a song made in three presses has only two of them (making.cjs), so "Built up" tells that story better for now.

## record: somebody who mixes and masters records

I built a song in all 16 styles with real clicks (New song, Next to the end, Finish the sound) and measured each one whole and instrument by instrument, beside weeks 01 and 12 and two produced recordings. In a few minutes you get a complete, varied, clean arrangement. It does not sound like a record yet. It sounds like a very good MIDI file: everybody stands in the middle of a dry room, every note is exactly on the line, the same drum hit repeats up to 192 times, the hook often arrives no louder than the bar before it, and on a phone the bass is gone in 10 of 16 songs. The Mixer has the tools for most of this, but built songs use almost none of them. Six kinds of change, tried on real projects, moved the numbers clearly. Pairs to listen to are ready for the person, because nobody here can hear.

Already better here:

- **A whole arranged and mixed song from one press on a style. FL Studio has nothing like it, as far as I know.** js/make.cjs, an/make.log: all 16 styles went from opening the page to a finished song in 89 to 210 s with 2 to 5 presses of Next; 2:28 to 3:12 long, 8 to 12 sections, no errors on the page.
- **The low end is safe on every loudspeaker.** an/mix.py: below 120 Hz left and right are the same in all 16 songs (correlation 1.00, sides at least 23 dB under the middle). Folded to one speaker, a hook loses 0.4 dB at most.
- **The finish keeps its word: no overs, and the loudness it promises is the one you get.** Loudness that the finish forecast from short pieces against the whole rendered song: within 0.2 dB in all 16. True peaks between -0.9 and -1.6 dB. My meter gives the same loudness, range and peak as ffmpeg on week 01.
- **Before and after at the same loudness, with one button, so that louder does not win by itself.** Seen in Mix Doctor after Finish the sound: 'Same loudness for both' is on by default (shots/pop-5-finished.png).
- **The arrangement varies instead of copying patterns.** js/events.mjs: 82 % of all bars differ from every other bar of their song in notes or levels (66 % in pop punk to 96 % in boom bap and ballad); second verses, builds, false endings and hooks that begin almost alone are there.
- **A finished three-minute file quickly, with its loudness told in words.** js/trial.cjs: 25 to 52 s per whole song on this busy machine. The export says how loud it is and what streaming services will do with it (read in export/sheet.js).

### record-1: Everybody stands in the middle of a dry room

Weight 10 of 10, one session.

**Today.** The song sounds small and flat, like a karaoke track. Even the 'Wide chords' and the 'Loud guitars' come from one point in the middle, and the snare stops dead as if recorded in a cupboard.

**Seen.** All 16 finished songs: no balance, no send, no volume curve, no compressor and no channel effect on any instrument; only the bass ducks, in 3 songs. In the Mixer every fader is at 0.0 dB and every balance in the middle (shots/mixer-playing.png). an/stems.py: 68 of 94 pitched instruments have left and right exactly equal, echo and reverb included, so the reverb of a mono instrument is mono too. Sides carry 4.4 % of the hook on average (2.7 to 8.8 %); the two produced recordings I measured have 14.9 and 14.7 %. The R&B snare is 33 dB down after 200 ms. TRIED with settings that exist (balance, the width effect per channel, the shared room; js/improve.mjs, an/cmp.py, an/dr.py): sides pop 2.9 to 9.6 %, trap 3.5 to 10.8, boom bap 4.3 to 12.5, folk 3.0 to 14.7, pop punk 4.1 to 15.3, R&B 4.1 to 16.7; on one speaker the mix loses at most 0.8 dB. Level 300 ms behind the snare: R&B -33 to -12 dB, pop punk -26 to -11, boom bap -19 to -11.

**Idea.** The Mixer gets a picture of a stage. Every instrument stands on it as a small figure. Drag it left or right for its place, back for distance (level, highs, room and pause before the room move together), pull its edges for width. Five rooms with one tap: bedroom, studio, club, hall, church. Every built song arrives already staged for its style: drums in the shared room, two guitars left and right, chords and pads wide, tune and bass in front in the middle, the hook wider than the verse. Loud guitars and the hook's tune are doubled (two players, slightly different, one on each side). The per-loop mono reverbs are replaced by the shared stereo room. FL Studio only has a balance knob per channel; here one picture sets the whole space, and Before and After plays it.

**There when.** Built songs of all 16 styles, hook: sides 8 to 20 %; side against middle between 250 Hz and 8 kHz -4 to -9 dB on average; below 120 Hz at most -20 dB; loss on one speaker at most 1 dB; no more than two pitched instruments besides tune and bass at the same place; no pitched instrument except bass with left = right; snare 12 to 25 dB down after 200 ms in played styles. Dragging a figure changes balance, send and level in the project, is heard within 0.1 s and is one step of Undo. Weeks 01 and 12 unchanged.

**Where.** src/rack/styles.js (SPACE, DESK), src/arrange/build.js, src/mixer (a stage view beside the channels), session.js for doubles. Trap I fell into: a song with `send` needs `fx_studio_reverb` in `scale`, or the room is silently missing

### record-2: The band plays like a machine

Weight 9 of 10, one session.

**Today.** Every snare is the very same snare and every note sits exactly on the line. After eight bars you hear a computer. There is no button to change that.

**Seen.** js/events.mjs, js/timing.mjs: 42,034 notes in 16 songs. In 10 songs notes at the same place of the beat differ by less than 0.25 ms; what moves in the others are rolls and strummed chords. Of 17,706 drum hits 60 % are exact copies of the hit before: amapiano shaker 192 in a row, drum and bass and synthwave hats 128, disco hat 120. Real drummers (397 recorded performances, an/groove.py): 15 to 21 ms spread at the same place, 2 to 5 dB in strength, the same strength twice in a row in only 2 to 11 %. In the page: Find anything for 'humanize', 'human feel', 'swing' and 'groove' offers only 'Look for sounds' (shots/find-humanize.png), although swing and 'Groove like' exist in the Channel Rack; the chat sends 'make the drums more human' to Claude. TRIED: one added function in compile.js (js/compile-patch.cjs). Exact copies fall to 0 or 1 %, spread 4 to 7 ms and snare 7 ms late in played styles, kicks untouched in machine styles. Bars that sound the same within 1 dB: pop 44 to 0 %, trap 24 to 2 %, boom bap 22 to 0 %.

**Idea.** One dial 'Feel' in the Channel Rack and in the song's header: Machine, Tight, Live, Loose, set by the style and heard while it plays. It is not random jitter: per style and drum a small table from the recorded drummers says where each hit sits, how hard it is and how that breathes over two to eight bars. The bass locks to the kick, chords roll by a few ms, the tune lies slightly behind, a harder hit is brighter. Notes and steps stay drawn where they were written; the feel is added only when played, always the same way, so page, MP3, instrument files and MIDI agree. Per instrument: 'keep this one exact'. 'Play it like me' takes the feel from two bars tapped on the pads and gives it to the whole band. FL Studio throws dice once and changes the notes for good.

**There when.** All 16 styles: exact copies of the hit before at most 5 % for every drum. Played styles (pop, lo-fi, R&B, boom bap, Afrobeats, pop punk, ballad, disco, folk): spread 4 to 10 ms. House, trap, drill, drum and bass, synthwave: kick 0, others at most 3 ms. Dial at Machine: events identical to today's. Two renders are identical and live equals file. Piano roll and rack show the notes on the grid. 'humanize', 'swing' and 'groove' in Find anything lead to it.

**Where.** src/compile.js (tested patch in js/compile-patch.cjs), a new optional field in model.js `checked`, src/rack, export/midi.js and sonicpi.js, names.js

### record-3: General MIDI instruments and drums with one single hit

Weight 9 of 10, two sessions.

**Today.** Clarinet, choir 'oohs', celesta and glockenspiel turn up in trap, drill and house. The snare is one recording, soft or loud. It sounds like the instruments of an old keyboard.

**Seen.** Counted over the 48 beginnings: oohs in 19, plain noise as shaker in 18, celesta or glockenspiel in 30, grand in 19, electric piano in 15, clarinet as the answer in 11, one Sonic Pi snare in 9, one closed hat in 12, three noise bursts as clap in 9. data/instruments.json: every recorded instrument has one take per pitch, no strengths except the kits (duller, same take) and the jazz guitar. The tambourine rings as a steady band at 11.4 kHz through every pop chorus. TRIED: a kit mixed from Virtuosity Drums (CC0): 12 snares in 4 strengths, 8 kicks, 16 hats, 6 open hats, close, overhead and room microphones: 42 stereo hits, 469 KB as MP3 (kit/). In pop: 200 ms behind the snare -28 to -20 dB, sides 2.9 to 6.1 %, highs from -14 to -2 dB side against middle. It needs a louder close kick: 20 to 60 Hz fell by 5 dB.

**Idea.** Replace in this order; sources and licences are in the notes, all read by me. 1 kick, snare and hats of the played styles: three recorded kits with four strengths, three to four takes and their own room. 2 shaker, claps, congas. 3 finger, pick and pop bass. 4 clean and loud guitars, recorded twice for left and right. 5 the grand with all four of its strengths (it is the same piano as now). 6 electric piano. 7 the answering voice: no freely licensed singers were found, so 'Your voice as a choir': sing one 'ooh', it is tuned, doubled six times and playable, and sits in the song as the answer. Modern styles lose clarinet, celesta and glockenspiel by default. In Sound Finder a sound says 'plays differently each time'. FL Studio's stock kits are single hits too, and no program makes the answering choir from the person's own voice.

**There when.** Every drum of the nine played styles has at least 3 strengths and 3 takes; the same take never twice in a row; loud against soft differs in brightness by at least a factor of 1.3 (measure.js); new sounds as loud as the ones they replace within 1 dB; celesta, glockenspiel, clarinet and oohs together in at most 12 of 48 beginnings; all sounds within the budget; Mix Doctor finds nothing new in the 48 loops.

**Where.** tools/studio_instruments.py, data/instruments.json, src/zones.js and compile.js (takes in turn), src/rack/kits.js, voices.js, styles.js, seeds*.js, src/sounds, CREDITS.txt

### record-4: The hook does not land

Weight 9 of 10, one session.

**Today.** The build rises, the chorus comes, and nothing opens up. In house the breakdown is louder than the drop. After 'Finish the sound' the difference is smaller still.

**Seen.** an/border.py: the first two bars of a hook are 1.7 LU louder than the two bars before on average, below 1.5 LU in 21 of 47 (a few are meant to begin almost alone). Pop -0.4, -0.1, +0.8; pop punk -0.3, +0.2, +1.1; house +0.4, +0.1, with the breakdown at -11.7 LUFS and both drops at -11.9. Hook over verse 2.2 LU on average (1.4 to 3.0); week 01 has 4.3. The finish's own numbers: the loudest section stood out by 4.1 dB before and 2.6 after, on average over 16 songs; trap 5.5 to 2.5. No built song has a single volume or filter curve, nothing pumps in house, and all styles share the same four dry transition sounds. TRIED with the curves the timeline has (accompaniment -3 dB and drums -1.5 dB in the verse, level and filter opening through the build): hook over verse pop 2.4 to 3.5, trap 2.0 to 2.9, R&B 2.5 to 3.4 with the hook as loud as before. In house it did not help.

**Idea.** The Arranger writes the ride of the faders like a mixing engineer, as curves one can see and drag: verse tucked in, filters opening through the build, lows gone for the last half bar, a breath, then the hook full and wide, the last one biggest. On the timeline every hook has one handle: 'How hard should it hit?' Pull it up and the bars before get thinner, not the hook louder; a small number shows the step. House and other club styles pump under the kick. Each style has transitions of its own: a sub drop, a reversed piece of the song's own tune, the last word thrown into an echo. The finish works section by section and may not shrink the step. FL Studio leaves dozens of automation clips to the person; here it is one handle.

**There when.** All 16 styles after the finish: hook over verse at least 3 LU; at least 2 LU at the border into every hook that starts in full; no other section louder than the quietest hook; the finish takes at most 0.5 dB off the step; at least three instruments with visible curves; dragging the handle changes the measured step by at least 3 LU and is one step of Undo; in house chords, pad and bass duck at every kick.

**Where.** src/arrange/build.js (`curves`, `transitions`), src/mixer/lines.js and curves.js, src/doctor/finish.js (`AIM.flat`, `spare`), styles.js (ducking)

### record-5: On a phone the bass is gone

Weight 8 of 10, one session.

**Today.** You play the song to a friend on your phone, or post it, and the 808 is simply not there. In the studio's headphones everything seemed fine.

**Seen.** an/stems.py with a phone's loudspeaker (one speaker, 300 Hz to 10 kHz): in 10 of 16 hooks the bass is 22 to 28 LU under the rest: R&B -28.5, folk -28.3, boom bap -27.8, synthwave -25.5, amapiano's log drum -25.4, house -24.9, trap's 808 -22.4. Reggaeton (-7.4) and drill (-13.3) show how it should be. The basses are nearly pure sines. Mix Doctor finds nothing, and Find anything knows no 'phone'. TRIED: overtones made from the bass itself (Distortion at 42 % and a bell at 850 Hz): trap -22.4 to -17.7, R&B -28.5 to -18.5, boom bap -27.8 to -18.2, folk -28.3 to -19.0, amapiano -25.4 to -17.2, house -24.9 to -17.5, with the lows and the loudness of bass and mix the same within 0.3 dB.

**Idea.** A button 'Listen on' beside the volume: studio, phone, earbuds, car, club. It changes only what one hears, never the file, and says so while it is on. Switching is instant, also during Play before, then after. Mix Doctor listens on the phone as well: 'On a phone nobody hears the 808', with a fix that is played on the phone. All built basses come with overtones already. FL Studio has nothing of the kind built in as far as I know; people copy files to their phone to find out. For somebody who wants a hook for TikTok this is the most honest loudspeaker there is.

**There when.** All 16 styles: bass at most 15 LU under the mix through the phone filter, while its level below 150 Hz changes by less than 0.5 dB and Mix Doctor finds no new clash. Switching the listener is heard within 0.1 s without a gap, and an export made meanwhile is identical, sample for sample. With the bass turned into a pure sine Mix Doctor reports it and its fix brings at least 6 LU.

**Where.** player.js and session.js (`outlet`, monitoring only), src/doctor/measure.js, examine.js and remedy.js, src/rack/voices.js (sub808, subRound, bassLog, bassSaw), header

### record-6: The finish loses 2.5 dB because its limiter comes too early

Weight 7 of 10, small.

**Today.** I press 'Finish the sound' and my song is still softer and thinner than the songs before and after it in a playlist.

**Seen.** Finished songs lie at -11.9 to -14.5 LUFS, -13.0 on average; the one modern production I could measure is at -9.3. Cause (the comment in finish.js describes the order): the limiter sits before the equaliser and before Sonic Pi's output filters, and both raise the peaks again; in house from -6.6 to -1.5 dB. an/order.py rebuilds that chain from the instruments and gives the page's own numbers (pop -12.2 LUFS, -1.7 dB). With the same limiter put last, the same peak and the same amount of damage to the sound, the hooks are 2.5 dB louder on average: amapiano +4.4, house +3.6, drum and bass +3.4, reggaeton +3.3, pop punk +3.1, folk +2.9 ... trap +0.4, and none is softer. A cleverer clipper gave nothing more (an/master.py), so the order is what counts. Drive and a compressor on drums, bass and tune gave only half a dB.

**Idea.** The limiter of the finish becomes the very last thing, behind the output stage, and listens between the samples too. The 2.5 dB it wins are spent by style: loud where the style is loud, or on more punch where it is not. The panel asks in one line, 'As loud as other trap songs' or 'With more punch', and plays both at equal loudness. The person needs no mastering plugin and no service, and hears at once what loudness costs.

**There when.** Same songs, hook, true peak at most -1 dB: at least 1.5 dB louder on average than today at the same damage (an/order.py measures it), house, drill, trap, pop punk and drum and bass at -9.5 LUFS or louder, the step into the hook not smaller than before the finish by more than 0.5 dB. Songs without a finish, weeks 01 and 12 among them, stay identical, sample for sample.

**Where.** session.js (`outlet`, `openMix`), data/defs/studio_limit.py, src/doctor/finish.js, finishing.js, mark.js

### record-7: Parts that play seldom jump out

Weight 7 of 10, small.

**Today.** A quiet ballad, and twice every four bars a harp stabs out of it, louder than the singing line. In most styles the answer shouts as loud as the tune.

**Seen.** an/jump.py, loud moments while an instrument plays, against the tune: ballad harp +3.6 LU in the verse with peaks 11 dB above the tune's; the answer in the hook folk +1.3, trap +0.9, lo-fi +0.8, amapiano +0.7, drill +0.6, pop punk -0.3 ... within 1.7 LU of the tune in 12 of 16; week 01's shouts are at -7.2. Cause: the levels of the styles (GAIN in styles.js, 7.4 times for the harp) come from the average over the whole loop (test/tools/starters.cjs), so whoever rests a lot is turned up. That is also why Next has to offer 'Melody gets lost behind answer' in 7 of 16 fresh songs. TRIED: levels by the moment (an/place.py, an/doc.log): the finding disappears in boom bap, pop punk and folk and gets smaller in synthwave and disco. Mix Doctor says nothing about the harp.

**Idea.** Every part is balanced by how loud it is while it plays, as a person hears it, with a place for each role under the tune: answer and plucks 5 LU, chords 5, pad 9. The same rule for whatever Ghostwriter, Sound Finder, Arranger and the band of Live Jam add, so nothing ever has to be turned down after it arrives. Mix Doctor learns one more sentence: 'The harp jumps out in bars 27 and 28', with a fix. Songs then arrive balanced instead of being repaired three presses later.

**There when.** All 48 beginnings and the songs built from them: loud moments of every supporting instrument at least 3 LU under the tune's and its peaks at most 3 dB above the tune's; Mix Doctor offers no 'gets lost behind answer' in a fresh song of any style; a harp turned up on purpose by 6 dB is reported by name and bar.

**Where.** src/rack/styles.js (GAIN), test/tools/starters.cjs, src/sounds/try.js (`fitLevel`), src/ghost/compose.js, src/doctor/examine.js

### record-8: All songs have the same hollow, boxy colour

Weight 6 of 10, one session.

**Today.** Whatever style I choose, it sounds as if the same person had mixed it through the same small speaker: a bit nasal, without warmth underneath.

**Seen.** an/mix.py, hooks against the average of commercial records that the page itself uses: all 16 songs have too much between 500 and 1000 Hz (+1.7 to +5.2 dB, +2.9 on average) and 12 of 16 too little between 120 and 250 Hz (-3.6 dB on average, amapiano -7.6). Cause, read in seeds.js: chords, keys, pads and guitars of nearly all styles are written in the same octave and a half (F3 to about D5), nothing but the bass lives below. The finish has one bell for both troubles and picks one. TRIED in 6 songs: the second note of every chord an octave lower and 4 dB less at 700 Hz on the accompaniment: 500 to 1000 Hz pop +1.7 to 0.0, trap +2.2 to +1.0, boom bap +1.6 to -0.4, folk +3.7 to +1.9, R&B +1.2 to -0.1, house +1.9 to +0.2; 120 to 250 Hz 0.5 to 1.4 dB fuller.

**Idea.** Everybody gets a floor of their own: when a song is built, chords are opened, the pad goes up or thins out, one instrument takes the warm octave. Each style aims at a colour of its own (trap deep and airy, folk warm, synthwave bright) instead of one average for all, and the finish repairs both places at once. In Mix Doctor a small picture shows the song's colour over the style's, with one drag from 'warm' to 'bright'. FL Studio shows a spectrum and leaves the reading to you; here it is a word and a drag.

**There when.** All 48 beginnings, built and finished: 120 to 250 Hz and 500 to 1000 Hz within 2 dB of the style's own target; the 16 styles differ from each other by at least 3 dB in at least two bands (today 500 to 1000 Hz varies by only 1 dB); no new clash in `checks`; chords stay the same chords for the Brain.

**Where.** src/rack/voicing.js, seeds*.js (low, high), styles.js (DESK), src/arrange/moves.js, src/doctor/finish.js (targets by style, two bells)

### record: notes

EVERYTHING IS IN record
- listen/pop-A.mp3 and pop-B.mp3 (also boombap, folk, trap, rnb): the bars before a hook and the hook. A = as the page finishes it today, B = all changes together, both at the same loudness. Worth giving to the person: which one sounds more like a record? B was limited in Python, everything else is the page's engine with a patched compile.js. Whole songs, A to B: hook LUFS pop -11.8 to -10.8, boom bap -12.1 to -10.8, folk -12.0 to -10.5, trap -11.5 to -11.3, R&B -11.2 to -10.5; sides 2.7 to 13.2 %, 4.0 to 12.5, 3.2 to 8.1, 3.4 to 5.7, 4.3 to 7.4; hook over verse +0.8, 0, 0, +0.3, +0.4 LU; bars alike within 1 dB: 0 in all five, measured on an earlier limiting of the same renders. A direction, not a finished recipe.
- proj/STYLE0-loop.json, -ready.json (before the finish), -done.json, best1.json (B). js/make.cjs builds a song with clicks, js/improve.mjs holds the changes tried, js/trial.cjs renders. an/final.py and final.txt: the table below. Sound files (6 GB) were deleted; js/jobs.mjs and js/trial.cjs make them again. Python packages: py/.

TABLE (finished songs; hook where a section is needed)
LUFS | hook over verse LU | step into the full hooks LU | sides % | 120-250 Hz, 500-1000 Hz against the record average dB | bass on a phone LU | answer against the tune LU | exact copies of the hit before % | bars alike within 0.5 / 1 dB % | limiter last dB
trap -12.5 | 2.0 | 2.6 2.1 | 3.4 | -4.2 +2.3 | -22.4 | +0.9 | 55 | 1/24 | +0.4
pop -13.1 | 2.4 | -0.4 -0.1 0.8 | 2.7 | -0.3 +2.6 | -15.2 | -1.1 | 45 | 24/44 | +2.0
lo-fi -12.3 | - | 2.2 3.2 | 3.5 | -3.8 +2.6 | -24.7 | +0.8 | 64 | 6/9 | +2.6
house -12.6 | - | 0.4 0.1 | 5.6 | -4.6 +2.3 | -24.9 | -0.9 | 29 | 7/24 | +3.6
R&B -12.5 | 2.5 | 2.3 2.6 1.7 | 4.3 | -4.2 +2.0 | -28.5 | -1.3 | 57 | 7/18 | +1.7
boom bap -13.3 | 2.2 | 3.8 2.6 0.9 | 4.0 | -4.5 +1.8 | -27.8 | -1.0 | 74 | 5/22 | +2.5
drill -14.3 | 1.9 | 7.5 2.0 | 3.6 | -4.1 +3.7 | -13.3 | +0.6 | 60 | 29/41 | +1.6
Afrobeats -14.5 | 1.6 | 1.9 1.6 | 4.3 | -0.7 +4.0 | -15.1 | -0.8 | 59 | 1/10 | +2.5
reggaeton -13.5 | 1.5 | 6.0 0.7 0.8 | 4.9 | -4.0 +2.2 | -7.4 | -1.7 | 42 | 16/33 | +3.3
pop punk -12.6 | 2.1 | -0.3 0.2 1.1 | 4.6 | -1.1 +1.7 | -17.2 | -0.3 | 34 | 29/42 | +3.1
ballad -11.9 | 2.7 | 2.4 1.6 1.2 | 5.1 | -4.8 +5.2 | -22.4 | -3.2 | 45 | 5/5 | +2.1
synthwave -12.5 | 2.4 | 1.0 1.9 2.5 | 2.7 | -3.9 +2.8 | -25.5 | -2.8 | 84 | 0/18 | +1.8
drum and bass -12.5 | 3.0 | 2.1 2.0 2.3 | 4.8 | -5.1 +3.8 | -24.4 | -2.1 | 80 | 7/38 | +3.4
disco -13.0 | - | 1.2 2.6 | 8.8 | -0.4 +2.4 | -13.9 | -3.3 | 96 | 4/25 | +2.4
amapiano -13.0 | 1.4 | 0.6 0.9 1.1 | 4.3 | -7.6 +3.8 | -25.4 | +0.7 | 92 | 0/23 | +4.4
folk -13.6 | 2.7 | 1.1 1.5 3.0 | 3.2 | -3.8 +3.8 | -28.3 | +1.3 | 42 | 3/11 | +2.9
Week 01: -15.6 LUFS, hook +4.3, sides 4.0 %, copies 4 %. Week 12: -15.3, +2.9, 2.1 %, copies 22 %.
Averages of the 16: peak to loudness 11.7 dB, loudest 3 s to peak 9.8, range (LRA) 2.7 to 6.5. Different onsets per second, verse to hook: ballad 1.8-3.3, boom bap 3.6-4.0, pop 3.7-4.5, trap 5.4-7.4, drum and bass 7.2-7.8.
Produced recordings measured (freely licensed, from the public repositories librosa/data and deezer/spleeter): 'Let's Go Fishin'' -14.0 LUFS, sides 14.9 %; excerpt of 'Slow Motion Dream' -9.3 LUFS, sides 14.7 %, side against middle -4 to -8 dB from 120 Hz to 4 kHz.

WHAT A LISTENER NOTICES FIRST
- Trap: The 808 is a clean sine and vanishes on a phone. A clarinet answers the bells as loudly as they play.
- Pop: Everything comes from one point, and the chorus is no louder than the build before it. 3,066 notes sit exactly on the line, like a karaoke track.
- Lo-fi: The mood is right: swing, rolled electric piano, crackle. But all five instruments are mono and too clean, and the same hat comes 64 times.
- House: The drop does not drop, the breakdown is louder. Nothing pumps under the kick, which is what this style is about.
- R&B: Warm and slow, but the sub is the first thing lost on a phone. The snare ends dry after a tenth of a second.
- Boom bap: The best snare, because its sample brings a room along. The hats are one hit 64 times, and the piano chops are as loud as the tune.
- Drill: Soft for its style and sharp above 8 kHz (+4.6 dB). It repeats itself most: 29 % of the bars are the same.
- Afrobeats: The percussion that should dance is one conga and one rim hit copied (95 and 91 %). It is the quietest of all.
- Reggaeton: The bass works everywhere, the best of the 16. The dembow snare is one copy, and the hook hardly lifts (1.5 LU).
- Pop punk: One guitar in the middle instead of a wall left and right. Hard between 1 and 4 kHz, no air, and the chorus arrives without a step.
- Ballad: The harp stabs out of a quiet song. Otherwise the widest dynamics, and the boxiest middle (+5.2 dB).
- Synthwave: 'Wide chords' are strictly mono, in a style that lives from width. The hat repeats 128 times.
- Drum and bass: The best lift into the hook (3.0 LU). The growl of the bass is mono and gone on a phone.
- Disco: The only one with some width, from the strings. Hats and congas are 97 to 99 % copies, and the drums are thin on small speakers.
- Amapiano: The log drum, the star of the style, is missing on a phone. The weakest hook of all and a deep hole at 120 to 250 Hz.
- Folk: Six of six instruments mono, as if all stood at one microphone. The 'oohs' answer louder than the flute.

SOUNDS TO USE (licence files read; all on github.com; MP3 sizes besides the tested kit are my estimates)
- Drums: sfzinstruments/virtuosity_drums (CC0; 36 strengths of the centre snare, six microphones; tested), karoryfer.big-rusty-drums, karoryfer.unruly-drums, karoryfer.frankensnare (28 snares), karoryfer.swirly-drums (also cajon, bongos, djembe, darbouka), all CC0. About 0.5 MB each.
- Shaker, cabasa, claps: sgossner/VCSL (CC0), well under 1 MB.
- Bass: karoryfer.black-and-blue-basses (CC0; 4 strengths x 4 takes, ghost notes, staccato), about 2 MB. Guitars: karoryfer.black-and-green-guitars, karoryfer.shinyguitar (acoustic and electric), karoryfer.emilyguitar (CC0), about 2 MB each.
- Grand: sfzinstruments/SplendidGrandPiano (public domain according to its file header, four strengths), 3 to 4 MB. Electric piano: jlearman.jRhodes3d (samples CC BY 4.0, must be credited), about 2 MB.
- Together about 14 MB; the budget for sounds has about 5 MB left, so old ones have to go or the budget has to grow.
- Not usable: TR-808 and 909 packages on npm (origin unclear), smpldsnds/drum-machines (no licence file).
- Feel of real drummers: Groove MIDI Dataset (CC BY 4.0, 3 MB), storage.googleapis.com/magentadata/datasets/groove; an/groove.py reads it.
- Access: the GitHub API refuses other repositories, but add_repo with read access confirmed that public ones can be cloned with git; nothing was attached. A clone without file contents plus a checkout of single files works.

SMALL THINGS SEEN
- 'pan the guitar left' and 'make the chords wider' go to Claude instead of being done at once; 'more reverb on the drums' is done at once.
- MP3 files are always 192 kbit/s (read in render.js).
- Levels by the moment and the limiter's order fit one builder; so do stage and sounds.

NOT CHECKED
- Nobody listened. Only the first tune of each style was built. All measuring was offline, not in live playback.
- What is 'usual' in a style (records at about -7 to -10 LUFS, my targets for levels) is experience, not measured here. The record average is the curve in doctor/finish.js. What FL Studio has or lacks is from my knowledge, not tried.
- The phone is a simple filter, not a real device. The kit was matched by one loudness number.
- Nothing in this report comes from the stored memory.
