# What holds the page up during an evening

`LONG=out.json node studio/test/evening.cjs [phone] nosing`: the evening of `test/evening.cjs` (Chromium, 1366x768; or 390x780, touch, processor slowed four times) with a CPU profile, cut into tasks of more than 50 ms by `test/long.cjs`. The file says for each of the 40 longest the step, the length and the functions in it.

One evening each before and after, on source files of 76ec2cba, not the built page. Two evenings of the same source differ by 10 to 30 %. Without singing: recording and words are not in it.

## The ten longest on the phone (ms)

| | step | phone before | after | computer before | after | cause | whose |
|---|---|---|---|---|---|---|---|
| 1 | Five tunes opens | 3455 | 2524 | 780 | 738 | the five tunes were computed twice, once only to see whether there are any (mended); `ghost/hooks.js ideas()` computes all five in one go | Ghostwriter |
| 2 | Make it a song | 2117 | 2153 | 404 | 371 | `ghost/line.js take()` builds all three shapes before the first is shown; then `takes.propose` compares, and the Channel Rack is drawn anew | Ghostwriter |
| 3 | a wish to Claude, answered by change | 1562 | 1462 | 278 | 298 | `chat/check.js worries()` and `chat/prompt.js situation()` right after one another, then `takes.propose` | Claude's session |
| 4 | a style is chosen | 514 | 599 | 91 | 111 | song made and every panel built in one go, `rack/songs.js make()` | Channel Rack |
| 5 | Finish the sound, result | 493 | 516 | 96 | 137 | `takes.propose` (the comparison, below), `doctor/stretch.js` | Take Diff, Mix Doctor |
| 6 | a style is chosen, first picture | 397 | 459 | 63 | 76 | `rack/index.js fit()` measures and draws twice (`get wide`, `get narrow`) | Channel Rack |
| 7 | first wish, done by the page | 392 | 299 | below 50 | below 50 | `chat/atonce.js` | Claude's session |
| 8 | a tune is kept | 339 | 325 | below 50 | below 50 | the Channel Rack draws again after each of three messages | Channel Rack |
| 9 | the next day, 2 s after opening | 322 | 337 | 59 | 91 | `takes/fold.js tidy()` folds old changes; nothing waits for it, it could go in pieces | Take Diff |
| 10 | the clip, first pictures | 267 | 316 | 80 | 71 | `clip/paint.js sprites()` draws all letters at once | Clip |

**Rows 1 and 2 afterwards (Ghostwriter, 24 December, on fa0d21a; 390x780, touch, processor slowed four times, a pop song, two or three runs each; built source, not the evening):**

| | before | after |
|---|---|---|
| Five tunes: longest task | 1333, 1875 | 492, 513 |
| Five tunes: the screen is there / the first tune is on it | 1254 to 1539, both at once | 224 to 316 / 731 to 833 |
| Five tunes: it sounds | 4843 to 5312 | 5159 to 5832 |
| Make it a song: longest task | 1470, 1661 | 900, 924 |
| Make it a song: the change is open | 1454, 1645 | 1534, 1567 |

`writeFive()` in `ghost/hooks.js` writes piece by piece; the first tunes play while the others are being written. The sound does not come sooner: what takes the time there is the loading of the instruments. The three shapes of a song are built one per picture (276, 88 and 72 ms). What is left is `takes.propose` in one go, 700 ms: `look()` 218, `tell()` 193, `app.edit` 133.

Next in line: `rack/styles.js` computes the parts of every style while the page loads (215 ms on the phone); each style could do so when it is asked for.

## Mended here

- **A sound file is computed** (measuring, MP3, Mix Doctor, Audition): not work of the page at all. All offline sound worklets of a page share one thread; `addModule()` for another one waits in Chrome until that thread has time, and the page stands still meanwhile, 100 to 490 ms. It happened when one render began while another ran, or while the thread of the last one was ending. `render.js` now keeps one empty context, so the thread stays, and lets a new render in while those that run stand still anyway (every half second of the song). Safari is left as it was, since it never lets go of a context. Measuring a whole song: up to 333 ms before, no task over 50 ms in three runs after. Memory after 14 renders is the same with and without the empty context.
- **Before and after are compared** (`takes/diff.js`): the synths of each of 5,000 notes were written out as text for every comparison. A note that comes again in the same voice is not written again: 45 to 27 ms for week 1 in Node. 342 comparisons give the same result as before. What is left is mostly `compile()` of the whole song.
- **Five tunes**: computed once.
