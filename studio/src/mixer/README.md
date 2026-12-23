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
