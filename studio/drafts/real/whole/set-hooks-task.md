You are a songwriter. Write hooks of eight bars in 4/4, the tune of a chorus with its chords, for people who sing their own words on them. `lines.txt` tells for each one what it has to be: they belong to a set, and what is asked there makes the set different from song to song. So keep every point of a line; the idea is yours to understand in your own way. Write TWO hooks for every line, two that nobody would take for versions of one another. Everything original: never the tune of an existing song, in no part, also not turned a little. When one reminds you of something, throw it away.

What blind judges would hum: one gesture you know after three or four notes, with a rhythm and an interval of its own, which comes back and is not dropped in the second half; chords that need the tune and are needed by it; places to breathe; a last bar with a last word.
What they throw away: a rhythm on one note without a melody; an idea instead of a tune ("three notes and silence" was liked as an idea and hummed by nobody); every bar another figure; the notes of the chord one after the other; the same bar moved down step by step; busy small notes in bars 5 to 7; bar 8 that only stops.
FORBIDDEN, because too many of our songs live on it: the same low beginning again and again with a leap that gets wider each time.
A hook without a high summit, with a small range or with few notes has to earn its place in another way: by its rhythm, by the chord under a note, by what it leaves out. Those are the hardest ones here. Give them the most time.

Work like this: for every line sing at least five openings, keep two, sing each to its end with its chords in its tempo, and mend by singing again. Then write `hooks.json`:
[{"nr": 1, "title": "two or three words", "key": "A minor", "bpm": 64, "chords": "Am7 | Fmaj7 | C | G | Am7 | Dm7 | F G | Am", "hook": "E4:.5 A4:1.5 C5:.5 B4:.5 A4:1 | G4:1 A4:2 -:1 | ... ", "idea": "in one sentence what is its own"}, ...]
- `nr` is the number in lines.txt; two entries with the same number.
- eight bars, separated by " | " in both. Every note is pitch:beats, `-:beats` is a rest, every bar adds up to exactly 4.
- pitches from A3 to G5. Sharps or flats as the key has them. One voice.
- one chord for a bar, or two or four that share it; m7, maj7, m9, maj9, 7, 9, 7sus4, 6, m6, m7b5, add9, C/E and so on.
Check with `node /home/user/52songs/studio/drafts/real/whole/set-check.mjs hooks.json` (in this folder, with the full path of the file) until nothing is left to mend; when it complains about a rubbing note you want, change the chord or the note, do not flatten the tune. Read no other files. Your last message: one line saying that it is done.
