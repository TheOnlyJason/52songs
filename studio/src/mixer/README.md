# The Mixer

## Changes while the song plays (`session.js`, `player.js`)

`Player.update(project)` accepts any version of the song at any time; nobody has to care what is different in it.

- Everything the version needs is there: `take()`, at once. Else `bring()` loads it while the version before goes on, then `take()`.
- `Session.turn()` compares the song with what is running. Settings go to the running effects (they glide for 40 ms). Where effects are others, a new chain is made
  beside the old one; `studio_handover` gives it the sound within 30 ms, the old one gets no more, rings out for 8 s and is taken away by `sweep()`.
  The same for an instrument whose loops have other effects (a new lane) and for the effects of the whole mix.
- Notes: what was sent is played (0.35 s); `splice()` goes on with the new version after that. A note that is being held goes on when the new version has it too, is
  told its new level or pitch when that is all, and otherwise ends within 30 ms while the new version's note comes in midway.
- `FIXED` in `session.js`: arguments that a running effect ignores. An effect needs a new chain for them.

Measured in `test/tools/mixer-live.cjs` (a pure tone and short hits, recorded as heard) and `mixer-songs.cjs` (the hooks of the finished songs).

## The panel

`index.js` brings the panel and the operation `effect` (`op.js`). `effects.js` is pure: the list of effects with their knobs (every value between `lo` and `hi` has to be usable), what changes a channel, and the curve of the equalizer. `panel.js`: channels, faders, effect slots; `tone.js`: equalizer over the spectrum; `work.js`: compressor and "make room" with the last five seconds of what they take away.

- **A new effect**: `data/defs/studio_NAME.py`, `python3 tools/studio_defs.py studio_NAME`, a line in `EFFECTS`, `python3 tools/studio_build.py`; `test/tools/mixer-effects.cjs` measures. Effects begin at `mix` 0 = untouched, keep the level, and glide (`Lag`) when a knob moves. `LocalIn`/`LocalOut` pass nothing on in this engine (measured): no feedback loops of that kind, use combs.
- **In time with the song**: `studio_pulse` and `studio_sweep` are told at every bar, and after every change, where in their round they are (`compile().sync`, `Session.sync`). Times are beats in the project (`scale`).
- **Auto-tune** without notes of its own (`keys: 0`) goes by the key of the song (`Session.args`).
- **Levels**: only while the panel is in sight. `player.meters(true)` puts a `studio_tap` behind every channel (all in one bundle: not heard), `player.loud` has the levels, `player.look(id)` + `player.scope()` one channel's sound, `player.gain` its compressor and ducking. Levels of instruments are shown times 0.3 and the level of the mix: what they add to the whole.
- A channel whose settings are all taken back has no settings: the song is then what it was, and sounds from Sonic Pi's plain mixer again.

- Every number can be typed (`typeOver` in `panel.js`, `typed` in `effects.js`): a click on it, or Enter on its slider.
- "Hear without" plays the song without the settings of a channel, or of all with "Whole mix" chosen (`plain`). The project stays as it is; any edit, another channel or leaving the mixer ends it.
- "Part of the sound" are the effects a loop was composed with (`track.fx`, `project.master`). One slider for each kind sets their `mix` (`setBuilt`), so they stay in the Sonic Pi export, too.
- "Own channel for one sound" makes a drum an instrument of its own (`apart.js`). Kit and drum together sound as before; a distortion shared by the whole kit is the exception, since each now has its own.

- Several channels: `many` holds the chosen ones, `chosen(id)` says what an action on this channel is meant for. Pulling, the wheel and the arrow keys keep the distances between their faders (`from`: the levels when the pull began); a typed level is the same for all. While several are chosen, `several.js` shows only what acts on all. Nothing of this is in the song.

- Levels in words (`tell`, `limiter`): for the whole mix also what the limiters hold back. Sonic Pi's last limiter tells nothing, so what it takes is worked out from the level in front of it (everything above 0 dB); a Limiter among the effects tells it itself (`tell`, `/studio/limit`). For half a second after an edit nothing counts for the highest value, because the sound before is still heard.

