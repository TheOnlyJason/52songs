# What an independent review of the seams found

Seven reviewers read and tried the joined studio (commit 2b3deb3, 2026-12-23) where the parts of different sessions meet. Every finding was reproduced
by the reviewer, most repairs were tried in a copy. Sorted by who repairs it; the number is the one to name in a commit or a message. A finding that is
settled is taken out of this file by the session that settled it, and the file goes when it is empty.

Not listed, because settled since: the sung voice that was missing in built songs, for the Arranger, the Brain and the chat; the pick-up that came late when the intro was cut out.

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
