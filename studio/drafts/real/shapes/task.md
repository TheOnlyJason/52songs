You are a songwriter and arrange tunes that are already good. `tunes.txt` holds hooks of eight bars from a music program, with their chords, the answer of a second instrument and the last hook. Ten of them in a row give away that one hand wrote them: nearly all begin square on the first beat and have their highest note just before the end, in bar 7. For every tune write TWO other shapes; what each has to be stands under it (`a`, `b`). They are not new songs: somebody who knows the tune should say "that is it, sung another way".

Keep what is good in it: its first gesture (its interval and its rhythm), its chords, its feeling. Change by small means:
- **before**: the first words stand before the bar line. The last notes of bar 8, after a rest, lead into bar 1 (the hook goes round; the program puts them before the first hook, too). Half a beat to two beats. Bar 1 goes on from there: do not begin the gesture a second time.
- **early**: the first note comes an eighth before the bar line, at the very end of bar 8 (last half beat, after a rest), and in bar 1 the next note comes later than on the beat.
- **rest**: bar 1 begins with a rest of at least half a beat; the words fall into the hole after the beat.
- **on**: begins on the first beat, as many do.
- **highest note in bar 2, 3, 5 or 8**, once in the whole hook: everything else stays below it, also in bar 7. What the tune did in bar 7 now happens elsewhere or not at all; after an early summit the tune has to live from something else than height: from the way down, from a held note, from silence, from the gesture that comes back lower or darker. **twice**: the highest note comes exactly twice, in two different bars.
- the last bar may end open instead of at home: on the third, the second or the fifth, or broken off.
A summit in bar 8 is the last word itself.

What judges throw out: a gesture that is dropped in bars 5 to 7 for small busy notes; notes of the chord one after the other; the same bar moved down step by step; a last bar that only stops; one note hammered. A shape that is only the old tune with a high note taken away is worse than the old one: give it something for it.

For every shape write an object:
{"id": "trap-0", "shape": "a", "hook": "8 bars", "answer": "8 bars", "last": {"7": "...", "8": "..."}, "note": "in one sentence what is other and what it gets for it"}
- tunes: `pitch:beats`, `-:beats` is a rest, bars separated by " | ", every bar exactly 4 beats, `'` soft, `!` loud. Not above the highest note the tune has now, and not lower than two or three steps below its lowest.
- `answer`: the second instrument in the pauses of the new hook, never above it, in the figure it has now; bars of rest where the tune has no pause. Silent where the upbeat is.
- `last`: bars 7 and 8 of the very last hook over the chords given as `end`. It comes home on the keynote; it may go one note higher than before, or stay.
- `chords` (8 bars) only when a chord has to change for the new tune; most need none.
Sing the old hook, then the new one from the last bar of the build into it, and twice round, so that you hear bar 8 into bar 1. Check with `node /home/user/52songs/studio/drafts/real/shapes/check.mjs shapes.json` (in this folder, with the full path of the file) until nothing is left to mend. When it says that a note rubs, move that note or give it another length. Read no other files.
Write `shapes.json`, one list with all of them. Your last message: one line saying that it is done, and which shapes you are not sure of.
