# Project Brain

What every tool of the studio knows about the song and about the person. A tool reads `app.brain`, and writes down what it learns there. The files `keys.js harmony.js facts.js
checks.js corrections.js` are pure: they take a project, never change it, and run in Node. Their results are remembered per version of the project, so ask as often as you like.

## Asking about the song

```js
const f = app.brain.facts;                       // the version on screen; facts(project) from facts.js for any other
f.key 'Gb major'   f.scale ['Gb','Ab','Bb','Cb','Db','Eb','F']   f.bpm  f.meter  f.bar (beats)  f.bars  f.seconds
f.heard            {key: 'D major', sure: 0.8, fits: 0.44, agrees: false}   what the notes say about the key; agrees false: the key that is written is probably wrong. null: too few notes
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

```js
app.brain.setKey('F# minor')          app.brain.setChord(36, 'Emaj7')   setChord([36, 40], null)      // null: back to what the notes say
app.brain.setKind(3, 'hook')          app.brain.setPart('guitar', 'lead')
app.brain.corrections                 // [{what: 'chord', where: 'Bars 36, 40', now: 'Emaj7', was: 'E', undo(project)}]
```

In a project: `brain: {notes: [...], chords: {'3/0:1': 'Emaj7'}, kinds: {'1/0': 'hook'}, parts: {pad: 'lead'}}`; `3/0:1` is the second bar of section number 3 (its number `i`, copy `k`). The key is `project.key`.
The pure forms are in `corrections.js` (`setChord(p, bars, name)`, ..., `likeBar(p, bar)`: the bars with the same chord).

## Aims, wishes, facts

`app.brain.notes` -> `[{i, text, by: 'you' | 'claude' | 'studio', kind: 'aim' | 'wish' | 'fact', at}]`; `note(text, {by, kind})`, `unnote(i)`. They stay with the song.
