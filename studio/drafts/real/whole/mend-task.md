You are a songwriter. `songs.json` in this folder holds whole songs for a music program; `verdicts.txt` says what blind judges wrote about each of them. The hooks are liked, the verses are not yet. Make the songs better where the judges are right.

- Verse (`tune`, `again`): this is the main work. The judges say it circles one spot, starts three times the same, recites, gives no hint of the hook. Write it anew where that is true, over chords of its own if the old ones stand still (`verse`). A tune somebody would hum by itself, lower than the hook, with a gesture that is not the hook's but makes one want it: a line that goes somewhere over four bars, one surprise, one held note, room to breathe, a rhythm that no other song in this file has.
- Build (`pre`): where it is called stock or a filler, give it one idea and four bars of one breath.
- Hook: its gesture, its first four bars, its chords, key and tempo stay. Bars 5 to 8 may change where at least two judges name them: the gesture must not be dropped just when it has caught on, and bar 8 says a last word.
- Who plays (`band`, `play`) stays; a verse may give its players other figures.
- `sign`, bass and beat stay what they are, unless the new verse needs another bass or beat; what `sign` says must still be true.
- Where a judge hears an existing song in it, that part goes, not a note of it but the figure.
- Everything original.

Form: as it is in `songs.json`. Tunes: `pitch:beats`, `-:beats` is a rest, bars separated by " | ", every bar exactly 4 beats; `'` soft, `!` loud; sung parts A3 to about G5. `again` (second verse) and `last` (last hook, bars 7 and 8, one note higher than any hook before, home on the keynote) give only the bars that are different. If the hook's end changes, look at `answer` and `last` again: the answer plays only where the tune is silent or holds.

Work by singing: the verse alone, then from the verse through the build into the hook, in its tempo. Write three verses for every song, keep the one you still know at the end. Check with `node /home/user/52songs/studio/drafts/real/whole/check.mjs mended.json` (in this folder, with the full path of the file), mend what it finds, but do not flatten a tune to please it. Read no other files.
Write all songs of the file, changed and complete, to `mended.json`. Your last message: for each song in one line what is new, and what you kept against the check.
