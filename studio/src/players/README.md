# The players

How a band plays what is written: the dial "Feel" (Machine, Tight, Live, Loose), "Keep this one exact" and "Play it like me".

| file | what |
|---|---|
| `drummers.js` | the tables: where each hit of a beat sits and how strong it is, per kind of drummer; what each player's hands do; which style has which drummer and which stop |
| `feel.js` | `player(project)` -> what happens to one note, or null at Machine. Pure, used by `compile.js` |
| `like.js` | a feel from taps; pure |
| `index.js` | the button in the header, the dialog, the entries in menus and "Find anything", the operation `feel` for Claude |

`project.feel` = `{by: 0..3, style, own?: {ms, db, at, loose}}`; missing: Machine, every event exactly as before. `track.exact: 1`: this one stays on the line. `track.hand: {of, row}`: a drum that got a channel of its own (`src/mixer/apart.js`) is still played as this row of that kit, and `pattern.usual` is the usual strength of the loop it was taken from. `track.hands: {row: {seat?, as?, name?}}`: written when a row is deleted, moved or renamed (`src/rack/steps.js`), so that it is played as before: `seat` is the number it had, `as` what a drum is whose new name no longer says it (a kick called Boom stays with the bass; it counts only while the row is called `name`). Names of percussion are taken at their word. Songs without it play as they always did.
`own` is what somebody tapped: `ms` and `db` for each 16th of the bar, `at` per drum in ms behind the kick, `loose` against the usual spread.

## What to know before changing something

- **Nothing is written into the notes.** Piano roll, rack, Take Diff (which compares without the feel), Ghostwriter and Claude see the line; `compile()` moves, weighs and colours a note when it is played or exported. "Hands" and "My feel" in the rack are the other way: they write into the notes of one loop. A note that stands more than 2 ms beside the grid was put there by somebody: it keeps its place against its neighbours and only goes along with what the whole band does.
- **It follows from the song alone**: a hash of the place in the song and the instrument. So live, file, another device and the next round are the same. A block that is moved plays a little differently at its new place, as a band would.
- **Not jitter.** Measured in 397 performances (`tools/studio_feel.py`): 0.7 of what puts a hit beside its place is shared by everything that sounds at that moment and hangs over into the next beat. `together()` is that part. Kick, crash and bass share even the rest (`LOW`), so the bass locks to the kick. The spread is about a third of the measured one: that is a performance, not a click.
- **Accents never change how loud a part is as a whole** (`middle`), and only touch hits of the usual strength: what somebody made louder or softer stays that much louder or softer.
- A chord, a roll or a flam (closer than 45 ms) moves as one; a chord written on the line is spread by up to 9 ms.
- In house, trap, drill, drum and bass, synthwave, reggaeton and amapiano the kick stands still up to Live.
- **Live** (`meet` in `player.js`): when the dial is turned, a hit may lie before the cut in one version and behind it in the other. `on` is the beat where a note is written; by it a hit is recognised, so that it comes once.
- The Sonic Pi script stands on the line and says so.

## Recorded drums

`tools/studio_drums.py` mixes 24 drums from the microphones of four CC0 collections (`src/sounds/instruments/CREDITS.txt`): three kits (pop, rock, dusty) and hand percussion, with two to four strengths and up to four takes of each. In the library they are the sounds `live-...`; nine played styles use them, house and amapiano the percussion.

- A strength is a zone with `v`, a take a second zone with the same `v` (`src/zones.js`). `turns()` in `compile.js` counts the hits of a row through the whole song, so the same take never comes twice in a row, from wherever one plays. At Machine and for an exact instrument it is always the first take.
- The feel chooses among strengths only where there are takes. The sound font's instruments have two strengths that sound like two instruments: there the written level chooses.
- Every zone is as loud as the others at the level it is made for, with the sampler's own low-pass counted in; the level comes from the note.
- Under each recorded kick lies a short sine (`WEIGHT` in `tools/studio_soundlist.py`): without it the lowest octave lacks 5 dB against the kicks they replace.
- The levels in `rack/styles.js` make each drum as loud as the one it replaced (K-weighted, within 1 dB).

`node test/tools/pairs.cjs FOLDER NAME STYLE "p => A" "p => B"` makes two versions of the same bars, equally loud, to judge by ear.

Checks: `test/tools/players.test.mjs`, `players.cjs`; `node test/tools/players-measure.mjs [stop] [styles]` prints spread, lateness, levels and copies.
