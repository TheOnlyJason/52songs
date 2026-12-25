# Live Jam

A band that hears the person. The thinking is pure (no page, no sound, times in seconds) and is tried out by made-up people in Node; the page adds sound, keys and pictures.

| file | what it does |
|---|---|
| `pulse.js` | the beat: weighs all plausible tempos and phases until one is clear (`weigh`), then follows it note by note (`Pulse.follow`) and keeps weighing in the background |
| `ear.js` | on the band's beats: key, chords, the riff laid on top of itself (`riffOf`), how hard it is played (`Heat`), which notes the band may use (`palette`) |
| `band.js` | what drums, bass and keys play in the next half beat, given a situation. No memory of its own |
| `jam.js` | `Jam`: puts these together. `down/up` for the person's notes, `plan(until, now)` hands out the band's notes once each, `looks` says who looks up and when, `events` what to tell |
| `kit.js` | the sounds, in the song format |
| `stand.js` | an engine in an `interactive` sound context; the person's notes at once, the band's when planned |
| `stage.js`, `figures.js` | the window: keys, touch, MIDI, the clock (every 25 ms, 160 ms ahead), the players, the picture of who played what |

| `leader.js` | `Leader`: what is asked for (`ask`: break it down, build, drop it, just drums, everybody, solo, stop, nod) and what the band dares by itself (`dare`); every move is announced through `jam.looks` two to four beats ahead, or at once when it was asked for. `understood(words)` for the voice |
| `solo.js` | the lead: the person's phrase (`phraseOf`), twisted (`TWISTS`, `answer`), solos, a chord nobody asked for (`surprise`) |
| `back.js` | where in the riff somebody is who got out of step. Pure |
| `voice.js` | the browser's speech recognition. Allowing it the first time loads the page again |
| `keep.js`, `best.js` | what stays: `chapterOf(jam)`, the strongest `moments`, `songOf` in the studio's format; the list on the stage, hearing it again, the zip for FL Studio. Kept until the page is closed |
| `hearing.js` | notes out of sound: pitch by McLeod's normalised difference, an attack or a pitch that stays begins a note, strummed chords from their overtones. Pure |
| `mic.js`, `mic-worklet.js` | the microphone. Without headphones the drummer taps four times: that measures how loudly the loudspeaker comes back (`Leak`) and how late. What is not louder counts only when it is one clear pitch the band does not play (`echo`) |
| `brain.js` | Claude as the leader, when switched on: `report` goes out, `readPlan` takes known moves in reachable bars from the answer, `Leader.brief` plays them. The first question comes from the click, then one every 12 bars and 25 s at most, 8 in a jam, none after a failure. The rules lead whenever there is no plan |
| `reel.js` | the last 20 jams, kept in this browser (IndexedDB `52songs-jams`), the one going on every 20 seconds. Where the browser keeps nothing, `loose` is set and the page says so |
| `crowd.js` | viewers vote on the next move. `Crowd` is the side of the person who plays, `Ballot` the buttons in the panel of everybody else. All of it travels as presence of the capability `room`, because viewers may not send events. One vote for each person; the person who plays always comes first |

**Time.** `Jam` counts in the band's beats, laid out half a beat at a time (`clock.laid`). What is laid never moves; the next half beat leans towards the person by at most 7 %. The person's notes are timed by when they sound, on the engine's clock.
**Coming in.** Hi-hat when 97 % of what is plausible agrees on where beats and half beats are (or 80 % twice running); kick when the beat itself is clear; the bass on a downbeat when the key is clear or, for riffs of two or three notes, after 18 beats; keys two bars later.
**Coming back.** Hands that hesitate stop the riff, not the time (`back.js`). When what was struck does not fit where the band is, but does fit the riff some beats earlier, the band waits (`Jam.back`): the next half beat comes when theirs does, the one moves along, the jam goes on. A single late chord by an eighth is taken as meant until the second one says the same; a pause has to leave a hole; whoever is lost again within six seconds is measured by the riff from before; three times in sixteen beats is another tempo. `Jam.here` (key 1) does the same by order. The jam begins anew only for a tempo more than 13 % away (`nearly`). `slips` remembers where the one was before, `chapterOf` puts the bars of before onto the new bar lines. Rushing (6 % in every fourth bar) is followed about three quarters of the time: `Pulse` knows which places of the beat somebody strikes (`use`), so an early beat is not taken for a sixteenth; two strikes early by the same amount move the band; and who only strikes chords now and then, on the beat, moves it with one. Of several places that fit after a pause, the chord that was due wins, and the low note tells the beat from the eighth after it. `jam-hesitate.test.mjs` has the hands.
**Key.** A key that was shown changes only to one with other notes, and not while the person rests.
**Chords.** A chord that was struck counts over the usual one (`chordOf`): the band corrects itself half a beat after a surprise. What follows bars like the last ones is remembered (`remember`), so a blues of twelve bars is known from its second round. Without either, the bass leaves out the one and listens first. Keys never strike half a step beside a note that sounds.
**Another key.** The same tune higher or lower is recognised after five notes (`shifted`); anything else that does not belong makes bass and keys wait until the key is clear (`turned`).
**Tests.** `jam-mic` (guitar and voice made up in `jam-sounds.mjs`, a loudspeaker in the microphone), `jam-brain`, `jam-crowd`, `jam-tempo`, `jam-lead.test.mjs` (moves), `jam-keep.test.mjs` and `jam-best.cjs` (moments, songs, files), `test/tools/jam-hear.test.mjs` (chords, blues, rests, new keys) and `jam-hands.cjs` (keys, menus, leaving, sound taken away); `test/tools/jam.test.mjs` with `jam-players.mjs` (riffs, people) and `jam-try.mjs` (plays them together, `judge`); `jam.cjs` in the browser, measures the sound itself.

