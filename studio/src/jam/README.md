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
| `voice.js` | the browser's speech recognition. Allowing it the first time loads the page again |
| `keep.js`, `best.js` | what stays: `chapterOf(jam)`, the strongest `moments`, `songOf` in the studio's format; the list on the stage, hearing it again, the zip for FL Studio. Kept until the page is closed |

**Time.** `Jam` counts in the band's beats, laid out half a beat at a time (`clock.laid`). What is laid never moves; the next half beat leans towards the person by at most 7 %. The person's notes are timed by when they sound, on the engine's clock.
**Coming in.** Hi-hat when 97 % of what is plausible agrees on where beats and half beats are (or 80 % twice running); kick when the beat itself is clear; the bass on a downbeat when the key is clear or, for riffs of two or three notes, after 18 beats; keys two bars later.
**Chords.** A chord that was struck counts over the usual one (`chordOf`): the band corrects itself half a beat after a surprise. What follows bars like the last ones is remembered (`remember`), so a blues of twelve bars is known from its second round. Without either, the bass leaves out the one and listens first. Keys never strike half a step beside a note that sounds.
**Another key.** The same tune higher or lower is recognised after five notes (`shifted`); anything else that does not belong makes bass and keys wait until the key is clear (`turned`).
**Tests.** `jam-lead.test.mjs` (moves), `jam-keep.test.mjs` and `jam-best.cjs` (moments, songs, files), `test/tools/jam-hear.test.mjs` (chords, blues, rests, new keys) and `jam-hands.cjs` (keys, menus, leaving, sound taken away); `test/tools/jam.test.mjs` with `jam-players.mjs` (riffs, people) and `jam-try.mjs` (plays them together, `judge`); `jam.cjs` in the browser, measures the sound itself.
