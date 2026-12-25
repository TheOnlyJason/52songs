import { index } from '../model.js';
import { sounding } from '../score.js';
import { hunks, tracksOf } from './pieces.js';

const LEAST = 3, EPS = 1e-3, LOUD = /(louder|quieter|softer)$/, listed = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0];
const sectionOf = (p, h) => h.from === undefined ? null : p.sections.find(s => h.from >= s.t - p.bar - EPS && h.to <= s.t + s.len + EPS && (h.from + h.to) / 2 >= s.t) || null;
/** whether the notes get softer, or louder, from the beginning to the end of a section: 'fades out', 'fades in' or '' */
function shape(A, B, ids, s) {
  const x = index(A), old = new Map(), at = new Map(A.sections.map(o => [`${o.i}/${o.k || 0}`, o.t])).get(`${s.i}/${s.k || 0}`), part = { a: [], z: [] }; if (at === undefined) return '';
  const heard = (p, id, t) => sounding(p, id, t, t + s.len).map(h => ({ t: h.t - t, n: h.n, x: h.m.x || 0, v: (h.m.v ?? 1) * (h.c.g ?? 1) })); for (const id of ids) { if (!x.tracks.has(id)) continue; for (const h of heard(A, id, at)) old.set(`${id} ${Math.round(h.t * 200)} ${h.n} ${h.x}`, h.v); for (const h of heard(B, id, s.t)) { const v = old.get(`${id} ${Math.round(h.t * 200)} ${h.n} ${h.x}`); if (v && h.v) (h.t < s.len / 4 ? part.a : h.t >= s.len / 2 ? part.z : []).push(20 * Math.log10(h.v / v)); } }
  const mean = l => l.reduce((a, b) => a + b, 0) / l.length; if (!part.a.length || !part.z.length) return ''; const d = mean(part.z) - mean(part.a); return d < -3 ? 'fades out' : d > 3 ? 'fades in' : '';
}
const known = new WeakMap();
/** The parts of a change as somebody tells them: what the whole band does alike is one, {id, text, of: [parts]}, and the parts stand under it */
export function gathered(before, after) {
  if (before === after) return []; let m = known.get(before); if (!m) known.set(before, m = new WeakMap()); if (!m.has(after)) m.set(after, gather(before, after)); return m.get(after);
}
function gather(A, B) {
  const list = hunks(A, B), X = index(A).tracks, groups = new Map(), into = new Map();
  for (const h of list) {
    if (!h.what || !h.track) continue; const s = sectionOf(B, h), loud = h.kind === 'notes' && LOUD.test(h.what), key = loud && s ? `loud ${/louder$/.test(h.what)} ${s.t}` : h.kind === 'notes' && !/^(step|time |timing|gone|mute|unmute)/.test(h.nature) && !loud ? null : `${h.kind} ${h.nature === 'timing' ? 'timing' : `${h.what} ${h.where}`}`; if (!key) continue;
    if (!groups.has(key)) groups.set(key, { of: [], s, loud: loud && s, key }); groups.get(key).of.push(h);
  }
  for (const g of groups.values()) {
    const ids = [...new Set(g.of.flatMap(tracksOf))]; const [h] = g.of; if (ids.length < LEAST && !(h.nature === 'timing' && g.of.length >= LEAST)) continue; const a = h.kind === 'notes' ? Math.min(...g.of.map(o => o.from)) : 0, z = h.kind === 'notes' ? Math.max(...g.of.map(o => o.to)) : B.length;
    const band = B.tracks.filter(t => X.has(t.id) && (!/^step|^tr$/.test(h.nature || h.kind) || t.kind === 'notes') && sounding(B, t.id, a, z).length || ids.includes(t.id)).map(t => t.id), out = band.filter(id => !ids.includes(id)), name = id => B.tracks.find(t => t.id === id).name, who = !out.length ? 'The whole band' : out.length === 1 && ids.length > LEAST ? `The whole band but ${name(out[0])}` : ids.length > LEAST ? `${ids.length} instruments` : listed(ids.map(name));
    const one = new Set(g.of.map(o => o.what)).size === 1 && g.of.length === ids.length, what = g.loud && !one ? shape(A, B, ids, g.s) || (/louder$/.test(h.what) ? 'louder' : 'softer') : h.nature === 'timing' ? (A.swing || 0) !== (B.swing || 0) ? `swing ${Math.round((A.swing || 0) * 100)} to ${Math.round((B.swing || 0) * 100)} %` : 'a little earlier or later' : h.what, where = g.loud && !one ? g.s.name : h.nature === 'timing' ? '' : h.where;
    const all = { id: `all ${h.id}`, kind: h.kind, of: g.of, ...(h.kind === 'notes' ? { from: a, to: z } : {}), text: `${who}${where ? `, ${where}` : ''}: ${what}` }; for (const o of g.of) into.set(o, all);
  }
  return [...new Set(list.map(h => into.get(h) || h))];
}
