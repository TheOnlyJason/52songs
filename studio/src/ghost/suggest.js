// What could come next in the open loop: suggest() writes the next bars for a melody, a bass, chords or drums, at once and without Claude. Pure.
import { addNote, index, setNotes, setPatternLength } from '../model.js';
import { EPS, around, harmony, pc, planned, read, rings, roomBehind, round } from './context.js';
import { arp, bass, chords } from './parts.js';
import { drums } from './drums.js';
import { melody, range } from './melody.js';

/** how many bars come next: up to the next full phrase of 2, 4, 8, 12 ... bars, four at the most */
export const stretch = used => used < 1 ? 2 : [1, 2, 1, 4, 3, 2, 1, 4][(used - 1) % 8] || 4;
const mostly = (a, b) => { const has = (l, n) => l.some(m => Math.abs(m.t - n.t) < 0.05 && (m.row ?? m.n) === (n.row ?? n.n)); return (a.filter(n => has(b, n)).length + b.filter(n => has(a, n)).length) / Math.max(a.length + b.length, 1); };

/**
 * suggest(project, {pattern, clip?, at?, bars?, idea?}, {taste?}) -> null or
 *   {kind, title, at, len, bars, idea, notes: [{t, l, v, n | row, x?, b?}]}: times in beats of the loop, pitches as they are written in the loop (block and instrument shifts taken off).
 * end: this is the last of it, it closes at home. at: beat where it goes on (default: the first bar line behind the last note). idea 0, 1, 2 are three different ways, higher numbers more of each. taste: {density: 1 = as busy as what is there}.
 */
export function suggest(p, { pattern, clip = null, at, bars, idea = 0, end = false }, { taste = {} } = {}) {
  const c = read(p, { pattern, clip, at }); if (!c) return null; if (!c.notes.length && c.free < 1 && at === undefined) return null; const n = Math.max(Math.round(bars ?? Math.min(stretch(c.used), c.free || 99)), 1), len = n * c.bar, total = c.used + n, close = end || total % 8 === 0 ? 'full' : total % 4 === 0 ? 'half' : null, clash = around(c, len), base = c.drums ? null : harmony(c, len);
  const make = k => {
    let r; if (c.drums) r = drums(c, { n, idea: k, close, taste }); else {
      const some = base.next.some(Boolean), plan = planned(c, base.past, n, c.kind === 'chords' && !some ? (c.used >= 4 ? k : k + 1) % 3 : k % 3 === 2 ? 1 : 0, close, end), known = base.past.some(Boolean) || some || c.kind !== 'melody' || !c.notes.length, bar = t => Math.min(Math.floor((t - c.at) / c.bar + 0.004), n - 1), chord = t => base.get(t) || (t >= c.at - EPS ? base.next[bar(t)] || (known ? plan[bar(t)] : null) : null);
      r = { melody, bass, chords, arp }[c.kind](c, { ...base, chord }, clash, { n, idea: k, close, taste, end });
    }
    r.notes = tidy(c, r.notes, len).filter(m => m.t > -EPS); return r;
  };
  const before = idea ? Array.from({ length: Math.min(idea, 3) }, (_, i) => make(idea - 1 - i).notes) : [], known = l => before.some(b => mostly(b, l) > 0.9); let r = make(idea); for (let k = 1; k < 4 && known(r.notes); k++) r = { ...make(idea + 3 * k), title: r.title };
  if (/melody|bass|arp/.test(c.kind) && r.notes.length && known(r.notes)) { const m = r.notes.at(-1), pcs = base.get(m.t)?.pcs, [lo, hi] = range(c, 2), l = []; for (let s = 1; s < 8; s++) for (const v of idea % 2 ? [m.n + s, m.n - s] : [m.n - s, m.n + s]) if (v >= lo && v <= hi && c.key.pcs.has(pc(v)) && (!pcs || pcs.has(pc(v)))) l.push(v); for (const v of l) { const notes = [...r.notes.slice(0, -1), { ...m, n: v }]; if (!known(notes)) { r = { ...r, notes }; break; } } }   // one or two notes only: at least another last one
  return r.notes.length ? { kind: c.kind, title: r.title, at: Math.max(c.at, 0), len: round(len + Math.min(c.at, 0)), bars: n, idea, notes: r.notes.map(m => c.drums ? m : { ...m, n: round(m.n - c.shift) }) } : null;
}
/** in order, inside the new bars, no pitch twice at the same moment, one voice at a time where it is one voice */
export function tidy(c, notes, len) {
  const over = rings(c.notes, c.kind);
  const end = c.at + len, seen = new Set(), out = notes.filter(m => m.t >= c.at - EPS && m.t < end - EPS).sort((a, b) => a.t - b.t || (a.n ?? a.row) - (b.n ?? b.row)).filter(m => { const k = `${Math.round(m.t * 32)}/${m.row ?? m.n}`; return seen.has(k) ? false : seen.add(k); }).map(m => ({ ...m, l: round(Math.max(over ? m.l : Math.min(m.l, end - m.t + (c.drums ? 1 : 0)), 0.05)) }));
  if (!over && /melody|bass|arp/.test(c.kind)) out.forEach((m, i) => { const next = out[i + 1]; if (next && m.t + m.l > next.t + 0.08) m.l = round(Math.max(next.t - m.t + 0.02, 0.05)); }); return out;
}

