# Mix Doctor

Listens to the hook and a verse, every instrument apart, says in plain sentences what gets in the way of what, and offers a change that has been measured to help. Nothing is asked of Claude and nothing leaves the page.

## How a check-up runs (`checkup.js`)

1. `stretch.js` picks the loudest hook and the first verse, at most 20 seconds of each. A song without such sections: its fullest and its thinnest part.
2. `renderParts` (`src/render.js`) renders them with every instrument apart and the kick once more by itself (option `aside`: heard beside the mix, not in it).
3. `ear.js` turns every sound into frames of 46 ms and 39 bands (sixths of an octave below 200 Hz, thirds above), power left, right and in common. `measure.js` reads the mix from that, `examine.js` compares with the limits (`LIMIT`) and words the findings, worst first.
4. `remedy.js` tries changes a mixing engineer would try, the gentlest and the taking back of one's own settings first. `change.js` foretells each in the bands, without rendering. A change counts only when the trouble is gone or at least halved and nothing else gets worse (`better`).
5. The engine renders the changed instruments of all fixes in one go, and each fix is judged again by that. One that does not hold is not offered.

6. `survey.js` puts six seconds of every section one after the other (`medley`), renders them in one go and compares: sections of one kind that differ by more than 2.5 dB (the last hook may be 4.5 dB louder), and any section more than 1.2 dB above the loudest hook (`JUMP`). The pieces agree with the whole song to about 0.5 dB. A hook that is too soft makes others look too loud: then only the hook is raised.

All of it is rendered at once, but of a song with more than 24 instruments one piece after the other (`inLine` in `src/render.js`): a piece that waits says 0 now and then, and `patient` gives it 90 seconds from each 0 on, 20 once it sounds.

Everything but the rendering happens in `worker.js`. `index.js` is the panel, `chart.js` the picture.

`check(project, {notes, signal, on, render, fixes})` gives `{found, vitals, heard, mend(), close()}`. `mend()` works through all findings, each on top of the last, and has the result heard again.

While the long stretches are rendered, four seconds of the hook are heard beside them (`peek`). What is clear from those alone (`SURE` in `worker.js`, score above 0.3) is on the screen after two to three seconds, else the first numbers. The full findings replace it.

`check` tells `on(what, data)`: `listen {at, name, key}`, `glance {found, vitals, name, bars}`, `found result`, `fix`, `sections {at}`, `more result`. A finding is `{id, kind, key, keys, score, tracks, hz, value, title, text, bars, fix, picture}`, a fix `{ops, title, gone, project, proof}`: `undefined` while it is worked out, `null` when there is none.

## An old song with the new sound (`renew.js`)

Songs saved before the desk (`src/mixer/places.js`, `src/rack/desk.js`) sound as they did: nothing is added when they are opened. "Give this song the new sound" stands in the card "Finish the sound" for weeks and songs that this page made in one of its styles before 24 December 2026, 19:55 UTC (`dated`: the address of a song begins with its time), while they have no shared room (`mix.room`). A copy made later counts as new. It gives places, sends, width, overtones for the bass, and the feel if the genre is one of our styles, as a take that is heard first. Notes, sounds, and whatever somebody has set on a channel (side, send, Width) stay. It uses the usual amounts of the desk and measures nothing; week 1 and week 12 came out as loud as before (0.4 and 0.5 dB softer) with 5.7 and 12.6 % at the sides instead of 1.7 and 1.9.

## Mix it (`mixing.js`, `kin.js`, `sentence` in `say.js`)

One press for somebody who does not mix: `app.doctor.mix()`. It resolves to the one sentence about what one hears now (for Claude, too), or to why nothing happened.

1. The hook goes round from the first moment, and `check()` listens to the song without an earlier finish. What the person has turned by hand or wished from Claude (`byHand`, `against`) is left alone, for instruments and for whole sections.
2. After some 10 s the steps for the instruments are known; the player gets them at once (`heard`), the song does not. Stop brings the player back (`caught`).
3. `mend()`: all steps, heard again. The finish is worked out beside it. If they get in each other's way: half of them, then the first one, then none, and the finish anew.

