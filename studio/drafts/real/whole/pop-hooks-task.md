You are a songwriter. Write hooks of eight bars in 4/4, the tune of a chorus with its chords, for people who sing their own words on them: slow, nostalgic pop, a chorus one sings along with after the first time. `lines.txt` says what is asked of you. Everything original: never the tune of an existing song, in no part, also not turned a little (a hook of the last round began like the theme of a famous series: do not trust a minor chord walked up from its fifth). When one reminds you of something, throw it away.

Judges sang the last round and said the same three things of all the good ones:
- One short figure that one knows after a single hearing: a head of three to five notes with a rhythm of its own.
- It comes back, and each time it lands somewhere that matters more than the last time. The landing is a long note, and after it there is silence in which it can settle.
- There is one place one waits for, prepared by what came before, and what follows it is not smaller: after the highest note comes the longest one, or the only real silence, or the head once more on the chord that explains it, and then a last word.
And of the weak ones: leaps between two registers, as if two people sang (tritones, sevenths, drops below C4); quavers without a note one could hold; a good first bar whose last note is only fitted to the next chord; notes that are interesting only because of the chord; the same head five times on the same pitch; bars 6 to 8 that run through the chord.

And of the ones that were nearly good: after the highest note in bar 5 or 6 their bars 7 and 8 copy an early bar or add a tidy tag. Bars 7 and 8 are the conclusion: something only this tune could say at the end, which answers the opening. And long notes joined by steps of the scale are a pad's top voice, not a tune: there has to be one leap you feel in the throat.

A hook can lose what it had by mending. When you mend, keep the head and its rhythm to the note, and change what the judges name.

Work like this: hum, do not construct. For each hook sing ten heads, keep the one you still have after singing the other nine. Sing it to its end in its tempo, with its chords, twice round. Take notes out until it hurts. Then write `hooks.json`:
[{"nr": "as in lines.txt", "title": "two or three words", "key": "A minor", "bpm": 64, "chords": "Am7 | Fmaj7 | C | G | Am7 | Dm7 | F G | Am", "hook": "E4:.5 A4:1.5 C5:.5 B4:.5 A4:1 | G4:1 A4:2 -:1 | ... ", "idea": "in one sentence what is its own"}, ...]
- eight bars, separated by " | " in both. Every note is pitch:beats, `-:beats` is a rest, every bar adds up to exactly 4. Pitches from C4 to G5 (Ab5 once). One voice. A range of 10 to 14 semitones.
- one chord for a bar, or two that share it; m7, maj7, m9, maj9, 7, 9, 7sus4, 6, m6, m7b5, add9, C/E and so on.
- the highest note NOT for the first time in bar 7: too many of our songs have it there. Say in `idea` where it is and what bar 7 has instead.
- an upbeat, when it wants one: its notes stand at the end of bar 8 (the hook goes round), after a rest, and lead into a note on the first beat of bar 1.
Check with `node /home/user/52songs/studio/drafts/real/whole/hiphop-check.mjs hooks.json` (in this folder, with the full path of the file) until nothing is left to mend. Read no other files. Your last message: one line saying that it is done.