## Two kinds of channel

`studio_strip` does everything and costs a lot; `studio_channel` does level, balance, "Make room", the send and their curves. `Session.heavy` decides: equalizer, compressor, warmth or the filter curve bring the full one. For the same settings both give the same samples, and `Session.change` blends from one to the other while it plays (test `mixer-light`). Whatever is added to one has to be added to the other.

## When a device cannot keep up (`relief.js`)

`Engine.load` says how much of its time the sound thread needs, over the last half second (`load-worklet.js`; within 5 % of the system's own count, test `load`). `Relief` looks once a second and lets things rest, one step after the other:

1. The notes and effects of muted instruments (`Player.spares`), from three quarters of the time on, without a word. Until then they are computed like all others, so that one that is switched on again is there at once; afterwards it takes a third of a second.
2. Half of the dearest effects, 3. all in `GIVES`, 4. the shared reverb: only at 85 %, or when sound was dropped, with one sentence. A wire takes their place (`Session.unit`).

They come back after 20 s, when there is room, and stay away three times longer when that fails. Files never go by it. Where there is no gauge, three drops within five seconds tell it (`AudioContext.playbackStats`: Chrome and its relatives only).

**Where it breaks** (24 December, a thread filled up on purpose): with the usual blocks (23 ms) nothing is dropped up to about 85 %, and beyond 95 % there are 40 gaps a second. With short blocks, which the page takes for playing by hand (`Player.quick`), single gaps come much earlier: from about half with 10 ms, from a third with 5 ms; with 3 ms there were three a second at 15 %, on a server without real-time rights for sound. So the long ones come back a minute after the last key, when nothing plays and the short ones were hard (`Relief.ease`, `Player.relax`).

**What it costs** (one core of a 2.1 GHz server, `test/tools/cost.cjs`, busiest ten seconds; share on the average, and the dearest tenth of a second): the 16 styles 9 to 15 %, up to 24; week 1 14 and 23; week 1 while recording 16 and 24; the Jam 11 and 15; six instruments with four effects each 27 and 37; 40 instruments 47 and 64. Short blocks take a fifth more, 48 kHz the same as 44.1. Of week 1 about half are the notes, a quarter effects and channels, a quarter is there without any song. Very quiet notes and long tails are not worth a step: what lies 32 dB beneath the rest is less than 2 % of the work in all songs but one (trap).

**Freezing an instrument** (computed once, then played as a recording) would bring less than one thinks: a recording costs 0.6 %, an instrument 1.1, one with four effects 3.3. It takes 3 to 6 s to compute and 66 MB for three minutes, of which the engine has room for about ten. What would help is several in one recording: 30 of them for 0.6 % together, until somebody touches one. Not built.

The engine has a fixed amount of memory for echoes and rooms (`ROOM` in `engine.js`: 128 MB, on a phone 64). What does not fit is left out without a sound, notes too; then `studio:crowded` is dispatched and the page says it. A reverb takes 0.5 MB, a delay 0.4 to 6 by its time (`roomFor` in `session.js`), a time effect 1, all others less than 0.2. A new effect with a long delay line needs its size as an argument of its own, too.

## Knobs that move (`knobs.js`, `moving.js`)

`knobOf(channel, key)` describes every knob in one way: its range, how to read it and how to set it. The key is also its name in `lines` (a curve) and `moves` (a movement of its own) of a track, a group or `project.mix`: `fx3.mix`, `own.reverb`, `eq.a.db`, `eq.hp`, `comp`, `comp.0`, `drive`, `duck.db`, `send`, `room.size`. New knobs need nothing but an entry there or in `EFFECTS`.

- **Up is more, brighter, louder, wider**: `lo` is the bottom of the lane, `hi` the top. The low-pass filter ran the other way until the end of 2026: its knob is `fx3.open` now, and `upright.js` turns curves under the old key (`fx3.hz`) round whenever a song is opened. The numbers for the engine stay the same to the last bit (`mixer-upright`). For Claude, `amount` of that filter still means more of the effect, so darker (`amounted`).
- Values are places of the knob, 0..1, not Hz or dB: a straight line in a filter is then heard as a steady movement. `vol`, `pan` and `tone` keep their own meaning (`KINDS`).
- A movement is `{by, every, form?}` (in beats, `FORMS`) or `{by, of, row?, ms}` (at every hit of another instrument). It goes on top of the curve or of where the knob stands.
- `bends` makes both into messages, one for each quarter of a per cent and at most every 10 ms. The synths smooth between them; 50 ms were heard as steps. In the session `asNow` is the channel with its knobs as they stand at this moment, and everything that computes settings starts from it.
- `setChannel` and `setStrip` take the curves along when an effect goes (`still`): numbers of effects are given out again.
- `grab`, `ride` and `rest` follow a hand while the song plays; one gesture can hold several knobs. `path` makes at most twelve points of each pass, never more than 3 % beside the hand. "Keep it" replaces the hand's own steps by one; if anything else was done in between, it comes on top instead, so that nothing gets lost. Kept or not, the knob stays where the hand left it: the curve ends there, unless one was drawn before. One knob put somewhere else in one go (`putOnce`: one direction, within two seconds) is not asked about.
- While the hand holds a knob, `Player.hold` lets it win over the curve. The fader and the balance are heard by themselves, so only their curve is put out of the way: both together would count twice.
- What follows another instrument needs the hits of the whole song (`hitsOf` in `compile.js`), and is told anew when that instrument is split, changed or deleted (`refollow` in `model.js`).
- A knob with a curve has no place of its own that anybody hears. So it shows, as knob and as number, what the curve says at the playhead (`stands`), and turning it moves the whole curve by as much (`along`, inside the same step, so that one Undo is enough). Only with the red dot on does the hand draw into the curve. Fader and balance are different: their curve goes on top, and their number is their own. Test: `mixer-pull`.
- On the screen a knob shows what is heard (`knobAt`), not what was sent: that lies up to 0.35 s ahead.

## Groups (`groups.js`)

`track.group` names one of `project.groups` (`{id, name, vol?, strip?, rack?}`). `tied` keeps the two in step: no empty groups, no instrument in a group that is gone. M and S of a group act on its instruments; they are not kept in the group, so everything else that asks for `mute` or `solo` stays right.

- Without effects a group has no way of its own: its fader works on the levels of its instruments (`laneLevels`). So the song stays the same bit for bit.
- With effects (`banded`) it is a lane without notes in `session.js`: its instruments play into the bus of that lane, its fader stands behind its effects. Live it begins neutral, its settings follow, and it stays until Stop, also when the effects are taken away again: each of these would be heard otherwise. An instrument that goes into such a group or leaves it gets a new lane, and its old notes ring out in the old one. The group's lane lasts as long as they do (`into`, `busy`), and they follow fader and M (`by`).
- Heard apart (`renderParts`: files of the instruments, Mix Doctor), an instrument goes through a copy of its group's effects.
- What an instrument sends into the shared reverb goes there before the group, so its part is multiplied by the group's fader.
- `trackLevels` has the fader of the group in it (for exports and others), `laneLevels` is what the engine is set to.
- Taken apart, the instruments keep the level that they had with the group.

## Volume curves and fades

`lines.js` is pure: curves, fades of blocks and what both come to. `curves.js` draws and edits them on the timeline (a layer of `view.js`). `op.js` has the operation `fade`.

- Groups and the whole mix get a row below the instruments as soon as a curve is drawn there or about to be (`Curves.extra`); a press on it opens the curve.
- A curve is `track.lines.vol` or `project.mix.lines.vol`: `[[beat, 0..1.5], …]`, straight between its points, the same before the first and after the last; two points on one beat are a jump. It multiplies the fader, which stays free. Curves go along when sections move, come twice or are removed (`linesIn`, `linesOut`, `linesOver` in `model.js`).
- Blocks fade with `fi` and `fo`, the same fields as recordings. A recording has its fade in its envelope (`compile.js`); all others share the channel of their instrument, so the channel fades: other blocks of the instrument at that moment fade with it. After a fade out the channel is silent until the next block begins, or else what still rings would come back.
- `compile()` gives `lines`, many short glides, and none at all for a song without curves. A channel with a curve or a fade is a `studio_strip`, where the curve (`line`) and the fader (`amp`) are apart: a mute in the middle of a fade stays a mute. One value for both failed: glides are sent ahead and brought the old level back, and Sonic Pi's own mixer returns to full level when a 0 meets a glide that is under way. New channels made during a fade get the glides that are still to come once more (`Player.anew`). A loop played alone has no curve. `lines.pan` and `lines.tone` (balance and filter) are curves, too, kept as 0..2 with 1 in the middle: `KINDS`. In the glides they have a key of their own (`bass|tone`).
- `test/tools/mixer-lines.test.mjs` (what is asked for), `mixer-fades.cjs` (what is heard, in a file and live), `mixer-curves.cjs` (mouse, keys, fingers).

## Settings by name (`names.js`)

"Settings by name" in the panel and `effect` with `named` in the chat set a channel up in one step: equalizer, compressor and effects together. They replace what the channel had; fader, balance and "make room" stay.

- `NAMES`: each has `make(h)`, which gets what the sound measures (`traits`: lowest and strongest note, how much lies in four bands, how loud the loud moments are) and gives the strip and the effects. A band goes 60 % of the way to its aim and never past the limits given: a starting point, not a correction.
- `fitted` renders the four bars in which the instrument plays most, twice: without its settings, to measure it, and with them, so that the compressor's level can be set to give the loudness from before (or `level` dB from it, as for "Far away"). Two or three seconds. The operations of the chat cannot wait, so `hearFirst` listens before they run. Where nothing was measured the values are `USUAL` and the compressor stays out: it would make most instruments 6 to 13 dB softer.
- Peaks of a voice rise by 6 to 10 dB, since the equalizer and the start of a note come through the compressor. The song has room for that (`mixer-names.cjs` measures four names at once).

## The shared reverb

`track.send` (0..1) is how much of a channel goes, behind its fader, into one room for all; `project.mix.room` (`size`, `dark`, `pre`) is the room, `ROOM` in `session.js` its usual values. `Session.openRoom` makes it when the first instrument sends: a `studio_reverb` without the dry sound, behind the instruments and in front of the effects of the whole mix. In `renderParts` it is the track `~room`, and "every instrument as a file" has it as "Shared reverb". A send of 30 % sounds like a reverb of its own at 30 %.

## Files (`export/`)

- `sheet.js`: the dialogs for MP3, WAV and instruments (from the Export menu in `main.js`); `audio.js`: `songWav`, `stems`; `loudness.js`: LUFS after BS.1770, checked with signals of EBU Tech 3341; `leftout.js`: which mixer settings a MIDI file or a Sonic Pi script cannot hold, in words (as remarks at the end of the script and as a text in the zip).
- The page may not save a bare `.wav`: it goes into a zip, made of blobs, because every instrument of a three-minute song in 24 bit is 500 MB.
- Instruments are computed a few at a time (`together`): the browser keeps the whole length of all of them in memory. Every run gives the same samples. Levels and fades of the whole mix are in them, its effects are not. The song's own final stage delays it by 882 samples and turns the phase of the lows, so the sum is as loud as the song, not sample for sample the same.
- MIDI: volume curves and fades are controller 11, balance is controller 10.
- No file is cut off at 0 dB: `fit` turns a sound that goes over down as a whole and leaves one that fits bit for bit.
- "Make the song louder" runs `finish` of the Mix Doctor, puts what it did to the whole mix into the song as one step, renders again and comes back to the same window.
- "Send a link" (`export/link.js`) saves the song online and a copy for whoever has the link (`studio/README.md`, "A link gives one song"), puts the song into the address and opens Claude's own Share window; who may open the page is decided there. The share sheet of a phone (`navigator.share`) does not work in the frame of claude.ai.
- Somebody who opens such a link and has never worked here gets `src/listen.js`: the name of the song, Play, the place in the song, and a quiet way into the studio.
