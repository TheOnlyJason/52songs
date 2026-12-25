# Sound Finder

Finds a sound for a wish ("a darker 808 that fits this kick"), lets the person hear it in the song and puts it there.

| file | what |
|---|---|
| `library.json` | the sounds, written by `tools/studio_sounds.py`; never by hand |
| `library.js` | loads it; `put()`: a sound into a song. Notes, accents, sides, slides and octave of the part stay (pure) |
| `measure.js` | a sound in numbers: `features(left, right, rate, {held, note})` (pure) |
| `now.js` | what an instrument or drum row sounds like now: `now()`, and `listen()`, which plays it unheard and measures it (not in Firefox: there it stays a guess, the middle of its kind) |
| `find.js` | the search: `read()` the words, `seat()` the place it goes to, `find()` (pure, at once) |
| `try.js` | the song with a sound tried out, with a few bars of its own when it is a new instrument (pure) |
| `shape.js` | the four knobs: brighter, dirtier and wider are one effect (`studio_shape`) in the mixer's slots, longer changes the times in the voices and is noted as `track.long`. Another sound starts without them (pure) |
| `plain.js` | stand-ins for the studio's own synths in the exported Sonic Pi script (pure) |
| `mine.js` | the person's own files: what kind of sound it is, tempo and hits of a loop, a sound made of it, a loop cut into its hits (pure) |
| `own.js` | reads, measures and keeps them, brings them back when the page opens |
| `instruments/` | recorded instruments and kits, one MP3 each; written by `tools/studio_instruments.py`, licence in `CREDITS.txt` |
| `bag.js` | an instrument by itself, to be used in another song: `pieceOf`, `bring` (a new one), `wear` and `wearKit` (under the notes that are there), `settings`, `parcel` and `unpackIn` (copied blocks), `likeSong` (pure) |
| `shelf.js` | the instruments of the person's other songs, and the favourites |
| `folder/` | the person's sample folder: `source.js` ways to a folder, `words.js` what paths say, `pcm.js` WAV as numbers, `worker.js` measures, `memory.js` what is known on the next visit, `loops.js` a loop as the song would have it, `folder.js` the whole |
| `measure-worker.js` | measures the song's own instruments beside the page |
| `says.js` | words people use that the library does not ("3am", "heavenly", "massive") and what they mean there |
| `carry.js`, `hand.js` | a sound pulled out of the list: over the timeline (`dropOver`), and what is being pulled at the moment |
| `names.js` | an instrument that gets another sound is no longer called after the old one, nor are its blocks. Names that say its place in the band (Bass, Melody) stay, and so does every name the studio does not give itself |
| `kits.js` | whole drum kits: the drums of the styles, each made when it is first heard |
| `panel.js` | the panel |

| test in `studio/test/tools/` | |
|---|---|
| `sounds.test.mjs`, `sounds-own.test.mjs`, `sounds-real.test.mjs`, `sounds-shape.test.mjs` | without a page (`node --test`): library and search, own samples, recorded instruments, knobs and new instruments |
| `sounds.cjs [sound\|panel]` | in the browser: pitch, level, clicks, endings; the panel with mouse, keyboard and finger |
| `sounds-own.cjs [real\|own\|knobs\|arrives\|guests\|loops]` | in the browser: recorded instruments and own files, what the knobs change, how loud a new instrument is and how soon it is heard |
| `sounds-songs.test.mjs`, `sounds-songs.cjs` | from song to song: every instrument into every other song; search, favourites, copy and paste, a song like another one, a second device |
| `sounds-folder.test.mjs`, `sounds-folder.cjs [files] [slower]` | the sample folder; `2000 4`: two thousand files on a processor slowed four times |
| `sounds-page.js` | plays and measures sounds with the page's own engine; `tools/studio_measure.cjs` uses it, too |

## The library

`tools/studio_soundlist.py` is the table (kind, name, words, layers); `tools/studio_sounds.py` plays every sound with the page's own engine, measures it over
its range, makes all of a kind equally loud and writes `library.json`. What it prints with a colon after the name needs a look: out of tune, uneven, does not end.

