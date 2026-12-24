import { compile } from '../compile.js';
import * as M from '../model.js';
import * as T from '../times.js';
import { groupOf, joinGroup } from '../mixer/groups.js';
import { MIX, kindsOf, lineOf, setLine, wholeLine, woven } from '../mixer/lines.js';
import { longId } from './pieces.js';
import { without } from '../players/feel.js';

const { round } = M, COPY = /~b\d*$/, J = JSON.stringify, bare = s => s.name.replace(/ \(\d+\)$/, '').toLowerCase();

/** [[section number in a or null, section number in b or null]], in the order of a; what only b has comes after its neighbour */
export function rows(a, b) {
  const left = new Set(b.sections.keys()), of = new Map(), pair = fits => a.sections.forEach((s, i) => { if (of.has(i)) return; const j = [...left].find(k => fits(s, b.sections[k])); if (j !== undefined) { of.set(i, j); left.delete(j); } });
  // the numbers of sections alone are not enough: an arrangement made anew counts its own
  const id = s => `${s.i}/${s.k || 0}`; pair((s, o) => s.name === o.name && id(s) === id(o)); pair((s, o) => s.name === o.name); pair((s, o) => id(s) === id(o) && s.len === o.len); pair((s, o) => bare(s) === bare(o));
  const out = a.sections.map((_, i) => [i, of.get(i) ?? null]); for (const j of [...left].sort((x, y) => x - y)) { const k = out.findIndex(r => r[1] === j - 1); out.splice(k < 0 ? (j ? out.length : 0) : k + 1, 0, [null, j]); } return out;
}

const parts = new WeakMap();
function sounding(song) {
  if (parts.has(song)) return parts.get(song); const p = { ...without(song), bpm: 120 }, recorded = c => M.trackOf(p, c.id).kind === 'audio'; const at = new Map(), all = p.sections.map(() => new Map()); p.sections.forEach((s, i) => { for (const c of M.blocksOf(p, i)) at.set(c.id, i); });
  p.sections.forEach((s, i) => { for (const c of M.blocksOf(p, i)) if (recorded(c) && !c.mute) { const id = M.trackOf(p, c.id).id.replace(COPY, ''), m = all[i]; if (!m.has(id)) m.set(id, []); m.get(id).push(`${(c.t - s.t).toFixed(2)} ${M.index(p).pats.get(c.p).name} ${((c.off || 0) * 60 / song.bpm).toFixed(2)} ${c.g ?? 1}`); } });
  for (const n of compile(p).notes) { const i = at.get(n.clip); if (i === undefined || recorded(M.index(p).clips.get(n.clip))) continue; const m = all[i], id = n.track.replace(COPY, ''); if (!m.has(id)) m.set(id, []); m.get(id).push(`${(n.t - p.sections[i].t).toFixed(2)} ${n.n} ${J(n.layers)}`); }
  p.sections.forEach((s, i) => { for (const e of [...T.taken(p.times || [], s.t, s.len), ...M.blocksOf(p, i).flatMap(c => (c.e || []).map(x => ({ ...x, t: x.t + c.t, track: M.trackOf(p, c.id).id })))]) { const { id, t, track = '', ...x } = e, k = track.replace(COPY, ''); if (!all[i].has(k)) all[i].set(k, []); all[i].get(k).push(`${(t - s.t).toFixed(2)} ${J(x)}`); } });
  const shape = (l, m, k, x) => { if (!l.length) return; const v = woven([{ l, from: x.t, len: x.len, to: 0 }]); if (!v.length) return; if (!m.has(k)) m.set(k, []); m.get(k).push(J(v.map(q => q.map(n => +n.toFixed(2))))); };
  p.sections.forEach((x, i) => { shape(lineOf(p, MIX), all[i], MIX, x); for (const t of p.tracks) { const k = t.id.replace(COPY, ''); if (M.blocksOf(p, i).some(c => M.trackOf(p, c.id) === t)) shape(lineOf(p, t.id), all[i], k, x); } });
  for (const m of all) for (const [k, l] of m) m.set(k, l.sort().join('\n')); parts.set(song, all); return all;
}
/** the instruments that play something else in section i of a than in section j of b, whatever the tempo */
export function differing(a, i, b, j) {
  const x = sounding(a)[i], y = sounding(b)[j], name = id => !id ? 'Time effects' : id === MIX ? 'Volume of the whole song' : [a, b].map(p => M.index(p).tracks.get(id) || p.tracks.find(t => t.id.replace(COPY, '') === id)).find(Boolean).name; return [...new Set([...x.keys(), ...y.keys()])].filter(id => x.get(id) !== y.get(id)).map(name);
}

