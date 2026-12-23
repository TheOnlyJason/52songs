// A song that already has sections, in another order or another length. Its sections stay what they are, block by block. Pure functions.
import { lengthOf } from '../model.js';
import { kindOf } from '../brain/facts.js';
import { read } from './cast.js';

/** a song that has been arranged: several sections of more than one kind */
export const arranged = p => p.sections.length >= 3 && new Set(p.sections.map(s => kindOf(s.name))).size >= 2;
/** the song as it is, as a plan that build() makes again just as it was */
export function asPlan(p) {
  const all = p.tracks.map(t => t.id), end = Math.round(lengthOf(p) / p.bar), own = [...p.sections].sort((a, b) => a.t - b.t), sections = own.map((s, i) => { const a = i ? Math.round(s.t / p.bar) : 0, z = i + 1 < own.length ? Math.round(own[i + 1].t / p.bar) : end; return a >= z ? null : { name: s.name, kind: kindOf(s.name), bars: z - a, ...(s.hook ? { hook: true } : {}), take: [a * p.bar, z * p.bar], play: all, same: true, of: { i: s.i, ...(s.k ? { k: s.k } : {}) } }; }).filter(Boolean);
  for (const s of sections) { const M = read(p, s.take); s.play = all.filter(id => M.tracks.get(id).notes.length); } return { take: [0, end * p.bar], form: 'own', extras: true, sections };
}
export const RESHAPES = [
  { id: 'short', name: 'Shorter', about: 'Verses and bridge cut down, one chorus less' }, { id: 'long', name: 'Longer', about: 'One more round of the hook and a breakdown before it' },
  { id: 'first', name: 'Hook first', about: 'Opens with the hook, then the song' }, { id: 'clip', name: 'Clip', about: 'The hook with the bars that lead into it' },
];
const barsAt = p => p.bar * 60 / p.bpm, count = l => l.reduce((n, s) => n + s.bars, 0), numbered = l => { const k = new Map(); return l.map(s => { if (!s.of) return s; const id = s.of.i, n = k.get(id) || 0; k.set(id, n + 1); return { ...s, of: { i: id, ...(n ? { k: n } : {}) }, ...(n ? { name: `${s.name.replace(/ \(\d+\)$/, '')} (${n + 1})` } : {}) }; }); };
/** the last (or first) bars of a section that goes on */
export const part = (p, s, bars, last = true) => { if (bars >= s.bars) return s; const [a, z] = s.take; return { ...s, bars, take: last ? [z - bars * p.bar, z] : [a, a + bars * p.bar] }; };
/** the same song in another shape: seconds is how long it should be, if that matters */
export function reshape(p, id, seconds) {
  const base = asPlan(p), secs = barsAt(p), all = base.sections, hooks = all.filter(s => s.hook || s.kind === 'hook'), hook = hooks.at(-1) || all.reduce((a, b) => b.play.length > a.play.length ? b : a), done = l => ({ ...base, shape: id, sections: numbered(l) }), total = l => count(l) * secs;
  if (id === 'clip') {
    const want = seconds || 30, first = hooks[0] || hook, i = all.indexOf(first), before = all[i - 1], lead = before ? Math.max(Math.round(Math.min(want * 0.2, 6) / secs), 1) : 0, room = Math.max(Math.round(want / secs) - lead, 2), h = part(p, first, Math.min(four(room), first.bars), false), left = Math.round(want / secs) - lead - h.bars;
    const more = left >= Math.max(h.bars * 0.6, 2) ? [part(p, hook, Math.min(four(left), hook.bars), false)] : []; const l = [...(before ? [part(p, before, lead)] : []), h, ...more]; l[l.length - 1] = { ...l.at(-1), end: ['ring'] }; return done(l);
  }
  if (id === 'first') { const first = hooks[0] || hook, n = Math.min(first.bars, Math.max(four(Math.round(16 / secs)), 4)), rest = all[0].kind === 'intro' && all.length > 2 ? all.slice(1) : all; return done([{ ...part(p, first, n, false), name: 'Hook first', of: undefined }, ...rest]); }
  if (id === 'long') { const i = all.indexOf(hook), calm = all.find(s => ['break', 'bridge'].includes(s.kind)) || all.find(s => s.kind === 'pre') || null, more = calm ? [calm, hook] : [hook]; return done([...all.slice(0, i + 1), ...more, ...all.slice(i + 1)]); }
  const want = seconds || total(all) * 0.66; let l = all;   // shorter: what a song misses least goes first
  const steps = [() => l.filter(s => !(s.kind === 'break' && l.some(k => k.kind === 'bridge'))), () => l.map(s => s.kind === 'intro' ? part(p, s, Math.max(four(Math.round(6 / secs)), 1)) : s), () => { const v = l.filter(s => s.kind === 'verse')[1]; return l.map(s => s === v ? part(p, s, half(s.bars)) : s); }, () => l.map(s => s.kind === 'bridge' ? part(p, s, half(s.bars)) : s), () => { const h = l.filter(s => s.kind === 'hook'); return h.length > 2 ? without(l, h[1], ['pre', 'verse']) : l; }, () => l.map(s => s.kind === 'verse' ? part(p, s, half(s.bars)) : s), () => l.filter(s => s.kind !== 'bridge' && s.kind !== 'break'), () => { const h = l.filter(s => s.kind === 'hook'); return h.length > 1 ? without(l, h[0], []) : l; }];
  for (const f of steps) { if (total(l) <= want * 1.08) break; const n = f(); if (n.length >= 2) l = n; } return done(l);
}
const four = n => n >= 4 ? Math.round(n / 4) * 4 : Math.max(n, 1), half = n => n >= 4 ? Math.max(Math.ceil(n / 2 / 2) * 2, 2) : n;
/** take a section out together with the sections of these kinds that lead into it */
function without(l, s, kinds) { let i = l.indexOf(s), a = i; while (a > 0 && kinds.includes(l[a - 1].kind)) a--; return [...l.slice(0, a), ...l.slice(i + 1)]; }
