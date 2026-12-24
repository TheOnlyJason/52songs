import { index, lengthOf } from '../model.js';
import { kindOf } from '../brain/facts.js';
import { best, read } from './cast.js';
import { plan } from './forms.js';

export const arranged = p => p.sections.length >= 3 && new Set(p.sections.map(s => kindOf(s.name))).size >= 2;
export function asPlan(p) {
  const all = p.tracks.map(t => t.id), end = Math.round(lengthOf(p) / p.bar), own = [...p.sections].sort((a, b) => a.t - b.t), sections = own.map((s, i) => { const a = i ? Math.round(s.t / p.bar) : 0, z = i + 1 < own.length ? Math.round(own[i + 1].t / p.bar) : end; return a >= z ? null : { name: s.name, kind: kindOf(s.name), bars: z - a, ...(s.hook ? { hook: true } : {}), take: [a * p.bar, z * p.bar], play: all, same: true, of: { i: s.i, ...(s.k ? { k: s.k } : {}) } }; }).filter(Boolean);
  for (const s of sections) { const M = read(p, s.take); s.play = all.filter(id => M.tracks.get(id).notes.length); } return { take: [0, end * p.bar], form: 'own', extras: true, sections };
}
const OWN = ['verse', 'pre', 'hook', 'bridge', 'break'];
/** somebody has begun a form of their own: two or more parts that are called something and in which something plays */
export const begun = p => { const l = asPlan(p).sections.filter(s => OWN.includes(s.kind) && s.play.length); return l.length > 1 && new Set(l.map(s => s.kind)).size > 1; };
/** the parts somebody made, as they stand and in their order, with a beginning and an end where there is none */
export function asItStands(p) {
  const own = asPlan(p), first = own.sections[0], last = own.sections.at(-1), hook = own.sections.findLast(s => s.kind === 'hook') || last, take = hook.bars <= 16 ? hook.take : (({ from, to }) => [from, to])(best(p)), frame = plan(p, { take, form: 'short', event: 'none' }), piece = kind => { const s = frame.sections.find(k => k.kind === kind); return s && { ...s, take }; };
  const sections = [...(first.kind === 'intro' ? [] : [piece('intro')]), ...own.sections, ...(last.kind === 'outro' ? [] : [piece('outro')])].filter(Boolean); return { ...own, take, sections };
}
export const RESHAPES = [
  { id: 'short', name: 'Shorter', about: 'Verses and bridge cut down, one chorus less' }, { id: 'long', name: 'Longer', about: 'One more round of the hook and a breakdown before it' },
  { id: 'first', name: 'Hook first', about: 'Opens with the hook in place of the intro, then the song' }, { id: 'clip', name: 'Clip', about: 'The hook with the bars that lead into it' },
];
const barsAt = p => p.bar * 60 / p.bpm, count = l => l.reduce((n, s) => n + s.bars, 0), numbered = l => { const k = new Map(); return l.map(s => { if (!s.of) return s; const id = s.of.i, n = k.get(id) || 0; k.set(id, n + 1); return { ...s, of: { i: id, ...(n ? { k: n } : {}) }, ...(n ? { name: `${s.name.replace(/ \(\d+\)$/, '')} (${n + 1})` } : {}) }; }); };
export const part = (p, s, bars, last = true, opens = false) => {
  if (bars >= s.bars) return s; const [a, z] = s.take, cut = n => last ? z - n * p.bar : a + n * p.bar, x = index(p), lines = p.tracks.filter(t => t.kind === 'notes' && ['vocal', 'lead'].includes(t.role)).map(t => breaths(p, t, x)), playing = p.tracks.filter(t => t.kind === 'notes' && !['vocal', 'lead'].includes(t.role)).map(t => x.lanes.get(t.id).filter(c => !c.mute && c.t < z - 0.01 && c.t + c.len > a + 0.01)).filter(l => l.length);
  const cost = n => { const at = cut(n), broken = lines.some(l => l.some(([from, to]) => from < at - 0.05 && to > at + 0.05 && (opens || at - from > p.bar - 0.05 || at - from > to - at))), here = playing.map(l => l.find(c => c.t < at - 0.01 && c.t + c.len > at + 0.01)).filter(Boolean), middle = here.filter(c => { const len = x.pats.get(c.p).len, k = (at - c.t + (c.off || 0)) / len; return Math.abs(k - Math.round(k)) > 0.01; }).length / Math.max(playing.length, 1); return n >= s.bars ? Math.abs(n - bars) : Math.abs(n - bars) + (broken ? 8 : 0) + middle * 3; };
  const n = Array.from({ length: s.bars }, (_, i) => i + 1).filter(n => Math.abs(n - bars) <= Math.max(3, bars / 3)).sort((i, j) => cost(i) - cost(j) || i - j)[0] ?? bars; return n >= s.bars ? s : { ...s, bars: n, take: last ? [cut(n), z] : [a, cut(n)], ...(last ? {} : { end: ['fill'] }) };
};
function breaths(p, t, x) {
  const l = x.lanes.get(t.id).filter(c => !c.mute).flatMap(c => { const q = x.pats.get(c.p), out = []; for (let k = c.t - (c.off || 0); k < c.t + c.len; k += q.len) for (const m of q.notes) if (k + m.t >= c.t - 0.01 && k + m.t < c.t + c.len - 0.01) out.push([k + m.t, k + m.t + m.l]); return out; }).sort((a, b) => a[0] - b[0]), out = [];
  for (const [a, z] of l) { const o = out.at(-1); if (o && a - o[1] < 0.95) o[1] = Math.max(o[1], z); else out.push([a, z]); } return out;
}
// a ringing last bar would replace the words sung in it
function ending(p, s) { const z = s.take[1], x = index(p), sung = p.tracks.some(t => ['vocal', 'lead'].includes(t.role) && breaths(p, t, x).some(([a, b]) => b > z - p.bar + 0.3 && a < z - 0.3)); return { ...s, ...(sung ? { bars: s.bars + 1 } : {}), end: ['ring'] }; }
// what somebody sang goes only when they want it to: of every recording one place stays whole, however short the song gets
function voicesOf(p) { const x = index(p), all = new Map(); for (const t of p.tracks) if (t.kind === 'audio' && ['vocal', 'backing', 'lead'].includes(t.role) && !t.mute) for (const c of x.lanes.get(t.id)) if (!c.mute) { const k = `${c.p} ${c.off || 0}`; all.set(k, [...(all.get(k) || []), [c.t, c.t + c.len]]); } return [...all.values()]; }
export function reshape(p, id, seconds) {
  const base = asPlan(p), secs = barsAt(p), all = base.sections, hooks = all.filter(s => s.hook || s.kind === 'hook'), hook = hooks.at(-1) || all.reduce((a, b) => b.play.length > a.play.length ? b : a), done = l => ({ ...base, shape: id, sections: numbered(l) }), total = l => count(l) * secs;
  const voices = voicesOf(p), kept = l => voices.every(places => places.some(([from, to]) => base.sections.every(s => { const a = Math.max(from, s.take[0]), z = Math.min(to, s.take[1]); return z - a < 0.05 || l.some(k => k.take[0] <= a + 0.05 && k.take[1] >= z - 0.05); })));
  if (id === 'clip') {
    const want = seconds || 30, first = hooks[0] || hook, i = all.indexOf(first), before = all[i - 1], lead = before ? Math.max(Math.round(Math.min(want * 0.2, 6) / secs), 1) : 0, room = Math.max(Math.round(want / secs) - lead, 2), h = part(p, first, Math.min(four(room), first.bars), false), left = Math.round(want / secs) - lead - h.bars;
    const more = left >= Math.max(h.bars * 0.6, 2) ? [part(p, hook, Math.min(four(left), hook.bars), false)] : []; const l = [...(before ? [part(p, before, lead, true, true)] : []), h, ...more]; l[l.length - 1] = ending(p, l.at(-1)); return done(l);
  }
  if (id === 'first') { const first = hooks[0] || hook, n = Math.min(first.bars, Math.max(four(Math.round(16 / secs)), 4)), rest = all[0].kind === 'intro' && all.length > 2 && kept(all.slice(1)) ? all.slice(1) : all; return done([{ ...part(p, first, n, false), name: 'Hook first', of: undefined }, ...rest]); }
  if (id === 'long') { const i = all.indexOf(hook), calm = all.find(s => ['break', 'bridge'].includes(s.kind)) || all.find(s => s.kind === 'pre') || null, more = calm ? [calm, hook] : [hook]; return done([...all.slice(0, i + 1), ...more, ...all.slice(i + 1)]); }
  const want = seconds || total(all) * 0.66; let l = all;
  const steps = [() => l.filter(s => !(s.kind === 'break' && l.some(k => k.kind === 'bridge'))), () => l.map(s => s.kind === 'intro' ? part(p, s, Math.max(four(Math.round(6 / secs)), 1), true, true) : s), () => { const v = l.filter(s => s.kind === 'verse')[1]; return l.map(s => s === v ? part(p, s, half(s.bars)) : s); }, () => l.map(s => s.kind === 'bridge' ? part(p, s, half(s.bars)) : s), () => { const h = l.filter(s => s.kind === 'hook'); return h.length > 2 ? without(l, h[1], ['pre', 'verse']) : l; }, () => l.map(s => s.kind === 'verse' ? part(p, s, half(s.bars)) : s), () => l.filter(s => s.kind !== 'bridge' && s.kind !== 'break'), () => { const h = l.filter(s => s.kind === 'hook'); return h.length > 1 ? without(l, h[0], []) : l; }];
  for (const f of steps) { if (total(l) <= want * 1.08) break; const n = f(); if (n.length >= 2 && kept(n)) l = n; } return done(l);
}
const four = n => n >= 4 ? Math.round(n / 4) * 4 : Math.max(n, 1), half = n => n >= 4 ? Math.max(Math.ceil(n / 2 / 2) * 2, 2) : n;
function without(l, s, kinds) { let i = l.indexOf(s), a = i; while (a > 0 && kinds.includes(l[a - 1].kind)) a--; return [...l.slice(0, a), ...l.slice(i + 1)]; }
