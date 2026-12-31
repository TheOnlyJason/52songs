# A new song that nobody has had yet

`another(style, had, seed)` (`next.js`) gives everything `build({ style, own })` needs: beat, fill, tempo, key, chords, tunes, sounds, levels. `had` are the marks of the songs before; New song and "Another tune" (`rack/songs.js`) use `memory`, which keeps them in this browser. The start page is for people without a song: they get a written tune as it was tested.

## Where the tune comes from

1. The first song of a style: one of its three written ones in the style's own sound, as it stands or in another shape (below), or, when other songs came before it, a whole song.
2. Then the songs written whole (`songs.js`, `whole.js`), as they are.
3. Then the other written tunes, also those of styles in the same mode and within a third of the tempo (`guests`). They bring their chords; beat, tempo, key, instruments and figures are the style's own. A tune somebody has had does not come again in another style.
4. Now and then, and always when those are used up, a tune the page writes (`tunes.js`): the timing of one written tune, up to its last two bars the arc of another, all notes found anew over other chords. Several attempts, `worth.js` keeps the best, `check.js` turns down what breaks the rules of `rack/README.md`.

Blind readers (two per round, 12 songs each, written and generated mixed) gave the written tunes 7.9 for the hook and 6.8 for the verse, these 6.5 and 5.8. Tunes from rules alone, with phrases from a list, stayed at about 6 and 5. That is why the written ones come first. In a new round spell notes and lengths the same way everywhere: readers told the piles apart by `0.75` and `.75`.

Two other writers were tried in December 2026 and lost blind against this one: motifs written by hand and continued by rule, and 46 finished hooks laid over the song's chords. Marks, reasons and the code: `drafts/real/why/FINDINGS.md`.

## Songs written whole

A song in `songs.js` is one piece: tune, chords, verse, build, bridge, answer, bass, beat, key and tempo were written for each other, and `sign` says what is its own. Band and sound come from the style. Nothing of it is moved to other chords or another tempo: that is what made good hooks bad. A song somebody has had is known by its tune, as all others are. Where they come from, who judged them and how the next ones are made: `drafts/real/whole/FINDINGS.md`.

A song may bring a band of its own (`players`, with `level` measured for it), do without a second tune or a bass, have two basses, and keep the drums for the last hook (`beat.last`). An instrument can be written note by note (`notes`), as the opening figure of a lo-fi song is. `still` keeps the Arranger from raising the last hook or giving it other chords (`arrange/events.js`). A hook that begins with an upbeat has it at the end of its bar 8, of the build and of the verse.

What ten songs in a row have in common no single song shows. `mark().shape` holds the bar of the highest note and how the hook begins; of the tunes that are left the one is taken that has least of the last four.

The 48 written tunes were alike in just this (36 have their summit in bar 7, 37 begin on the one), so 38 of them stand in the pool in other shapes as well: `shape-list.js`, written by `drafts/real/shapes/install.mjs`. Most are the same tune with a run-up before the bar line; `shaped()` puts it at the end of the build, the verse and the bridge too. Who had one shape has had the tune. The first song of a style may be such a shape or a whole song; with no song before it at all it begins like the written tune, for the start page plays its first seconds from a file. Which shapes lost against their tune, and why: `drafts/real/shapes/FINDINGS.md`.

A song can be written as a story, with its words: `story` (`story2`: the build only comes after the second verse) and `words`, a syllable for every note in each part (`~` holds the one before, a stroke begins a line; the tests count them). `styles.js` puts the syllables on the notes, so they stand on the page Words and can be sung or replaced, and the Arranger lays the song out as it was written: intro, verses, builds, choruses, bridge, last chorus, no fill, no ringing chord, no second voice that nobody wrote. Three songs are made like this; how they were found: `drafts/real/best/FINDINGS.md`. All songs are put into `songs.js` by `bash drafts/real/whole/install-all.sh`.

Two songs are taken for one when four bars of a tune, in the second verse too, have the same steps and rhythm, in whatever key (`mark().fours`).

## Bands and modes

A style is no cast of nine instruments. `bands.js` holds other bands for a style (three each for R&B, trap and lo-fi, four for ballad, two of them without strings): who plays, in which figures, on which drums, how fast. Among whole songs and among the others the band that has rested longest plays next. `MINOR` says how often a style is in minor; a song in the mode that is due takes its tune from styles in that mode, whatever mode the style itself was written in.

A new band: write it, then `node test/tools/band-levels.cjs STYLE` (writes `band-levels.js`), then `starters.cjs STYLE:7:BAND` and `seeds-doctor.cjs STYLE:7:BAND`; what the whole mix asks for goes into `trim`. How alike the songs of a style come out: `alike.cjs` in `drafts/fourth`.

## What differs from song to song

- `beats.js`: what each drum may play in a style, a first and a second bar; every one is by the style's grammar. Verse, builds and fill are made from the song's own beat. Each beat is compared with those before it (`sameBeat`), the most different of 60 is taken.
- `chords.js`: rows by degree; how rich the chords are belongs to the style. Only for generated tunes.
- `players.js`: who may lead, answer, ornament and accompany, and in which figures. The first figure is always the style's own.
- `levels.js` is measured (`node test/tools/fresh-levels.cjs all`): after a change to `players.js` or to a sound run it again. Every part keeps the loudness its style was mixed with; `even` balances figures that hold their notes longer.
- `BUILDUPS` and `BREAKS` in `players.js`: what bass, keys and pads do under a build and in the bridge.
- The plan of the song, its order of sections and its climax, comes from its notes (`ORDERS` in `arrange/forms.js`, `events.js`).

## Likeness

`known.js` holds old tunes in the public domain. A generated part that shares six steps with their rhythm, or nine without it, in any key and at half or double speed, is not used. A list finds only what is on it: this is no guarantee, and readers have to go over samples.

## Tests

`fresh.test.mjs` (twenty songs of a style: no two share a third of their drum bars or four bars of the tune), `fresh.cjs` (twelve times New song by clicks). `starters.cjs trap:77` and `seeds-doctor.cjs trap:77` measure the song made of the number 77.
