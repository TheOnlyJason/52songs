// What could come next in the open loop: suggest() writes the next bars for a melody, a bass, chords or drums, at once and without Claude. Pure.
import { addNote, index, setNotes, setPatternLength } from '../model.js';
import { EPS, around, harmony, planned, read, roomBehind, round } from './context.js';
import { arp, bass, chords } from './parts.js';
import { drums } from './drums.js';
import { melody } from './melody.js';

/** how many bars come next: up to the next full phrase of 2, 4, 8, 12 ... bars, four at the most */
export const stretch = used => used < 1 ? 2 : [1, 2, 1, 4, 3, 2, 1, 4][(used - 1) % 8] || 4;
const mostly = (a, b) => { const has = (l, n) => l.some(m => Math.abs(m.t - n.t) < 0.05 && (m.row ?? m.n) === (n.row ?? n.n)); return (a.filter(n => has(b, n)).length + b.filter(n => has(a, n)).length) / Math.max(a.length + b.length, 1); };

/**
 * suggest(project, {pattern, clip?, at?, bars?, idea?}, {taste?}) -> null or
 *   {kind, title, at, len, bars, idea, notes: [{t, l, v, n | row, x?, b?}]}: times in beats of the loop, pitches as they are written in the loop (block and instrument shifts taken off).
 * at: beat where it goes on (default: the first bar line behind the last note). idea 0, 1, 2 are three different ways, higher numbers more of each. taste: {density: 1 = as busy as what is there}.
 */
export function suggest(p, { pattern, clip = null, at, bars, idea = 0 }, { taste = {} } = {}) {
  const c = read(p, { pattern, clip, at }); if (!c) return null; if (!c.notes.length && c.free < 1 && at === undefined) return null; const n = Math.max(Math.round(bars ?? Math.min(stretch(c.used), c.free || 99)), 1), len = n * c.bar, total = c.used + n, close = total % 8 === 0 ? 'full' : total % 4 === 0 ? 'half' : null, clash = around(c, len), base = c.drums ? null : harmony(c, len);
  const make = k => {
    let r; if (c.drums) r = drums(c, { n, idea: k, close, taste }); else {
      const some = base.next.some(Boolean), plan = planned(c, base.past, n, c.kind === 'chords' && !some ? (c.used >= 4 ? k : k + 1) % 3 : k % 3 === 2 ? 1 : 0, close), known = base.past.some(Boolean) || some || c.kind !== 'melody' || !c.notes.length, chord = t => base.get(t) || (t >= c.at - EPS ? known ? plan[Math.min(Math.floor((t - c.at) / c.bar + 0.004), n - 1)] : null : base.get(t));
      r = { melody, bass, chords, arp }[c.kind](c, { ...base, chord }, clash, { n, idea: k, close, taste });
    }
    r.notes = tidy(c, r.notes, len); return r;
  };
  let r = make(idea); for (let k = 1; k < 4 && idea; k++) { const before = Array.from({ length: Math.min(idea, 3) }, (_, i) => make(idea - 1 - i)); if (!before.some(b => mostly(b.notes, r.notes) > 0.9)) break; r = { ...make(idea + 3 * k), title: r.title }; }
  return r.notes.length ? { kind: c.kind, title: r.title, at: c.at, len, bars: n, idea, notes: r.notes.map(m => c.drums ? m : { ...m, n: round(m.n - c.shift) }) } : null;
}
/** in order, inside the new bars, no pitch twice at the same moment, one voice at a time where it is one voice */
function tidy(c, notes, len) {
  const over = c.notes.filter((m, i) => c.notes[i + 1] && m.t + m.l > c.notes[i + 1].t + 0.15).length > c.notes.length * 0.25 && c.kind !== 'chords';   // notes that ring on over the next ones, as on a music box
  const end = c.at + len, seen = new Set(), out = notes.filter(m => m.t >= c.at - EPS && m.t < end - EPS).sort((a, b) => a.t - b.t || (a.n ?? a.row) - (b.n ?? b.row)).filter(m => { const k = `${Math.round(m.t * 32)}/${m.row ?? m.n}`; return seen.has(k) ? false : seen.add(k); }).map(m => ({ ...m, l: round(Math.max(over ? m.l : Math.min(m.l, end - m.t + (c.drums ? 1 : 0)), 0.05)) }));
  if (!over && /melody|bass|arp/.test(c.kind)) out.forEach((m, i) => { const next = out[i + 1]; if (next && m.t + m.l > next.t + 0.08) m.l = round(Math.max(next.t - m.t + 0.02, 0.05)); }); return out;
}

/** where the next bars of a loop would stand, without writing them: {at, len, bars, used, free, room: beats free behind the block, notes: how many the loop has}, or null */
export function place(p, { pattern, clip = null }, asked = false) {
  const c = read(p, { pattern, clip }); if (!c) return null; const room = c.free ? c.free * c.bar : roomBehind(p, pattern), most = asked ? Infinity : Math.floor(room / c.bar + 0.004), bars = Math.min(stretch(c.used), c.free || most); return bars < 1 ? null : { at: c.at, bars, len: bars * c.bar, used: c.used, free: c.free, room, notes: c.notes.length };
}
/** the project with these new bars in the loop: it grows where it has to; `until`: only what begins before this beat. before: the project when the loop was opened (setPatternLength) */
export function keep(p, id, idea, until = idea.at + idea.len, before = p) {
  const drums = idea.kind === 'drums', len = index(p).pats.get(id).len; let r = until > len + EPS ? setPatternLength(p, id, round(until), before) : p, i = index(r).pats.get(id).notes.reduce((m, n) => Math.max(m, n.i), -1) + 1; const own = [], rest = [];
  for (const m of idea.notes) if (m.t < until - EPS) (m.x === undefined ? rest : own).push(m);
  if (own.length) r = setNotes(r, id, [...index(r).pats.get(id).notes, ...own.map(m => ({ t: m.t, n: m.n, l: m.l, ...(Math.abs(m.v - 1) > 1e-3 ? { v: round(m.v) } : {}), ...(m.x ? { x: m.x } : {}), ...(m.b ? { b: m.b } : {}), i: i++ }))]);
  for (const m of rest) [r] = addNote(r, id, drums ? { t: m.t, row: m.row, v: m.v } : { t: m.t, n: m.n, l: m.l, v: m.v }); return r;
}
