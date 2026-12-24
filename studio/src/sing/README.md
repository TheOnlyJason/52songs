# Sing it

The whole screen for singing one part of the song: in the menu of every section, and under "Sing ..." in Find anything. `app.sing.open(i)` opens it for section `i`.

| file | what |
|---|---|
| `lines.js` | pure: who sings the part (`voiceOf`), its lines and notes (`linesOf`; `linesFrom` takes the lines of the part Words where it is there), the row for the voice, two parts of one performance made one (`joined`) |
| `screen.js` | the screen, one step after the other: ready, asking, wait, count, on, saving, then review or cut |
| `echo.js` | the voice right after Stop, before the engine has it |
| `lock.js` | title and buttons on the lock screen, for the whole page |
| `pitch-worker.js` | the pitch of the last moment, from the sound the recorder passes on (`Recorder.tap`), found by `../tune/voice.js` |

- Recording is `../record/recorder.js`, asked the way "Hum it" asks: it hands over the sound (`hum.done`), and `Recorder.place` puts it into the song.
- After Stop the band begins again and the page itself plays the voice beside the engine, straight from what the microphone gave (`echo.js`); as soon as the engine has the recording it takes over, in the same place. Measured in the sound (`test/tools/sing-stop.cjs`): the voice is heard 0.2 s after Stop (0.4 s with the processor slowed four times), the engine takes over after 1.2 to 2.4 s, 1 to 4 ms beside it and about 1.4 dB softer. A second part after a break has to be joined first and comes later.
- The take begins at a level that is guessed or was right the last time; `app.tune.finish` then tunes it, moves it to the beat and sets its level while it plays. The instrument that sang the tune is silent in these bars.
- If the sound stops without the person having pressed Stop (screen dark, a call), what was sung is kept, and "Go on from there" records from one bar before. Both parts are joined at the quietest place they have in common, and are one recording.
- "Again" replaces the take; the one before is still in the panel Recording under "Not in this song".
- The screen is kept on from the first press until it closes (`navigator.wakeLock`, where there is one).
- The page is loaded again when claude.ai asks about the microphone for the first time: the wish is noted in `sessionStorage`, and the screen opens again.

- The guide tune is on, soft (the usual one) or off while one sings: `hum.heard` changes what is played, never the song.
- `lock.js`: phones show the title and buttons only for a page that plays a file, so on touch devices a file of silence runs along while the song plays, not while something is recorded. Tried only with a stand-in for the phone's buttons.

Not there: choosing among several takes.
