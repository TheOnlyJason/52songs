# Project Brain

What every tool of the studio knows about the song and about the person. A tool reads `app.brain`, and writes down what it learns there. The files `keys.js harmony.js facts.js
checks.js corrections.js habits.js insight.js` are pure: they take a project, never change it, and run in Node. Their results are remembered per version of the project, so ask as often as you like.

## Asking about the song

```js
const f = app.brain.facts;                       // the version on screen; facts(project) from facts.js for any other
f.key 'Gb major'   f.scale ['Gb','Ab','Bb','Cb','Db','Eb','F']   f.bpm  f.meter  f.bar (beats)  f.bars  f.seconds
f.heard            {key: 'D major', sure: 0.8, fits: 0.44, agrees: false, pitches: 7}   what the notes say about the key; agrees false: the key that is written is probably wrong. null: too few notes
f.sections[3]      {i, id: '3/0', name: 'Chorus 1', kind: 'hook', from, to (beats), bars: [35, 51], hook: true, energy: 0.93, plays: ['vocal', 'bass'], key?: 'F# major', by?: 'you'}
f.tracks[0]        {id, name, role, kind, part: 'bass', low, high, perBar, poly, plays: [[7, 25]], vol, pan, mute, solo, effects: ['reverb'], slots, strip, duck, sound, by?}
f.drums            {track, kick, snare, hat, open: row numbers on that track or null, parts: {kick: {track, row}, ...}, by: {snare: 'part'}} or null
f.mix              {vol, effects, strip}        f.ducks [{track, by, row, db, ms}]   who makes room for whom
f.chords           see below
```

- `kind` of a section: `intro verse pre hook bridge break outro other`. Ask for `kind`, not for the name; `hook` is true for every hook.
- `energy`: how much sound there is, against the fullest section, as an amplitude (0.5 = 6 dB less). Worked out from levels, density and who plays; on the two finished songs it follows
  the measured loudness, except that it does not hear a closed filter. `key` on a section: its notes are in another key than the song.
- `part` of an instrument: `vocal backing lead arp keys chords pad bass drums perc fx`. Use it instead of `role`: a new instrument has the role `keys` whatever it plays; `part` looks at name and notes.
- `drums.parts` finds the kick, snare, hat and open hat also when they are on different tracks. `by`: found by the `name` of the row, by its `sound`, or by the `part` it plays
  (hits on the back beat stand for the snare, the busiest row for the hat).

```js
import { chordsOf, chordAt, readChord, chordName } from '../brain/harmony.js';
chordAt(p, 140)    {at, len, name: 'E5', root: 4, kind: '5', pcs: Set{4, 11}, bass: 4, sure: 0.8, full: Set{4, 11, 8}, by?: 'you'}
```

