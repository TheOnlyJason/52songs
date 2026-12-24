# The Channel Rack

Every instrument of a section as a row: drums as steps to click, the others as a small picture of their notes that opens the piano roll.

| file | what |
|---|---|
| `steps.js` | the thinking part, without the page: a stretch of the song seen as steps, every edit a pure function `(project, ...) -> project`. Also swing, the settings of one drum row, rows of a kit, several loops for one place |
| `index.js` | the panel (desk `rack`): tools, rows, mouse, fingers, keys |
| `detail.js` | single hits: what the lane shows and writes (`hitsIn`, `put`), a `roll`, and `byHand` (looser, flam, thinner, strum, joined); pure |
| `lane.js` | the lane under the rows (Level, Pitch, Side, Late) and the sliders "Hands", which the notes use, too |
| `chords.js`, `chordbox.js` | "Choose a chord" in the notes: a dozen chords with this note in them that go with the harmony there (`shapes`, pure), and the dialog with their pictures |
| `picker.js` | the dialog in which a sound is chosen (from `app.sounds`) |
| `songs.js` | songs of one's own: the dialog in which one begins, and their part of the song menu (`app.songs`) |
| `groove.js` | ideas, all from a seed: `surprise` (one row), `newBeat` (a kit), `vary` (a loop that varies itself), `tapper` (tempo from taps) |
| `preview.js` | plays a style before it is a song: the page's own player gets the style as its project and the open song back afterwards |
| `pads.js` | the pads: keys, fingers, count-in, what a tap becomes on the page's clock |
| `kit.js` | the kit under the pads, in Live Jam's sound context for playing live |
| `tap.js` | where a tap goes in the loop (`placed`), how it stands there (`tapInto`), and a constant delay of the device (`Lag`); pure |
| `feel.js` | "Groove like": `feelOf` a stretch of any song, `withFeel` on a loop; pure |
| `seeds.js`, `seeds-more.js`, `seeds-last.js` | the material of the styles: per style three turns, each with chords, hook, answer, verse and build of its own; `partsOf()` makes the parts of a style of one. Trap, pop, lo-fi, R&B and house stand in the first, boom bap, Afrobeats, reggaeton and pop punk in the second, the others in the third |
| `voicing.js` | chord names to notes: `comp` (chords in a rhythm, led smoothly), `walk` (a bass), `below` (a voice under the tune); pure |
| `styles.js` | the 16 styles to start from, as text one can read, and `build()`, which makes a project of one in any key, tempo and meter |
| `kits.js` | drums of the sound library as the styles use them, frozen so that a starter stays as it was measured; written by `node tools/studio_kits.mjs`, together with `needs.json` |
| `voices.js` | the other sounds of the styles; `needs.json` lists what the page has to load for them |
| `style.css` | its looks; `.narrow` is the phone layout |

## What to know before changing something

- **A place is a beat of the song.** `blockAt(p, track, beat)` finds the block that plays there and the place in its loop. A click changes the loop, so it is heard in every round of it. Where nothing plays, the first hit makes a loop for the whole free stretch of the section.
- **Steps are a view, not a format.** `cells()` puts every hit in the step it is nearest to; one that lies beside its step has a small dot and keeps its place until it is deleted. Triplets, 32nds and 6/8 are other step sizes over the same notes.
- **Kits** are kept and found by the Sound Finder (`src/sounds/bag.js`, `shelf.js`): the rack only offers them, "Keep this kit" in the menu of a drum instrument, "One of my kits" there and under Add.
- **Detail**: level, pitch and side of a hit are fields of its note (`v`, `n`, `p`), its place in time is `t` itself. A hit may come up to 0.28 of a step early and half a step late and still belongs to its step; quick hits that lead up to the next step belong to the step they began in (`cells`). Only hats, shakers, toms and the like wander from side to side in a roll: a kick or snare stays in the middle.
- **Hands** counts from the loop as it was when the sliders were opened, so pulling back takes back. How a note falls comes from its loop and its number: the same after a reload.
- The engine starts every sound with a block of 128 samples, 0 to 2.9 ms before its time. Anything finer than that is not heard.
- **Swing** is in the times of the notes, so everything that plays or exports a song needs to know nothing of it. How much there is stands in `project.swing` (0 to 1), because it has to be taken out again and because new hits need it. A full swing puts the second 16th a hair before the triplet, so that both can be told apart.
- **Volume, balance, mute, pitch (`up`) and length (`long`) of one drum row** are worked into the layers of its voice (`dressed`); `voice.raw` keeps the layers as they were, `voice.vol`, `pan`, `mute`, `up`, `long` say what was done, `dressed(voice, BARE)` takes it off. Whoever gives a drum row another voice has to carry them over with `dressed(voice, settings)`.
- **Loud, usual, soft** are 1.3, 1 and 0.55 of what is usual in the row: 1 in a song of one's own, in the finished songs what most hits of the row have.
- On a phone the chosen row stands above the list with steps large enough for a finger (`large`); the rows below only show and choose, and never change their height, so nothing moves under the finger. A finger that rests on a step changes how loud it is.
- Whoever touches the rack keeps the place they look at (`still`); it goes along with the song again when the button for that is pressed. When the song gets another shape (Build), it goes to where the same beat plays now (`stayWithBeat`).