// levels and the mixer channel belong to the song, the sounds and effects to what is played
function room(t, o, notes, buses) {
  const xs = [...new Set(notes.map(n => n.x || 0))], us = [...new Set(buses)].filter(u => u >= 0), unit = u => { const { on, ...rest } = u; return J(rest); }; for (const u of us) for (let k = o.fx[u]?.up ?? -1; k >= 0; k = o.fx[k].up ?? -1) if (!us.includes(k)) us.push(k);
  if (t.kind !== o.kind || xs.some(x => t.voices[x] && J(t.voices[x]) !== J(o.voices[x])) || us.some(u => t.fx[u] && unit(t.fx[u]) !== unit(o.fx[u])) || (o.kind === 'drums' && J(t.rows) !== J(o.rows)) || (o.kind !== 'notes' && (t.tr || 0) !== (o.tr || 0))) return null;
  const voices = xs.some(x => !t.voices[x]) ? [...t.voices, ...o.voices.slice(t.voices.length)] : t.voices, fx = us.some(u => !t.fx[u]) ? [...t.fx, ...o.fx.slice(t.fx.length).map(u => u.on ? { ...u, on: [] } : u)] : t.fx; return voices === t.voices && fx === t.fx ? t : { ...t, voices, fx };
}
const bareOf = ({ times, ...q }) => q;
const free = (id, taken) => { let n = longId(`${id}~b`); for (let k = 2; taken(n); k++) n = longId(`${id}~b${k}`); return n; };

// recordings last as long as they do: with another tempo they cover other beats, and may be cut at the end of the section
function paced(other, r, s, bpm) {
  if (bpm === other.bpm) return other; const p = M.setSong({ ...other, clips: r.clips }, { bpm }), end = s.t + s.len, long = p.clips.filter(c => M.trackOf(p, c.id).kind === 'audio' && c.t + c.len > end + 1e-3), [q, late] = long.length ? M.splitClips(p, long.map(c => c.id), end) : [p, []]; r.clips = q.clips.filter(c => !late.includes(c.id)); return { ...p, clips: other.clips };
}
/**
 * Section j of `other` in place of section i of `into` (null: as a new one, at beat `at`). Everything else stays.
 * An instrument that sounds different there comes along as one of its own: {project, own: [their names]}
 */
