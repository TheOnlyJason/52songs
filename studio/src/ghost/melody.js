// New bars for one voice: the rhythm of the bars that are there, varied, and for every note the pitch that fits best. Pure.
// The pitches are found all at once (the cheapest way through all notes), so that a line has a direction and an end instead of a row of guesses.
import { EPS, clamp, dice, mod, pc, round, weight } from './context.js';

const TOP = { vocal: [57, 79], backing: [52, 79], bass: [26, 52] };
/** the row of pitches a line may use: what it uses already and a little more */
export function range(c, more = 0) {
  const l = c.notes.map(n => n.n), [lo, hi] = TOP[c.kind === 'bass' ? 'bass' : c.track.role] || [48, 88]; if (!l.length) return c.kind === 'bass' ? [28, 45] : c.track.role === 'pad' ? [55, 74] : [60, 76];
  const a = Math.min(...l), b = Math.max(...l), wide = Math.max(12 - (b - a), 0) / 2, low = a - Math.max(2, wide * 0.7), high = b + Math.max(2, wide) + more; return [Math.min(Math.max(low, lo), a), Math.max(Math.min(high, hi), b)].map(Math.round);
}

/** how alike the rhythm of two bars is, 0 to 1 */
export function alike(a, b) { if (!a.length || !b.length) return 0; const has = (l, n) => l.some(m => Math.abs(m.t - n.t) < 0.06); return (a.filter(n => has(b, n)).length + b.filter(n => has(a, n)).length) / (a.length + b.length); }
/** after how many bars the music comes round: where a bar is most like the one that many bars before */
export function period(c) {
  const b = c.bars.slice(c.first), m = b.length; if (m < 3) return Math.max(m, 1); let best = null; for (const p of [1, 2, 4, 8]) { if (p > m / 2 && p !== 4 && !(p === 2 && m === 3)) continue; if (p >= m) continue; let s = 0, k = 0; for (let i = p; i < m; i++) { s += alike(b[i], b[i - p]); k++; } s = s / k + (p === 4 ? 0.08 : p === 1 ? -0.12 : 0); if (!best || s > best.s) best = { p, s }; }
  return best && best.s > 0.5 ? best.p : m >= 4 ? 4 : m;
}
/** which bar that is there each new bar is made from; a bar with next to nothing in it (an upbeat, a last note) gives way to one near it */
export function sources(c, n, shift = 0) {
  const m = c.used, per = Math.max(period(c), Math.min(m >= 4 && n >= 4 ? 4 : m >= 2 && n >= 2 ? 2 : 1, m)), out = [], full = c.bars.filter(b => b.length), least = full.reduce((a, b) => a + b.length, 0) / Math.max(full.length, 1) * 0.4, poor = k => (c.bars[k]?.length || 0) < Math.max(least, 1); for (let i = 0; i < n; i++) { let k = c.next - per + mod(i + shift, per); if (poor(k)) { const l = c.bars.map((_, j) => j).filter(j => !poor(j)).sort((a, b) => Math.abs(a - k) - Math.abs(b - k) || b - a); k = l[0] ?? c.first; } out.push(k); } return out;
}

/** a phrase ends in this bar: the line lands on a beat, holds, and breathes. `full`: as late and as long as an ending wants to be */
export function land(c, notes, full) {
  if (notes.length < 2) return notes.map(n => ({ ...n, l: Math.max(n.l, Math.min(c.bar - n.t - 0.5, c.bar / 2)), end: true })); const good = notes.filter(n => n.t <= c.bar * 0.63 && weight(c, n.t) >= 0.6), at = good.at(-1) || notes[0], keep = notes.filter(n => n.t <= at.t + EPS), room = c.bar - at.t, rest = Math.max(c.bar / 8, 0.25);
  return keep.map(n => n === at ? { ...n, l: round(clamp(full ? room - rest : Math.min(room - rest, c.bar / 2), 0.4, c.bar)), end: true } : n);
}
/** leave out what carries least, never the first note of a bar that began with one */
export function thin(c, notes, share, roll) { const order = notes.map((n, i) => ({ i, w: weight(c, n.t) + (n.l > 0.9 ? 0.3 : 0) + (i ? 0 : 0.5) + roll() * 0.1 })).sort((a, b) => a.w - b.w), gone = new Set(order.slice(0, Math.round(notes.length * share)).map(o => o.i)); return join(notes, notes.filter((_, i) => !gone.has(i))); }
/** notes grow over the gaps of the ones that were taken out, when the line was a joined one */
function join(was, now) { return now.map((n, i) => { const o = was.findIndex(m => m.t === n.t), next = was[o + 1], close = next && next.t - n.t - n.l < 0.13, to = now[i + 1]; return close && to && to.t - n.t < 2.01 ? { ...n, l: round(n.l + to.t - next.t) } : n; }); }
/** a note in the middle of the longest ones: the line gets busier without leaving its grid */
export function fill(c, notes, many) { const step = c.compound ? 1 / 3 : 0.5, out = [...notes]; for (let k = 0; k < many; k++) { const l = out.map((n, i) => ({ i, l: (out[i + 1]?.t ?? c.bar) - n.t })).filter(o => o.l >= step * 2 - 0.02).sort((a, b) => b.l - a.l)[0]; if (!l) break; const n = out[l.i], t = round(n.t + (l.l >= 1 ? Math.round(l.l / 2 / step) * step : step)); out.splice(l.i + 1, 0, { ...n, t, l: round(Math.max(Math.min(n.l + n.t - t, l.l + n.t - t), step * 0.9)), v: round(n.v * 0.92), i: undefined }); out[l.i] = { ...n, l: round(Math.min(n.l, t - n.t)) }; } return out; }

