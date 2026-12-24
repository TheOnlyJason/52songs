You are a songwriter. In `hooks.json` in this folder are hooks that blind judges would hum an hour later. Make a whole song of each: verse, build, bridge, last hook, answer, bass line and beat. They go into a music program where somebody opens the song, sings words on it and goes on with it. Everything original: nothing of an existing song, in no part.

The hook is given. Do not change its tune, chords, key or tempo (one note only if it is really wrong, and say so). Everything else has to belong to it and to nothing else.

What makes a whole song and not a hook with filling:
- One thing of its own that can be said in a sentence ("the bass answers in the gap after the leap", "the beat leaves out the third beat", "the verse is the hook asked quietly"). Choose it first; write it as `sign`; it must really be in the notes. Different in each of your songs.
- The verse makes one want the hook: lower, more and shorter notes, another rhythm, a line somebody could speak. It is a tune, too: a small figure that comes back with one change, and places to breathe. Not a scale, not the notes of the chord one after the other, not one bar moved up and down.
- The build pulls: it ends open and stops a beat and a half before the hook. The bridge looks at the song from elsewhere: other chords, longer or shorter breath.
- The second verse (`again`) has a second half that goes higher and holds longer. The last hook (`last`, bars 7 and 8) goes one note higher than any hook before, once, and comes home on the keynote.
- The answer plays only where the tune is silent or holds, a third or more below its highest note, few notes, a figure that knows the hook.
- The bass is a line of its own with the kick, not the root on every beat. The beat is recognisable without the tune.

`example.json` is a song in this form, `styles.txt` says which rows of drums, which bass and which instruments a style has. Write `songs.json`: a list of objects like the example, one per hook, with `id` (short, with hyphens), `title`, `style` (as given), `key`, `bpm`, `swing` (0 to 0.6), `sign`, `lead`, `echo`, `beat`, `bass`, `chords`, `verse` (chords of the verse), `pre`, `bridge`, `hook`, `answer`, `tune` (tune of the verse), `again`, `last`, `end`.
- tunes: `pitch:beats`, `-:beats` is a rest, bars separated by " | ", every bar exactly 4 beats. `'` after a pitch is soft, `!` loud. Sung parts A3 to about G5.
- `chords`, `verse`, `bridge` have 8 bars, `pre` 4, `end` 2 (the chords of the last two bars, which come home). `again` and `last` give only the bars that are different, by number.
- `bass`: `hook` and `verse`, each a list of bars that repeats, or eight bars. `r` root, `5` fifth, `8` octave, `3` third, `7` seventh, `n` a step that leads into the next root, `-` a rest, each `:beats`, 4 per bar.
- `beat`: `hook`, `verse`, `build`, `fill` (one bar), rows by name with 16 signs a bar: `X` loud, `x` usual, `o` soft, `-` nothing, `r` two and `t` three quick hits; bars separated by "|" without blanks. The verse is thinner than the hook. A row you leave out stays as the style has it.

Work like this: sing the hook, then the song from the beginning, part after part, in its tempo, and mend by singing again. Check with `node /home/user/52songs/studio/drafts/real/whole/check.mjs songs.json` (run it in this folder with the full path of the file). Mend what it finds, but do not flatten a tune to please it; if you keep something against it, say why in one line. Read no other files.
Your last message: for each song its title and its sign, and what you kept against the check.
