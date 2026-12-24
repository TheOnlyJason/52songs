# Audition

An ear of the page's own: it hears a change before the person does, says in a musician's words what got worse, and puts right what it can. Nothing is asked of Claude and nothing leaves the page.

```js
const r = await app.brain.audition(before, after, { wish: 'make the hook hit like a festival', signal });
```

`before`, `after`: projects. `wish`: what was asked for, in the person's words. A level that was changed by fader or block counts as meant. `repair: false` only listens.
`prime(project, {about: {from, to}})` in `index.js` listens to the song before while the person writes or Claude thinks; then only what is new has to be heard.
null: nothing that sounds is different. Rejects with `NotSupportedError` where the browser cannot render in the background (Firefox), with `AbortError` after the signal.

```js
r = {
  ok: true,                    // nothing is left that is worse than before
  project,                     // the change with the page's repairs: offer this one instead of `after`
  steps: [project, ...],       // the song after each repair, in the order of `done`; the last one is `project`
  done:  [{for: 'Drums got 6.6 dB softer only through their new settings', title: 'Drums: as loud as before', tracks: ['drums']}],   // one for each instrument (`gather.js`), so no two change the same setting
  found: [{id, text, tracks, bars, score}],     // everything that was wrong with `after`, the heaviest first
  left:  [{id, text, tracks, bars, score}],     // what the page could not put right
  wishes: [{wish: 'big', ok: true, text: 'It is louder and wider than before'}],
  numbers: {before, after, now: {loud, low, wide, dense, bright}, lift},   // dB, share below 250 Hz, dB middle over sides, onsets per beat, dB top over middle; lift: hook over verse
  said: 'Checked in Hook 2: 3 things put right (...).',     // one line for the person
  closing: 'Hook 2 is now 4.4 dB above the verse.',         // something measured to end an answer with
  forClaude: '',               // only what is left, with the numbers: for one more round, else empty
  where: {name, bars}, took    // ms
}
```

## How it listens

`scope.js` takes the strongest section that was touched and at most 8 bars (15 s) of it, the same bars of the song before, and four bars of a verse when it is a hook.
`pieces.js` puts these stretches one after the other into one render, because starting the engine costs more than a second whatever it plays, and renders only the instruments that changed (with those that duck them). The rest comes from the song before.
`worker.js` keeps up to six heard stretches as measurements and the waves of the last two. The waves matter: an instrument that doubles the tune adds up with it, which a sum of measured strengths does not show.
`judge.js` compares:

| id | what |
|---|---|
| `mix:...` | what Mix Doctor finds now and did not find before (`doctor/examine.js`, its limits) |
| `low` | the share below 250 Hz fell by more than 5 points, unless the wish asks for that |
| `tune` `gone` | the tune of the song before stands out less, or is not heard any more |
| `setting:id` | an instrument became more than 1 dB louder or softer only through a ready setting or an effect, and the wish does not ask for that |
| `along:id` | a new instrument doubles the tune and is not 3 to 10 dB below it |
| `notes:...` | new wrong notes (`brain/checks.js`) |
| `time:id` | a new instrument lies beside the straight and the triplet grid by the same amount throughout |
| `lift` | the hook rises less over the verse than before |
| `wish:...` | what was asked for cannot be measured (`wish.js`: big, loud, soft, bright, dark, wide, sparse, dense, deep, lean) |

Repairs, in this order: notes (`brain/mend.js`), timing, levels of settings, then the heaviest point first with Mix Doctor's remedies and level steps of what is new, the bass and the tune. Low end, tune and newcomers pull at each other, so their levels are weighed together before single points are looked at.
Each repair is foretold in the bands without rendering (`doctor/change.js`) and stays only when the sum of all points gets smaller. No repair ducks by more than 9 dB. A newcomer is turned down before an instrument that was there already.
What was asked for stays: an instrument that the change or the wish turned down is never turned up again by a repair, nor the other way round (`chosen`).
What a filter or a ducking does is only foretold roughly. When a repair used one, the instruments it changed are rendered once more, compared again and put right by that; this happens once and costs 1 to 5 s.

A section that is new has nothing to be compared with: only Mix Doctor, wrong notes and doublings are looked at. When something was only taken out, only the wish is judged. Nobody turns an instrument that was there before by more than 9 dB in all.
A new instrument that doubles the tune gets the role `backing`, so that nobody takes it for the tune; this is in `project` and `steps` without a line of its own in `done`.

## Measured, and what is not there

Twenty wishes on own songs in each of five styles (trap, lofi, house, poppunk, ballad), the result rendered anew and judged from outside, Chromium only, nothing else running:

- Mix Doctor finds no more after than before in 91 of 100. Of the other nine the page names seven itself in `left`. Hardest: a big wish in lofi (bass and kick), bright settings on the lead guitar of poppunk.
- The share below 250 Hz never fell by more than 5 points unless less was asked for.
- 17 of 18 sounds that double the tune end 3 to 10 dB below it (`pluck-soft`: 2.5).
- Measured before ready settings kept their loudness by themselves (`hearFirst` in `mixer/names.js`); the hundred have not been repeated since.
- 3.2 s in the middle, 94 of 100 within 10 s, 13.7 s at most. The slow ones used a filter or ducking and were heard twice, or the song had not been heard before: call `prime` early. On a slower machine the big ones took 10 to 13 s: `audition.cjs` therefore measures against one plain render of the same bars (3.7 and 3.8 times as long in two runs).

Not there: Firefox. A cancelled audition stops at once for the caller, but the worker finishes the comparison it is in. Nobody has listened to the results.
