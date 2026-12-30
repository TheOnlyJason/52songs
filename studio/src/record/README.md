# Recordings

The person's own sound in the song: files that are dropped or chosen, and what comes in through the microphone.

| file | what |
|---|---|
| `files.js` | a sound file becomes a recording: read, waveform, FLAC, kept. `store(channels, rate, about)` for sound that is in memory, `take(file)` for a file |
| `flac.js`, `flac-worker.js` | FLAC without loss, pure, in a worker. Checked bit by bit against another decoder |
| `waves.js` | the waveform of a recording: 150 highest and lowest points a second, how loud, where it begins |
| `keep.js` | keeps each recording of the open song in this browser and with the page; knows how each one stands |
| `index.js` | the tool: dropping, menus, fades, a missing recording found again |
| `mic.js` | the microphone or whatever is plugged in: switched on, chosen, its level, hearing oneself, plain words when it does not work |
| `recorder.js` | records: count-in, metronome, one take or several, the timing test, where the result goes |
| `timing.js` | pure: finds marks, clicks, claps and the song itself in what was heard |
| `ear-worklet.js` | listens to the microphone and to the engine in the same clock |
| `growing.js` | the recording on the timeline while it grows |
| `panel.js`, `deck.js`, `lanes.js`, `dom.js`, `style.css` | the panel at the side: sound files, recording, takes |

## What others can use

`app.record.store(channels, rate, { name })` keeps sound (Float32Arrays) and resolves with `{src, dur, channels, name, wave, gain}`; `app.record.place([sound, ...], { t, track, trackName, role, label })` puts it on the timeline in one step that can be undone. `app.record.waveOf(src)` is the waveform (`state`: loading, ready, missing, broken). `blobs.get(src)` in `../blobs.js` gives the FLAC file, from this browser or from the page. `app.takeFiles(files, { t, track })` does the same as dropping.

## How a recording lands on its beat

The microphone and what the engine plays go into one worklet. Before the count-in the engine plays eight marks at uneven distances, about 80 dB below full level: they tell which sample is the first beat, to within the engine's step of 128 samples (3 ms). The way from the engine to the loudspeaker, through the air and the microphone back into the page is taken out: measured with eight clicks (`Recorder.measure`), or found in the recording itself when the song can be heard in it (`leak`), or as the browser states it. It is remembered for each input; when the browser reports a clearly different way to the loudspeaker (15 ms or more: other headphones), the difference is added.

Firefox cannot bring a microphone of another rate into the engine's clock: there are two worklets then, and their clocks are compared. In that case the song is not looked for in the recording.

A repeated part is recorded as one long sound; `tk.at` says where each round begins. `M.takeFor(p, id, a, b, k)` lets take k play between two beats, `M.takesOf(p, id)` lists the pieces. Recording onto a row that is there silences what lies there meanwhile and replaces it.

The page has to declare `microphone`. The first time, claude.ai asks and loads the page again; the panel opens by itself then. A microphone that is not used for ten minutes is switched off.

## How it is stored

- In the project: a track of kind `audio`, a sample with `src: 'own:<id>'`, a loop with one note as long as the sound, and blocks. A block has `off` and `len` (trimmed), `fi` and `fo` (fades in beats; `fa` and `fz`: how much of them lies before and behind the block, after a cut inside a fade; `fadeAt()` in `model.js` gives the level) and `tk: { k, at }` (several takes in one long sound: `at` are their beginnings in beats, `k` the chosen one; `off` counts from the start of the sound).
- `<id>` comes from the file's bytes, so the same sound has the same name everywhere.
- A program has no browser: every message goes through `placed()` of `../ui.js`, which says "on this Mac" there. "Only" here means that the page gave no room for files (`assets`); it is asked again every minute, five times.
- In this browser: IndexedDB. With the page: files of the page (`assets`), at most 9 MB of sound each, found by the document `recordings/<id>` of its database. The page has to declare `assets`.
- Lossy files are kept with 16 bit, WAV and FLAC with what they have, up to 24. At most 20 minutes each. All recordings of a song together: about half an hour in stereo, an hour in mono.
- A recording keeps its length in seconds when the tempo changes; its place counts in bars.
- Fades are straight lines and part of the voice's envelope, so they are the same live and in every file. A cut alone is not heard, inside a fade either. (An envelope has three points: a block entered inside its fade in and left inside its fade out, with a level stretch between, is not exact.)
- The song plays at once without a recording that still has to come from the page; `Player.renew()` brings it in. A damaged or missing one is left out, never the song.