- **Whoever listens is never moved**: the hook goes round only when nothing else plays. When it is ready while something else plays, or somebody records or sings, it waits (`waits`): the song stays as it is until the music stops or "Hear it" is pressed. That it might be a film of oneself, taken with a phone, the page cannot know.
- `stretches()` takes the hook and the verse that the person has sung, if there is one, and not the loudest.
- A tune in a dense band may be given room up to four times. Where levels and tone cannot do more, the sentence says so and the panel offers another sound for it.
- A change made while it works stays: the steps are done once more on the song as it is now, and the mix goes along (`carried`).
- It is a take like every other: Before, After, Undo; both play equally loud (`final.level`).
- **The sentence**: at most two things and the loudness, no number; what was hardly there (`WORTH`) is not called a rescue; what is still wrong comes along ("Only ..."); nothing done to the person's voice goes unsaid. The list, the numbers and equal loudness stand under "What I did", the single tools under "One thing at a time".
- **Your voice** (`kin.js`): the recordings of the voice and the doubles and echoes that `src/sing/made.js` makes of it are one instrument here. They are measured together, moved together, and no double is ever reported by itself. In the song and in the Mixer they are still rows of their own.
- **`forward`**: a tune or voice too far in front. Measured margins of good mixes: up to 4.5 dB in the hook and 9 in the verse; a sung voice 8 dB too loud has 9.3 in the hook. Not looked for with fewer than three other instruments.
- Measured with an artificial singer in R&B: 9 dB too quiet was put up by 9.5, 12 dB too loud down by 6.

## Finished sound (`finishing.js`, `finish.js`, `loud.js`, `final.js`, `mark.js`)

One button for the whole mix, through `project.mix` only: tone (`strip`), width and limiter (`rack`), level (`vol`). It never touches an instrument.

1. A short piece of every section is rendered, once as one hears it and once before Sonic Pi's output stage (`renderParts` with `whole`). `verdict` measures loudness (BS.1770, tested against EBU Tech 3341 and ffmpeg), true peak (four times oversampled), balance, width, and by how much the loudest section stands out.
2. `design` computes the rest without the engine: a gentle equaliser towards the average of many records (`RECORD`), some width when the mix is nearly mono, and as much limiter as goes. It stops at −9 LUFS, or earlier, when the limiter takes away 2 dB on average (`AIM`). So most songs end between −9 and −12.5. The limiter takes most from the hook; so that it does not flatten the step into it, every other section is pushed less by as much (`stepsBack`): a curve of the limiter's own Push (`fx3.push`), which one can see and drag. So it moves along when bars are put in, a fade the person has drawn over the whole mix stays theirs, and a MIDI file or an instrument saved by itself does not have it. A song that is arranged anew needs a new finish; the card says so (`form`).
3. The result is rendered again and measured. The plan was right within 0.3 dB in both songs and all 15 starter beats. What is over the peak or over a guide's loudness is taken off the push and the ceiling of the limiter alike.

**The balance afterwards** (`design` in `finish.js`): the limiter presses the beats of the bass and leaves the middle, so a quiet song with a strong bass comes out with another balance than it went in. So the balance is measured behind the limiter; where it is off, the tone is worked out again with what the limiter did counted in, or left out, and the best is taken; what is still worse than before gets less loud. `enough()`: a range that holds enough of the energy already is never lifted, however far below the average of all records it is. Measured in 16 mixes, good and bad ones, among them a project out of FL Studio: all end nearer to the average than they were.

**How hard it presses** (`AIM`): not only the average over the song (`squeeze`), but also the average in the hook (`hook`) and how often more than 10 dB go at once (`deep`). With the average alone the recorded snares of folk, lo-fi and boom bap lost up to 15 dB in up to 4 % of the hook.

**The limiter's word** (`PRESSED` in `src/mixer/effects.js`): the Mixer judges by the average, the check by the same limit for a mix without a limiter of its own.

The limiter is `studio_end` (the effect "Final limiter"), the very last thing, with a second, very short gain for the peaks between two samples, which its cutting makes: Sonic Pi's own output has filters that turn the bass and raise peaks by up to 3 dB, so a finished song does not go through it. `studio_end` has the same filters with the limiter behind them and is exactly as late, so before and after lie on top of each other; the listening volume comes behind it. Songs without it take the old way, bit for bit. `ended`, `arriving`, `limited`, `widened` and `equalized` repeat the arithmetic of `data/defs`.

`project.brain.finish = {made, before, was (what was heard until then, so perhaps an earlier finish), now, goal, sections, like, did}` is the mark: with it a second finish starts from the song before the first, "Take it off" gives back what was there, and what the person has set on the whole mix since then stays. While its take is open, `player.setEvened` plays the finished version as loud as the one before.

**Balance like a song you love**: the same with `hook.bands`, `hook.wide` and `loud` of `app.brain.guide`, up to 6 dB per band instead of 3.

## What it finds

| kind | measured | limit |
|---|---|---|
| `clash` | how much of the kick comes through the bass at the hits, 28 to 130 Hz (bits, added up over the bands) | below 13.9 |
| `masked` | the lead against everything else, 300 Hz to 5 kHz | below −3 dB, or hardly a band free |
| `lift` | hook against verse, loudness | below 1.7 dB; 2.6 when a note in the Brain says that the hook should hit hardest |
| `lost` | an instrument that comes through nowhere, wherever it plays | |
| `limiter` | how far and how often the limiter presses | 0.15 dB on average |
| `mud` `harsh` `dull` `boomy` `rumble` | shares of the sound in a zone, reckoned from the instruments; the numbers shown (`tone` in the Brain, too) are those of the mix as heard, which a recording of the song confirms within a point | |
| `jump` | a section against the others of its kind and against the hook | 2.5 and 1.2 dB |
| `lopsided` `hollow` | left against right, and what the two have in common | 2 dB |

