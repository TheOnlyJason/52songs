# Clip

The hook of a song as a vertical video to post, made in the page: 1080x1920, 30 pictures a second, H.264 and AAC in an MP4, at most 32 MB. The song is never changed.

| file | what |
|---|---|
| `index.js` | the tool, and its entries in the menus of a section, Export and Find anything. Everything else is loaded when the panel opens |
| `panel.js` | the panel: three kinds, four looks, the first line, the stretch, what to write, covers, the queue of files |
| `stretch.js` | which stretch (`choose`), and the three kinds as songs of their own that begin at beat 0 (`lay`); pure |
| `scene.js` | what is seen, as plain data: lines, rows of words, the wall of lights, the tune (`sceneOf`); pure |
| `paint.js` | `sprites(scene, k)` draws everything with letters once, on the page, where the fonts are; `painter(scene, art, k)` gives `frame(g, beat)`, on the page and in the worker |
| `live.js` | the player plays the clip in place of the song while the panel shows it |
| `bracket.js` | the stretch on the timeline |
| `sound.js` | the clip's sound: closed, and at -14 LUFS |
| `make.js`, `pictures-worker.js` | the file |
| `say.js` | first lines (`strong`: the line of the hook with the title, else its last one, never the one sung first, which stands in the picture anyway), the text to post, the question to Claude; pure |
| `part.js` | "Save as a sound file": one section, the marked part or blocks as WAV or MP3 |
| `film.js`, `line-up.js` | a film of the person's own: its sound and pictures, where in it the clip begins (`lineUp`), and whether it has another part of the song in it (`elsewhere`; both pure) |
| `cover.js` | `coverOf(project, {w, square})`: the cover of a song as a small canvas, from the song alone, the same every time; for the wall of the year |
| `place.js` | where the words stand on a film (`freePlace`): clear of face, neck and hair; pure |

