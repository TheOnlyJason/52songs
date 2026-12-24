# Are the tunes Claude writes worth asking for?

24 December 2026. `../../../test/outside.cjs` put a real model behind the page: fresh Sonnet subagents, one try each, who knew only what the page sends (the page asks for the tier `default`). Fresh readers marked every tune from 1 to 10 without knowing that there were two kinds: notes, chords and kick in one notation, no titles, another order for each reader. Nobody has listened. A tune's marks are of readers who are models, too.

## What asks a model in src/ghost

Two buttons, neither ever tried with a real answer before: "Ask Claude for one more" in Five tunes, and "Ask Claude for an idea" in a loop. (`outside.cjs` could not even show such a question: both send plain text, not a conversation. Mended.) "More like this", the finishing of a loop and a second voice are made by the page itself. All 16 tunes and both loop ideas (a melody, a drum groove) were taken by the page at the first try. The loop ideas were only tried for being taken, not judged.

## The marks

| | hooks | readers | Claude | the page's five | chant and off the beat | kept |
|---|---|---|---|---|---|---|
| round 1 | R&B, disco, pop punk, ballad, year 13 and 40, a hummed loop, week 12 | 4 | **7.1** (8 tunes) | 5.8 (38) | in the five: 5.0 and 4.7 | Claude 17 of 32 |
| round 2, page with three new plans | house, boom bap, amapiano, trap, year 9, 33 and 49, week 12 | 4 | **7.3** (8) | 5.6 (40) | 5.0 (12, beside the five) | Claude 14 of 32 |
| round 3, set of five from what held in both | pop, lo-fi, drill, afrobeats, synthwave, drum and bass | 3 | not asked | new set **6.1**, old set 5.6 | 4.2 and 5.2 | new 10, old 7, in both 1 |

Every reader put Claude's tunes above the page's, in both rounds. But the best tune the page has for a hook is often as good: the big leap beat Claude's in trap and year 9, one high note in house and year 40, back to the start in disco.

By kind, round 1 / 2 / 3 (new set): one high note 7.3 / 6.9 / 6.5, back to the start 7.1 / 5.5 / 6.3, the big leap 6.4 / 7.3 / 5.3, the answer goes up 6.3 / 6.9 / 5.7, one note with a twist 5.0 / 4.8 / 4.2, off the beat 4.7 / 4.9 / 5.2. In rounds 1 and 2 a kind has between 4 and 32 marks: a difference of half a mark is chance.

## What was changed

- The set of five: no more "One note, one twist" (it was played first) and "Off the beat"; one high note is heard first. Only for eight bars in 4/4; other hooks still have the older kinds.
- The highest note is found before the others: in D and G major "One high note" could not be made at all.
- A last hook in a higher key with a chord of its own: the tune now bends there. Before, one wrong note made the page throw away nearly every idea ("More like this" found nothing in year 13).
- The question to Claude, three things the readers or the answers named: that beats fall into three (week 12: "the snap fights the triplets", 5.0, then 7.5; one tune each, so no proof), an end that the last chord allows (one bar 8 rubbed), a tune and no broken chord ("sounds like an exercise"). Bar lines in the examples.
- "Ask Claude for one more" stands before "More like this".

## What failed

Three plans built after the readers' reasons for Claude's tunes: a figure that begins with its long note and climbs step by step (4.3), goes down with the chords and then up (5.0), ends low and then high (5.7). "The same dotted neighbour-note plan with a long note in bars 4 and 6: correct, but interchangeable." The recipe is not what makes them good. They are gone.

What the readers say of the best ones, in all rounds: a figure of three to five notes with its own rhythm, changed once, in bar 5 to 7, so that the high note answers something; gaps; two bars to come home.

## The three best of all

Five tunes share 8.0; the second and third here were ahead by the four single questions.

**"Little turn toward home", by Claude: 8.75**

```
R&B, Ab major, 70 beats a minute, 4 beats in a bar, 8 bars, sung once and then once more
Chords: bar 1: Dbmaj9 | bar 2: Caug | bar 3: Fm9 | bar 4: Eb9 | bar 5: Dbmaj9 | bar 6: Caug | bar 7: Fm9 | bar 8: Bb9
bar 1: 2 C5 (0.5), 2.5 Db5 (0.25), 2.75 C5 (0.75), 3.5 Ab4 (1)
bar 2: 2 C5 (0.5), 2.5 Db5 (0.25), 2.75 C5 (0.75), 3.5 E4 (1)
bar 3: 1 G4 (1.5), 2.5 Ab4 (0.5), 3 C5 (1)
bar 4: 1 Bb4 (2)
bar 5: 2 C5 (0.5), 2.5 Db5 (0.25), 2.75 C5 (0.75), 3.5 Ab4 (1)
bar 6: 2 C5 (0.5), 2.5 Db5 (0.25), 2.75 C5 (0.75), 3.5 E5 (1)
bar 7: 1 F5 (1.5), 2.5 Eb5 (0.5), 3 C5 (1)
bar 8: 1 C5 (0.5), 1.5 Bb4 (0.5), 2 Ab4 (2.5)
```

**"Leave the Light On", by Claude: 8.0**

```
folk kitchen waltz, F major, 105 beats a minute, 3 beats in a bar, 8 bars, sung once and then once more
Chords: bar 1: Bb/F | bar 2: F | bar 3: Gm7/F | bar 4: C7 | bar 5: Am7/G | bar 6: Dm7 | bar 7: C7 | bar 8: F
bar 1: 1 D5 (0.5), 1.5 Bb4 (1), 3 C5 (0.5), 3.5 D5 (0.5)
bar 2: 1 C5 (2)
bar 3: 1 D5 (0.5), 1.5 Bb4 (1), 3 A4 (0.5), 3.5 Bb4 (0.5)
bar 4: 1 G4 (2)
bar 5: 1 E5 (0.5), 1.5 C5 (1), 3 D5 (0.5), 3.5 E5 (0.5)
bar 6: 1 F5 (2)
bar 7: 1 Bb4 (0.5), 1.5 G4 (1), 3 A4 (0.5), 3.5 G4 (0.5)
bar 8: 1 F4 (2)
```

**"Back to the start", by the page: 8.0**

```
disco funk, D minor, 116 beats a minute, 4 beats in a bar, 8 bars, sung once and then once more
Chords: bar 1: Bbmaj7 | bar 2: C | bar 3: Am7 | bar 4: Dm7 | bar 5: Bbmaj7 | bar 6: C | bar 7: Dm7 | bar 8: Dm7
bar 1: 1 C5 (0.75), 1.75 C5 (0.75), 2.5 F4 (1.5)
bar 2: 3 G4 (0.5), 3.5 A4 (0.5), 4 G4 (1)
bar 3: 1 C5 (0.75), 1.75 C5 (0.75), 2.5 E4 (1.5)
bar 4: 3 A4 (0.5), 3.5 G4 (0.5), 4 F4 (1)
bar 5: 1 C5 (0.75), 1.75 C5 (0.75), 2.5 F4 (1.5)
bar 6: 3 G4 (0.5), 3.5 Bb4 (0.5), 4 C5 (1)
bar 7: 1.5 D5 (0.5), 2 E5 (0.5), 2.5 F5 (2), 4.5 E5 (0.5)
bar 8: 1 A4 (0.75), 1.75 A4 (0.75), 2.5 F4 (1.5)
```

## Again

`node make-cases.mjs ROUND`, `outside.cjs serve DIR`, `begin` and `answer` for every case, `sheets.mjs DIR ROUND SEED`, readers with `readers-task.md`, `table.mjs DIR ROUND`. The new-song cases are other songs each time.
