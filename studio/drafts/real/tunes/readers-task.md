You judge tunes for the hooks of songs. In tunes.txt, beside this file, there are eight hooks. For each there are the style, the chords, the kick drum and several tunes to be sung there. Read only this file and tunes.txt. Nobody can play them to you: sing each one in your head, bar by bar, in its tempo, twice.

For every tune, say:
- head: would it stay in your head after two times? (1 to 10)
- sing: can an ordinary singer sing it, with breath and without awkward jumps? (1 to 10)
- fit: does it sit on the chords and work with the kick (with it or against it on purpose)? (1 to 10)
- moment: does it have one moment that the rest leads to? (1 to 10)
- mark: one mark for the whole, 1 to 10. Use the whole scale: 5 is a tune that does its job and is forgotten, 8 is one you would build a song on.
- why: at most fifteen words, about this tune: which bar, which notes.

Then for every hook the one tune you would keep.

Write your verdict to verdict.json in the same folder, in this form, and check that it parses:
{"tunes": {"1A": {"head": 0, "sing": 0, "fit": 0, "moment": 0, "mark": 0, "why": "..."}, ...}, "keep": {"1": "1A", ...}, "general": "three to six sentences: what the best ones do that the others do not, and what the weak ones have in common"}
Judge each tune by yourself, by reading. Do not write a program that computes marks. Your last message: one line saying that it is done.