## Songs of one's own

- Their `week` is `o` and 6 to 12 letters or digits (`isOwn` in `model.js`), their address `#song-<week>`. They have no file, so there is no original: no "Original", no "What I changed", and their project is always written, in the database under `songs/w<week>` and in the browser beside the finished songs. Finished songs are kept exactly as before.
- The copy in the browser is `{at, seen, src, project, gone?}`: `at` the last edit here, `seen` the database version it builds on. `at > seen` means that the database does not have it yet.
- Deleted means marked (`gone`: the time). The project stays; the menu offers it under "Deleted songs", on every device.
- `store.own()` lists them from both places, the newest state wins. It never writes over something in the database that this browser has not seen: that is asked when the song is opened.

## Styles

- Drum rows are written as 16 characters a bar (`|` between bars): `X` loud, `x` usual, `o` soft, `-` nothing, `r` two and `t` three quick hits; a number behind them is the level.
- Lines are `pitch,pitch:beats`; `-` is a rest, `'` soft, `!` loud, `^` and `_` the second and third voice of the sound (an 808 that slides up or down); `over('c:1 -:1', chord, chord)` plays one rhythm over several chords.
- Sounds in `voices.js` are functions of `b` (seconds -> beats), because lengths in a project are in beats and a drum must be as long at every tempo.
- One bar is 16 steps or 4 beats, whatever the meter: 3/4 leaves out the last beat, 6/8 makes two short bars of it.
- `build({style, turn})`: `turn` 0, 1, 2 choose one of the written tunes with its chords. `build({style, own})` builds a song of its own from `src/fresh/` (its README says how): that is what New song and "Another tune" use, so that no two songs are alike.
- What a loop does not play lies ready in the project as loops without a block, marked with `part` (words: what it is, then where it belongs): `verse`, `verse2`, `pre`, `pre2` (the second build ends another way), `last` (the last hook: `end` in a turn are the chords of its last two bars, which come home, while the hooks before stay open), `answer hook2`, `ornament hook2`, `build pre`, `build pre2`. All pitched parts of a verse or a build are in the same chords. The Arranger builds with them, Ghostwriter's Next offers them. In the rack such an instrument says "Waits for the song".
- Rules the tunes follow, learned from blind readers and kept by `seeds.test.mjs`: the hook's first rhythm comes back but changes in its second half, one highest note, held long; the verse stays below it and has more, shorter notes and other rhythms; the answer plays in the gaps and never above the tune; the build stops a beat and a half before the hook; the second verse has everybody, and a second half of its own with a higher, longer note; the last hook goes higher once.
- After a change to a style: levels with `node test/tools/starters.cjs [styles]`, then `node test/tools/seeds-doctor.cjs [styles]` (Mix Doctor on every loop). What it finds is repaired with `GAIN` or, in the person's mixer, with `DESK` in `styles.js`.
- Likeness: nothing here may quote or imitate a known piece, and no test can see that. Readers have found an anthem, a nursery rhyme, "Popcorn" and "Auld Lang Syne" in tunes that passed every test. New or changed tunes go to two readers each before they go out: `node test/tools/seeds-tunes.mjs FOLDER PILES SEED [styles]` writes the bare tunes and hides a known one in every pile. Ask only whether a part reminds them of a piece they know, with the steps of both side by side; keep the printed key from them. Whatever is named goes. A reader who misses the hidden tune does not count.
- Reading the notes: `node test/tools/seeds-look.mjs [style]` (faults), `node test/tools/seeds-sheets.mjs FOLDER TURN SEED [styles]` (sheets for blind readers, with excerpts of weeks 1 and 12 among them).
- `GAIN` holds what the measurement asked for: one factor for the kit, then one for each part. After a change of notes or sounds run `test/tools/starters.cjs` (level, limiter, tonal balance as in the main `CLAUDE.md`).
- A new sound in `voices.js` needs `needs.json` (the test says so when it is behind) and `python3 tools/studio_build.py`.
- All of it is original. Read a new line for likeness to songs that exist before it goes in.