- **"Built up"** begins with a taste of the whole hook (`taste`, up to 4.8 s) and is what a song without words and without a recorded voice begins with.
- **A kind** gives `{p, len, where, names, ...}`: `p` a song that only holds the clip, `where(beat)` the place in the real song (the playhead of the timeline goes there, `app.elsewhere`), `names` what stands on the picture while the band comes in. A new one is a function in `stretch.js` and a row in `KINDS`.
- **A look** is a painter for what lies behind the words, and a row in `LOOKS`. The usual one is "One line" (`line-look.js`, `colors.js`): one colour from the key and tempo, a disc that beats with the drums, the tune as a line that is drawn across it. Three readers who were shown finished clips wanted that instead of tiles, boxes and labels: few colours, one large shape, whole words on one baseline, nothing on the screen long before it is sung, the caption gone after 2.6 s, the title at the end. At `flip` (the half, the hook, your turn) the colours change, so that the second half has something new.
- **A sign** (`signs.js`, drawn by `signPainter` in `line-look.js`) stands in the place of the disc: at most 24 flat shapes as data, each with a role for its colour and what in the music moves it, and `act`, how the whole thing moves. Twenty of our own are called up by words, the title counting most (`called`); with a press Claude draws three (`ask`, `drawings`). Whatever comes from outside goes through `checked`: a drawing that is damaged, too small or does not move is dropped. The choice is kept in the song, `project.brain.sign`: `{use: 'disc' | id | number of a drawing, own: [drawings]}`. "Built up" puts the sign together piece by piece.
- **What readers said**: finished clips were shown to nine readers in three rounds, always new ones, as still pictures without sound. The first look (tiles, boxes, falling notes) got one reluctant yes in twelve. The first state of "One line" got one yes in eight. With the disc: 2 of 8. With a sign: 3 of 6, and both who had only seen the disc asked for one. What came after that (signs that act and are put together, no chord names beside a sign) nobody has judged.
- **Moved blocks**: `lay` takes volume curves and time effects along; effect windows (`fx.on`) belong to places in the song, so every block gets `w` instead.
- **It closes**: what rings on after the last beat lies under the first (`closed`), and the limiter goes round.
- **Who sings**: all instruments with the role vocal or backing (`singers`); a recorded voice counts, and keeps the words of the guide even when that is muted. Where the lead is silent, the words of the others are shown.
- **Upbeats**: the voice before the stretch comes along; a line that only begins in its last bar stays out.
- **20 ms**: the mix of `renderParts` comes 882 samples after its beats; `sound.js` cuts them off.
- **While the clip plays**, `player.seek` and `player.play(beat)` give the song back first: whoever sends the player somewhere means a place in the song.
- **A film** is lined up by when things begin in seven bands, so a small loudspeaker, a room and a voice on top do not matter. `sure` below 1 means that another place fits nearly as well: the panel says so and offers to move it by hand. It is not kept: after a reload it has to be chosen again.
- **Another part of the song** in the film: all parts have the same drums, so their beginnings cannot tell them apart; `elsewhere` compares 44 pitches. When the film clearly has the clip in it, the whole song is not needed; else it is rendered once for each state of the song, which takes 10 to 20 s. Choruses that sound the same count as the same. "Found" is only said when both agree.
- **Pressing a section** on the timeline while the panel is open puts the clip there; the menu of the section stays under the right button and a long press. Enter in a field of the panel ends at the panel: before, it reached the line chosen in Words.
- **`app.heardOnce()`**, if there, is asked before the first video is made; false means that they want to hear the song first.
- **Where the face is** (`freePlace`): by the colour of skin, but many walls have it, too. A colour that stands at two of the three outer edges is the room. A cap, dark glasses, a beard and a bare neck change what of the skin is seen, so only its width at the top says how long the face is. Made-up people, 588 kinds: 565 clear; what is left is nearly all skin in front of a wall of the same colour.
- **The first line** has its own size and place (`HEAD`, `headAt`), kept for each song; what somebody typed is never replaced by Claude's three. **The text to post** can be edited and then stays until "Back to the studio's words".
- **Built up** is not offered with a film: its names would stand over a mouth that sings.
- **Words on a film**: nothing else lies on it, no shapes and no bars. A look is only how the words are written there (`FILMED`): on strips in the clip's colour, or white with a dark edge; what is still to come is darker, not paler, or nobody could read it on a white shirt. `freePlace` looks at ten small pictures: rows with much skin are a face and its neck, above them is hair, the words go where neither is, on the chest if they can. Skin is told by its two colour channels, which are alike for every shade. Tried on drawn people, not on real films. Somebody who pulls the words has chosen: the place is kept for the next film (`...words` in the browser's storage).
- **"Sing it yourself"** opens Sing it with `part`, the clip's own stretch, and gets the person back when it closes.
- **Other parts that play** (Hear without, the pads, Five tunes, the 16 styles, hearing a style) call `app.clip?.panel?.live.end()` before they note where the playhead is; a repeat they set themselves is left alone. The clip in turn pauses what plays before it begins, so that a comparison or a recording ends itself first.
- **Where nothing can be saved** (`app.saves()` gives false) the clip plays, and the panel says that before the work.
- **Libraries** (only when a file is made): mediabunny and its AAC encoder, `vendor/clip`, pinned in `tools/studio_build.py`. AAC always comes from there: Firefox and Chrome on Linux have none, and Safari's has reported faults.
- **What a browser can write** (`able`): H.264; else VP9 or VP8, also in an MP4, and the panel says that an app may refuse it; else the clip runs through once and `MediaRecorder` records it (`live-tape.js`). `node studio/test/others-clip.cjs webkit | firefox` tries it. The WebKit of this machine has no H.264, Safari has.
- **Never above 32 MB**: not every encoder keeps to the bitrate it is asked for (WebKit's VP9 made 360 MB out of 25 s, because of the grain). `make` counts while the pictures come, gives up what grows too large and makes it again: without grain, then 720 wide, then with less. Where the encoder is not H.264 there is no grain from the start.
- **Firefox** has no `renderParts`: there the clip is played through once, unheard.

Measured in the finished files of both songs: words light within one picture of their note, the sound lies on the beats, -14 LUFS within 0.1.
Not checked by anybody yet: a real phone, hardware encoders, Safari, what the apps' own compression does to the picture.