export function adopt(into, i, other, j, at = i === null ? into.length : into.sections[i].t) {
  // a group is the same one only with the same name; out of any other the instruments come as loud as they were
  other = joinGroup(other, other.tracks.filter(t => t.group && groupOf(into, t.group)?.name !== groupOf(other, t.group)?.name).map(t => t.id), null);
  if (into.bar !== other.bar) throw new Error('another bar length'); const s = other.sections[j], old = i === null ? null : into.sections[i], r = M.copyRange(other, s.t, s.len), from = paced(other, r, s, into.bpm), X = M.index(from), length = into.length - (old?.len || 0) + s.len;
  let q = old ? into.sections.length === 1 ? { ...into, sections: [], clips: [] } : M.removeTime(into, old.t, old.len) : into; if (q.sections.length) q = M.insertTime(q, at, s.len);
  const tracks = new Map(q.tracks.map(t => [t.id, t])), patterns = new Map(q.patterns.map(p => [p.id, p])), samples = { ...q.samples }, to = new Map(), own = [], came = new Map(); for (const c of r.clips) { const id = X.pats.get(c.p).track; if (!came.has(id)) came.set(id, []); came.get(id).push(c); }
  for (const o of from.tracks) {
    const clips = came.get(o.id); if (!clips) continue; const notes = clips.flatMap(c => X.pats.get(c.p).notes), buses = clips.flatMap(c => c.bus || []), names = [...tracks.values()].filter(t => t.id === o.id || t.id.startsWith(longId(`${o.id}~b`))); let t = null;
    for (const k of names) { t = room(k, o, notes, buses); if (t) break; }
    if (!t) { const there = tracks.has(o.id), { lines, ...plain } = o; t = { ...plain, fx: o.fx.map(u => u.on ? { ...u, on: [] } : u) }; if (there) { t.id = free(o.id, id => tracks.has(id)); t.name = `${o.name}, other`.slice(0, 300); own.push(o.name); } if (t.duck && !tracks.has(t.duck.by) && !came.has(t.duck.by)) delete t.duck; }
    const k = from.tracks.indexOf(o); if (r.on[k].some(l => l.length)) t = { ...t, fx: t.fx.map((u, n) => r.on[k][n]?.length ? { ...u, on: [...(u.on || []), ...r.on[k][n].map(([a, b]) => [Math.max(round(a - s.t + at), 0), round(b - s.t + at)])].sort((x, y) => x[0] - y[0]) } : u) }; tracks.set(t.id, t); to.set(o.id, t.id);
  }
  for (const v of [...to.values()].flatMap(id => tracks.get(id).voices)) for (const l of v.layers) if (l.y[0] === '*' && !samples[l.y.slice(1)] && from.samples[l.y.slice(1)]) samples[l.y.slice(1)] = from.samples[l.y.slice(1)];
  const loops = new Map(), loop = id => { if (loops.has(id)) return loops.get(id); const o = X.pats.get(id), like = { ...o, track: to.get(o.track) }, same = k => k && J({ ...k, id: 0 }) === J({ ...like, id: 0 }); let n = [id, ...[...patterns.keys()].filter(k => k.startsWith(longId(`${id}~b`)))].find(k => same(patterns.get(k))); if (!n) { n = patterns.has(id) ? free(id, k => patterns.has(k)) : id; patterns.set(n, { ...like, id: n }); } loops.set(id, n); return n; };
  const spare = new Set((q.times || []).map(e => e.id)), times = [...q.times || [], ...r.times.flatMap(e => { if (e.track && !to.has(e.track)) return []; let id = e.id; for (let k = 2; spare.has(id); k++) id = longId(`${e.id}~m${k}`); spare.add(id); return [{ ...e, id, ...(e.track ? { track: to.get(e.track) } : {}), t: Math.max(round(e.t - s.t + at), 0) }]; })];
  const lift = c => { const o = X.tracks.get(X.pats.get(c.p).track), by = (o.tr || 0) - (tracks.get(to.get(o.id)).tr || 0); return by ? { tr: (c.tr || 0) + by } : {}; };
  const names = new Set(q.clips.map(c => c.id)), clips = r.clips.map(c => { let id = c.id; for (let k = 2; names.has(id); k++) id = longId(`${c.id}~m${k}`); names.add(id); const { h, ...rest } = c; return { ...rest, ...(h && patterns.has(h.p) ? { h } : {}), id, p: loop(c.p), ...lift(c), t: round(c.t - s.t + at) }; });
  const key = (x, k = 0) => q.sections.some(o => o.i === x && (o.k || 0) === k), sec = { ...s, t: at }; if (s.i !== undefined && key(s.i, s.k)) { sec.i = Math.max(...q.sections.map(o => o.i ?? 0)) + 1; delete sec.k; }
  const all = M.fromStart({ ...q, patterns: [...patterns.values()], clips: [...q.clips, ...clips].sort((a, b) => a.t - b.t) }).clips, used = new Set(all.flatMap(c => [c.p, ...(c.h ? [c.h.p] : [])])), kept = [...patterns.values()].filter(p => used.has(p.id) || !COPY.test(p.id)), lively = new Set(kept.map(p => p.track));
  let list = [...tracks.values()].filter(t => lively.has(t.id) || !COPY.test(t.id)); const there = new Set(list.map(t => t.id)); list = list.map(t => { if (!t.duck || there.has(t.duck.by)) return t; const { duck, ...rest } = t; return rest; });
  const need = new Set([...list.flatMap(t => [...t.fx, ...t.rack || []]).map(u => `fx_${u.fx}`), ...list.flatMap(t => t.voices.flatMap(v => [...v.layers, ...v.raw || []].flatMap(l => [l.y, l.p])))]), scale = { ...Object.fromEntries(Object.entries(other.scale).filter(([k]) => need.has(k))), ...q.scale };
  let p = M.heal(M.checked({ ...bareOf(q), scale, length, tracks: list, patterns: kept.filter(p => there.has(p.track)), clips: all, samples, ...(times.some(e => !e.track || there.has(e.track)) ? { times: T.grown(times.filter(e => !e.track || there.has(e.track))) } : {}), sections: [...q.sections, sec].sort((a, b) => a.t - b.t) }));
  for (const [was, id] of [[MIX, MIX], ...(other.groups || []).filter(g => p.groups?.some(k => k.id === g.id)).map(g => [g.id, g.id]), ...to]) for (const kind of new Set([...kindsOf(was, other), ...kindsOf(id, p)])) { const drawn = lineOf(other, was, kind).length || lineOf(p, id, kind).length, o = wholeLine(other, was, kind), n = wholeLine(p, id, kind); if (drawn && (id === MIX || there.has(id) || p.groups?.some(g => g.id === id))) p = setLine(p, id, woven([...(at > 0 ? [{ l: n, from: 0, len: at, to: 0 }] : []), { l: o, from: s.t, len: s.len, to: at }, ...(at + s.len < p.length - 1e-3 ? [{ l: n, from: at + s.len, len: Infinity, to: at + s.len }] : [])], kind), kind); }
  return { project: p, own };
}