```bash
python3 tools/studio_defs.py                 # after a change to a synth in data/defs/
python3 tools/studio_sounds.py --needs       # the table without numbers, so that the build brings the synths and samples along
python3 tools/studio_build.py
python3 tools/studio_sounds.py [--list|ids]  # measures what changed (30 s for everything)
```

In the table a layer is a synth or `*sample`, how it follows the length of the note (`s` held as long as the note, `r` dies away in proportion to it, `x` always the same), its level and arguments
(`dn` semitones, `dt` beats later). Levels are only the balance of the layers. `.cache/sounds.json` remembers what is measured already.

A sound: `{id, name, kind, tags, voice, f, range?}`. Times are written at 120 beats a minute; `voiceAt(sound, bpm)` keeps the seconds at another tempo, so never copy `sound.voice` into a song.
`f`, made by `features()`: `db` loudness of its loudest moment, `peak`, `hz` pitch (0 for noise) and `clear` how sure that is (0..1), `bright` the middle of what an ear hears in Hz, `top` up to where it reaches,
`low` share of the energy under 150 Hz, `attack` ms, `decay` s until 20 dB down, `len` s until 40 dB down, `tail` s after the note was let go, `punch` dB by which the first 40 ms stand out, `noise` (0..1), `width` (0..1),
`bands` dB per third octave from 31.5 Hz with the strongest at 0, `hit` the same for the first 90 ms of a low sound.

## Recorded instruments

`tools/studio_instruments.py FONT.sf3 [names]` cuts them out of the sound font MuseScore General 0.2.1 (package `musescore-general-soundfont`): it picks notes, trims, finds or
mends the loop, measures pitch and level, and writes one MP3 with all notes behind each other and `studio/data/instruments.json` (the zones). A click 0.05 s after the start tells
the page how much silence its MP3 decoder adds. The file is fetched at the first use of the sound and cut into one buffer per zone.
A zone: `lo hi root start end` (seconds in the file) and, where needed, `loop [from, to]`, `gain`, `v [from, to]` (which accents), `tone` (Hz), `fade` (dB a second), `low` (dB at which that ends),
`wait` (seconds before it), `key` (a drum: its number).
The font has one recording per pitch: soft notes are the same recording, duller (`soft`). A real second recording for strong notes would need another source.
Budget: 60 MB and 200 files for all sounds; now 39 MB, 164 files. Drums with several strengths and takes come from `tools/studio_drums.py` (`src/players/README.md`). After a change listen for it with the tests: pitch and level of the whole range, clicks in the loops, silence after the end.

## The person's own sounds

A file is read by the browser, cut at its silence, measured like the library and kept with `app.blobs`; its kind is the one of the most similar library sounds. It is in the song as
`own:<id>`; once it plays there, `record/keep.js` keeps it with the page like a recording, so that the song plays on another device, too (the list "My own sounds" stays on this one).
The export of all files has it under `sounds/`. Added again, such a file keeps its bytes and so its name when the open song is made with it (`addFiles`, `lacking`).
Its player counts in seconds: `compile.js` holds it for as long as the note is. Removing it from the list leaves its bytes when a song ever used it: other songs, older versions and Undo may need them.
A loop's voice has `loop: 1`: `setSong` changes its speed along with the tempo.

## Recorded instruments

`tools/studio_instruments.py` cuts them out of the sound font. A loop keeps the end that the font gives it; where the seam shows, one wave runs into the other. Moving the end to where the waves agree best was tried on all 598 loops (25 December) and gains nothing: 31 seams above 3 instead of 29 (`seam()`; 1 is as smooth as the rest of the sound), and 40 files would change. The deepest dip at a seam (horns, 7.6 dB) is the slow beating of the players themselves, not the loop.

## Long wishes

