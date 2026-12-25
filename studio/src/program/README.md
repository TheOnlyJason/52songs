# The studio as a program

"Install" beside Export (800 and narrower: the menu with the dots; also at the end of Export and in Help) where the Claude desktop app allows it, a menu bar in that window on a Mac, and "What works here" in Help for everybody.

| file | what |
|---|---|
| `index.js` | asks for the service `desktop`; the entry for installing or opening, the icon, the menu bar |
| `menu.js` | the page's own menus as a template for the menu bar, and the way back to an entry. Pure |
| `icon.js` | the icon, drawn |
| `checks.js` | the things that are tried, one function each |
| `detail.js` | "Recording": the microphone from end to end |
| `diary.js` | in the program only: what happens to clocks and sound at sleep, headphones and microphone, and how much of the sound thread a song needs (`engine.load`), as numbers in the text to copy |
| `works.js` | the window that shows them, and the text to copy |

## What the service gives (`describe_capabilities`, capability `desktop`)

- The page has to declare `desktop: {}`. No permission is asked for, so there is no manifest tag. Without the declaration, in browsers and on phones the entry does not appear.
- Files and folders exist there only inside "full access", which is also programs and a terminal, asks again after every published version and is usually refused outside the organisation. So: no export into a folder, no folder that is remembered. Files are never opened by a double click; the service has nothing for it.
- The menu bar exists on a Mac only. Its entries are those of the page (`app.menus.export()`, `app.menus.more()`), so a new entry there appears by itself. A pick is looked up again by its labels, because the menus may have changed since they were sent.
- Picks do nothing while a window is open over the page, as with the keys.
- Keys are shown only where the page has none of its own, and in Edit.
- A file window opens only after a press inside the page; a pick from the menu bar may not count as one. Then a small window with "Choose a file" comes first (`FILES`).
- `window.setOptions` is not used: options that differ load the page again, for ever if they change each time.
- The screen may go dark there: wake locks are refused.

## On a Mac, which is what counts

The person uses the studio as an installed program on a Mac: Electron, that is Chromium, the page in a frame of another origin.

- **Trying it without a Mac**: `bash tools/setup_mac.sh` once, then `MAC=1` before any browser test or `studio/test/evening.cjs` (`test/mac.cjs`: Electron itself, sandbox, a frame of another origin, twice the pixels, a Mac's name, the refusals of the platform). `SCALE=1` is faster, `MAC=strict` allows sound only after a press. `test/tools/program-mac.cjs` has what is special there.
- **The keyboard**: no key reaches a frame that nobody has pressed. The page takes it by itself, as an installed program only.
- **Keys by name**: `keyed()` in `ui.js` turns Ctrl, Alt and Del into Cmd, Option and Delete wherever a key is shown. Control Q stays Control Q: Cmd Q closes the program. macOS keeps Cmd H, M, Q, W, Tab and Space, and Control with the arrows; none of our keys is one of them.
- **Places**: F5 to F9 need fn on a MacBook, so Cmd 1 to 5 go to song, rack, notes, sounds and mixer, with FL's keys on or off. Cmd F finds, Cmd N is a new song, Cmd O opens a project file.
- **The menu Edit** presses the key in the page, so it works on blocks, notes, steps, whatever has the keyboard. While somebody writes in a field it is the system's own, or Cmd C and V would not work there. When key and menu both hear one press, only one counts (`press`).
- **Control and click** is the right button: the press before the menu does nothing in timeline and notes (`view.js`).
- **Trackpad**: a pinch arrives as a wheel with Control and small steps, a hundred times the logarithm of its scale; timeline and notes follow it at its true size, elsewhere it does nothing.
- **The first window**: when it is narrower than 1200, the page asks once for a larger one in the middle of the screen (`room`); afterwards its size is the person's.
- **A refused microphone**: a program has no address with a sign beside it, so the words name the System Settings (`plain` in `record/mic.js`).
- **Idle time** never comes in the frame: `requestIdleCallback` needs a `timeout` there, or what waits for it is never done (`firsts.js`).
- **Closing while a recording runs**: Electron keeps the window open and asks nothing, so the page says why.
- **The icon** keeps the margin of Apple's grid.

## How somebody finds it

- **"Install"** stands beside Export in the Claude app on a computer until it is installed, wherever the window is wider than 800: below that it would squeeze the name of the song. "Install as a program" stands at the end of Export and in Help, on narrow windows in the menu with the dots instead, on every computer. In the Claude app it installs; in a browser, which cannot, it opens a window that tells the way (`way`). Not on phones, and not where Claude does not know the service.
- Once, in a browser, to somebody who has made something here, after eight quiet seconds (nothing plays, no window, no message, no recording): one sentence with a button (`hint`, `52songs-studio/program-told`).

## What works here

Everything that asks the person nothing is tried when the window opens: two seconds of a note are computed (not the open song: it may be muted), a second of video is written, a megabyte is put into the browser's store and taken out again. Microphone, MIDI and a folder wait for a press unless they are allowed already. So does the sound engine when nobody has pressed anything in the page yet, as after it was loaded again: the browser keeps it silent then. A service of Claude counts as missing only when it says so; one that does not answer within a minute is "No answer". The share window is only looked for. Recording delay is what the panel Record knows. "Words of a whole song" tells how the last try in Words went and asks nothing of Claude. After claude.ai has asked about the microphone and loaded the page again, the window comes back.

"Same storage elsewhere": every place where the window is opened (browser tab, Claude app, installed program) leaves a mark in `localStorage` (`52songs-studio/works-seen`). Places that find each other's marks share the storage; the text has the storage's random name, so two texts can be compared, too.

What only we can read (codecs, `canShare`, delays in parts) stands in square brackets in the text to copy, not in the window.

"Keys and trackpad" asks for seven keys, scrolling, a pinch and the right click by name and tells which of them never arrived; nothing of it reaches the song. "The window" tells size, sharpness and whether it has the keyboard. When all have answered, the first line is the whole in one or two sentences (`summed`).

"Recording" (`detail.js`) waits for a press and takes about 40 s: what the device says about echo cancelling, noise removal and automatic level after all three were refused; rates of microphone and player, one clock or two; gaps between the worklet's blocks in ten seconds; how loud the room is; the ten seconds stored, read back and compared; the timing test three times (the panel Record keeps the result, as after its own test); the way to the loudspeaker before and after the microphone was on, which jumps when a Bluetooth headset changes over. The sound is taken out of the browser again, a microphone that was off is off again, closing the window ends it. Whether the song itself gets softer or duller cannot be measured from a page: it does not hear the loudspeaker without the microphone.

The text to copy names the browser, the system, the size of the window, microphone and MIDI keyboard. It goes nowhere but to the clipboard.

Not tried by anybody yet: a real Claude desktop app. `test/tools/program.cjs` uses a stand-in that follows the type file.
