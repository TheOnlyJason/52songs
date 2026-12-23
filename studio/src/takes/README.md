# Take Diff

Every change a tool proposes goes through `app.takes.propose({tool, title, about, versions})`. The person hears it before and after and keeps it or takes it back.

| file | what |
|---|---|
| `index.js` | `Takes`: the open take, switching, keeping, taking back, Undo and Redo, loading |
| `bar.js` | the bar over the panels |
| `marks.js` | the marks in the timeline and the piano roll |
| `diff.js` | what differs between two versions of a song; pure, no page |
| `keep.js` | takes as data, and where they are stored |

## How a take works

- An open take holds one line of steps (`model.line`: the song, what Undo and Redo know) for the song before and one for each version. Switching swaps the lines (`model.swap`): no step for Undo, and the store saves what is on the screen. What the person edits belongs to the version shown.
- A version's line begins with one step tagged `take: id`. That is how Undo and Redo know that they take back or bring back a take. Leaving Before renews that step (`onto`), so Undo always leads to Before with what was changed there.
- Keep leaves the version last shown on the screen. Take back leaves the song before; Redo and "Bring it back" return to the version.
- A new proposal settles an open take by what is on the screen: a version is kept, Before means taken back.
- `heard(x, y)` compares what sounds, not how it is written: a block that was only cut in two is no change, and music that only moved along with its section is not marked.
- When playback goes to another place: `spotFor` finds the first changed place, or the hook when the change is all over the song. When the change can be heard where the playhead is, it goes on from there.

## Storage

The open take is in the quick store (`52songs-studio/w<week>/take/<id>`) and in the browser's database `52songs-takes`, written half a second after an edit and when the page is closed. The database holds the last 60 takes of a song. Every window writes only its own take. On loading, the newest open take that has the song on the screen as one of its versions is opened again; if the page died after the take was written and before the song was (`row.song` is the time of the song's last save), the take's version goes on the screen. Open takes that do not fit stay in the list. All of it is in this browser only: another device sees the song but not its takes.

## Tests

`test/tools/takes.test.mjs` (what is different, storage) and `test/tools/takes.cjs` (mouse, sound, reload, ways to lose work, touch).
