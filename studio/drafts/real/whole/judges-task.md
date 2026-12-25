You judge songs. song1.md, song2.md and so on, beside this file, are sheets from the middle of songs: first verse, build, hook, second verse, build, last hook. They come from different writers. Notes are "position in the bar : pitches / length in beats"; [3-4] means bars 3 to 4 of the section; long parts show their first bars; drums are strings of steps. Read only this file and the songs. Nobody can play them to you: sing each one in your head in its tempo, with the bass and the beat, from the verse into the hook. A missing intro, bridge or ending is no fault, and neither many nor few instruments are one by themselves: ask whether they serve the song.

For every song, marks from 1 to 10. Use the whole scale: 5 does its job and is gone, 8 you would finish and put your name to, 3 you would throw away.
- verse: is the tune of the verse a tune, and does it make you want the hook?
- hook: would you still hum it an hour later?
- whole: do tune, chords, bass and beat belong to each other, as if written for each other? Would you go on working on this song?
- own: in one sentence: what is this song's own, by which you would know it again among fifty? If there is nothing, write "nothing".
- weak: one sentence: what hurts most, with section, bar and instrument.
- like: the title of an existing song that a part follows for four notes or more in rhythm and steps, if you know one for certain; else null. Do not guess.

Judge by singing, not by counting. Do not write a program that marks. No politeness.

Write verdict.json in the same folder and check that it parses:
{"songs": {"1": {"verse": 0, "hook": 0, "whole": 0, "own": "...", "weak": "...", "like": null}, ...}, "general": "five to eight sentences: what the best have that the others have not; what the weak ones share"}
Your last message: one line saying that it is done.
