import { index, ownFiles, used } from '../model.js';
import { barBeat } from '../theory.js';
import { blobs } from '../blobs.js';
import { look } from './files.js';
import { channelsOf, decode } from './waves.js';

const plain = (text, other) => (text || '').replace(/[^\p{L}\p{N} _-]+/gu, ' ').trim() || other, layerOf = (p, q) => index(p).tracks.get(q.track)?.voices[q.notes[0]?.x || 0]?.layers[0];
export const loopOf = (p, name) => p.patterns.find(q => q.notes.length && layerOf(p, q)?.y === `*${name}`);
/** the first recordings behind the tuned ones that the song plays: Map src -> name of the tuned one in p.samples */
export const firsts = p => new Map([...used(p).values()].filter(n => p.samples[n].of).map(n => [p.samples[n].of.src, n]));

/** every sound of the person's own that this song needs, as files for a zip */
export async function carried(p) {
  const out = [], names = new Set(), done = new Set(), add = async (src, folder, title) => { if (done.has(src)) return; done.add(src); const bytes = await blobs.get(src); if (!bytes) return; let name = title; for (let i = 2; names.has(folder + name.toLowerCase()); i++) name = `${title} (${i})`; names.add(folder + name.toLowerCase()); out.push({ name: `${folder}/${name}.${look(bytes).kind || 'wav'}`, data: new Uint8Array(bytes) }); };
  const title = n => plain(loopOf(p, n)?.name, 'Recording');
  for (const [src, n] of used(p)) { const q = loopOf(p, n), c = p.clips.filter(c => c.p === q?.id).sort((a, b) => a.t - b.t)[0], t = c && c.t - (c.off || 0); await add(src, 'recordings', `${title(n)}${t >= 0 ? `, starts at bar ${barBeat(t, p)}` : ''}`); }
  for (const [src, n] of firsts(p)) await add(src, 'recordings', `${title(n)}, before tuning`);
  for (const src of ownFiles(p).values()) if (!done.has(src)) await add(src, 'sounds', plain((await blobs.about(src))?.name?.replace(/\.\w{2,4}$/, ''), 'Sound'));
  return out;
}

/** files: [{name, data}], sounds that came along with the project file p. What the song names and this browser lacks is kept; resolves with the names (src) of those */
export async function settled(p, files) {
  const wanted = new Set(Object.values(p.samples).flatMap(s => [s.src, s.of?.src]).filter(s => s?.startsWith('own:'))), came = [];
  for (const f of files) {
    const bytes = f.data.slice().buffer, src = `own:${await blobs.nameOf(bytes)}`; if (!wanted.has(src) || await blobs.here(src)) continue;
    const sound = await decode(bytes).catch(() => null); if (!sound) continue; const name = f.name.split('/').at(-1).replace(/\.\w{2,4}$/, '').replace(/, starts at bar [\d.]+/, ''), own = /(^|\/)sounds\//.test(f.name);
    await blobs.put(bytes, { name, seconds: sound.duration, rate: look(bytes).rate || 44100, channels: channelsOf(sound).length, ...(own ? { sound: 1 } : {}) }); came.push(src);
  }
  return came;
}
