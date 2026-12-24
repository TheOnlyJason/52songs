# My tune in 16 styles

One card fills the screen and plays the tune of the open song in one style after the other: swipe up or down for the styles, sideways for other chords, tap twice to keep one. Arrow keys, Enter and Space do the same.

| file | what |
|---|---|
| `dress.js` | pure: `tuneOf(project)` finds the tune (a section's melody, at most 8 bars, the hook first), `bare` makes a project of nothing but it, `dress(base, look, way)` adds drums, chords, bass and pad with Ghostwriter's `addPart`, `orderFor` sorts the styles, `keptIn` puts a version in the place of a loop |
| `stage.js` | the cards, the fingers, the player |
| `index.js` | the tool in the rail and the entry in the menu; `app.feed.start()` for other tools ("Hum first") |

- Nothing in the song changes until a version is kept. It is only given to the player (`player.update`), which hands over while it plays. `player.ahead` is 0.15 s meanwhile instead of 0.35: notes that were already sent to the engine cannot be taken back, so that is how long the old style goes on.
- Two styles ahead and the one before are loaded while the open one plays. Without that the first swipe to a style can take seconds; the old one plays on until then.
- A loop of one's own becomes the kept version, in one step of undo. Any other song stays as it is, and the version becomes a new song.
- `EVEN` in `dress.js` holds the measured loudness of each style. Measure again when a style, a kit or `GAIN` changes: render every `dress()` with `renderSong` and compare `measure().lufs`; they should lie within 2 dB.

Tests: `test/tools/feed.test.mjs` (the tune stays, chords, kicks, what rubs) and `test/tools/feed.cjs` (16 swipes with a finger on a phone: time to the next style, silence, keeping, undo).
