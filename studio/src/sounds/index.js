// The Sound Finder: the library, the search, the sounds of the song measured, and the panel. What other tools use of it is app.sounds; studio/src/sounds/README.md explains the parts.
import * as M from '../model.js';
import { register } from '../ops.js';
import { DRUMS, get, library, load, needs, put, voiceAt } from './library.js';
import { find } from './find.js';
import { listen, now } from './now.js';
import { levelFor } from './try.js';

export { DRUMS, get, library, load, needs, put, find, listen, now };

register('sound', (p, o, { tracksNamed, rowNamed, say, all }) => {
  const [t] = tracksNamed(p, o.track, true), s = get(o.sound) || say(`There is no sound "${o.sound}". Look for one with find_sounds`), row = t.kind === 'drums' ? rowNamed(t, o.row ?? say(`${t.name} is a drum kit: give the "row", one of ${t.rows.join(', ')}`)) : undefined; if (row < 0) say(`${t.name} has no "${o.row}". It has ${t.rows.join(', ')}`); if (t.kind === 'audio') say(`${t.name} is a recording: it has no sound to change`);
  return { p: put(p, t.id, s.id, { row, level: levelFor(p, s, t.id, row) })[0], text: `${t.name}${row === undefined ? '' : `, ${t.rows[row]}`}: now ${s.name}`, spans: all(p) };
}, 'sound {track, row?, sound}: another sound for an instrument, or for one row of a drum kit; `sound` is an id from find_sounds. The notes and accents stay.');
register('add_track', (p, o, { say, all }) => { const s = get(o.sound) || say(`There is no sound "${o.sound}". Look for one with find_sounds`), [q, id] = put(p, null, s.id, { name: o.name }); return { p: q, text: `New instrument: ${M.index(q).tracks.get(id).name}`, spans: all(p) }; }, 'add_track {name, sound}: a new instrument, still without notes; write them next with `write`.');

export async function install(app) {
  app.sounds = { ready: fetch(new URL('./library.json', import.meta.url)).then(r => r.json()).then(load), library, get, put, find, needs, voice: voiceAt, listen, now }; await app.sounds.ready; const { wakeOwn } = await import('./own.js'); await wakeOwn().catch(() => {});
  const { panel } = await import('./panel.js'); panel(app);
}