## Tests

`record.test.mjs` (blocks, cuts, fades, takes, tempo, FLAC, headers), `record.cjs` (the real page with a mouse; what is heard, live and in a file; kept, missing, found), `record-phone.cjs` (finger, keys, files, full page), `record-keep.cjs` (deleted, lost, no room, no answer, damaged), `record-timing.test.mjs` (marks, clicks, claps, the song in the microphone), `record-mic.cjs` (what is recorded lies on its beat; takes; a finger; not allowed, unplugged, silent; one part of it by name: `timing`, `takes`, `real`). A real microphone and a real room could not be tried. M4A could not be tried: the test browser cannot read it, Safari and Chrome can.

## Playing in (`hands.js`, `piano.js`, `metro.js`)

The panel "Play": two octaves (or the pads of a drum kit) to touch, the letters of the computer, MIDI keyboards where the browser and the page's frame allow them. `app.record.hands` is an instance of `Hands`.

- `player.quick()` makes a sound context with `latencyHint: 'interactive'` in place of the usual one, once, at the first key; it stays until the page is loaded again. `player.press(clip, note, track)` starts a note at once and holds it, `player.let(h)` ends it with its own release (32 beats at most).
- Every start of the song takes the instruments of before away; `Hands` presses a held key again on the player's 'fresh'.
- Measured in headless Chromium, from the key to the engine's output: a drum 23 ms, pitched synths 36 to 40 ms (their own onset included). The loudspeaker comes on top (`outputLatency`, 32 ms there). Not measured on a real computer or phone.
- A played note is placed where the song was *heard* when the key went down (`when()`, from the event's own time stamp), so neither the sound's way nor a busy page moves it. The test finds them less than 1 ms beside their place.
- While recording, a finished note goes into the loop once its place has gone by, or it would sound twice in that round. All notes of one recording are one step of undo.
- `pulled()` is the grid with its strength; `regrid()` moves the notes played last again, always from where they were played.
- Everything played in the last two minutes is remembered. `idea` is the last stretch without four seconds of silence; when the part repeats, the last whole round of it counts. `keepIdea()` puts it into the open loop when that plays alone, else into a new loop.
- In a frame without permission for MIDI (claude.ai) the panel says so.

- Notes of one recording are compared as they were played, not as they lie on the grid: fast repeats stay apart however coarse the grid (`settle()`). When their loop goes while recording, they stay free for `keepIdea()`.

Tests: `record-keys.test.mjs`, `record-keys.cjs [panel|loop|odd]`.

## Which take plays (`judge.js`)

The last whole take plays, unless another whole one is clearly more in tune (by 8 cents or more): `judge()` finds the sung notes of every take, each in a worker of its own, and measures how far they lie beside the notes of the key, against the band's tuning. Nobody waits longer than four seconds for that; speech, chords and drums are no tune, and then the last whole take plays as before. A wrong note that belongs to the key is in tune by itself; with three whole takes or more `strays()` compares them with each other, and one that sings something else than the rest, in the time in which both sing, does not play by itself (three different ones are three ideas, two could each be right). The cents are kept with the sound in this browser (`tunes`, `odd`), and takes that are clearly worse are marked "off". A last round of more than a bar, stopped early, is a take, too, but never the one that plays by itself.

Tests: `record-judge.test.mjs`, `record-best.cjs`.

Where a recording already stands, the panel offers "Replace" (that row is then the goal, and quiet meanwhile); after a recording it offers to put it into every section of the same kind (`app.arranger.inEvery`).

## Taken to another device (`carry.js`)

The project file names sounds, it does not hold them. When an instrument or a block of a song uses recordings or sounds of the person's own, played yet or not, "Project file only" therefore saves a zip: the project file, `recordings/` (with the first recording behind each tuned one) and `sounds/`. "Open a project file" takes that zip, the large export zip, one that another program packed again, or the unpacked files chosen together (Safari unpacks downloads by itself). A sound is recognised by its bytes, never by its file name; what the song does not name is left aside. `keep.lacking()` says which sounds a song plays that are not here, recordings and sounds of instruments alike: for the message when it is opened, the question before an MP3, and the list in the panel.

"Not in this song" leaves out every sound that the song or the person's version of it uses, and the sounds that the Sound Finder looks after (`sound` and `f` in what is kept about them; sounds that were sent to the page before that note existed are still listed on other devices).

Test: `record-seams.cjs`.

## Hum first (`sketch.js`, `free.js`, `seed.js`, `into.js`)

The door for a tune in somebody's head: the round button on the start page, "Hum a new song" in Find. One tap listens, without song, tempo, count-in or engine (only the microphone's own context); the second writes it down. `app.record.sketch.open({listen, here})`.

