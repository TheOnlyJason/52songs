import { index, used } from '../model.js';
import { barBeat } from '../theory.js';
import { blobs } from '../blobs.js';
import { look } from './files.js';
import { channelsOf, decode } from './waves.js';

const plain = (text, other) => (text || '').replace(/[^\p{L}\p{N} _-]+/gu, ' ').trim() || other, layerOf = (p, q) => index(p).tracks.get(q.track)?.voices[q.notes[0]?.x || 0]?.layers[0];
export const loopOf = (p, name) => p.patterns.find(q => q.notes.length && layerOf(p, q)?.y === `*${name}`);
/** the first recordings behind the tuned ones that the song plays: Map src -> name of the tuned one in p.samples */
export const firsts = p => new Map([...used(p).values()].filter(n => p.samples[n].of).map(n => [p.samples[n].of.src, n]));

/** every sound of the person's own that an instrument or a row for recordings names, whether or not a block plays it: Map src -> {name in p.samples, sung} */
export function named(p) {
  const out = new Map(); for (const t of p.tracks) for (const la of t.voices.flatMap(v => v.layers)) { const name = la.y[0] === '*' ? la.y.slice(1) : '', src = p.samples[name]?.src; if (src?.startsWith('own:')) out.set(src, { name, sung: t.kind === 'audio' || Boolean(out.get(src)?.sung) }); } return out;
}

/** those sounds as files for a zip; lacks(name) is told what cannot be had */
export async function carried(p, lacks = () => {}) {
  const out = [], names = new Set(), done = new Set(), add = async (src, folder, title) => { if (done.has(src)) return; done.add(src); const bytes = await blobs.get(src); if (!bytes) return lacks(title); let name = title; for (let i = 2; names.has(folder + name.toLowerCase()); i++) name = `${title} (${i})`; names.add(folder + name.toLowerCase()); out.push({ name: `${folder}/${name}.${look(bytes).kind || 'wav'}`, data: new Uint8Array(bytes) }); };
  const title = n => plain(loopOf(p, n)?.name, 'Recording');
  for (const [src, n] of used(p)) { const q = loopOf(p, n), c = p.clips.filter(c => c.p === q?.id).sort((a, b) => a.t - b.t)[0], t = c && c.t - (c.off || 0); await add(src, 'recordings', `${title(n)}${t >= 0 ? `, starts at bar ${barBeat(t, p)}` : ''}`); }
  for (const [src, { name, sung }] of named(p)) { const s = p.samples[name]; await add(src, sung ? 'recordings' : 'sounds', sung ? title(name) : plain(((await blobs.about(src))?.name || s.name)?.replace(/\.\w{2,4}$/, ''), 'Sound')); if (s.of) await add(s.of.src, 'recordings', `${title(name)}, before tuning`); }
  return out;
}

/** files: [{name, data}], sounds that came along with the project file p. What the song names and this browser lacks is kept; resolves with the names (src) of those */
export async function settled(p, files) {
  const wanted = new Set(Object.values(p.samples).flatMap(s => [s.src, s.of?.src]).filter(s => s?.startsWith('own:'))), came = [], instruments = new Set([...named(p)].filter(([, x]) => !x.sung).map(([src]) => src));
  for (const f of files) {
    const bytes = f.data.slice().buffer, src = `own:${await blobs.nameOf(bytes)}`; if (!wanted.has(src) || await blobs.here(src)) continue;
    const sound = await decode(bytes).catch(() => null); if (!sound) continue; const name = f.name.split('/').at(-1).replace(/\.\w{2,4}$/, '').replace(/, starts at bar [\d.]+/, '');
    await blobs.put(bytes, { name, seconds: sound.duration, rate: look(bytes).rate || 44100, channels: channelsOf(sound).length, ...(instruments.has(src) ? { sound: 1 } : {}) }); came.push(src);
  }
  return came;
}
