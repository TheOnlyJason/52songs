# My tune in 16 styles

One card fills the screen and plays the tune of the open song in one style after the other: swipe up or down for the styles, sideways for other chords, tap twice to keep one. Arrow keys, Enter and Space do the same.

| file | what |
|---|---|
| `dress.js` | pure: `tuneOf(project)` finds the tune (a section's melody, at most 8 bars, the hook first), `bare` makes a project of nothing but it, `dress(base, look, way)` adds drums, chords, bass and pad with Ghostwriter's `addPart`, `orderFor` sorts the styles, `keptIn` puts a version in the place of a loop |
| `restyle.js` | pure: `restyle(project, sections, look)`: those sections with the band of another style. Tune, voices, recordings, effects and chords stay; a part rests in the bars where the old one did, so stops and endings survive; a section gets the parts it had |
| `words.js` | pure: `styleIn(words)` understands "make the chorus trap", or null when anything else is left in the sentence |
| `stage.js` | the cards, the fingers, the player |
| `index.js` | the tool in the rail and the entry in the menu; `app.feed.start()` for other tools ("Hum first") |

- "Hum it" (record/sketch.js) offers `app.feed.start()` first once a tune was written down. What is kept from there keeps the sound of the humming (tracks with `aside`), and is no sketch any more.
- A section (`app.feed.section(i)`, in its menu): the same cards in the song itself. Keeping proposes a change in Take Diff with this part and the whole song as its two versions. `app.feed.meant(words, a)` does the same for typed words (chat/atonce.js), `app.feed.reads(words)` only names it (Find anything).
- Nothing in the song changes until a version is kept. It is only given to the player (`player.update`), which hands over while it plays. `player.ahead` is 0.15 s meanwhile instead of 0.35: notes that were already sent to the engine cannot be taken back, so that is how long the old style goes on.
- The song may change while the cards are open (Claude's answer, another device, a sound that got ready): `renewed()` makes them anew from the song as it is, so what came is under the version that is kept. An open change in Take Diff is settled before the cards read the song. `ghost/five.js` does the same.
- Two styles ahead and the one before are loaded while the open one plays. Without that the first swipe to a style can take seconds; the old one plays on until then.
- A loop of one's own becomes the kept version, in one step of undo. Any other song stays as it is, and the version becomes a new song.
- A recording is the tune, too (loops of one's own that are not arranged yet): `app.ghost.next.sung` finds its notes, they stand beside it only while a version is made, and the voice itself plays on through every swipe. Up to 16 bars. A loop that has more in it than the tune (`tune.cut`) is not replaced: the version becomes a new song.
- Tunes with notes from outside the key: `yielding` lets the band give way to the tune, `agreeing` settles what `checks()` finds between two parts of the band. 864 versions of 18 tunes (4/4, 3/4, 6/8) had nothing left that rubs.
- Buttons react to the finger going up: right after a swipe Chromium sometimes sends no click.
- `EVEN` in `dress.js` holds the measured loudness of each style. Measure again when a style, a kit or `GAIN` changes: render every `dress()` with `renderSong` and compare `measure().lufs`; they should lie within 2 dB.

Tests: `test/tools/restyle.test.mjs` and `restyle.cjs` for sections and words, `feed-hum.cjs` from a hum on the start page, `test/tools/feed.test.mjs` (the tune stays, chords, kicks, what rubs) and `test/tools/feed.cjs` (16 swipes with a finger on a phone: time to the next style, silence, keeping, undo).