## Shapes

Beats are the band's own count (`jam.beatOf`, `jam.timeOf`), times are seconds since the stage was opened, except in `mic.js`, which uses the clock of `stand.js`.

- **Calls:** `jam.down(t, pitch, level)`, `jam.up(t, pitch)`; `jam.plan(until, now)` gives the band's notes up to then, once each: `{t, who, n, v, d: seconds, x?: drum, up?, over?}`. `jam.looks`: who looks up, for what, on which beat.
- **Note of the person:** `{b, n: pitch, v: 0..1, l: beats held}`. **Note of a player:** `{who, b, n, v, l, x?, up?}`; `up`: comes from so many semitones away, in so many beats.
- **Situation** (`band.js`): `b` the half beat, `bar` beats in a bar, `pos` beat in the bar, `bars` since the band came in, `per` steps in a beat (4, or 3 when swung), `riff` cells, `at(beat)` cell number, `chord(beat)`, `notes` pitch classes of the key, `degree` 0..6 how open the drums are, `held` last chord of the keys, `sounds(b)` what the person sounds there, `you: {mid, busy}`, `fill`, `crash`; from the leader `build` 0..1 with `long`, `stop` or `end` beats since then, `hats`, `sing` the bass is alone, `under` somebody plays a solo.
- **Cell of a riff** (`ear.js`): `{on: 0..1, v, low, ns: Map(pitch -> weight) begins there, hs: sounds there, busy: 0..1}`.
- **Chapter** (`keep.js`), a stretch with one count of beats: `{bpm, one, bar, per, key, came, end, you: [{b, n, v, l, s: sound}], band: [note], marks: [{b, kind}], moves: [{b, kind, to}], heat: [[b, value]], laid: [[b, seconds]]}`.
- **Hearing:** `new Hearing(rate, {down(t, pitch, level, known, dB, single), up(t, pitch)})`, `push(samples, t)` with the time of the first sample.
- **Beat before it is known:** every tempo and phase is weighed (`weigh`): do the notes fall on beats, halves, quarters or triplets, how many beats are empty, are strong and long notes in strong places, is the riff a whole number of beats long. Afterwards a Kalman filter follows the time and the length of a beat, and the weighing goes on behind it.
- **Made-up players** (`test/tools/jam-players.mjs`): `loose` seconds off (standard deviation), `drift` none, wander, faster or slower, `listens` 0..1 how much they go with the band, `level(beat)` times louder, `thin(beat)` share left out, `slips` share of wrong notes, `rest` [[from, to]], `vary` share changed each round.

**Volume.** The stage begins at the listening volume of the page and has a slider of its own; it keeps its own level until the page's volume is changed.

**Level and sound.** The band is about 3 to 6 dB louder than a finished song at the same volume, so that it can be played against; before `half` in `stand.js` was 0.3, up to 5 % of the samples were bent by the soft limit. The drums are the recorded ones of the styles (`LIVE` in `kit.js`, sounds from `rack/kits.js`; `tools/studio_kits.mjs` adds the ride for the jam). `band.js` plays each with a strength that grows with how open the drums are, and that strength chooses the recording; `again()` in `stand.js` lets the takes of one hit go round. How open they are is measured against how the person usually plays, so somebody who plays softly all the time gets the usual drums. All share one room (`MIX`, `send`), except the bass. The feel (`players/`) is not used: the players' own timing is in `band.js`. A song made of a moment has the room and no `feel`, so it plays what was heard, except that its takes are counted from its own beginning.
