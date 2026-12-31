# You Still Awake?

A song outside the 52: a full orchestra and an electric band, 44 instruments, a tune of its own, no singing yet. It was made in the [studio](../../studio/README.md), not in Sonic Pi: `song.json` is the source.

| | |
|---|---|
| Genre | orchestral hip-hop ballad |
| BPM | 76 |
| Key | D minor, turning to F major; the last note is F |
| Meter / feel | 4/4 (bar = 4 beats = 3.16 s), swung sixteenths, played with the studio's live feel |
| Mood / vibe | awake at two in the morning, lonely at first, then a whole street of company |
| Length | 3:15, 62 bars |
| Room for a singer | "Second violins" plays the tune between D4 and D5 in both choruses and the drop; that row stands in for the voice in the studio's Words and "Sing it" |

| file | content |
|---|---|
| `song.json` | the project: in the studio, Export, "Open a project file" |
| `preview.mp3` | the song as the studio renders it |
| `score.txt` | every note of every instrument, bar by bar, to read |

## Hook

**Every window (the drop), 2:09 to 2:35.** To post, start with the last seconds of the climb: 2:01 to 2:35.

Four notes: A, G, D, and a leap up to C. Three ask, the fourth decides. For the eight bars before the drop the three climb without ever getting their fourth. 33 instruments strike them together, the power fails exactly where the C should come, one finger snap, a cello asks again in the dark, and then the C arrives on the one from 34 instruments at once, in major, with the first bell of the song (2:12.6).

## Story

At two in the morning somebody at an open window asks across the street "You still awake?", and one light answers, then the next, until an orchestra on the upper floors and a band in the basement play it back. Then the power fails, the one at the window asks again into the dark, and the whole street answers at once; at the very end everybody asks, everything stops, and a single cello gives the answer on the one note the tune has never ended on.

The finger snap is the light switch: it is the first sound, somebody tries it on every landing of the dark stairs, it is all that is left when the power is gone, and it is the last sound.

## Structure

| Time | Section | Bars | What happens |
|---|---|---|---|
| 0:00 | One window (intro) | 8 | A light is switched on. A solo cello asks, alone, over far strokes of harp and double basses; strings begin to shimmer |
| 0:25 | A light across the street (verse) | 8 | The beat and the bass come in, an electric guitar asks, woodwinds, celesta and harp answer with small lights |
| 0:51 | First lights (chorus) | 8 | Violins and woodwinds take the tune, cellos and horns the answer; the tune comes home for the first time |
| 1:16 | Downstairs (interlude) | 8 | Only the band: a second tune on the alto saxophone, electric piano, clavinet, vibraphone, muted trumpet |
| 1:41 | The stairs (build-up) | 8 | Instruments join landing by landing, the bass strokes double every two bars, the fourth note never comes; in the last bar everybody strikes the three notes together |
| 2:06 | Power cut (break) | 1 | Everything stops, what hangs on the current sinks in pitch; dark, one snap |
| 2:09 | Every window (the drop) | 8 | The cello asks alone; from the second bar on everybody answers |
| 2:35 | The whole street (last chorus) | 8 | The greatest height, in major: the tune in violins, piano and woodwinds, a second voice in the trumpets, the second tune in horns, trombones, saxophones, cellos and lead guitar |
| 3:00 | Last light (ending) | 5 | Everybody has broken off; the cello gives the answer, two last lights, the switch |

## Instruments

| Family | Rows |
|---|---|
| Strings | solo cello, first violins, second violins, violas, cellos, double basses, short strings, trembling strings, plucked strings |
| Woodwinds | flutes, oboe, clarinet, bassoon |
| Saxophones | alto, tenor, baritone |
| Brass | French horns, trumpets, muted trumpet, trombones, tuba, brass hits |
| Harp, keys and bells | harp, grand piano, electric piano, organ, clavinet, celesta, glockenspiel, vibraphone, marimba, tubular bells |
| Choir | "ah", no words |
| Guitars | clean, muted, lead, two power guitars |
| Bass guitar and 808 | electric bass, deep bass (808) |
| Drums and percussion | drum kit, concert drums and cymbals, kettledrums, finger snaps, claps, tambourine and shaker |

## Mix notes

Measured on `preview.mp3`. Nobody has judged it by ear in the making; the balance was set from notes and measurements.

| Measure | Value |
|---|---|
| Duration | 195.5 s |
| Loudness | -14.1 LUFS, range 13.6 LU |
| Peak | -1.3 dBFS, nothing at the ceiling |
| Below 250 Hz in the three full parts | 56 %, 53 %, 50 % |

| Part | LUFS |
|---|---|
| One window | -21.8 |
| A light across the street | -18.6 |
| First lights | -13.4 |
| Downstairs | -17.6 |
| The stairs | -17.4, rising all the way |
| Power cut | -35.9 |
| Every window | -11.4 |
| The whole street | -9.9 |
| Last light | -23.5 |

- The step from the last snap in the dark to the C of the drop is about 25 dB. That is the song; do not level it out. "Mix it" leaves it alone.
- "Second violins" carries the role of a voice so that Words and "Sing it" find the tune; the song tells the Brain what both violin rows really do, or the mixing desk would push one of them down.
- In the last chorus organ, electric piano, power guitars, tuba, oboe and tenor saxophone only colour the whole; they are not meant to be heard one by one.

## Checked

- 4087 notes. Every one lies inside what its recording and a real player can do. The choir has no common breath for 21 s in the drop and has to breathe in turns.
- The tune is note for note the same wherever it is played. 19 held semitones, all planned chord colours or passing notes.
- The tune was compared with the studio's own 513 tunes and its list of old ones: never more than five steps in a row alike, never in the same rhythm. A list finds only what is on it.
- `studio/test/tools/orchestra.test.mjs` opens the song, saves it and opens it again, and fails if a note sounds different or an instrument has nothing to play.
