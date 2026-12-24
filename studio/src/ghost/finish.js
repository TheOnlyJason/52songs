import { index, round, setNotes } from '../model.js';
import { plans, sentence } from './melody.js';
import { EPS, around, clamp, dice, harmony, pc, read, rings, roomBehind, weight } from './context.js';
import { keep, longer, suggest } from './suggest.js';

const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`, off = (t, g) => Math.abs(t - Math.round(t / g) * g);
function gridOf(c, starts) {
  const steps = c.compound ? [1 / 3, 1 / 6, 1 / 12] : [0.5, 0.25, 1 / 3, 1 / 6, 0.125]; let best = null;
  for (const g of steps) { const near = starts.filter(t => off(t + c.phase, g) < Math.min(g * 0.3, 0.13)).length / starts.length, miss = starts.reduce((a, t) => a + off(t + c.phase, g), 0) / starts.length, cost = (1 - near) * 2.2 + miss / g * 0.7 + (1 / g) * 0.035 + (g === 1 / 3 && !c.compound || g === 1 / 6 && !c.compound ? 0.12 : 0); if (!best || cost < best.cost) best = { g, cost, near }; } return best;
}
export function tidied(p, { pattern, clip = null }) {
  const c = read(p, { pattern, clip, at: undefined }), q = c && index(p).pats.get(pattern); if (!c || c.notes.length < 2) return null; const all = c.notes, groups = []; for (const n of all) { const g = groups.at(-1); if (g && n.t - g.t < 0.07) g.notes.push(n); else groups.push({ t: n.t, notes: [n] }); }
  const { g } = gridOf(c, groups.map(x => x.t)), to = new Map(); let moved = 0, tuned = 0; const free = new Set();
  for (const x of groups) { const want = clamp(Math.round((x.t + c.phase) / g) * g - c.phase, 0, q.len - 0.05), d = round(want) - x.t, slip = Math.abs(d) > 0.012 && Math.abs(d) <= 0.26; for (const n of x.notes) { const key = `${round(want)}/${n.row ?? n.n}`; if (slip && !free.has(key)) { to.set(n.i, { t: Math.max(round(n.t + d), 0) }); moved++; } free.add(key); } }
  if (!c.drums) {
    const h = harmony(c, c.bar), rubs = around({ ...c, at: 0 }, Math.max(c.at, q.len)), line = c.kind !== 'chords', fits = (n, t) => c.key.pcs.has(pc(n)) || h.given(t)?.sure > 0.3 && h.given(t).pcs.has(pc(n)); all.forEach((n, i) => {
      const a = all[i - 1], b = all[i + 1], ch = h.given(n.t); if (n.b || fits(n.n, n.t)) return; if (line && n.l < 0.4 && a && b && weight(c, n.t + c.phase) < 0.6 && Math.abs(n.n - a.n) === 1 && Math.abs(b.n - n.n) === 1) return;   // a chromatic step on the way from one note to the next is meant, not a slip
      const cost = m => Math.abs(m - n.n) + (ch && !ch.pcs.has(pc(m)) ? (weight(c, n.t + c.phase) >= 0.6 || n.l > 0.9 ? 0.8 : 0.2) : 0) + (a && a.n === m && line ? 0.3 : 0) + (all.some(o => o !== n && Math.abs(o.t - n.t) < 0.05 && Math.abs(o.n - m) < 2) ? 2 : 0) + (rubs(n.t, n.t + n.l).some(s => Math.abs(s.n - m) === 1) ? 0.6 : 0), best = [-2, -1, 1, 2].map(d => n.n + d).filter(m => fits(m, n.t)).sort((x, y) => cost(x) - cost(y))[0];
      if (best !== undefined) { to.set(n.i, { ...to.get(n.i), n: round(best - c.shift) }); tuned++; }
    });
  }
  if (!to.size) return null; const seen = new Set(), notes = q.notes.map(n => to.has(n.i) ? { ...n, ...to.get(n.i) } : n).filter(n => { const k = `${n.t}/${n.n}/${n.x || 0}`; return seen.has(k) ? false : seen.add(k); }), sorted = [...notes].sort((a, b) => a.t - b.t);
  if (c.kind === 'melody' || c.kind === 'bass') { const was = new Map(all.map((n, i) => [n.i, all[i + 1] ? all[i + 1].t - n.t - n.l : 9])); sorted.forEach((n, i) => { const next = sorted[i + 1], gap = was.get(n.i); if (next && next.t - n.t > 0.05 && (n.t + n.l > next.t + 0.02 || Math.abs(gap) < 0.06) && gap > -0.3) notes[notes.indexOf(n)] = { ...n, l: round(next.t - n.t + Math.min(gap, 0.02) * (gap > 0 ? -1 : 0)) }; }); }
  const said = [moved && `${many(moved, 'note')} in time`, tuned && `${many(tuned, 'note')} in key`].filter(Boolean).join(', '); return { project: setNotes(p, pattern, notes), moved, tuned, title: `Tidied: ${said}` };
}

export const whole = used => used < 2 ? 4 : used < 8 ? 8 : Math.ceil(used / 4) * 4;
function broken(c) { const last = c.bars.at(-1) || [], before = c.bars.slice(c.first, -1).filter(b => b.length), per = before.reduce((a, b) => a + b.length, 0) / Math.max(before.length, 1), end = Math.max(...last.map(n => n.t + (c.drums ? 0.2 : n.l)), 0); return c.kind !== 'chords' && before.length > 0 && end < c.bar * 0.6 && last.length <= per * 0.6 && !last.some(n => n.l >= 1.4) ? end : null; }

export function finished(p, { pattern, clip = null }, way = 0, { taste } = {}) {
  const t = tidied(p, { pattern, clip }); let q = t?.project || p; const spot = { pattern, clip }, c = read(q, spot); if (!c || c.notes.length < 2) return null; const room = Math.floor(roomBehind(p, pattern) / c.bar + 0.004) + c.free, tight = room < 1, goal = whole(c.used), n = tight ? goal - c.used : Math.min(goal - c.used, room), last = c.next + n; let from = c.at;
  const put = r => { const len = index(q).pats.get(pattern).len, end = r.at + r.len; if (end > len + EPS) q = longer(q, pattern, len, round(end), p); q = keep(q, pattern, r, r.at + r.len, p); }, stop = broken(c); let title = '';
  if (stop !== null) { const at = c.line(c.next - 1), r = suggest(q, { ...spot, at, bars: 1, idea: way }, { taste }); if (r) { const notes = r.notes.filter(m => m.t >= Math.max(at + stop, c.notes.at(-1).t + 0.24) - EPS); if (notes.length) { from = notes[0].t; put({ ...r, notes }); } } }
  for (let k = 0; k < 6; k++) { const d = read(q, { ...spot, at: undefined }), at = Math.max(d.next, c.next), left = last - at; if (left < 1) break; const bars = Math.min(left, 4 - (at - c.first) % 4 || 4), r = suggest(q, { ...spot, at: c.line(at), bars, idea: k ? (way === 0 ? 3 : 0) : way, end: bars === left }, { taste }); if (!r) break; title ||= r.title; put(r); }
  return title ? { project: q, bars: last - c.first, from, title, tidy: t && { moved: t.moved, tuned: t.tuned }, tight } : null;
}
const SAID = ['Repeats, rises to one high note, comes home', 'Says it twice, then leaps up once', 'Sinks, gathers itself, rises and comes home', 'Says it twice, waits, then climbs'];
function sung(p, spot, turn = 0) {
  const t = tidied(p, spot), q = t?.project || p, c = read(q, spot); if (!c || c.kind !== 'melody' || c.used !== 2 || c.first || c.phase > EPS || c.bars.some(b => !b.length) || broken(c) !== null || Math.floor(roomBehind(p, spot.pattern) / c.bar + 0.004) + c.free < 6 || rings(c.notes, c.kind)) return null; const seed = c.notes.reduce((s, m) => (s * 31 + m.n * 7 + Math.round(m.t * 12)) >>> 0, 7), plan = turn && 1 + (seed + turn) % (plans - 1), h = harmony(c, 6 * c.bar), notes = sentence(c, c.bars[0], c.bars[1], x => h.given(x), around(c, 6 * c.bar), { roll: dice(seed), plan }).map(m => ({ ...m, n: m.n - c.shift })), len = index(q).pats.get(spot.pattern).len, end = 8 * c.bar;
  return { project: keep(end > len + EPS ? longer(q, spot.pattern, len, end, p) : q, spot.pattern, { kind: 'melody', at: c.at, len: end - c.at, notes }, end, p), bars: 8, from: c.at, title: SAID[plan], tidy: t && { moved: t.moved, tuned: t.tuned }, tight: false };
}
const repeats = (p, id) => { const q = index(p).pats.get(id), bars = new Map(); for (const n of q.notes) { const b = Math.floor(n.t / p.bar + 0.004); bars.set(b, `${bars.get(b) || ''} ${(n.t - b * p.bar).toFixed(2)}/${n.n}`); } return bars.size - new Set(bars.values()).size; };
// the version that says the least twice comes first
export function endings(p, spot, options) { const first = [0, 1].map(turn => sung(p, spot, turn)).filter(Boolean), l = ( [0, 1, 2].map(way => finished(p, spot, way, options)).filter(Boolean).map((r, i) => ({ r, i, n: repeats(r.project, spot.pattern) })).sort((a, b) => a.n - b.n || a.i - b.i).map(x => x.r)), all = [...first, ...l].slice(0, 3); return all.filter((r, i) => all.findIndex(o => JSON.stringify(index(o.project).pats.get(spot.pattern).notes) === JSON.stringify(index(r.project).pats.get(spot.pattern).notes)) === i); }