The limits lie between the two finished songs and the faults of `test/doctor-faults.cjs`. After a change of a limit or of a measurement run the trials.

## What the panel remembers

A song that a fix of the panel made is known by the project object itself (`known`), with the steps in it. So Undo and Redo move the cards, too, and any other edit makes the check out of date. "Take back" builds the song that was heard again with the remaining steps. Every change is a take (`app.takes.propose`).

`app.brain.heard.get('mix')` = `{project, at, sections: [{key, name, bars, loud, lead, squeeze, tone, tracks}], lift, found}` after every check-up.

## Tests

- `node --test test/tools/doctor.test.mjs`: ear, foretelling, judgement, words, without a browser.
- `node test/tools/doctor.cjs`: the panel, in four sizes.
- `node --test test/tools/finish.test.mjs`, `node test/tools/doctor-finish.cjs`: the finished sound, computed and with the real engine.
- `node test/tools/doctor-hears.cjs`: five of the trials with the real engine.
- `node test/doctor-trials.cjs 0/3` (`1/3`, `2/3`, at the same time): all 83 mixes, about 12 minutes; not part of `all.sh`.

## Not yet

- The highest peak is that of the pieces that were heard. With a strong guide the whole of week 01 reached +0.2 dBTP at one other place; its samples never go above the ceiling.
- A whole-song look at anything but level: mud or a clash that is only in the bridge goes unheard.
- With an instrument on solo it asks to switch solo off first.
- A fix for hollow sound: it is only named.
- Firefox cannot render the instruments apart, so there it says so.
- What drive and compressor do is not foretold: the engine measures fixes on such channels again, but the choice between them is less sure.

## What the person decided

`say.js`. A level the person moved by hand (every step Undo knows that no tool proposed, `byHand`) by 2 dB or more is a decision. A finding whose fix would go against it becomes a question with "Yes, leave it", is left out of "Fix everything", and after a yes is not asked again until the level moves or another song opens. `spoken` turns sizes into plain words, with the number small behind.

A limiter the person has on the whole mix gives its place to the finish's own (two in a row press the same peaks twice) and comes back with "Take it off". A song does not get softer than it was, unless that would take more than 5 dB off its peaks on average (or more than the person's own limiter took) or the guide song is softer; then the panel says so.

Highest peak: the true peak of everything the check rendered. Above −1 dB it is marked, because making an MP3 raises peaks by up to about 1 dB (a drill beat at −0.3 dB became +0.4 dB). A render in which nothing moves for 20 seconds is given up and tried once more (`patient` in `checkup.js`).

## How it sounds elsewhere

`../speakers.js` holds typical curves of a phone, a laptop, a car and one earphone, and `Speaker`, which the player hangs behind the engine: only what one hears goes through it, no file. `app.player.setPlace('phone' | 'laptop' | 'car' | 'earphone' | null)`, `app.player.place`, event `place`. The curves are models made after published ranges, not the measurement of one device.

What is lost there, and the way to get it back, for any tool (a clip before it is saved, for one):

```js
import { elsewhere } from './doctor/elsewhere.js';
const r = await elsewhere(project, { place: 'phone', signal, on: share => {} });   // 2 to 8 s; from and to in beats: the four bars of the hook that were measured
r.lost   // [{ id, name, loss, behind }], worst first: by how many dB an instrument falls back against the whole mix there (6 or more), and how far it is behind it then
r.falls  // by how many dB the whole hook is softer there
r.full   // a bass gets lost and its channel has no room for another effect
r.fix    // null, or { id, title, project, lost, proof: { loss, low, loud } }: lost: what else still gets lost then; the song with overtones for the bass, measured again; low: change below 120 Hz in dB, loud: of the whole mix in LU
```

It throws `solo` or `empty` as the check does, and `NotSupportedError` where instruments cannot be computed apart (Firefox). Only a bass of notes gets a fix, and only one per call: the worst. A fix that does not hold in the proof (3 dB better at least, or 1 dB where that brings it below 6, 1 dB below 120 Hz and 0.5 LU at most) is not offered. `said(r)` in `away.js` puts it into words.

The effect is `studio_over`: the lows of the bass, levelled, bent, cut below 320 Hz and added to the untouched sound at the bass's own level. `small.js` works out how much is needed: the fall at most 5 dB, the whole mix at most 0.47 LU louder. A bass that a phone cannot play is no fault of the mix: it has a card of its own and never counts among the things to look at.
