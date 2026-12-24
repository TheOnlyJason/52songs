# src/loop, looked at from outside

State 9b40f33, Chromium. Made-up loops and those of Sonic Pi; nobody has listened. `node page-N.cjs "part of the name"` runs one case, `node ear.mjs`, `node ear2.mjs` the hearing alone.

## Sound or work is lost, or the page goes wrong

1. **A loop on pads, then another tempo: fitted again without end.** 94 times in the first 6 s, 159 after 10 s; it never stops. page-3 "loop on pads". The pads' entry in `samples` has a copy of `of`; `setSong` marks it `due`, `arrived()` renames only rows of kind audio and keeps the old entry because the pads still play it (`shared` in tune/plan.js), so `waiting()` finds it again. The entry then says 3.69 s for a sound of 4.8 s. A flipped part on pads: the same mark stays for ever, 11.4 s said, 9.5 s there, without the endless work (page-3 "flip on pads"). Idea: `cut()` gets the sample without `of`.
2. **A flipped recording is deleted, and the music is gone.** Level 0.31 before, 0 after; the notes stay muted, the message says only "1 block deleted", and "Back to the notes" went with the block. The same when its row is deleted. page-2 "delete the recording", "delete its row".
3. **"Back to the notes" deletes whatever else lies on that row.** A file dropped there at bar 9 is gone without a word. page-1 "something else put on its row". `unflipped` takes the whole row out. A copy of the recording elsewhere goes, too (page-1 "copy the recording").
4. **A flipped recording that was cut or trimmed is whole again after a tempo change.** Cut in two: both halves become the whole and play over each other (level 0.31 to 0.56). Trimmed to beats 4 to 8: plays 19 beats. Bars inserted inside it do the same without a tempo change. page-2 "cut in two", "trimmed"; page-1 "insert bars". `put()` sets off 0 and the full length for every block of the pattern; with the tail the length in beats differs at every tempo.
5. **A block of notes beneath is cut in two: its second half is silent.** 0.31 to 0. page-2 "split the notes beneath". The new half has an id that `flip.clips` does not know, and stays muted.
6. **The instrument beneath is deleted, then another tempo: out of time for good.** The entry says 19 s, the sound lasts 9.5 s; `due` stays, nothing is said. page-2 "instrument beneath deleted".

## Loops that do not fit or are not heard as loops

7. **Silence or padding around a loop.** 0.2 s or 0.5 s in front, 1.3 s behind: not taken for a loop. With the tempo in the name it is, but the length is measured from the first to the last sound: 120.91 instead of 120 BPM; 0.5 s in front not even then. An MP3 with 26/40 ms of padding: counted as 119.02 BPM from 0, so it begins late and drifts. Sonic Pi's loops as MP3 without gapless data: 4 of 6 right, loop_amen_full and loop_electric not heard, as WAV both are. ear.mjs, ear2.mjs.
8. **A pick-up before the first beat:** never a loop, also with the tempo in its name.
9. **5, 7 bars or 14 beats:** never, also with `128bpm` in the name: these counts are not in COUNTS. The name should be enough to allow any whole number of beats.
10. **Tempo in the name is overruled** below 55 and above 200: `48bpm` is counted as 96, `210bpm` as 105. As README says that does no harm to the sound, only to the words.
11. Swing, triplets and 6 bars are counted double (190 for 95): harmless while a song is near half of it.
12. **3/4 and 6/8 songs:** a loop of four bars of 4/4 goes into 3/4 as 32 beats, not a whole number of bars, without a word. page-1 "waltz".

## Files

13. **Several files with a MIDI file among them:** only the first MIDI file is taken, the other MIDI file and the drum loop are dropped without a word. page-1 "two files at once".
14. **A MIDI file with 30 tracks:** 24 come, the message says "24 instruments" and not that 6 are missing. A MIDI file in 3/4 leaves an empty song in 4/4. page-3 "midi".
15. **A loop dropped while another one is being heard** is not taken; "One moment" is said, but the next message covers it at once. page-1 "second loop".
16. **Two blocks of one loop, "A semitone higher" on one:** both move. If that is meant, the menu should say so. page-1 "copy, one of two higher".

## Held

