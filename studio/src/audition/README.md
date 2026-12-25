# Audition

An ear of the page's own: it hears a change before the person does and says in a musician's words what got worse. Nothing is asked of Claude and nothing leaves the page.

**By itself the page only touches instruments and bars that the change has touched: a level by at most 3 dB, a wrong note, a hit beside the beat.** Whatever else it finds is at most one question, and nothing moves without the press. `onlyOwn` in `repair.js` holds that promise over the whole song before a repair counts.

```js
const r = await app.brain.audition(before, after, { wish: 'make the hook hit like a festival', signal });
```

`before`, `after`: projects. `wish`: what was asked for, in the person's words. A level that was changed by fader or block counts as meant. `repair: false` only listens.
`answered: true`: Claude has made the change and heard it itself. Then nothing is put right behind its back, and only an instrument that nobody can hear any more is worth a question. Whether a wish came true is not judged anywhere: "softer" may mean a snare that was not there before, and two voices that disagree are worse than one that is wrong.
`app.brain.weighed(before, after, {wish, signal})`, "For Claude": what got worse, before Claude speaks, `[{key, text, plain, heavy}]` like `weigh()` in `src/chat` and without what that one measures (levels, the tune, the low end, rubs). It never rejects.
`app.brain.prime({from, to})` listens to the song as it is while the person writes or Claude thinks; then only what is new has to be heard. It never fails: where it cannot listen it does nothing.
null: nothing that sounds is different. Rejects with `NotSupportedError` where the browser cannot render in the background (Firefox), with `AbortError` after the signal.

```js
r = {
  ok: true,                    // nothing is left that is worse than before
  project,                     // the change with the small repairs; `after` itself when there are none
  steps: [project, ...],       // the song after each repair, in the order of `done`; the last one is `project`
  done:  [{title: 'Lead vocal: 3 dB louder', for: 'Lead vocal no longer stands out ...', tracks}],   // one for each instrument (`gather.js`), so no two change the same setting
  offer: null | {              // the one other thing worth asking about
    id, text: 'Lead vocal stands out less than before. Turn the guitars down in the choruses?',      // for the person, without dB
    label: 'Guitars 4 dB softer in the choruses', from, project, done: [{title, for, tracks}], bars  // what is offered is the difference from -> project
  },
  late: null | {...},          // the repairs in the shape of an offer (from: `after`), for when nothing may move by itself any more. Instead of `offer`, not beside it
  found: [{id, text, tracks, bars, score}],     // everything that was wrong with `after`, the heaviest first
  left:  [{id, text, tracks, bars, score}],     // what is still so in `project`: for Claude, not for the person
  numbers: {before, after, now: {loud, low, wide, dense, bright}, lift},   // dB, share below 250 Hz, dB middle over sides, onsets per beat, dB top over middle; lift: hook over verse
  said, closing,               // one line for the person; something measured to end an answer with
  forClaude,                   // what the page did, what it only offered, what it measured
  where: {name, bars}, took    // ms
}
report(r, {off, taken, late})  // index.js: forClaude again, once it is known which repairs were switched off and whether the offer was taken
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

Repairs, in this order: wrong notes (`brain/mend.js`), a new instrument beside the beat, levels of settings, then levels of the instruments of the change, in steps of 1 to 3 dB. Each is foretold in the bands without rendering (`doctor/change.js`) and stays only when the sum of all points gets smaller. Where only some bars are new, only these are turned.
The offer goes by the heaviest point for which one step helps: another instrument by at most 4 dB (only when the tune itself was changed: who turns the guitars up over it is not told that the choir is in the way), one remedy of Mix Doctor, or the full way for a newcomer or a setting that is far off. What the change has put everywhere is turned everywhere, other instruments in the sections of that kind.
What was asked for is never a fault: words about bass or drums, or another bass, and the low end is not lost; louder drums may cover others, a brighter guitar may be sharp (`asked`, `ownLow`). What was turned down on purpose is not turned up again, nor the other way round (`chosen`).

A section that is new has nothing to be compared with: only Mix Doctor, wrong notes and doublings are looked at. When something was only taken out, only the wish is judged.
A new instrument that doubles the tune gets the role `backing`, so that nobody takes it for the tune; this is in `project` and `steps` without a line of its own in `done`.

## Measured, and what is not there

Week 1, another sound for the tune, on the built page: before this rule five instruments moved after 12 s (guitars by 8 dB), now only the tune, by 3 dB, after 7 s; after `prime` it takes 3 s.
In ten real changes (weeks 1 and 12, trap, lofi) nothing but the instruments of the change was turned; five of them also got an offer.
The price: a big change is no longer mended to the end by itself. The festival hook in trap keeps 34 % of its low end (43 before the change, 22 without repairs), and its new synth stands as loud as the tune until somebody takes the offer.

Not there: Firefox. A cancelled audition stops at once for the caller, but the worker finishes the comparison it is in. An offer is foretold, not rendered. Nobody has listened to the results.
