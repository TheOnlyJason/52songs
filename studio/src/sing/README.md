# Sing it

The whole screen for singing one part of the song: in the menu of every section, and under "Sing ..." in Find anything. `app.sing.open(i)` opens it for section `i`.

| file | what |
|---|---|
| `lines.js` | pure: who sings the part (`voiceOf`), its lines and notes (`linesOf`; `linesFrom` takes the lines of the part Words where it is there), the row for the voice, two parts of one performance made one (`joined`) |
| `screen.js` | the screen, one step after the other: ready, asking, wait, count, on, saving, then review or cut |
| `pitch-worker.js` | the pitch of the last moment, from the sound the recorder passes on (`Recorder.tap`), found by `../tune/voice.js` |

- Recording is `../record/recorder.js`, asked the way "Hum it" asks: it hands over the sound (`hum.done`), and `Recorder.place` puts it into the song.
- After Stop the take plays at once, at a level that is guessed or was right the last time; `app.tune.finish` then tunes it, moves it to the beat and sets its level while it plays. The instrument that sang the tune is silent in these bars.
- If the sound stops without the person having pressed Stop (screen dark, a call), what was sung is kept, and "Go on from there" records from one bar before. Both parts are joined at the quietest place they have in common, and are one recording.
- "Again" replaces the take; the one before is still in the panel Recording under "Not in this song".
- The screen is kept on from the first press until it closes (`navigator.wakeLock`, where there is one).
- The page is loaded again when claude.ai asks about the microphone for the first time: the wish is noted in `sessionStorage`, and the screen opens again.

Not there: titles and buttons on the lock screen; choosing among several takes; the tune cannot be made quieter than the band while singing.
