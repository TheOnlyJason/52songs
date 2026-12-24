// doors that lead back to where one came from: the song has to sound as before, and nothing set may be gone
import { w01, w12, M, R, D, ST, B, C, J, track, again, disk, diffKeys, O, X, SC, W, G, L, F, K, LF, AP, T, TS, KE, CO } from './lib.mjs';
import { dice, dressed, DEEDS } from './everything.mjs';
const [from, to] = process.argv.slice(2).map(Number), only = process.argv[4], bad = new Map(), note = (what, seed, more) => { const e = bad.get(what) || bad.set(what, { n: 0, seeds: [], more }).get(what); e.n++; if (e.seeds.length < 8) e.seeds.push(seed); };
const M3 = x => Math.round(x * 1e3) / 1e3, rnd = o => JSON.parse(JSON.stringify(o, (k, v) => typeof v === 'number' ? Math.round(v * 1e3) / 1e3 : v));
// every sound: when, which instrument (by name), what; the way through effects by what the effects are
export const sounds = (p, { ids = true } = {}) => { const x = M.index(p); return C.compile(p, { level: false }).notes.map(n => { const t = x.tracks.get(n.track), u = typeof n.unit === 'number' ? n.unit : +/\/(\d+)@/.exec(n.unit)[1], way = []; for (let k = u; k >= 0 && t.fx[k]; k = t.fx[k].up ?? -1) way.push(t.fx[k].fx + J(rnd(t.fx[k].a))); return `${n.t.toFixed(2)}|${ids ? n.track : ''}|${Math.round(n.n * 100) / 100}|${J(rnd(n.layers.map(l => ({ d: l.def, b: l.buf, a: l.a, c: l.ctl.length }))))}|${n.note.w || ''}|${way.join('>')}`; }).sort(); };
export const curvesOf = p => { const c = C.compile({ ...p, clips: p.clips }, {}).lines || []; return c.length; };
const lineSet = p => { const out = []; for (const o of [...p.tracks, ...(p.groups || []), { id: 'mix', ...(p.mix || {}) }]) for (const [k, l] of Object.entries(o.lines || {})) out.push(`${o.id}.${k}: ${l.map(q => q.map(v => v.toFixed(2)).join('@')).join(' ')}`); return out.sort(); };
const settings = p => J([p.tracks.map(t => { const { voices, fx, ...o } = t; return o; }), p.groups, p.mix, p.times?.map(({ id, ...e }) => e), p.swing, p.brain, p.key, p.bpm, p.sections.map(s => [s.name, s.t, s.len, s.hook])]);
const cmp = (name, a, b, s, { curves = true, set = true, dur = false } = {}) => { const x = sounds(a), y = sounds(b); if (x.join('\n') !== y.join('\n')) { const g = x.filter(v => !y.includes(v)), n = y.filter(v => !x.includes(v)); note(`${name}: sounds different`, s, `${x.length}->${y.length} gone ${g.slice(0, 2).join(' // ').slice(0, 420)} NEW ${n.slice(0, 2).join(' // ').slice(0, 420)}`); } if (curves && J(lineSet(a)) !== J(lineSet(b))) { const p = lineSet(a), q = lineSet(b); note(`${name}: curves different`, s, `was ${p.filter(v => !q.includes(v)).slice(0, 2)} NOW ${q.filter(v => !p.includes(v)).slice(0, 2)}`); } if (set && settings(a) !== settings(b)) note(`${name}: settings different`, s, diffKeys(JSON.parse(settings(a)), JSON.parse(settings(b))).slice(0, 3).join(' ; ').slice(0, 300)); };
const DOORS = {
  'section twice, then the copy out': (p, r) => { const i = r.int(0, p.sections.length - 1); return M.removeSection(M.repeatSection(p, i), i + 1); },
  'section later, and back': (p, r) => { if (p.sections.length < 2) return p; const i = r.int(0, p.sections.length - 2); return M.moveSection(M.moveSection(p, i, 1), i + 1, -1); },
  'section earlier, and back': (p, r) => { if (p.sections.length < 2) return p; const i = r.int(1, p.sections.length - 1); return M.moveSection(M.moveSection(p, i, -1), i - 1, 1); },
  'empty bars in, and out': (p, r) => { const at = r.int(1, Math.floor(p.length / p.bar) - 1), n = r.int(1, 4), a = O.apply(p, [{ op: 'insert_bars', at, count: n }, { op: 'remove_bars', bars: `${at}-${at + n - 1}` }]); if (a.failed.length) throw new Error(a.failed[0].why); return a.project; },
  'key up and down': (p, r) => { const by = r.int(1, 5), a = O.apply(p, [{ op: 'key', by }, { op: 'key', by: -by }]); if (a.failed.length) throw new Error(a.failed[0].why); return a.project; },
  'tempo there and back': (p, r) => { const v = r.int(60, 200); return M.setSong(M.setSong(p, { bpm: v }), { bpm: p.bpm }); },
  'swing there and back': (p, r) => R.setSwing(R.setSwing(p, 0.8), p.swing || 0),
  'group made and taken apart': (p, r) => { const l = r.few(p.tracks.filter(t => !t.group), 2).map(t => t.id); if (l.length < 2) return p; const [q, g] = G.makeGroup(p, l); return G.joinGroup(q, l, null); },
  'cut everywhere': (p, r) => { let q = p; for (let k = 0; k < 6; k++) q = M.splitClips(q, q.clips.map(c => c.id), r.int(1, Math.floor(p.length) - 1))[0]; return q; },
};
if (process.argv[1].endsWith('f2.mjs')) {
  for (let s = from; s < to; s++) for (const [name, door] of Object.entries(DOORS)) { if (only && name !== only) continue; const r = dice(s), [p] = dressed(r, r.int(5, 20)); let q; try { q = door(p, r); again(q); } catch (e) { note(`${name} throws ${e.message}`, s, e.stack.split('\n').slice(1, 4).join(' | ').replaceAll('file:///tmp/claude-0/s/704629355729/scratchpad/online/studio/src/', '')); continue; } cmp(name, p, q, s, { set: !/cut/.test(name) }); }
  for (const [k, e] of [...bad].sort((a, b) => b[1].n - a[1].n)) console.log(`${e.n} x ${k} | seeds ${e.seeds.join(',')} |\n      ${e.more || ''}`); console.log('done', from, to);
}