A wish of many words seldom fits one sound altogether. Sounds that miss something come behind those that do not (`near` in `find()`), unless a wish compares ("darker than this") or rules something out ("no reverb").
Words of `says.js` help a sound and rule none out; refused ("not sad", "without anything epic", "nothing spooky") they push it back. A word that is also said in passing does not belong there: "section", "bar", "club", "a little". What is listed after a colon is what is wanted: "a lead for a counter melody: strings or flute".
`test/tools/sounds-wishes.json` has 40 wishes with what should come first, written down before they were tried: 20 the search was improved with (`tuned`), 20 it was only checked with (`held`).
First sound right: 16 of 20 before, 19 after (`tuned`); 15 before, 19 after (`held`). Among the first three: 34 and 36 of 60 before, 49 and 49 after. What is right is one judgement by names and descriptions; nobody listened.
`refused`, `commas` and `asides` come from a review by somebody who had not written the search, which went wrong in all three on its first day: "strings, not sad" gave the sad ones, "dark, gritty 808" gave Claude a kick, "a little longer" gave short sounds.

A search runs on the page itself while the song plays. `searching()` is the same search as `find()` in small steps; with 300 files and more in the sample folder the panel runs it in pieces of 8 ms (`src/breath.js`) and drops it when somebody types on. What a sound is called and where it stands among its kind is kept (`kept`, `places`), and a wish's words are compared with each word of the library once (`holder`).

Whoever changes the search with the `held` ones in view should write new ones.

## Files and sounds let go over the song

`src/rack/landing.js` (rows of the Channel Rack), `src/playlist.js` with `carry.js` (timeline), `panel.js` (the list itself). The same for files of the computer and for sounds pulled out of the list; the tip says beforehand what will happen.

- On a row: its new sound. All hits stay, and so do its volume, balance, pitch and length. More files at once become rows under it.
- Between two rows: a new row just there. Under all rows: a new row of the drums, or an instrument for a sound with a pitch; a loop goes into the song and fits itself.
- On the timeline: a sample becomes a block, an instrument of the library the new sound of what lies there. A kick, or anything else shorter than 1.5 s or with a single hit, never gives the song tempo or key (`Loops.drop`).
- "My samples" (`mine` in `find()`): own sounds and folder together.
- Names come from a Mac with the dots of ü as a letter of their own: they are put together (`normalize('NFC')`) when a file is read.

## Whole kits

"Real drums", "a drummer in a room", "lofi drums", "808 kit": a kit is found, heard, used and undone as one sound (`whole`, `id: kit-<style>`). It is a piece like an instrument from one's songs, so `wearKit()` puts it under the beat that is there: each hit goes to the drum of its kind. What it is said to contain (`about`) is written down in `kits.js`, because reading it would make the kit; the test compares both.
There is no recorded kit with brushes: "brushes" gives single drums.

## The sample folder

`app.sounds.folders`. A source is `{name, list(), handle?}`; `list()` is an async generator of `{path, size, time, open()}`, `open()` resolves with a File or Blob. `folders.way({choose})` adds another way to a folder
(`choose()`: a source, `null` when the person changed their mind, `undefined` when it is not possible here), `folders.take(source)` reads one.
- Names first: a search works while the list still comes. The kind is told by the name, else by the nearest folder that says one. Then up to three workers read and measure, one while the song plays; what is in sight goes first.
- WAV is read by the worker itself; other files are decoded by the page.
- Remembered in the browser (`52songs-samples`, IndexedDB): path, size, date and measurements, never a file. A page inside another one is not allowed to open a folder again by itself, so the person chooses it once a visit; only what is new or changed is read.
- A file is lent to the engine for hearing (`blobs.lend`: in memory, 24 at a time). `own()` makes it one of the person's own sounds when it is used, and only then it goes with the song and to the page.
- Its id is made from its path by a hash: favourites are written down in the account by their id, and paths are nobody's business there. Operations and Claude do not see these sounds (`local` in `find()`).
- The person's own loops are tried the same way when they would become a loop of their own (`fitted()` in `loops.js`); in the place of another sound they play faster or slower, because that is what "Use it" does there.
- For other tools: `folders.find(path)` gives the person's file for a path another program wrote down, or null; `folders.own(sound)` makes it a sound of their own (rejects with `closed` when the folder has to be chosen again); `app.sounds.add(files, {name})` does the same for files at hand: `{added, failed, loose}`. `namedKind(path)` in `words.js` tells a kind by a path, `'sample'` when it says none.
- A loop is heard fitted to the tempo and key of the song (`src/loop`); "Add" hands it to `app.loops.use`.
- Measured with 2,000 made-up short WAV files (4 cores): names after 1.6 s when chosen, 3 s when dropped; everything after 22 to 24 s; a search takes 1 to 19 ms. When a folder of that size is chosen, the browser itself holds the page up for about 0.3 s before it hands the list over; dropped, it does not.
- Left out: files over a minute or 60 MB, silent ones, those the browser cannot read.