Tempo or key changed while a loop is heard; Undo and Redo while it is fitted; 18 tempos and all of them undone; a loop cut, as it was, another tempo; a flip of a flip and back, byte for byte; a flipped loop moved in pitch; another song opened meanwhile; saved, opened on another device with nothing there: same level, all sounds came; a song with pads can be saved and read.

Not looked at: files near a minute in the page (their counting is right), the zip, a link, the sound of the Sonic Pi export, Safari's engine and Firefox, phones, how anything sounds.

# Second look, at 708909c (claude/studio-stems)

1 to 7, 9 and 10 are repaired, 13 and 14 but for the message below, 15 as well; every script was run again. 16 is as before (both blocks move). A pick-up (8) is taken only with the tempo in the name, and counted as beats of the loop: 17 beats for 16 with one before them. 14 beats need the name. Not heard as loops in Sonic Pi's own: loop_amen, loop_perc1, loop_perc2, loop_drone_g_97, and as MP3 without gapless data loop_amen_full and loop_electric.

New, from the rule that the notes wake when their recording goes (page-4.cjs):

- **A. The recording cut and pasted plays together with its notes.** Cut wakes the notes, Paste brings the recording back: 0.31 becomes 0.62, 6 dB louder. "cut and pasted".
- **B. A part on pads, then the muted recording deleted: notes and pads play together.** 0.31 becomes 0.58. "pads, then the recording deleted".
- **C. A MIDI file dropped with others is in the song, and the message says it is no sound file.** "midi with others".

Smaller: half of a recording that was cut in two is deleted, or the original while a copy is left: the place is silent, and the message says only "1 block deleted".

Held: a flip of a flip taken away from the outside in; a section removed and brought back; a section repeated and one of the two taken back to its notes; five tempos in a row with a trimmed recording; a recording muted by hand and then deleted.

# Third look, at 708909c: what its builder asked to have tried

- **D. The same loop flipped at two places: the first one plays together with its notes.** Bass at bars 1-2 flipped, the same bass at bars 3-4 flipped: bars 1-2 go from 0.31 to 0.62 and stay there when the second one goes back to its notes. page-6.cjs "same loop". Both recordings sound the same, so they get the same name of file, `addAudio` gives them one entry in `samples`, and the second `of` replaces the first; `minded()` then wakes the notes of the first. Serious: the same loop at several places is the usual case. Idea: an entry of its own for every flip, also when the file is the same.
- **E. Bars taken out of the middle of a flipped part: it plays the wrong bars, and the end is silent.** Beats 2 to 6 removed from 16: beats 8 to 12 are silent, and from beat 2 on the recording is 4 beats ahead (the rest begins at `off` 6 in a sound made anew for the shorter part; 2 would be right). page-6.cjs "bars out". Bars put in are right.
- **F. The Arranger leaves the sleeping notes out.** After "long" no block sleeps any more; the recording still offers "Back to the notes", but there are none. page-6.cjs "back to the notes afterwards". What is heard is the same as without a flip.
- Smaller: a flipped recording pasted into another song keeps its own tempo; the message does not say so. page-5.cjs "pasted".

Held: a recording cut four times and a bar put in; two flips over the same blocks (the second is refused); a section moved, copied and taken out, with a change of tempo between; notes beneath moved or copied.

# Fourth look, at 40d867e

A to F are settled. All scripts run again, and eight new cases (page-7.cjs): the same bass flipped at three places, then another tempo and another note, then all of it undone; two of the same, one backwards, the other deleted; bars taken out at the front, in the middle and at the end one after the other (the right notes at the right place, measured by their pitch); a sleeping block longer than its loop, cut at the loop's end; two of the same after saving and reading; a loop flipped while its copy moves in pitch. The builder's own tests loop and flip, and model and takes, are ok.

Left, and known: the pick-up with the tempo in the name counts as beats of the loop; "A semitone higher" moves every block of a loop; a recording pasted into another song keeps its own tempo; the Arranger does not take sleeping notes along, so there is no way back after it, and none is offered.

Beside the matter: `removeTime` in model.js drops a section when bars go at its very beginning, and a song with one section cannot be saved then. The page itself takes bars out through `remove_bars`, which keeps the section.