/**
 * The best pitches for a rhythm. slots: [{t (loop), l, want: the pitch the source had or null, end?}]; chord(t) -> chord or null; opts: {from: the pitch before, lo, hi, pull: how strongly `want` counts, home: pitch classes the last note wants, steps: how much steps are preferred}
 */
export function pitches(c, slots, chord, clash, { from = null, lo, hi, pull = 0.35, home = null, leap = 1, roll = () => 0.5, only = false }) {
  if (!slots.length) return []; const { key } = c, cand = slots.map((s, i) => {
    const ch = chord(s.t), w = weight(c, s.t + c.phase), strong = w >= 0.6 || s.l >= 0.95, out = [], held = clash(s.t, s.t + Math.max(s.l, 0.2)); for (let n = lo; n <= hi; n++) {
      const inside = ch?.pcs.has(pc(n)), scale = key.pcs.has(pc(n)); if (!scale && !inside && !(s.same && n === s.want)) continue; if (only && ch && !inside) continue; let cost = s.want === null ? Math.abs(n - (lo + hi) / 2) * 0.05 : Math.abs(n - s.want) * pull;
      if (ch && !inside) cost += strong ? (s.l >= 0.95 ? 2.6 : 1.9) * (0.5 + w / 2) : 0.35; if (s.same && n === s.want) cost -= 1.2;
      if (ch && scale && ch.kind !== undefined && !ch.pcs.has(pc(n)) && [...ch.pcs].some(q => mod(n - q, 12) === 1) && s.l > 0.45) cost += 1.3;   // a semitone above a chord note rubs
      for (const h of held) { const d = Math.abs(h.n - n); if (d === 1 || d === 13 || (d === 11 && h.n > n)) cost += Math.min(Math.min(s.t + s.l, h.z) - Math.max(s.t, h.a), 1) * 3.5; }
      if (s.end && home) cost += home[0] === pc(n) ? 0 : home.includes(pc(n)) ? 0.5 : 4; cost += roll() * 0.08; out.push({ n, cost, inside: !ch || inside });
    }
    return out.length ? out : [{ n: s.want ?? Math.round((lo + hi) / 2), cost: 0, inside: true }];
  });
  let best = cand[0].map(k => ({ ...k, sum: k.cost + (from === null ? 0 : jump(k.n - from, null) * leap * 0.6), back: null })); const rows = [best];
  for (let i = 1; i < slots.length; i++) { const wish = slots[i].want !== null && slots[i - 1].want !== null ? slots[i].want - slots[i - 1].want : null, gap = slots[i].t - slots[i - 1].t - slots[i - 1].l > 0.7; best = cand[i].map(k => { let top = null; for (const b of best) { const d = k.n - b.n, s = b.sum + k.cost + jump(d, wish) * leap * (gap ? 0.5 : 1) + (!b.inside && Math.abs(d) > 2 ? 1.3 : 0) + (!k.inside && Math.abs(d) > 4 ? 0.7 : 0); if (!top || s < top.s) top = { s, b }; } return { ...k, sum: top.s, back: top.b }; }); rows.push(best); }
  let e = best.reduce((a, b) => b.sum < a.sum ? b : a); const out = []; while (e) { out.unshift(e.n); e = e.back; } return out;
}
/** what a step from note to note costs: small ones are easy, wide ones have to be wished for; the direction of the source is kept */
function jump(d, wish) { const a = Math.abs(d); let s = a <= 2 ? 0 : a <= 4 ? 0.15 : a <= 7 ? 0.45 : a <= 9 ? 1.2 : a === 12 ? 1 : 3; if (wish !== null) { if (Math.sign(d) !== Math.sign(wish)) s += d ? 0.55 : 0.95; s = Math.max(s - (Math.abs(a - Math.abs(wish)) <= 1 ? 0.8 : 0), 0) + Math.abs(a - Math.abs(wish)) * 0.06; } else if (!d) s += 0.35; return s; }

