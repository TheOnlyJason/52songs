import { addNote, index, lengthOf, setNotes, setPatternLength } from '../model.js';
import { EPS, around, harmony, pc, planned, read, rings, roomBehind, round } from './context.js';
import { arp, bass, chords } from './parts.js';
import { drums } from './drums.js';
import { melody, range } from './melody.js';

export const stretch = used => used < 1 ? 2 : [1, 2, 1, 4, 3, 2, 1, 4][(used - 1) % 8] || 4;
const mostly = (a, b) => { const has = (l, n) => l.some(m => Math.abs(m.t - n.t) < 0.05 && (m.row ?? m.n) === (n.row ?? n.n)); return (a.filter(n => has(b, n)).length + b.filter(n => has(a, n)).length) / Math.max(a.length + b.length, 1); };

export function suggest(p, { pattern, clip = null, at, bars, idea = 0, end = false }, { taste = {} } = {}) {
  const c = read(p, { pattern, clip, at }); if (!c) return null; if (!c.notes.length && c.free < 1 && at === undefined) return null; const n = Math.max(Math.round(bars ?? Math.min(stretch(c.used), c.free || 99)), 1), len = n * c.bar, total = c.used + n, close = end || total % 8 === 0 ? 'full' : total % 4 === 0 ? 'half' : null, clash = around(c, len), base = c.drums ? null : harmony(c, len);
  const make = k => {
    let r; if (c.drums) r = drums(c, { n, idea: k, close, taste }); else {
      const some = base.next.some(Boolean), plan = planned(c, base.past, n, c.kind === 'chords' && !some ? (c.used >= 4 ? k : k + 1) % 3 : k % 3 === 2 ? 1 : 0, close, end), known = base.past.some(Boolean) || some || c.kind !== 'melody' || !c.notes.length, bar = t => Math.min(Math.floor((t - c.at) / c.bar + 0.004), n - 1), chord = t => base.get(t) || (t >= c.at - EPS ? base.next[bar(t)] || (known ? plan[bar(t)] : null) : null);
      r = { melody, bass, chords, arp }[c.kind](c, { ...base, chord }, clash, { n, idea: k, close, taste, end });
    }
    r.notes = tidy(c, r.notes, len).filter(m => m.t > -EPS); return r;
  };
  const before = idea ? Array.from({ length: Math.min(idea, 3) }, (_, i) => make(idea - 1 - i).notes) : [], last = c.kind === 'melody' ? c.notes.filter(m => m.t >= c.at - len - EPS).map(m => ({ ...m, t: m.t + len })) : [], known = l => before.some(b => mostly(b, l) > 0.9) || last.length > 1 && mostly(last, l) > 0.95; let r = make(idea); for (let k = 1; k < 4 && known(r.notes); k++) r = { ...make(idea + 3 * k), title: r.title };
  if (/melody|bass|arp/.test(c.kind) && r.notes.length && known(r.notes)) { const m = r.notes.at(-1), pcs = base.get(m.t)?.pcs, [lo, hi] = range(c, 2), l = []; for (let s = 1; s < 8; s++) for (const v of idea % 2 ? [m.n + s, m.n - s] : [m.n - s, m.n + s]) if (v >= lo && v <= hi && c.key.pcs.has(pc(v)) && (!pcs || pcs.has(pc(v)))) l.push(v); for (const v of l) { const notes = [...r.notes.slice(0, -1), { ...m, n: v }]; if (!known(notes)) { r = { ...r, notes }; break; } } }   // with one or two notes the three ways often agree
  return r.notes.length ? { kind: c.kind, title: r.title, at: Math.max(c.at, 0), len: round(len + Math.min(c.at, 0)), bars: n, idea, notes: r.notes.map(m => c.drums ? m : { ...m, n: round(m.n - c.shift) }) } : null;
}
export function tidy(c, notes, len) {
  const over = rings(c.notes, c.kind);
  const end = c.at + len, seen = new Set(), out = notes.filter(m => m.t >= c.at - EPS && m.t < end - EPS).sort((a, b) => a.t - b.t || (a.n ?? a.row) - (b.n ?? b.row)).filter(m => { const k = `${Math.round(m.t * 32)}/${m.row ?? m.n}`; return seen.has(k) ? false : seen.add(k); }).map(m => ({ ...m, l: round(Math.max(over ? m.l : Math.min(m.l, end - m.t + (c.drums ? 1 : 0)), 0.05)) }));
  if (!over && /melody|bass|arp/.test(c.kind)) out.forEach((m, i) => { const next = out[i + 1]; if (next && m.t + m.l > next.t + 0.08) m.l = round(Math.max(next.t - m.t + 0.02, 0.05)); }); return out;
}

export function place(p, { pattern, clip = null }, asked = false) {
  const c = read(p, { pattern, clip }); if (!c || !asked && c.clip && (c.clip.off || 0) + c.clip.len < c.q.len - EPS) return null; const room = c.free ? c.free * c.bar : roomBehind(p, pattern), most = asked ? Infinity : Math.floor(room / c.bar + 0.004), bars = Math.min(stretch(c.used), c.free || most); return bars < 1 ? null : { at: Math.max(c.at, 0), bars, len: round(bars * c.bar + Math.min(c.at, 0)), used: c.used, free: c.free, room, notes: c.notes.length };
}
// a loop that was shortened keeps the notes behind its end; growing it again must not bring them back unseen
export function longer(p, id, len, to, before) {
  const r = setPatternLength(p, id, to, before), l = index(r).pats.get(id).notes, on = l.filter(n => n.t < len - EPS || n.t >= to - EPS), q = on.length < l.length ? setNotes(r, id, on) : r; return grown(p, { ...q, clips: q.clips.map(c => c.p === id && c.off && Math.abs(c.off + c.len - len) < EPS ? { ...c, len: round(to - c.off) } : c) });
}
function grown(p, q) { const end = lengthOf(q), last = p.sections.at(-1); return end <= p.length + EPS || !last || Math.abs(last.t + last.len - p.length) > EPS || !q.clips.some(c => c.t < p.length - EPS && c.t + c.len > p.length + EPS) ? q : { ...q, length: end, sections: q.sections.map((s, i, l) => i === l.length - 1 ? { ...s, len: round(end - s.t) } : s) }; }
export function keep(p, id, idea, until = idea.at + idea.len, before = p) {
  const drums = idea.kind === 'drums', len = index(p).pats.get(id).len; let r = until > len + EPS ? longer(p, id, len, round(until), before) : p, i = index(r).pats.get(id).notes.reduce((m, n) => Math.max(m, n.i), -1) + 1; const own = [], rest = [];
  for (const m of idea.notes) if (m.t < until - EPS) (m.x === undefined ? rest : own).push(m);
  if (own.length) r = setNotes(r, id, [...index(r).pats.get(id).notes, ...own.map(m => ({ t: m.t, n: m.n, l: m.l, ...(Math.abs(m.v - 1) > 1e-3 ? { v: round(m.v) } : {}), ...(m.x ? { x: m.x } : {}), ...(m.b ? { b: m.b } : {}), i: i++ }))]);
  for (const m of rest) [r] = addNote(r, id, drums ? { t: m.t, row: m.row, v: m.v } : { t: m.t, n: m.n, l: m.l, v: m.v }); return r;
}
