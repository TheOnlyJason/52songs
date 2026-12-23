# Arranger

Turns a loop into a whole song and a song into another shape of itself. Everything it makes is a proposal through `app.takes`.

| file | what it does |
|---|---|
| `cast.js` | `read(p, [from, to])` who plays in these bars and what for (melody, counter, backing, chords, pad, bass, drums, perc, fx); `best(p)` the bars to begin with |
| `moves.js` | ways an instrument can play its loop: `played(notes, ways, x)`, `waysOf(T)`, the names in `WAYS`; endings of sections (fill, stop, ring); small changes in later rounds |
| `forms.js` | the shapes in `FORMS`; `plan(p, {take, form, seconds, extras})`, `recast` for one section, `secondsOf` |
| `build.js` | `build(p, plan)` makes the song; `energy(p)` how full each section is |
| `again.js` | songs that have sections: `asPlan(p)` the song as a plan (building it gives the same song), `reshape(p, 'short' / 'long' / 'first' / 'clip')` |
| `op.js` | operation `arrange` and `readPlan(p, answer)` for a plan by Claude |
| `panel.js`, `index.js` | the panel, menu entries, `app.arranger.open([from, to])` for other tools |

A plan: `{take: [from, to] in beats, form, seconds, extras, sections: [{name, kind, bars, play: [track ids], with: {id: [ways]}, end: [endings], at, level}]}`; `at` is the bar of the take a section begins with. In a song that is rearranged a section has `same: true` and its own `take`, and is taken over block by block.

Ways of playing are functions `(notes, x) -> notes` in `moves.js`. A note there is `{t, n, l, v, x: voice, u: effect, w: syllable, run}` with `t` in beats from the section's beginning, below 0 for an upbeat. `x` is `{S: section, T: the instrument in the take, M: the take, bars, bar, len, key, tr, chord(t), alone}`.

Rules that keep it music:
- Bars that sound like the loop stay blocks of the person's own loops, so changing the loop changes the song. Only changed bars become new loops (`arr-...`), and equal ones are shared.
- No way of playing makes up pitches: it leaves out, holds, breaks up or moves by octaves.
- The hook has the most energy; an instrument alone thins out instead of leaving gaps; held bass notes are softer because they carry more.
- Risers and cymbals are one instrument, "Transitions", replaced when the song is arranged again.

Tests, `bash studio/test/all.sh arranger`: `test/tools/arranger.test.mjs` (every shape from the loops in `arranger-loops.mjs` and both songs: length, key, clashes, silent bars, energy, ending) and `test/tools/arranger.cjs` (the panel in five window sizes, Claude's plans, loudness of the sections in the engine).
