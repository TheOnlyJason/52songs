import * as M from '../model.js';
import { register } from '../ops.js';
import { DRUMS, get, kits, library, load, needs, put, voiceAt } from './library.js';
import { find } from './find.js';
import './kits.js';
import { listen, now } from './now.js';
import { levelFor, placed } from './try.js';
import { Shelf } from './shelf.js';
import { KNOBS, setKnob } from './shape.js';
import { bring, fetched } from '../arrive.js';

export { DRUMS, get, kits, library, load, needs, put, find, listen, now };

register('sound', (p, o, { tracksNamed, rowNamed, say, all }) => {
  const whole = get(o.sound); if (whole?.piece && (o.bars ?? o.section) === undefined) { const [t] = tracksNamed(p, o.track, true); if ((whole.kind === 'kit') === (t.kind === 'drums') && t.kind !== 'audio') return { p: placed(p, whole, { track: t.id })[0], text: `${t.name}: now ${whole.name}${whole.whole ? '' : ` from ${whole.song}`}, with its effects`, spans: all(p) }; if (whole.kind === 'kit') say(`${whole.name} is a whole drum kit: choose a drum kit of this song, or add_track`); }
  if ((o.bars ?? o.section) !== undefined) say('An instrument has one sound in the whole song: leave out "bars". For another sound in some bars only, make a new instrument with add_track, write the part there and mute this one in those bars');
  const [t] = tracksNamed(p, o.track, true), s = get(o.sound) || say(`There is no sound "${o.sound}". Look for one with find_sounds`), row = t.kind === 'drums' ? rowNamed(t, o.row ?? say(`${t.name} is a drum kit: give the "row", one of ${t.rows.join(', ')}`)) : undefined; if (row < 0) say(`${t.name} has no "${o.row}". It has ${t.rows.join(', ')}`); if (o.row !== undefined && t.kind !== 'drums') say(`${t.name} is no drum kit: leave out "row"`); if (t.kind === 'audio') say(`${t.name} is a recording: it has no sound to change`);
  return { p: put(p, t.id, s.id, { row, level: levelFor(p, s, t.id, row) })[0], text: `${t.name}${row === undefined ? '' : `, ${t.rows[row]}`}: now ${s.name}`, spans: all(p) };
}, 'sound {track, row?, sound}: another sound for an instrument, or for one row of a drum kit; `sound` is an id from find_sounds. The notes and accents stay. In the whole song, never only in some bars.');
register('add_track', (p, o, { say, all }) => { const s = get(o.sound) || say(`There is no sound "${o.sound}". Look for one with find_sounds`), [q, id] = placed(p, s, null, o.name); const pan = M.index(q).tracks.get(id).pan || 0; return { p: q, text: `New instrument: ${M.index(q).tracks.get(id).name}${Math.abs(pan) > 0.05 ? `, ${Math.round(Math.abs(pan) * 100)} % to the ${pan < 0 ? 'left' : 'right'} (pan changes that)` : ''}`, plain: `New instrument: ${M.index(q).tracks.get(id).name}`, spans: all(p) }; }, 'add_track {name, sound}: a new instrument, still without notes; write them next with `write`.');

register('shape', (p, o, { tracksNamed, say, all }) => {
  if ((o.bars ?? o.section) !== undefined) say('shape changes the instrument in the whole song: leave out "bars"');
  const [t] = tracksNamed(p, o.track, true), said = []; if (t.kind === 'audio') say(`${t.name} is a recording: shape it with eq`); let q = p;
  for (const { k, less, more } of KNOBS) { const v = o[{ bright: 'brighter', long: 'longer', dirt: 'dirtier', wide: 'wider' }[k]]; if (v === undefined) continue; if (typeof v !== 'number' || v < (less ? -1 : 0) || v > 1) say(`${more.toLowerCase()} goes from ${less ? -1 : 0} to 1`); try { q = setKnob(q, t.id, k, v); } catch (e) { say(e.message); } said.push(v ? `${(v < 0 ? less : more).toLowerCase()} by ${Math.round(Math.abs(v) * 100)} %` : `${more.toLowerCase()} back to 0`); }
  if (!said.length) say('Say what: brighter, longer, dirtier or wider'); return { p: q, text: `${t.name}: ${said.join(', ')}`, spans: all(p) };
}, 'shape {track, brighter?, longer?, dirtier?, wider?}: change the sound itself, each from -1 to 1 (dirtier from 0); 0 is as it was, 0.3 is clearly heard. For a drum kit: all of it.');

export async function install(app) {
  app.sounds = { ready: fetched(new URL('./library.json', import.meta.url), r => r.json(), { quiet: true }).then(load), library, kits, get, put, find, needs, voice: voiceAt, listen, now }; await app.sounds.ready; const { usedIn, wakeOwn } = await bring('sounds/own.js', { quiet: true, same: true }); await wakeOwn().catch(() => {}); app.sounds.shelf = new Shelf(app, () => app.sounds.fresh?.()); const mark = () => usedIn(M.ownFiles(app.project).values()); app.model.on(mark); mark();
  const { panel } = await bring('sounds/panel.js', { quiet: true }); panel(app);
}
