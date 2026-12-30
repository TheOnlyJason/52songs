# Sing it

The whole screen for singing one part of the song. "Sing" stands beside Play; the panel Recording, Claude ("record"), the menu of every section and Find anything lead to the same screen.

- `app.sing.enter(i)`: for whoever offers singing. Section `i`, or without a number the one that is meant (`enter.js`): what plays, else the playhead if it is in sight, else what is in sight. At the very beginning of a song nobody has chosen anything, and in an intro, an outro or a part of under four bars the playhead only happens to be: then the first hook that has something, else a verse. In the screen the name of the part is a button with the list of all parts; it waits while something is recorded, and is a plain name where another tool opened a stretch of its own. Where neither words nor a tune are, it opens "Hum it" for these bars instead, and in an empty song for a new one.
- `app.sing.open(i)`: the screen for section `i`, whatever is there.
- After a take: `job` is the recording with what the person wants of it (`way`), and `settle()` does it, also when the screen was closed before (cut off, or left right after Stop: then it closes as soon as the take is in the song). "In tune" is said only when `answer()` of the tuning says so, or when nothing had to be moved.
- The last beat of a take may ring into the next part (`TAIL`), unless something is sung there: a take that goes on past the part, or began before it, is needed there.
- A stumble in the count-in: the recorder counts again (`recounts`), and the screen counts with it. Stop, Esc and the cross work in between.
- A guitar or keys are recorded in the panel Recording.

| file | what |
|---|---|
| `lines.js` | pure: who sings the part (`voiceOf`), its lines and notes (`linesOf`; `linesFrom` takes the lines of the part Words where it is there), the row for the voice, two parts of one performance made one (`joined`) |
| `enter.js` | which section is meant, and whether there is something to sing |
| `screen.js` | the screen, one step after the other: ready, asking, wait, count, on, saving, then review or cut |
| `echo.js` | the voice right after Stop, before the engine has it |
| `lock.js` | title and buttons on the lock screen, for the whole page |
| `pitch-worker.js` | the pitch of the last moment, from the sound the recorder passes on (`Recorder.tap`), found by `../tune/voice.js` |

- Recording is `../record/recorder.js`, asked the way "Hum it" asks: it hands over the sound (`hum.done`), and `Recorder.place` puts it into the song.
- After Stop the band begins again and the page itself plays the voice beside the engine, straight from what the microphone gave (`echo.js`); as soon as the engine has the recording it takes over, in the same place. Measured in the sound (`test/tools/sing-stop.cjs`): the voice is heard 0.2 s after Stop (0.4 s with the processor slowed four times), the engine takes over after 1.2 to 2.4 s, 1 to 4 ms beside it and about 1.4 dB softer. A second part after a break has to be joined first and comes later.
- The take begins at a level that is guessed or was right the last time; `app.tune.finish` then sets its level while it plays. Pitch and time change only for somebody who wants it: "As I sang it" and "In tune" are two equal buttons, the first take is as sung, and the last answer holds for the next take (`settings.voice`). Pressed while the last answer is still being made, only the wish changes. The instrument that sang the tune is silent in these bars.
- If the sound stops without the person having pressed Stop (screen dark, a call), what was sung is kept, and "Go on from there" records from one bar before. Both parts are joined at the quietest place they have in common, and are one recording.
- "Again" replaces the take; the one before is still in the panel Recording under "Not in this song".
- The screen is kept on from the first press until it closes (`navigator.wakeLock`); where that is missing or refused, a line says that it may go dark.
- The page is loaded again when claude.ai asks about the microphone for the first time: the wish is noted in `sessionStorage`, and the screen opens again.

- The guide tune is on, soft (the usual one) or off while one sings: `hum.heard` changes what is played, never the song.
- `lock.js`: phones show the title and buttons only for a page that plays a file, so on touch devices a file of silence runs along while the song plays, not while something is recorded. Tried only with a stand-in for the phone's buttons.

## Make it a record

One press in the menu of a sung block, in the panel Voice and after "Sing it" (`app.record.made.run(clip)`). It takes the recording that is selected, wherever the song plays it (without one every voice in the song), and brings one change (`app.takes.propose`), so Before, Keep and Undo are those of Take Diff.

| file | what |
|---|---|
| `made.js` | pure: which recordings and hooks, second voices, harmonies on the chords, line ends, the rows and their settings |
| `polish.js` | the press: everything is sung first, then shown; the switches (`state`, `turn`, `card`) |

- **The voice**: pitch and time stay as the person chose them, as sung or in tune; the switches "In tune" and "In time" change them. `hush` (`../tune`) makes the pauses quiet; `clean` in `of` says that the pauses are quiet. The recording stays.
- **Loud and close**: equalizer, compressor and a little of the common room on the channel. In a song whose band stands in a shared room (`mix.room`) the share is the one its style gives a voice (`wetness` in `../mixer/places.js`), less than the chords get; doubles, harmonies and echo go with it. Without one it is a tenth, and what the person has set stays. Then the level: 4 dB in front of the band in the first hook, measured; the other parts by their own measurement, 4 to 5 dB to either side at most.
- **Doubles** (rows `voice-left`, `voice-right`) in the hooks: from other takes that sing the same (rounds of the same recording, or what "Again" replaced), else the voice sung again a little beside itself.
- **Harmonies** (`voice-high`, `voice-low`) in the last hook that was sung, on the chords the Brain hears. **Echo** (`voice-echo`): the last word of a line, where a pause follows.
- **One voice** (`one.js`): the recording and the rows made of it are a group of the Mixer, `your-voice`, "Your voice". While it is closed (`state.voices`), the song shows one row and the Mixer one channel. With two rows of recordings, with a voice in a group of the person's own, or in a song from before, everything is shown.
- **One rule**: the blocks of the made rows are never something of their own. `derived(project)` works them out from the blocks of the voice after every change, by whatever way it came: `Model` asks it in `edit`, `swap` and `replace` (`rule`). The sound says what it goes with (`of.as`: which recording, which tuning, which seconds of it). So cuts, holes, copies, fades, levels, pitch, mute, another take and other rows need no code of their own, and a change to a made block changes nothing. Volume, balance and effects of the made rows are the person's.
- **Tuned again** (or timed, stretched, transposed): what was made of the old tuning is silent at once, and `Made.renew` sings it again in the background, without a step to undo. Where that fails it stays silent, and the panel says so.
- "Doubled", "Harmonies" and "Echo" are switched in the sound (`as.off`), Mute of the row silences the voice as a whole.
- `test/tools/voice-one.test.mjs` does hundreds of changes by chance and compares beat by beat; `test/tools/voice-ghost.cjs` goes every way there is in the page and listens.
- **Other recordings** keep their notes, their level and what was made for them; in a song from before, all are made anew. On a row that several share, only the tone is common, and the change says so: there the level goes to the block instead of the row.
- All of these are recordings made from the first one (`of`), so they are sung again on another device. The rows are found by their id; pressing again replaces them.

Measured on the artificial singer over week 1 (`test/tools/sing-record.cjs`), three parts of 11 s, each also switched to "In tune" and "In time": beside the pitch 21 hundredths before and 4 after; beside the beat 55 and 10 ms; pauses 26 and 36 dB under the voice; loud and soft words 13 and 5 dB apart; in front of the band -2.5 and 2.8 dB in the last chorus; doubles 8 dB softer than the voice, on one loudspeaker nothing is lost; all long harmony notes on the chord. With two real voices: `../tune/README.md`, "With real voices". Not measured: how it sounds to anybody.

Not there: choosing among several takes.
