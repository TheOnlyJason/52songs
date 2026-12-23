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
