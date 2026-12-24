# The players

How a band plays what is written: the dial "Feel" (Machine, Tight, Live, Loose), "Keep this one exact" and "Play it like me".

| file | what |
|---|---|
| `drummers.js` | the tables: where each hit of a beat sits and how strong it is, per kind of drummer; what each player's hands do; which style has which drummer and which stop |
| `feel.js` | `player(project)` -> what happens to one note, or null at Machine. Pure, used by `compile.js` |
| `like.js` | a feel from taps; pure |
| `index.js` | the button in the header, the dialog, the entries in menus and "Find anything", the operation `feel` for Claude |

`project.feel` = `{by: 0..3, style, own?: {ms, db, at, loose}}`; missing: Machine, every event exactly as before. `track.exact: 1`: this one stays on the line.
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

Checks: `test/tools/players.test.mjs`, `players.cjs`; `node test/tools/players-measure.mjs [stop] [styles]` prints spread, lateness, levels and copies.
