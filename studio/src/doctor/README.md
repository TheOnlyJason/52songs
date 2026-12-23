# Mix Doctor

Listens to the hook and a verse, every instrument apart, says in plain sentences what gets in the way of what, and offers a change that has been measured to help. Nothing is asked of Claude and nothing leaves the page.

## How a check-up runs (`checkup.js`)

1. `stretch.js` picks the loudest hook and the first verse, at most 20 seconds of each. A song without such sections: its fullest and its thinnest part.
2. `renderParts` (`src/render.js`) renders them with every instrument apart and the kick once more by itself (option `aside`: heard beside the mix, not in it).
3. `ear.js` turns every sound into frames of 46 ms and 39 bands (sixths of an octave below 200 Hz, thirds above), power left, right and in common. `measure.js` reads the mix from that, `examine.js` compares with the limits (`LIMIT`) and words the findings, worst first.
4. `remedy.js` tries changes a mixing engineer would try, the gentlest and the taking back of one's own settings first. `change.js` foretells each in the bands, without rendering. A change counts only when the trouble is gone or at least halved and nothing else gets worse (`better`).
5. The engine renders the changed instruments of all fixes in one go, and each fix is judged again by that. One that does not hold is not offered.

6. `survey.js` puts six seconds of every section one after the other (`medley`), renders them in one go and compares: sections of one kind that differ by more than 2.5 dB (the last hook may be 4.5 dB louder), and any section more than 1.2 dB above the loudest hook (`JUMP`). The pieces agree with the whole song to about 0.5 dB. A hook that is too soft makes others look too loud: then only the hook is raised.

Everything but the rendering happens in `worker.js`. `index.js` is the panel, `chart.js` the picture.

`check(project, {notes, signal, on, render, fixes})` gives `{found, vitals, heard, mend(), close()}`: see the comment there. `mend()` works through all findings, each on top of the last, and has the result heard again.

## What it finds

| kind | measured | limit |
|---|---|---|
| `clash` | how much of the kick comes through the bass at the hits, 28 to 130 Hz (bits, added up over the bands) | below 13.9 |
| `masked` | the lead against everything else, 300 Hz to 5 kHz | below −3 dB, or hardly a band free |
| `lift` | hook against verse, loudness | below 1.7 dB; 2.6 when a note in the Brain says that the hook should hit hardest |
| `lost` | an instrument that comes through nowhere, wherever it plays | |
| `limiter` | how far and how often the limiter presses | 0.15 dB on average |
| `mud` `harsh` `dull` `boomy` `rumble` | shares of the sound in a zone | |
| `jump` | a section against the others of its kind and against the hook | 2.5 and 1.2 dB |
| `lopsided` `hollow` | left against right, and what the two have in common | 2 dB |

The limits lie between the two finished songs and the faults of `test/doctor-faults.cjs`. After a change of a limit or of a measurement run the trials.

## What the panel remembers

A song that a fix of the panel made is known by the project object itself (`known`), with the steps in it. So Undo and Redo move the cards, too, and any other edit makes the check out of date. "Take back" builds the song that was heard again with the remaining steps. Every change is a take (`app.takes.propose`).

`app.brain.heard.get('mix')` = `{project, at, sections: [{key, name, bars, loud, lead, squeeze, tone, tracks}], lift, found}` after every check-up.

## Tests

- `node --test test/tools/doctor.test.mjs`: ear, foretelling, judgement, words, without a browser.
- `node test/tools/doctor.cjs`: the panel, in four sizes.
- `node test/tools/doctor-hears.cjs`: five of the trials with the real engine.
- `node test/doctor-trials.cjs 0/3` (`1/3`, `2/3`, at the same time): all 83 mixes, about 12 minutes; not part of `all.sh`.

## Not yet

- A whole-song look at anything but level: mud or a clash that is only in the bridge goes unheard.
- With an instrument on solo it asks to switch solo off first.
- A fix for hollow sound: it is only named.
- Firefox cannot render the instruments apart, so there it says so.
- What drive and compressor do is not foretold: the engine measures fixes on such channels again, but the choice between them is less sure.