const START = [[0, 1, 1.5, 2, 3], [0, 0.5, 1.5, 2, 2.5], [0, 1.5, 2]], START6 = [[0, 2 / 3, 1, 4 / 3], [0, 1 / 3, 2 / 3, 1], [0, 1]];
/** three ways on: 0 the phrase is answered, 1 it moves to another step, 2 something new from the same notes */
export function melody(c, h, clash, { n, idea, close, taste, end }) {
  const way = idea % 3, roll = dice(idea * 77 + c.next * 13 + c.notes.length), { key } = c, tune = c.notes, [lo, hi] = range(c, way ? 2 : 0), more = Math.floor(idea / 3), chord = h.chord, empty = !tune.length, base = empty ? (c.compound ? START6 : START)[way].map((t, i, l) => ({ t: t * (c.compound ? c.bar / 2 : c.bar / 4), l: ((l[i + 1] ?? (c.compound ? 2 : 4)) - t) * 0.92 * (c.compound ? c.bar / 2 : c.bar / 4), v: 1, n: null })) : null;
  const src = empty ? Array(n).fill(0) : sources(c, n, way === 2 && c.used > 1 ? 1 : 0), mean = empty ? (lo + hi) / 2 : tune.reduce((a, m) => a + m.n, 0) / tune.length, room = hi - Math.max(...tune.map(m => m.n), mean), up = (room >= 2.5 ? 1 : -1) * (more % 2 ? -1 : 1), slots = [];
  const past = c.bars.filter(b => b.length), per = past.reduce((a, b) => a + b.length, 0) / Math.max(past.length, 1), dens = clamp(taste.density ?? 1, 0.6, 1.5);
  const lift = clamp(hi - 2 * mean + Math.min(...tune.map(m => m.n), mean), 0, 3);   // the line turned over must not press against the top
  const step = (v, k) => { let m = v; for (let i = 0; i < Math.abs(k); i++) do m += Math.sign(k); while (!key.pcs.has(pc(m))); return m; };
  for (let i = 0; i < n; i++) {
    const from = empty ? null : c.line(src[i]), then = empty ? null : h.get(Math.max(from, 0)), now = chord(c.at + i * c.bar), same = Boolean(then && now && then.root === now.root) || (!then && !now); let b = empty ? base : c.bars[src[i]].map(m => ({ ...m })), last = i === n - 1, turn = way ? 0 : 1; const phrase = last || (n >= 4 && i === n / 2 - 1);
    if (way === 1) turn = up * ((n > 2 && i >= n / 2 ? 2 : 1) + (more >> 1) % 2); if (way === 2) { b = i % 2 && b.length < per * 0.8 ? fill(c, b, 1) : thin(c, b, b.length > 5 ? 0.35 : b.length > 2 ? 0.25 : 0, roll); }
    if (dens < 0.85) b = thin(c, b, 1 - dens, roll); else if (dens > 1.2) b = fill(c, b, Math.round(b.length * (dens - 1))); if (phrase && (close || last)) b = land(c, b, last && close === 'full');
    for (const m of b) { let want = m.n; if (want !== null) { if (way === 1) want = clamp(step(want, turn), lo, hi); if (way === 2) want = clamp(2 * mean - want + (i < n / 2 ? lift : 0) - more % 3 * 2, lo, hi); if (way === 0 && last && !m.end) want = want + (m.t / c.bar) * (mean - want) * 0.5; } slots.push({ t: round(c.at + i * c.bar + m.t), l: m.l, v: m.v, x: m.x, b: m.b, want, end: m.end && last, same: same && way === 0 && !last }); }
  }
  const third = [...key.pcs].map(s => mod(s - key.tonic, 12)).find(s => s === 3 || s === 4) ?? 4, lies = end && h.given(slots.at(-1)?.t ?? c.at), home = lies && !lies.pcs.has(key.tonic) ? [lies.root, ...lies.pcs] : end ? [key.tonic] : close === 'full' ? [key.tonic, mod(key.tonic + third, 12)] : close === 'half' ? [mod(key.tonic + 7, 12), mod(key.tonic + 2, 12), mod(key.tonic + third, 12)] : null;
  const p = pitches(c, slots, chord, clash, { from: tune.at(-1)?.n ?? null, lo, hi, pull: [0.35, 0.45, 0.16][way], home, leap: way === 2 ? 1.2 : 1, roll });
  return { title: empty ? 'A first phrase' : ['Answers it', up > 0 ? 'Climbs from there' : 'Steps down from there', 'Something new from it'][way], notes: slots.map((s, i) => ({ t: s.t, l: s.l, v: s.v, x: s.x, b: s.b, n: p[i] })) };
}