## From song to song

Nobody has to save anything: every instrument and kit of the person's other songs is found by its name, its song and its kind (`fromSongs()` in `library.js`, apart from `library()`, because the
library is what "usual" is measured by). Such a sound has `piece`, what `pieceOf()` made. Left out are recordings, instruments without notes, and those that are a library sound and nothing more.
- Voices keep their seconds at another tempo, effects in time with the song keep their beats. Its way through a song's own effects is the one most of its blocks take; curves stay behind.
- `duck` finds the same drum or role in the new song, or is dropped. Groups stay behind, their level is worked into the instrument's.
- What they are like is measured one song after the other while nothing plays; until then the search takes them for a usual sound of their kind (`guess`).
- Favourites are kept as they were at that moment, so that a deleted song takes none away: in the browser (`52songs-studio/mine`) and with the account at `data/users/<id>/mine`, the instruments each at
  `data/users/<id>/mine-<their id>`. Two devices are put together by the time of each entry.
- What is copied lies in the browser (`52songs-studio/copied`), so it can be pasted in another song, another window and after a reload, but not on another device. Notes go to the key of the song they are pasted in.
- Own files of a kit are sent to the page whether they are played or not (`heldFiles` in `model.js`): otherwise a second device would get half a kit.

## For other tools (`app.sounds`)

- `find(text, {project, track, row, kind, like, own, limit})` -> `[{sound, why, own, score}]`, best first; `own` is the reason without what is true of all of them. On the list: `shared` (that), `kind`, `seat` (whose sound it would replace, or null), `fits`, `none`, `unknown` (words nothing answers to), `meant` (the wish with its slips put right). `await listen(project)` first makes "darker than yours" a measurement instead of a guess.
- `put(project, trackId | null, soundId, {row, name, level})` -> `[project, trackId]`; `row: 'new'` adds a row to a kit. The operation `sound` also sets the level so that it is as loud as what it replaces.
- `voice(sound, bpm)`, `needs(sound)`, `now(project, track, row)`, `open({track, row, words, kind})`: the panel, for this instrument.

- `find(..., {taste})`: `taste(what)` as in `app.brain`; the sound somebody goes back to comes a little higher and says so. What they use is told to the Brain once it has stayed for 12 s.
- A new instrument arrives finished (`placed()` in `try.js`): as loud against the library as the song's other instruments are (`fitLevel`: the middle of them, backing voices left out, with headroom for its peaks); a bass ducks 4 dB under the kick, the others leave out what is under 90 Hz; held chords step back 3 dB around 2.5 kHz when the song has a lead vocal; single lines go 25 % to the emptier side.
- "Add the notes you heard" writes the part for the whole loop or section the sound was tried in (`wholePart()`), not from the playhead. A new instrument is judged by the notes it would get (`phrase()`), not by those of the open loop.
- `firstSound()`: an instrument gets back the sound it had in the original; offered in the menu "What the sound is for".
- "Use it" changes the song at once, like any edit of the person's own; only what Claude does goes through Before and After.
- Without words the panel offers what the song lacks: a bass, chords, drums.
- "for" and the name of an instrument aims the search at it (`aimAt()` in `find.js`); if the sound could not take that part ("an 808 for the kick"), it is to go with it. The line above the list and the buttons say what they do: Use it changes an instrument, Add makes a new one.
- The list shares the player: it leaves it alone while a recording or Play in turn is going on, or when somebody else's version is in it (`free()`, `end()` in `panel.js`).
- While a sound is heard, the up and down arrow keys play the one before or after it.
- Operations: `sound`, `add_track`, `shape {track, brighter, longer, dirtier, wider}`.

## Limits

- "Fits" compares spectra, pitches, lengths and starts. It knows nothing of taste.
- `hoover` of Sonic Pi writes into the neighbouring channel of the engine: not used. Its `piano` goes flat above E6: not offered there (`range`).
