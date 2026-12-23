// The sounds instruments are made of: a library (library.json, written by tools/studio_sounds.py) and the way a sound gets into a song.
// Starter version; studio/PLAN.md, "Sound Finder", says what it will be. library(), get() and put() work without a page once load() has the file.
import * as M from '../model.js';
import { register } from '../ops.js';

let lib = { v: 0, scale: {}, samples: {}, sounds: [] };
export const load = data => { lib = data; byId = new Map(lib.sounds.map(s => [s.id, s])); return lib; };
let byId = new Map();
export const library = () => lib.sounds;
export const get = id => byId.get(id) || null;
/** which role an instrument with this sound has at first, and whether it is a drum kit */
export const DRUMS = new Set(['kick', 'snare', 'clap', 'hat', 'open hat', 'rim', 'tom', 'perc', 'cymbal', 'shaker', 'cowbell']);
const ROLE = { 808: 'bass', sub: 'bass', bass: 'bass', keys: 'keys', piano: 'chords', pad: 'pad', strings: 'pad', organ: 'keys', pluck: 'keys', bell: 'keys', lead: 'lead', brass: 'lead', wind: 'lead', guitar: 'chords', choir: 'pad', fx: 'fx', texture: 'fx', loop: 'fx' };
/** the parts of `scale` and `samples` that a sound's layers need in a project */
export function needs(sound) {
  const scale = {}, samples = {}; for (const la of sound.voice.layers) { const key = la.y[0] === '*' ? la.p : la.y; scale[key] = lib.scale[key]; if (la.y[0] === '*') samples[la.y.slice(1)] = lib.samples[la.y.slice(1)]; } for (const u of sound.rack || []) scale[`fx_${u.fx}`] = lib.scale[`fx_${u.fx}`]; return { scale, samples };
}
const with_ = (p, sound) => { const n = needs(sound), samples = { ...p.samples }; for (const k in n.samples) samples[k] = p.samples[k] ? { ...p.samples[k], players: [...new Set([...(p.samples[k].players || []), ...(n.samples[k].players || [])])] } : n.samples[k]; return { ...p, scale: { ...n.scale, ...p.scale }, samples }; };
/**
 * Give an instrument this sound: put(project, track id, sound id) for a melodic one, {row} for one row of a drum kit. track null: a new instrument {name}.
 * Notes, words, volume, effects and mixer settings stay. Returns [project, track id]
 */
export function put(p, track, id, { row, name } = {}) {
  const s = get(id); if (!s) throw new Error(`there is no sound "${id}"`); const drum = DRUMS.has(s.kind), t = track && M.index(p).tracks.get(track);
  if (!t) { const n = needs(s); return M.addTrack(p, { name: name || s.name, role: drum ? 'drums' : ROLE[s.kind] || 'keys', kind: drum ? 'drums' : 'notes', voices: [{ ...s.voice, ...(drum ? { row: 0 } : {}) }], fx: [], ...(drum ? { rows: [s.name], sounds: { 0: id } } : { sound: id }), ...n }); }
  const q = with_(p, s), own = v => ({ ...s.voice, ...(v.row === undefined ? {} : { row: v.row }) });
  if (t.kind === 'drums') { if (row === undefined) throw new Error(`${t.name} is a drum kit: say which row gets the sound`); return [M.setTrack(q, t.id, { voices: t.voices.map(v => v.row === row ? own(v) : v), sounds: { ...t.sounds, [row]: id } }), t.id]; }
  return [M.setTrack(q, t.id, { voices: t.voices.map(own), sound: id }), t.id];
}
/** sounds for these words, the best first: [{sound, why}]. A name, a kind or a tag has to match */
export function find(text, { limit = 6 } = {}) {
  const words = String(text).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean), score = s => words.reduce((n, w) => n + (s.kind.split(' ').includes(w) ? 3 : 0) + (s.name.toLowerCase().split(' ').includes(w) ? 2 : 0) + (s.tags.includes(w) ? 1 : 0), 0);
  return library().map(sound => ({ sound, n: score(sound) })).filter(x => x.n).sort((a, b) => b.n - a.n).slice(0, limit).map(({ sound }) => ({ sound, why: sound.tags.slice(0, 3).join(', ') }));
}

register('sound', (p, o, { tracksNamed, rowNamed, say, all }) => {
  const [t] = tracksNamed(p, o.track, true), s = get(o.sound) || say(`There is no sound "${o.sound}". Look for one with find_sounds`), row = t.kind === 'drums' ? rowNamed(t, o.row ?? say(`${t.name} is a drum kit: give the "row", one of ${t.rows.join(', ')}`)) : undefined; if (row < 0) say(`${t.name} has no "${o.row}". It has ${t.rows.join(', ')}`);
  return { p: put(p, t.id, s.id, { row })[0], text: `${t.name}${row === undefined ? '' : `, ${t.rows[row]}`}: now ${s.name}`, spans: all(p) };
}, 'sound {track, row?, sound}: another sound for an instrument, or for one row of a drum kit; `sound` is an id from find_sounds. The notes stay.');
register('add_track', (p, o, { say, all }) => { const s = get(o.sound) || say(`There is no sound "${o.sound}". Look for one with find_sounds`), [q, id] = put(p, null, s.id, { name: o.name }); return { p: q, text: `New instrument: ${M.index(q).tracks.get(id).name}`, spans: all(p) }; }, 'add_track {name, sound}: a new instrument, still without notes; write them next with `write`.');

export function install(app) { app.sounds = { ready: fetch(new URL('./library.json', import.meta.url)).then(r => r.json()).then(load), library, get, put, find, needs }; return app.sounds.ready; }
