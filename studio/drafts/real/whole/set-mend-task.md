You are a songwriter. `hooks.json` holds hooks of eight bars that belong to a set; `lines.txt` says what each one has to be (its number is `nr`), `verdicts.txt` what four blind judges said about it, with marks for "would you still hum it an hour later". They are good beginnings. Make each one a tune that somebody hums.

- Keep what the judges call strong. Change what at least two of them name as weak, thoroughly, not by one note: a second half that forgets the gesture, a bar that only fills, an ending that only stops, a figure without a melody. If only one names it, decide by singing.
- Every point of the line in lines.txt stays true.
- Never the same low beginning again and again with a leap that gets wider each time: too many of our songs live on that.
- Everything original.
- You may change chords where the tune gets more meaning by it. Key and tempo stay.
Write three versions of every hook, sing them, keep the one you still know at the end. Form as in hooks.json; every bar exactly 4 beats, eight bars, A3 to G5. Write `mended.json`: the same list, complete, `id` and `nr` unchanged, `idea` true for the new version. Check with `node /home/user/52songs/studio/drafts/real/whole/set-check.mjs mended.json` (in this folder, with the full path of the file) until nothing is left to mend; do not flatten a tune to please it, change the chord. Read no other files. Your last message: one line saying that it is done.
