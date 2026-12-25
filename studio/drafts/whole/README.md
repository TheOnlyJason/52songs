# Whole songs, read by people who did not know who wrote them

The readers were fresh Claude sessions with ten sheets each (notes, chords, sections, measured loudness), eight songs built by the page and weeks 1 and 12 among them by letter. Nobody has listened. Marks 1 to 10.

| songs built by the page / weeks 1 and 12 | sections | verse 2 | bridge | last hook | ending | mark | gap |
|---|---|---|---|---|---|---|---|
| Before (four readers) | 6.2 / 8.0 | 5.0 / 6.5 | 5.5 / 7.8 | 6.8 / 8.8 | 5.9 / 9.1 | 5.8 / 7.8 | 2.0 |
| After, the same songs (two) | 6.2 / 6.0 | 6.6 / 4.8 | 6.2 / 6.2 | 7.2 / 6.8 | 6.2 / 8.8 | 6.2 / 6.9 | 0.7 |
| After, eight unseen songs (two) | 6.8 / 7.5 | 6.9 / 5.8 | 6.7 / 7.8 | 7.4 / 8.0 | 6.8 / 9.0 | 6.8 / 7.6 | 0.8 |
| After, eight more unseen songs (two) | 6.5 / 7.0 | 6.9 / 5.5 | 6.4 / 7.8 | 7.4 / 7.2 | 6.3 / 8.8 | 6.7 / 7.4 | 0.7 |

| mark | before | after, same song | unseen | unseen |
|---|---|---|---|---|
| R&B | 7.1 | 7.0 | 7.5 | 7.5 |
| folk | 5.8 | 6.8 | 6.8 | 7.0 |
| from The Year | 5.5 | 6.0 | 7.2 | 6.8 |
| hummed | 4.9 | 5.8 | 6.0 | 4.2 |
| boom bap | 5.6 | 6.0 | 7.0 | 7.5 |
| trap | 5.0 | 5.2 | 6.0 | 6.2 |
| pop | 6.9 | 6.8 | 7.0 | 8.0 |
| house | 5.9 | 6.2 | 6.8 | 6.5 |

Changed after the last reading and not read again: the middle hook keeps the rhythm of the first one and only its last pitches are new, for it is sung with the same words (what was read had some held notes there); a song ends on its home chord even if its hook never plays it, a false ending no longer shortens the last hook, a hook whose tune is four bars long goes round twice instead of four times before the end. In between, the second round of the last hook was rewritten from its first bar; readers missed the tune, so its first two bars are back.

What readers still name: one rhythm in every bar of a verse, bridges that rest more than they travel, second builds that are the first one again, a hummed tune of four bars that nobody may change.

## Three pairs to listen to

`NAME-before.json` and `NAME-after.json` are the same loop made into a song before and after (packed projects: `M.prepare(M.unpack(json))`).

| | before | after | what to hear |
|---|---|---|---|
| pop | bars 33-40 | bars 25-32 | verse 2: first a copy of bars 13-20, now a line of its own |
| pop | bars 61-76 | bars 49-64 | the last hook: turns off after four bars, highest note in bar 63 |
| boombap | bars 45-56 | bars 57-68 | the last hook goes on climbing; then one hit, silence, the tune alone, home |

`folk` as a spare: before, bars 21-44, the bridge comes straight after the hook; after, bars 21-44, there is a second verse.

# People, or a program?

The same readers' method with one more question, "would you say people played and arranged this, or a program?", 1 to 10. Eight built songs in every set, weeks 1 and 12 among them. Built songs / weeks 1 and 12:

| songs | version | readers | people | mark |
|---|---|---|---|---|
| set 4 | before | 2 | 4.3 / 8.3 | 6.0 / 7.3 |
| set 4 | first | 2 | 4.4 / 8.3 | 6.3 / 7.5 |
| set 5 | first | 1 | 3.8 / 9.0 | 6.2 / 7.8 |
| set 4 | second | 2 | 3.9 / 7.8 | 6.0 / 7.8 |
| set 6 | second | 2 | 4.9 / 7.5 | 6.5 / 7.4 |
| set 5 | third | 2 | 4.6 / 8.0 | 6.1 / 7.4 |
| set 6 | third | 2 | 4.9 / 7.3 | 6.1 / 6.7 |

A small step, no breakthrough: the distance on "people" went from 4.0 to 2.9, half of it because weeks 1 and 12 got less from the later readers. Sets differ as much as versions do (set 4 did not move at all), so only the direction is safe.