- `free.js` (pure): `sketch(heard, {faster, shift})` turns what `split/listen.js` heard into notes in their own tempo. The beat comes from `weigh()` of Live Jam with two hints of its own: a first note and long notes mostly lie on a beat. The key only names the tune; no note is moved into it. Measured on 4 x 48 made-up tunes in random keys: tempo right, half or double in 47 or 48, the beat in 40 to 43, 94.5 to 96 % of the notes. Hence the buttons "Half the tempo", "Twice the tempo" and "Move the beat".
- `seed.js` (pure): `compose()` makes a song of it, with the sound beside the notes, muted and lined up (`aside: true`: files leave it out and do not ask); `filled()` adds drums, chords and bass for "Make it a song". `sketch: true` in a project puts it first in the menu of songs until then.
- `theirs.js`: once the hook is the person's own tune, Next asks "The verse has a tune by the studio. Hum your own?", then for the next kind of part. One hum goes into all parts of the kind that still have such a tune. Who wrote a tune is known from `../maker.js`. Not for intro and outro, not where somebody sings already.
- `mine.js`: a song that is built has only the notes, and a muted row without a block would be left of the humming: `arrange/build.js` drops it. `brain.hum` keeps where the sound lies on the tune. Next then offers "Hear your own humming in Chorus 1?" as long as the tune of the hook is the hummed one and its tempo at most half as fast again; the sound is fitted by `loops.made` (tempo and key), and follows the song like any loop. Two versions to compare: beside the tune, or in its place. A link does not carry `brain.hum`.
- One hum for several parts (`theirs.js`): how high the tune lies is found once, at the first part (`by`), and holds for the others, whatever chords and tune they have. Chords that do not fit there are the price of a verse that is the same verse both times.
- `into.js` (pure): `versions()` for "Hum a new tune here" (sections and blocks): in the key of the song, moved as a whole; as hummed, with chords and bass moved instead; both. They open as a change of Take Diff. A beat goes to the drums, a tune to the melody, whatever is chosen. Every other voice that sings there falls silent, so that two tunes never play at once; muted tracks and sound effects are not used. In 6/8 a note may lie on thirds of a beat. A tune shorter than the place is repeated to its end, a longer one is cut, and the note of the version says so.
- "I wear headphones: play the chords" (only for a place of a song that has some; remembered with that of `hum.js`): the recorder plays the place once after a count-in, `chordsOnly()`, a little softer, and the notes stay where they were sung in the bars (`along()`), a rest at the beginning too. Without headphones nothing plays, and the tune begins on the first bar.
- Each hum is a `job` of its own in `sketch.js`: closing the sheet while it listens or writes does not lose it, and a second one cannot get what the first heard. When no tune is found, "Keep the sound" makes a song of the recording alone. The draft on disk goes only when the song is stored. After three minutes it stops by itself.
- The same way takes a voice memo and two thumbs. What is hummed is on disk every few seconds (`draft.js`, `about.sketch`). When the permission loads the page again, a note in this browser (`52songs-studio/hum`) opens the sheet again. Without a connection the workers cannot be loaded, so the page does their work itself.

Tests: `record-sketch.test.mjs`, `record-sketch.cjs`, `record-verse.cjs`. Nobody has tried it with a real voice.

## Hum it (`hum.js`)

In an empty song the tune decides the key (`keyFor()`, with `keyIsOpen` and `keyOfTune` of the Brain), before its notes are held to one; when it fits several, no note is moved. `lateness()` takes out what all notes are early or late together, first against whole and half beats.

What the computer lost is silence in the sound (`holes`, from `cut()` and the sketch). `mend()` joins a note that it cut in two, and drops a hit found where a drum sound was still ringing. A drum sound that began inside the hole can be missing. When `record-hum.cjs` goes red it prints the holes of each take.

`hum.tune()` is the way there from anywhere (start page, Find, a new empty song, beside "Beatbox it"): it takes the open instrument, else a lead, keys or pad of the song, else adds a piano. When what was hummed makes a song longer that goes round as a whole, the repeat grows with it (`Hands.restore`). Test: `record-find.cjs`.

"Hum it" (for drums "Beatbox it") in the panel "Play" listens to one round of the open loop, or of a new one at the playhead, and puts what it heard into it. `app.record.hum.go()` starts and stops it. `cancel()` ends it at once in every phase, also while a question about the microphone is open; `main.js` calls it before another song opens, so that the repeat and a new, still empty loop are put right in the song they belong to.

