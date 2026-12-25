You judge the tunes of hooks. tunes.txt, beside this file, holds them, each eight bars long, with chords and kick drum. They come from different writers. Read only this file and tunes.txt. Nobody can play them to you: sing each one in your head, in its tempo, with its chords, twice.

For every tune:
- hum: would you still hum it an hour later? 1 to 10. Use the whole scale: 5 does its job and is gone, 8 you would build a song on, 3 you would throw away.
- weak: one sentence: what keeps it from being better? Name the bars and the notes. If something is weak all through, say that. No politeness.
- bars: the bars in which something goes wrong, each with at most eight words. An empty list is allowed.
- strong: at most ten words: what holds it up, if anything does.

Judge by singing, not by counting. Do not write a program that marks. Do not reuse a sentence: if two tunes have the same weakness, say how it shows in this one.

Write verdict.json in the same folder and check that it parses:
{"tunes": {"1": {"hum": 0, "weak": "...", "bars": [{"bar": 4, "what": "..."}], "strong": "..."}, ...}, "general": "five to eight sentences: what the best have that the others have not; what the weak ones share"}
Your last message: one line saying that it is done.