What the readers taught: a set of surprises that comes in every song is heard as the next template (first version: one bar without drums, off-beat hats and extra kicks in every last hook). What has a cause in the tune is heard as people. Named as people's work in built songs: the seven-bar second verse, the bar in which the band plays the rhythm of the tune, a first verse that begins with the pulse alone, the tune alone at the beginning of the last hook, a bar of held breath. Still named as a program's: bridges made of one two-bar figure, accompaniments that never rest, the same kind of ending, three hooks with one drum pattern.

Changed after the third version and not read again: a hook that comes back keeps its notes up to the last two bars (two readers heard the hooks "wobble").

Range: 0 notes above G5 in the tunes of 48 songs of the styles, all weeks of The Year and 16 hummed ones; before, up to C6.

Three pairs, `band-NAME-before.json` and `band-NAME-after.json`. The page's own tunes now go into a key that somebody can sing, so pop and folk are lower than before:

| | before | after | what to hear |
|---|---|---|---|
| band-pop | bars 25-40 | bars 25-39 | verse 2 has seven bars, the hook comes too early; in bar 34 the band plays the rhythm of the tune |
| band-hummed | bars 5-16 | bars 5-16 | first only the kick, then everybody |
| band-folk | bars 41-48 | bars 41-49 | bar 45: everybody holds their breath before the last hook |

## Another course

Ten R&B songs one after the other had nearly the same form (`drafts/fourth/OWNER.md`). What makes two courses different for a listener was asked of blind readers, who got timelines only (when a part begins, how full, who plays). Readers are Claude; nobody has listened.

- 14 pairs, two readers, who agreed within a point: 0 for songs that differ in an intro of two or four bars, a build more or less, seven or nine bars, or the name of a part. 4 to 7 for: the hook at once or a quiet beginning, the first hook after 15 or after 80 seconds, a beat that stops in the middle, short hooks instead of one long last one, an end that stops or fades.
- `unlike` (`src/arrange/shape.js`) made from that agreed with two readers of 14 new pairs with r = 0.85; its weights were set once more afterwards (0.91 on the same pairs, so that figure proves nothing).
- Series of eight songs, 0 = one plan, 10 = eight plans. Without a memory: 2, 1 and 2. With the first version: 4 and 3 (two readers). With a small ending as a further course: 5 (one reader, other songs), who found a small ending after a single big hook disappointing and a short last hook with nothing after it cut off; both are excluded since, and that has not been read again.
- Named by all as what still gives the maker away: the same players nearly throughout, and a biggest chorus at the end.

## Coming home

A chorus over a loop that goes round ends on a chord that wants to go on. In songs around a tune of the person's own, with chords and bass by the page, that was so in 36 of 48 last choruses. `homeAt` (by Words) takes the band home; one blind reader per round got the last three bars in both versions, as notes. The readers are Claude.

- First rule, no semitone between tune and band: better in five of eight, worse in three, always where the tune holds a note that is not in the home chord (a second or a fourth).
- Rule now, the long notes of the tune have to belong to the home chord (the seventh may stay in minor): better in seven of seven, 7.4 against 4.9 of 10. 18 of 48 end at home instead of 12; in the others the tune does not allow it.
- What they still heard: the bass leaves home on the last half beat, and home that only repeats the chord before is weak.

## Into the last hook

A riser and a reversed cymbal led into nearly every last hook, and a bridge stood before it in 25 of 26 songs (`drafts/fourth/OWNER.md`). Now a song has one gesture (`src/arrange/seams.js`) or none, and some songs have no bridge or the hook itself, half and quiet, in its place.

One blind reader, three series of eight R&B songs from timelines: without a memory 2 of 10, the version before 5, this one 6, "hardly a difference in kind" to the one before, but the one the reader would rather hear. Complaints: songs with one verse were too short (gone since), a stop at full force without a goodbye felt cut off (rarer since). Not read again after that, and noises cannot be read from a timeline: nobody has heard them.

## What the Arranger would do next (25 December)

First, a person should listen to the endings, above all "alone" (6 and 7 of 10 from readers of the notes) and the fading, and to the one-bar "Count-in" before a song that begins with its hook; readers of notes cannot judge these well. Then the memory of a person's last songs should also serve the Arranger panel and Claude's `arrange` operation: today only a new song and "Make it a whole song" use it, so the panel can repeat an ending. Then "last word" and "ringing" should be told apart in a finished song (`closeOf` in `src/arrange/closes.js` mistakes one for the other in 2 of 36). "Second tune in 16 of 16 styles" is not for the Arranger: such songs have to be written without one, in the styles or by Ghostwriter. Not looked into: drums or bass that play in the intro of three of the six songs that one instrument should open alone (`opens`).