## Ideas and patterns

- What a row is (kick, snare, hat ...) is read from its name (`kindOf`); anything unknown is percussion. An idea knows where the loud snares and the kicks of the other rows are and leaves them room.
- An idea fills the whole loop (`loopView`), also the bars that are not in view. It keeps what makes the style: where the loud snares are, and a kick on every beat (`habits`).
- "Let the loop vary itself" writes the rounds of a loop out as a loop of its own. Nothing is thrown at play time, so what one hears is what is saved and exported. The first round, the kick on one and the loud snares never change.
- The letters A, B, C are the loops that were made from one another (`rootOf`: copies share the beginning of their id) or share a name with the one that plays. They change only the block at the bar in view.
- `T` sets the tempo once the hand rests; `app.tap()` is the same for a button.

## Playing a beat in

- The right button on a step does one of two things, as the person chose at the first right click (`second`: remove or loud; later in the menu of a row). People come from programs where it removes.
- While the pads are open their letters win over the page's shortcuts, except when a dialog lies over the page (Live Jam's stage, too); the panel Play closes them, because it plays on the same letters.
- Two clocks: the song plays in the page's sound context, the pads in one of their own that answers in about 30 ms. A tap belongs where its *sound* falls on the song one *hears*: the page's position at the moment of the key press, plus the delay of the pads, minus `Lag`. Measured with the real sound: last click to first beat within 13 ms, tap to sound 25 to 35 ms.
- `Lag` is what the browser does not know about (Bluetooth, slow speakers). Taps that are all beside the beat only make the page offer "Timing", because a delay of more than half a step looks like another step; how long it is comes from tapping to clicks 0.6 s apart (`lagOf`).
- While the pads are open all letters belong to them, also those without a drum.
- The rounds of the loop are the steps of Undo: all taps of one round are one edit.
- "My feel" keeps half of how far a tap is ahead or behind, at most a fifth of a step, so it can never look like another step.
- Loud and soft: upper and lower part of a pad, the row of keys above and below.
- "Groove like" takes swing, timing and accents, never which steps are played. Swing belongs to the whole song. A guide song (`app.brain.guide.drums`) gives only its swing (`guideFeel`).

Tests: `groove.test.mjs`, `ideas.cjs` (in the browser), `pads.test.mjs`, `pads.cjs` (playing in, with the timing of the real sound), `hear.cjs` (styles before they are chosen), `test/tools/rack.test.mjs` (steps.js), `detail.test.mjs` and `detail.cjs` (single hits, also in the rendered sound), `rack.cjs` (the panel in the browser), `songs.cjs` (songs of one's own: begin, reload, another device, rename, copy, delete, bring back), `starters.test.mjs` (the styles note by note), `starters.cjs` (how they measure).

## The desk of a style

`desk.js` gives every beat its desk when it is built, at the first press: places, width and the shared room by role and style (`../mixer/places.js`: `spotOf`, `seat`), an echo or a low cut where the voice asks for one, overtones for the bass (`OVER` in `styles.js`). All of it are settings of the channel that one can see and change. Tune, bass, kick and snare stay in the middle.

`GAIN` levels the parts by their loud moments, not by their average, or somebody who seldom plays shouts: chords 3.7 LU under the tune, keys, answer and ornament 4.6, pad 7.5, and no peak more than 3 dB above the tune's. All 48 written beats: sides 7 to 16 % of the sound, at most 0.9 LU lost on one loudspeaker, below 120 Hz the sides at least 20 dB under the middle, the bass on a phone at most 14 LU under the rest.

A new song whose tune goes to a nearly pure instrument (kalimba, vibraphone, marimba, electric piano, pan flute) gets it brighter and a little louder (`eased` in `styles.js`); in disco and boom bap the bass of new songs steps back for the kick.

What is added later (Next, Sound Finder) takes the free side of the same desk.
