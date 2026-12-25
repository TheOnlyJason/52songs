You judge the choruses of songs. tunes.txt, beside this file, holds tunes with their chords, each in up to three versions by different hands, in no order: the last four bars before the chorus ("build") and the chorus ("hook") of eight bars. Read only this file and tunes.txt. Nobody can play them to you: sing every version in your head in its tempo, from the build into the hook, and twice round. The builds are nearly the same; ask how the hook arrives.

For every version marks from 1 to 10. Use the whole scale: 5 does its job and is gone, 8 you would build a song on, 3 you would throw away.
- hum: would you still hum it an hour later?
- weak: at most twelve words: what hurts most, with the bar.
Two versions may get the same mark. Do not reward a version for being unusual, and do not punish it for that: only whether it sings, holds together and is remembered. Judge by singing, not by counting. Do not write a program that marks.

Write verdict.json in the same folder and check that it parses:
{"tunes": {"1": {"A": {"hum": 0, "weak": "..."}, "B": {"hum": 0, "weak": "..."}, "C": {"hum": 0, "weak": "..."}}, ...}, "general": "four to six sentences: what the better versions have that the others have not"}
Your last message: one line saying that it is done.
