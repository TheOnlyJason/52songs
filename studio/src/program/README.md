# The studio as a program

"Install as a program" (the menu with the dots, Help) where the Claude desktop app allows it, a menu bar in that window on a Mac, and "What works here" in Help for everybody.

| file | what |
|---|---|
| `index.js` | asks for the service `desktop`; the entry for installing or opening, the icon, the menu bar |
| `menu.js` | the page's own menus as a template for the menu bar, and the way back to an entry. Pure |
| `icon.js` | the icon, drawn |
| `checks.js` | the things that are tried, one function each |
| `detail.js` | "Recording": the microphone from end to end |
| `works.js` | the window that shows them, and the text to copy |

## What the service gives (`describe_capabilities`, capability `desktop`)

- The page has to declare `desktop: {}`. No permission is asked for, so there is no manifest tag. Without the declaration, in browsers and on phones the entry does not appear.
- Files and folders exist there only inside "full access", which is also programs and a terminal, asks again after every published version and is usually refused outside the organisation. So: no export into a folder, no folder that is remembered. Files are never opened by a double click; the service has nothing for it.
- The menu bar exists on a Mac only. Its entries are those of the page (`app.menus.export()`, `app.menus.more()`), so a new entry there appears by itself. A pick is looked up again by its labels, because the menus may have changed since they were sent.
- Picks do nothing while a window is open over the page, as with the keys.
- No keys are shown in it: the page has them already, and a key that both take could undo twice.
- A file window opens only after a press inside the page; a pick from the menu bar may not count as one. Then a small window with "Choose a file" comes first (`FILES`).
- `window.setOptions` is not used: options that differ load the page again, for ever if they change each time.
- The screen may go dark there: wake locks are refused.

## How somebody finds it

- "Install as a program" stands in the menu with the dots and in Help on every computer. In the Claude app it installs; in a browser, which cannot, it opens a window that tells the way (`way`). Not on phones, and not where Claude does not know the service.
- Once, to somebody who has made something here, after eight quiet seconds (nothing plays, no window, no message, no recording): one sentence with a button (`hint`, `52songs-studio/program-told`).

## What works here

Everything that asks the person nothing is tried when the window opens: two seconds of a note are computed (not the open song: it may be muted), a second of video is written, a megabyte is put into the browser's store and taken out again. Microphone, MIDI and a folder wait for a press unless they are allowed already. So does the sound engine when nobody has pressed anything in the page yet, as after it was loaded again: the browser keeps it silent then. A service of Claude counts as missing only when it says so; one that does not answer within a minute is "No answer". The share window is only looked for. Recording delay is what the panel Record knows. "Words of a whole song" tells how the last try in Words went and asks nothing of Claude. After claude.ai has asked about the microphone and loaded the page again, the window comes back.

"Same storage elsewhere": every place where the window is opened (browser tab, Claude app, installed program) leaves a mark in `localStorage` (`52songs-studio/works-seen`). Places that find each other's marks share the storage; the text has the storage's random name, so two texts can be compared, too.

What only we can read (codecs, `canShare`, delays in parts) stands in square brackets in the text to copy, not in the window.

"Recording" (`detail.js`) waits for a press and takes about 40 s: what the device says about echo cancelling, noise removal and automatic level after all three were refused; rates of microphone and player, one clock or two; gaps between the worklet's blocks in ten seconds; how loud the room is; the ten seconds stored, read back and compared; the timing test three times (the panel Record keeps the result, as after its own test); the way to the loudspeaker before and after the microphone was on, which jumps when a Bluetooth headset changes over. The sound is taken out of the browser again, a microphone that was off is off again, closing the window ends it. Whether the song itself gets softer or duller cannot be measured from a page: it does not hear the loudspeaker without the microphone.

The text to copy names the browser, the system, the size of the window, microphone and MIDI keyboard. It goes nowhere but to the clipboard.

Not tried by anybody yet: a real Claude desktop app. `test/tools/program.cjs` uses a stand-in that follows the type file.