- At least one entry per bar, more where the harmony changes inside it. `name: null`: no harmony sounds. `sure` below 0.4: a guess, from a melody alone or a bass alone; say "probably" or do not mention it.
- `pcs`: the notes that belong to it; `bass` may lie outside them (`Cb/Db`). `full`: the same with the third that the key gives a chord without one: use this to choose notes for a melody.
- What sounds as a minor third is never read over as a major one (`minorOn`), also when it sounds elsewhere in the bar only; `aug` needs all three notes. In minor the note a half step under the key note belongs (`belongs()` in `../theory.js`: chord reading, checks, piano roll, Claude's check); the scale itself (`key.pcs`), to which notes are moved, stays the natural one.
- Kinds: `'' m 5 7 maj7 m7 sus2 sus4 7sus4 6 m6 add9 madd9 maj9 m9 9 dim m7b5 dim7 aug mmaj7`.
- `keys.js`: `spell(11, parseKey('Gb major'))` -> `'Cb'`, `scaleOf(key)`, `readKey('f#m')` -> `'F# minor'`, `hearKey(tones, roots)`.

## What sounds wrong

```js
app.brain.checks(project, [[from, to]])          // both may be left out; checks(p, spans) in checks.js
[{kind: 'rub', bar: 38, bars: [38, 42], at, len, tracks: ['vocal', 'pad'], notes: ['F4', 'E3'], text: 'Lead vocal has F over C in bars 38, 42: it rubs against the E of Synth chords', weight: 0.85}]
```

`rub` a tune or bass against its chord, `bass` two low notes at once, `layers` two instruments of the backing against each other, `key` a note from another key that leads nowhere. Worst first; passing notes,
suspensions that resolve and blue notes that come back are left alone. Quiet on the two finished songs. Use it on what you are about to propose: compare with the checks of the version before.

## Correcting

What the person says wins, in `facts`, `chordsOf` and everything built on them. Each is a step that Undo takes back, is kept with the song, and goes along when sections are moved or copied.
An operation that puts bars in or takes them out inside a section, or transposes the whole song, hands its result through `carried(before, after, bar => new bar or null)` or `transposed(after, semitones)` of `corrections.js` (`ops.js` does).

```js
app.brain.setKey('F# minor')          app.brain.setChord(36, 'Emaj7')   setChord([36, 40], null)      // null: back to what the notes say; 'C G/B': two chords that share the bar
app.brain.setKind(3, 'hook')          app.brain.setPart('guitar', 'lead')
app.brain.corrections                 // [{what: 'chord', where: 'Bars 36, 40', now: 'Emaj7', was: 'E', undo(project)}]
```

In a project: `brain: {notes: [...], chords: {'3/0:1': 'Emaj7'}, kinds: {'1/0': 'hook'}, parts: {pad: 'lead'}}`; `3/0:1` is the second bar of section number 3 (its number `i`, copy `k`). The key is `project.key`; `brain.key` is the one before the person corrected it.
The pure forms are in `corrections.js` (`setChord(p, bars, name)`, ..., `likeBar(p, bar)`: the bars with the same chord).

## Aims, wishes, facts

`app.brain.notes` -> `[{i, text, by: 'you' | 'claude' | 'studio', kind: 'aim' | 'wish' | 'fact', at}]`; `note(text, {by, kind})`, `unnote(i)`. They stay with the song.

`app.brain.aims` -> `['hook', 'vocal']`: the same in words a tool can use, read from the person's aims and wishes: `hook` (should hit hardest), `vocal` (on top), `bass` (felt), `space`, `warm`, `bright`, `raw`, `clip`
(made for a short clip). A sentence that says no ("not too loud") gives none, so read `notes` as well when words matter. `AIMS` in `insight.js` has them with their sentences. Empty: nothing was said; then a tool does what is usual.

## Habits: telling and asking

Report what the person did, once, when it is settled: after they kept or took back something, not on every click. Only short words, numbers and yes or no are kept (40 letters at most, 14 fields); never send what the person wrote.

```js
app.brain.learn('ghost', { kept: 3, of: 4, role: 'lead', density: 5, than: 8 })     // Ghostwriter: of 4 bars offered 3 stayed; 5 notes per bar where the loop has 8. density may also be 'sparse' or 'busy'
app.brain.learn('take', { tool: 'doctor', kept: 2, of: 3, about: 'bass' })          // any tool that proposes: how many of its changes stayed, or kept: true or false for the whole. tool: chat ghost arrange doctor sounds jam rack tune
app.brain.learn('after', { tool: 'chat', what: 'softer' })                          // what they changed by hand afterwards: softer louder shorter longer fewer more lower higher earlier later slower faster
app.brain.learn('swing', { amount: 58 })                                            // the swing they settled on, in percent; 50 is straight
app.brain.learn('sound', { kind: '808', sound: '808-deep', name: 'Deep 808', wish: 'darker' })   // a sound they kept; wish, when they asked for it: darker or brighter
```

`role` and `about` are parts of an instrument (`facts.tracks[i].part`). The page itself reports volumes set by hand (`level`), the grid (`grid`) and tempo and key of the person's own songs (`song`): do not report these.
Any other event is kept too and can be asked for as a number, but makes no sentence; a new sentence belongs in `found()` in `habits.js`.

```js
app.brain.habits()                // ['I like dry vocals', 'Keeps sparse ideas: 8 of 9, busy ones 1 of 7', 'After a change by Claude, often turns it down: 6 of 9']   for what Claude is told
app.brain.taste('ghost.density')  // 0.7   a number for the tool itself; undefined while too little is known: then use your own default
```

| taste | what comes back |
|---|---|
| `ghost.density` | notes per bar they like, against the loop (1 = as many, 0.3 to 2.5) |
| `ghost.keep`, `ghost.keep.bass` | how likely an idea is kept, 0 to 1, for all instruments or one part |
| `take.keep`, `take.keep.doctor` | the same for the changes of the tools, or of one |
| `tempo`, `tempo.range`, `key.minor` | of their own songs: the middle, `[low, high]`, the share in minor |
| `swing`, `grid` | percent; `'16'`, `'8'`, `'3'`, `'bar'`, ... |
| `sound.808` | the id of the sound they go back to |
| `level.bass` | by how many dB they usually move that part by hand |
| `after.what`, any `event.field` | the usual value of a field that was reported at least four times |

A sentence needs enough cases to be more than chance (at least 90 % sure), so the first ones come after four to a dozen decisions of the same kind. The person sees each with its evidence, can forget it (learning starts over; other habits stay) or say it is not true (it never comes back), and can write
their own: `habitList` -> `[{id, text, evidence, sure, by?: 'you'}]`, `forget(id)`, `forget(id, true)`, `state('I like dry vocals')`. What they wrote themselves comes first and weighs most.
Kept in the browser (`52songs-studio/habits`) and at `data/users/<id>/habits` in the page's database, which only that person can read; two devices are put together, and what was forgotten on one is forgotten on both.

## Their last songs

For every song of their own the page keeps a record (`songs.js`), about 500 bytes, with the habits and as private as they are: key, mode, tempo, meter, instruments, kit, chords of the hook and the verse by degree, form, and whether the tune is theirs. No title, no word. It also keeps what the page had put in (`given`), what they took out by hand (`out`) and what they added (`mine`); a change that was turned down counts for what it would have brought.

Songs that somebody else made do not count: those from a link, and recordings that were taken apart (`project.year` 0).

**Whoever chooses for them asks here**, with a few options instead of one: least like the last eight songs they worked on, most like what they keep. A style that was only pressed and listened to counts for less than half, and Claude does not hear of it.

```js
const [best] = app.brain.choose([
  { id: 'dusty', band: ['tune:strings', 'chords:piano', 'pad:organ'], mode: 'minor', bpm: 66, hook: '0m 8 3 10' },   // a cast: only what it knows
  { project, traits: app.brain.traits(project) },                                                                      // a whole song
], { open: false });          // open: true leaves out the song that is on the screen, for a choice inside it
best.option                   // [{option, score, like: 0..1 how much of it the last songs had, for: ['guitar'], against: ['strings']}], the best first; without any songs in the order they came
app.brain.courses(week)       // the courses of the other songs, lines of shapeOf() in arrange/shape.js, at most twelve, the latest last; null while none is known
app.brain.known               // for Claude: five lines at most, '' while there is nothing
```

`band` is `part:family`. Parts: `tune backing chords keys arp pad bass`. Families: `strings voices harp bells organ` `electric piano` `piano guitar brass wind 808 bass plucks pads synth keys` (`familyOf(track)`). Chords are degrees counted from the key in semitones, `m` for minor.
Only what an option and a record both tell is compared. Players and chords weigh most, then the mode, then form, key and tempo. Major or minor counts as a liking only where the key was theirs (their own tune, or changed by hand): that a style came in major says nothing about them.
It chooses among what it is given. With one cast for a style every choice is the same.

## A guide song

A song the person loves, measured once: `app.brain.guide`, or null. It is kept with the project (`project.brain.guide`), so it is there on every device and Undo knows it. The recording itself is never kept,
and nothing in here lets anybody play its melody, words or beat again. Read it through `app.brain.guide` (or `guideOf(project)` in `guide.js`): that one is checked and complete. A field is null when it was not clear.

```js
app.brain.guide = {
  v: 1, name: 'My favourite', at: 1766520000000, seconds: 187.3,
  bpm: 104, bpmSure: 0.8, others: [52, 208],     // sure 0..1; others: tempos that could be meant instead. bpm null: no steady beat
  steady: 0.95,                                  // 1: one tempo from beginning to end; below 0.5 bars are only rough
  bar: 4,                                        // beats of a bar: 4, 3, or 2 slow ones of three quick notes each (6/8)
  first: 0.52,                                   // the second at which the first bar begins
  key: 'F# minor', keySure: 0.6, keyOther: 'A major',   // keyOther: the relative key, when it could be that one as well; else null
  loud: -9.8, peak: -0.1, range: 5.2,            // LUFS of the whole song (frames of 46 ms), dBFS, dB between its quiet and its loud parts
  tone: { rumble, low, mud, warm, body, bite, air, top, bright },   // shares of the power, the zones of doctor/measure.js; bright = top / warm
  bands: [39 numbers],                           // dB of every band of doctor/ear.js against the whole, as heard: balance only, not level
  wide: 0.21, wideLow: 0.02,                     // share of the sound that differs left and right (0 mono, 0.5 as much as in the middle), and the same below 200 Hz
  hook: { loud: -8.9, tone, bands, wide },       // the same for its strongest section
  drums: { busy: 3.1, low: 1.4, swing: 0.56, sure: 0.7 },   // how many clear onsets in a beat, low ones (kick, bass) in a beat; swing: where the off-beat 8th or 16th falls, 0.5 straight to 0.67 triplet, null when unclear
  sections: [{ from: 0.52, to: 18.98, at: 1, bars: 8, kind: 'intro', sure: 0.5, energy: 0.42, loud: -14.1, same: 0 }],
  sounds: { 0: { loud, tone, bands, wide } },    // the same as `hook` for every kind of section, by its number `same`
  curve: [0.31, 0.33, ...],                      // energy of every bar
}
```

- `sections[i]`: seconds, first bar (from 1) and bars. `kind` as in `facts.sections` (`intro verse pre hook bridge break outro other`), a guess from level and repetition, `sure` 0..1. `same`: sections with the same number sound alike.
- `energy` and `curve` are measured amplitudes against the loudest section (0.5 = 6 dB less). `facts.sections[i].energy` is reckoned from notes and levels and has less contrast (week 1: verse 0.76, measured 0.56), so compare where the
  two rise and fall, never the numbers: a verse does not need thinning because its guide says 0.5.
- "Shape like": `sections` and `curve`. "Balance like": `hook.bands` or `hook.tone` against the open song's hook; `loud` for the level. "Groove like": `drums` and nothing more: it says how busy and how swung, not where the hits are.

`app.brain.learnFrom(file, {on(0..1), signal})` measures a file (`study.js`, in a worker) and keeps the result; `app.brain.setGuide(null)` lets it go. Both are steps that Undo takes back.
The person can correct it: `retimed(g, bpm)`, `rekeyed(g, key)`, `renamed(g, i, kind)` in `guide.js` give a new guide for `setGuide`. A section they named has `by: 'you'` and `sure: 1`; `hook` then tells about the hook they chose.

How well it hears, a song of three minutes in about 5 s:

- 56 made-up songs with known truth (drum samples with synthesised bass, chords and tune; 70 to 178 BPM, 3/4 and 4/4, swing, silence, drifting tempo, very loud and very quiet): the tempo or its half or double right in every one that keeps a
  tempo, beats of a bar right, the key right in 53 of the 54 with notes, the last one names the right key second. Loudness within 0.6 dB of ffmpeg's ebur128. Limited very hard (peaks cut by 6 dB), verse and hook flow into one.
- Weeks 01 and 12: both keys; of 19 places where a section begins 18 to the bar, and four more cuts inside sections. The method was tuned on all of these, so real records will come out less well.
- Three quick beats (from 126 a minute) are counted as one slow beat, two to a bar: week 12 reads 52 in 6/8, not 156. In a fast waltz the chords change with any group of three, in 6/8 with every second one (`PAIRED`: 0.72 and more in six excerpts of week 12, 0.37 and less in four made-up waltzes). The person can switch between the two.
- Half and double tempo cannot be told apart by listening: slow songs often read double. The tempo of the open song decides when it is close to one of the two, else the person can switch (`choices`, `retimed` in `guide.js`).
- Not tried: commercial and live recordings, sung vocals, 5/4, 7/8. Names of sections are guesses.

## What was measured, what stands out, what is different

```js
app.brain.hear(project, 3, { db: -14.2, tracks: { bass: -19.1 } })   // a tool that has listened (Mix Doctor) writes down the level of a section; more fields are welcome
app.brain.measured(3)       // the same for section 3 as it is now; null: nobody listened, or it sounds different by now. After Undo it is there again
app.brain.outstanding       // [{id, kind: 'look' | 'next' | 'is', text: 'Chorus 1 is not fuller than Verse 1', bars: [35, 51], do?: {key: 'A minor'}}]
```

`look`: worth a look, the weightiest first (hook not fuller than its verse, no bass, no drums, nobody has the melody, empty bars, another key than the notes, something on solo or muted, the worst of `checks`); none on the two finished songs. `next`: a song of only one part, what it has and still lacks, in the words of Ghostwriter's Next. `is`: what the song is made of.
The `look` items come in the order a listener would notice them: something on solo, empty bars, wrong notes, a hook without drums or tune, sections without bass, a hook that does not lift, muted instruments, then what only the tools go by (the key).

```js
app.brain.canMend(item)     // cheap: is there a way at all for this kind of point
app.brain.mend(item)        // {project, title: 'Bass in Verse 2', from, to} or null: the whole song put right, and the beats to listen to. Up to 0.3 s, so ask when the person does, not in a loop
```

`mend.js` tries its ways in order and gives only one after which the point is gone and nothing as weighty has come in its place (measured levels are not redone: a hook is judged by the reckoned fullness). Bass, drums and tune are taken over from
where the person has them play already, empty bars are cut out, a wrong note moves to the likeliest pitch, a flat hook is played fuller or its verse softer. Tried on 44 single wrong notes in both finished songs: all gone, 33 back at exactly the pitch
they had. It finds nothing for a tune that lies wrong as a whole or an instrument that is not on the timeline. Offer the result through `app.takes.propose`.

Give all sections in one go: a hook is compared with the verse before it, with measured levels as soon as both have one, and says so. Measurements last until the page is closed. What Mix Doctor leaves in `heard.get('mix')` is found by `measured`, too: the hook and the verse it listened to, with `tone`, `lead` and `tracks`.

A recording that is sung in another key than the song is a `look` item with `voice: {by, key}`: `transposed(by, key)` brings the song to the voice. `voices.js` takes the sung notes from Pitch and time (`app.tune.voice`): those it has found already, else, while
the panel is open, one recording after the other. It speaks from 8 notes and 4 seconds on; whether the key is another one is decided by `foreign` of Pitch and time, so both say the same.
A recording that was just made is read at once, whatever is open: a voice beside the key is offered to be moved, and in an empty song (`keyIsOpen`: nothing but drums, and nobody has named the key) the first tune decides the key
(`keyOfTune`: 2823 of 3000 made-up tunes right, 104 with the same notes under the relative's name, 73 that fit two keys equally well). It is one step for Undo, and settled before "Fix it to the key" asks for the key. A voice a fifth away shares six of seven notes and may go unnoticed.
Tried with made-up voices only, flat and wavering ones included. A muted lead or vocal beside a recording that plays is taken as wanted.

`visits.js` keeps a small picture of each song in the browser (`52songs-studio/w01/visit`). After more than half an hour away a new visit begins; the panel then tells what is different since, and what was done in the visit before.

## The panel

`panel.js`: the song, a verdict and what stands out, what is different, the parts of the song (each opens to its kind and chords; "Show the chords" shows all rows), wishes, a guide song, habits, corrections, instruments.
It is meant to be read in half a minute by somebody who knows no theory: times in minutes and seconds, chord names only on request. Another key chosen there does nothing by itself: the person decides between moving the whole song
(`transposed(by, name)`, the operation `key`, drums stay) and only correcting the name (`setKey`). Each block is drawn again only when what it shows is different; what somebody is typing stays.
The kind of a section and the part of an instrument are in the menus on the timeline as well. Tests: `test/tools/brain.test.mjs`, `brainhabits.test.mjs`, `braininsight.test.mjs`, `brainguide.test.mjs`, `brainvoices.test.mjs`, and `brainpanel.cjs`, `brainvoice.cjs` in the browser.
