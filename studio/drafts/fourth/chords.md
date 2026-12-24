# Chord names after "The key is read wrong" (finding 19)

Weeks 1 and 12, the 16 styles built to whole songs, weeks 2, 4, 9, 13, 24, 33, 40 and 49 of the year. `node studio/test/tools/chords-measure.mjs FILE`, before and after, then with both files. Old name -> new name: the notes under it [beats].

```
Reggaeton, G minor
  Daug -> Bb/D: Nylon guitar: Bb D; Strings: D Bb  [beats 1.1 1.2 1.3 1.4]
Synthwave, E minor
  Baug -> G/B: Choir: B G  [beats 1.1 1.2 1.3 1.4 2.1 2.2, 8 in all]
Year 24, E major
  D#aug -> B/D#: Warm pad: D# B  [beats 3.1 3.2 3.3 3.4]
  C#aug -> A/C#: Warm pad: C# A  [beats 4.1 4.2 4.3 4.4]
20 of 7558 beats have another name
```

All other names stay. The Caug that is left (R&B, Ab major) has C, E and Ab in four instruments. The case of the tester (C minor, C and Ab in the 808, D and Eb above) is a test in `test/tools/brain.test.mjs`; the exact 808 line was not in the picture, so it is rebuilt: it gave Caug and an idea with an E before, Cm and Ab and no E now.