/** where the next bars of a loop would stand, without writing them (nowhere, unless asked, in a block that does not reach the end of its loop: nobody would hear them): {at, len, bars, used, free, room: beats free behind the block, notes: how many the loop has}, or null */
export function place(p, { pattern, clip = null }, asked = false) {
  const c = read(p, { pattern, clip }); if (!c || !asked && c.clip && (c.clip.off || 0) + c.clip.len < c.q.len - EPS) return null; const room = c.free ? c.free * c.bar : roomBehind(p, pattern), most = asked ? Infinity : Math.floor(room / c.bar + 0.004), bars = Math.min(stretch(c.used), c.free || most); return bars < 1 ? null : { at: Math.max(c.at, 0), bars, len: round(bars * c.bar + Math.min(c.at, 0)), used: c.used, free: c.free, room, notes: c.notes.length };
}
/** the loop grows, also under blocks that begin inside it and end with it; notes that an earlier, longer version left behind its end do not come back */
export function longer(p, id, len, to, before) {
  const r = setPatternLength(p, id, to, before), l = index(r).pats.get(id).notes, on = l.filter(n => n.t < len - EPS || n.t >= to - EPS), q = on.length < l.length ? setNotes(r, id, on) : r; return { ...q, clips: q.clips.map(c => c.p === id && c.off && Math.abs(c.off + c.len - len) < EPS ? { ...c, len: round(to - c.off) } : c) };
}
/** the project with these new bars in the loop: it grows where it has to; `until`: only what begins before this beat. before: the project when the loop was opened (setPatternLength) */
export function keep(p, id, idea, until = idea.at + idea.len, before = p) {
  const drums = idea.kind === 'drums', len = index(p).pats.get(id).len; let r = until > len + EPS ? longer(p, id, len, round(until), before) : p, i = index(r).pats.get(id).notes.reduce((m, n) => Math.max(m, n.i), -1) + 1; const own = [], rest = [];
  for (const m of idea.notes) if (m.t < until - EPS) (m.x === undefined ? rest : own).push(m);
  if (own.length) r = setNotes(r, id, [...index(r).pats.get(id).notes, ...own.map(m => ({ t: m.t, n: m.n, l: m.l, ...(Math.abs(m.v - 1) > 1e-3 ? { v: round(m.v) } : {}), ...(m.x ? { x: m.x } : {}), ...(m.b ? { b: m.b } : {}), i: i++ }))]);
  for (const m of rest) [r] = addNote(r, id, drums ? { t: m.t, row: m.row, v: m.v } : { t: m.t, n: m.n, l: m.l, v: m.v }); return r;
}