- The recorder runs with `hum: {beats, count, click, alone, done, none}`: the same count-in, delay and safety copy as any recording, but it ends after `beats`, and the sound goes to `done` and not onto the timeline.
- Without "I wear headphones" the song is silent after the count-in: a loudspeaker in the microphone would be heard as notes.
- `toNotes()` (`src/split`) hears the notes and hits; `placed()` takes out what all of them are late together, pulls pitches into the song's key, moves a tune by whole octaves to where the instrument plays, and finds the rows of a drum kit by name. The grid and its strength are the ones of the panel (`Hands.lay`), so both can be changed afterwards.
- The notes and the new loop they went into are one step of undo (the same for playing in). A tune is heard once: its last note, pulled past the end, stays at the end (`once`).
- Nothing heard: it says so and offers to keep the sound as a recording.
- Tested with made-up voices only. Real humming and beatboxing in a real room were not.

Tests: `record-hum.test.mjs`, `record-hum.cjs`.

## What keeps a recording safe

- `draft.js` writes what comes in to a database of its own every three seconds. After a crash or a closed page the next visit offers it (message and panel). A draft younger than 15 seconds belongs to another window.
- The recording ends, and what was sung is kept, when the playhead is moved (`player` tells `jump`), another part repeats, the tempo or the song changes, or the microphone goes.
- The first beat is found with the marks. Without them (a page that stood still at the start) the computer's clock places it, 2 ms beside it in the test, and the message says so.
- A recording that did not reach the page is sent again by itself once a minute, five times, and with "Try again" in the panel. That includes the first sound of a loop that was fitted or a voice that was tuned: without it another device could not fit or tune it anew.
- If storing or placing fails, the sound stays in memory and as a draft, and "Try again" is offered. "Throw away" can be taken back until the next recording.
- `about.spot` of a stored sound says where it belongs (song, beat, tempo, count-in, takes), so that "Add" in "Not in this song" puts it there, also on another device.
- One connection to the microphone (`line()`) serves the timing test and all takes: every new one is buffered a few ms differently.
- After the first minute only the microphone is kept, not what the engine plays. Twenty minutes in stereo still need several hundred MB at the end (calculated, not tried).

### A machine that stands still for a moment

The browser keeps a small store between the microphone and the page's sound (`ear-worklet.js`). When the page or the machine stands still for some tenths of a second, the store runs over or runs dry, and from then on everything lies beside its beat: 20 to 110 ms, early or late, in 9 of 9 takes with a stop of 0.2 to 0.8 s. The worklet's count of samples and its clock look right all the while. The offset stays as long as the microphone is on, so the takes after it are off as well.

- **Chrome and Edge** (`tape.js`): the track is read a second time, past that store (`MediaStreamTrackProcessor`), with the time of every piece. Both are compared all along. Where the worklet's sound differs, the track's is taken from there to the end, so that nothing is missing. `way` is the time through the store; when it is another one than at the timing test, `delay` goes along.
- What the device itself lost has a gap in the track's times. It becomes silence with short fades, and the message names the bar, with "Sing that bar again".
- **Firefox and Safari** do not give the track. Firefox was measured: 25 to 80 ms beside the beat after a stop, and nothing tells by how much. So nothing is moved. The message says from which bar on it can lie beside the beat, with "Again from bar N" (`stood`). `straighten` puts right what the sound card's own count lost.
- Sing it plays the take right after Stop from what the page heard itself. After a stop it waits for the recording instead.
- Keys are not concerned: they go by the computer's clock.

A frozen computer and a loudspeaker that is being changed look the same to the sound clock: it falls behind. `Recorder.froze` tells them apart by the page's own beat, which misses as much time only when everything stood still. Then the band goes on where it would be by now (`Player.onward`) and the take goes on to its end. When the loudspeaker alone stops for more than 0.08 s, or is still silent a second after the page came back, the recording ends there (`broken`).

A freeze of two and a half seconds makes the browser throw sound away before anybody can read it. The hole is found and filled; the test found the rest up to 30 ms beside, with a made-up microphone that pauses itself then.

`Engine.steady()` before the marks costs 0.3 s when the sound was at rest and nothing right after another take, because it runs beside the other preparations.

Tests: `record-tape` (made-up sound) and `record-drops` (stops the browser on purpose; `RAW=1` shows it without the track). Not tried: a real sound card, a phone, Safari.
