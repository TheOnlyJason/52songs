# The Channel Rack

Every instrument of a section as a row: drums as steps to click, the others as a small picture of their notes that opens the piano roll.

| file | what |
|---|---|
| `steps.js` | the thinking part, without the page: a stretch of the song seen as steps, every edit a pure function `(project, ...) -> project`. Also swing, the settings of one drum row, rows of a kit, several loops for one place |
| `index.js` | the panel (desk `rack`): tools, rows, mouse, fingers, keys |
| `picker.js` | the dialog in which a sound is chosen (from `app.sounds`) |
| `style.css` | its looks; `.narrow` is the phone layout |

## What to know before changing something

- **A place is a beat of the song.** `blockAt(p, track, beat)` finds the block that plays there and the place in its loop. A click changes the loop, so it is heard in every round of it. Where nothing plays, the first hit makes a loop for the whole free stretch of the section.
- **Steps are a view, not a format.** `cells()` puts every hit in the step it is nearest to; one that lies beside its step has a small dot and keeps its place until it is deleted. Triplets, 32nds and 6/8 are other step sizes over the same notes.
- **Swing** is in the times of the notes, so everything that plays or exports a song needs to know nothing of it. How much there is stands in `project.swing` (0 to 1), because it has to be taken out again and because new hits need it. A full swing puts the second 16th a hair before the triplet, so that both can be told apart.
- **Volume, balance and mute of one drum row** are worked into the layers of its voice (`dressed`); `voice.raw` keeps the layers as they were, `voice.vol`, `pan`, `mute` say what was done. Whoever gives a drum row another voice has to carry them over with `dressed(voice, settings)`.
- **Loud, usual, soft** are 1.3, 1 and 0.55 of what is usual in the row: 1 in a song of one's own, in the finished songs what most hits of the row have.
- On a phone only the chosen row has steps large enough for a finger. A tap on another row chooses it, a finger that rests changes how loud a hit is.

Tests: `test/tools/rack.test.mjs` (steps.js), `test/tools/rack.cjs` (the panel in the browser).
