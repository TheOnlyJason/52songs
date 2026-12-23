// New bars for bass, chords and broken chords: the pattern that is there goes through the next chords. Pure.
import { EPS, clamp, dice, mod, pc, round, weight } from './context.js';
import { fill, range, sources, thin } from './melody.js';

/** the nearest pitch with this pitch class; ties go down */
const near = (n, want) => { const d = mod(want - pc(n), 12); return Math.round(n) + (d > 6 ? d - 12 : d); };
const closest = (n, set) => [...set].map(q => near(n, q)).sort((a, b) => Math.abs(a - n) - Math.abs(b - n) || a - b)[0];
/** a note of one chord as the same note of another: the root stays the root, the fifth the fifth, what lies between keeps to the key */
export function carry(n, was, now, key, lo, hi) {
  if (!was || !now) return now ? closest(n, now.pcs) : n; if (was.root === now.root && [...now.pcs].every(q => was.pcs.has(q))) return n; let d = mod(now.root - was.root, 12); if (d > 6) d -= 12; let m = n + d; if (was.pcs.has(pc(n)) && !now.pcs.has(pc(m))) m = pc(n) === was.root ? near(m, now.root) : closest(m, now.pcs); else if (!now.pcs.has(pc(m)) && !key.pcs.has(pc(m))) m = closest(m, key.pcs);
  while (m > hi && m - 12 >= lo - 5) m -= 12; while (m < lo && m + 12 <= hi + 5) m += 12; return m;
}

export function bass(c, h, clash, { n, idea, close, taste }) {
  const way = idea % 3, { key } = c, [lo, hi] = range(c), roll = dice(idea * 31 + c.next), empty = !c.notes.length, src = empty ? [] : sources(c, n), out = [], beat = c.compound ? 1 : c.bar / 4, chord = h.chord, dens = clamp(taste.density ?? 1, 0.6, 1.5), stock = [{ t: 0, l: beat * 1.4, v: 1 }, { t: beat * 1.5, l: beat * 0.45, v: 0.9 }, { t: beat * 2, l: beat * 1.8, v: 1 }];
  const low = r => { let m = near((lo + hi) / 2 - 2, r); while (m < lo && m + 12 <= hi + 2) m += 12; return m; };
  for (let i = 0; i < n; i++) {
    const t0 = c.at + i * c.bar, last = i === n - 1; if (empty) { for (const m of stock.filter(m => m.t < c.bar - EPS)) { const ch = chord(t0 + m.t); if (ch) out.push({ ...m, t: t0 + m.t, l: Math.min(m.l, c.bar - m.t), n: low(ch.bass ?? ch.root) }); } continue; }
    const from = c.line(src[i]); let b = c.bars[src[i]].map(m => { const was = h.get(Math.max(from + m.t, 0)), now = chord(t0 + m.t); let to = carry(m.n, was, now, key, lo, hi); if (now && was && was.root !== now.root && (weight(c, m.t) >= 0.8 || m.l >= 0.95) && (pc(m.n) !== was.root || !now.pcs.has(pc(to)))) { to = near(to, now.root); if (to > hi + 2) to -= 12; if (to < lo - 5) to += 12; } return { ...m, n: to }; });   // under a new chord the heavy notes are its root
    if (way === 1 && b.length === 1 && b[0].l > c.bar * 0.45 && b[0].t < c.bar / 2) { const m = b[0], u = c.compound ? 1 : c.bar / 4; b = Array.from({ length: Math.floor((c.bar - m.t) / u + EPS) }, (_, k) => ({ ...m, t: round(m.t + k * u), l: round(u * 0.85), v: round(m.v * (k ? 0.9 : 1)) })); }   // one long note becomes a pulse
    else if (way === 1 && b.length < 3) b = fill(c, b, b.length > 1 ? 2 : 1);
    if (way === 1 && b.length) b = b.map((m, k) => { const ch = chord(t0 + m.t); if (!ch || weight(c, m.t) >= 0.8 || m.l > 1.6) return m; const fifth = near(m.n + 5, mod(ch.root + 7, 12)), oct = m.n + 12; const to = b[k + 1]; return weight(c, m.t) < 0.6 ? (oct <= hi + 7 && (!to || weight(c, to.t) >= 0.8 || b.length < 5) ? { ...m, n: oct } : m) : ch.pcs.has(pc(fifth)) && fifth <= hi + 5 && m.t > c.bar / 2 ? { ...m, n: fifth } : m; });   // one leap before each heavy beat, not one after another
    if (way === 2) b = b.length > 2 ? hold(c, thin(c, b, 0.5, roll)) : fill(c, b, 1).map(m => ({ ...m, n: weight(c, m.t) >= 0.8 ? m.n : closest(m.n + 7, chord(t0 + m.t)?.pcs || key.pcs) })); if (dens < 0.85 && b.length > 2) b = thin(c, b, 1 - dens, roll);
    const then = chord(t0 + c.bar), tail = b.at(-1); if (!last && way !== 2 && b.length >= 3 && then && tail && weight(c, tail.t) < 0.6 && tail.t >= c.bar * 0.7) { const to = low(then.root), a = tail.n, s = b.at(-2).n; if (pc(to) !== pc(a) && Math.abs(to - s) > 2) { let m = to + (s < to ? -1 : 1); while (!key.pcs.has(pc(m))) m += s < to ? -1 : 1; if (m >= lo - 2 && m <= hi + 2) b[b.length - 1] = { ...tail, n: m }; } }   // the last short note leads into the next root
    if (last && close === 'full' && b.length > 2 && way === 0) { const end = b.filter(m => m.t <= c.bar / 2 + EPS && weight(c, m.t) >= 0.6).at(-1) || b[0]; b = b.filter(m => m.t <= end.t).map(m => m === end ? { ...m, l: round(c.bar - m.t - 0.15), n: near(m.n, chord(t0 + m.t)?.root ?? key.tonic) } : m); }
    out.push(...b.map(m => ({ t: round(t0 + m.t), l: m.l, v: m.v, x: m.x, b: m.b, n: m.n })));
  }
  return { title: empty ? 'Roots of the chords' : ['Follows the chords', 'Livelier, with octaves and fifths', 'Calmer, with longer notes'][way], notes: out };
}
const hold = (c, b) => b.map((m, i) => ({ ...m, l: round(Math.max(m.l, Math.min((b[i + 1]?.t ?? c.bar) - m.t - 0.06, c.bar / 2))) }));

/** the notes of a bar that start together (strummed ones a moment apart) */
const strokes = b => { const out = []; for (const m of b) { const g = out.at(-1); if (g && m.t - g.t < 0.09) g.notes.push(m); else out.push({ t: m.t, notes: [m] }); } return out; };
/** every voice goes to the nearest note of the next chord, no two to the same one, the third and the root are there; a lowest voice that was the root stays it */
export function lead(voices, was, now, lo, hi) {
  if (!now) return voices; const v = [...voices].sort((a, b) => a - b), gap = v.map(n => mod(n - v[0], 12)), power = v.length > 1 && gap.every(g => g === 0 || g === 7 || g === 5);
  if (was && was.root === now.root && v.every(n => now.pcs.has(pc(n)))) return v; if (power && was && (pc(v[0]) === was.root || v.length > 2)) { const own = v.length > 2 && gap[1] === 7 ? pc(v[0]) : was.root; let d = mod(now.root - own, 12);   // root and fifth move as one
    if (d > 6) d -= 12; if (v[0] + d < lo - 4) d += 12; if (v.at(-1) + d > hi + 4) d -= 12; return v.map(n => n + d); }
  const root = !was || pc(v[0]) === was.root || pc(v[0]) === was.bass, third = [...now.pcs].find(q => [3, 4].includes(mod(q - now.root, 12))); let best = null; const go = (i, row, cost) => {
    if (best && cost >= best.cost) return; if (i === v.length) { const set = new Set(row.map(pc)); let k = cost; if (third !== undefined && !set.has(third) && v.length > 1) k += 5; if (!set.has(now.root) && v.length > 2) k += 3; k += (Math.min(now.pcs.size, v.length) - set.size) * 1.5; if (row[0] < lo - 3 || row.at(-1) > hi + 3) k += 6; if (!best || k < best.cost) best = { row, cost: k }; return; }
    if (i === 0 && root && was) { const r = near(v[0], now.bass ?? now.root); for (const n of [r, r - 12, r + 12]) go(1, [n], Math.abs(n - v[0]) * 0.5 + (n < lo - 2 ? 6 : 0)); return; } for (let n = v[i] - 5; n <= v[i] + 5; n++) if (now.pcs.has(pc(n)) && (!i || n > row[i - 1])) go(i + 1, [...row, n], cost + Math.abs(n - v[i]));
  }; go(0, [], 0); return best ? best.row : v.map(n => closest(n, now.pcs));
}
export function chords(c, h, clash, { n, idea, close, taste }) {
  const way = idea % 3, [lo, hi] = range(c), roll = dice(idea * 53 + c.next), empty = !c.notes.length, src = empty ? [] : sources(c, n), out = [], chord = h.chord; let now = null, was = null, kept = null;
  if (empty) for (let i = 0; i < n; i++) { const t = c.at + i * c.bar, ch = chord(t); if (!ch) continue; const at = way === 1 && !c.compound ? [0, 1.5] : way === 2 ? [0, c.bar / 2] : [0], v = now ? lead(now, was, ch, 53, 74) : [ch.root, ...[...ch.pcs].filter(q => q !== ch.root)].slice(0, 4).map(q => near(60, q)).sort((a, b) => a - b); now = v; was = ch; at.forEach((s, k) => v.forEach(m => out.push({ t: t + s, l: round((at[k + 1] ?? c.bar) - s - 0.1), v: 1, n: m }))); }
  else { const first = strokes(c.notes).at(-1); now = first.notes.map(m => m.n).sort((a, b) => a - b); was = h.get(first.t); for (let i = 0; i < n; i++) {
    const t0 = c.at + i * c.bar, from = c.line(src[i]), last = i === n - 1; let g = strokes(c.bars[src[i]]); const all = g.length;
    if (way === 1 && all > 1) { const less = g.filter((s, k) => !k || k % 2 === 0 && all > 2 || weight(c, s.t) >= 0.8); g = less.length < all ? less : [g[0]]; } else if (way === 1) { const s = g[0], half = c.bar / 2; if (s && s.t < half && s.notes[0].l > half * 0.9) g = [{ ...s, notes: s.notes.map(m => ({ ...m, l: half * 0.9 })) }, { t: s.t + half, notes: s.notes.map(m => ({ ...m, t: m.t + half, l: Math.min(m.l - half, half), v: round(m.v * 0.92) })) }]; }
    if (last && close === 'full' && g.length > 2 && way !== 2) { const end = g.filter(s => s.t <= c.bar / 2 + EPS).at(-1); g = g.filter(s => s.t <= end.t).map(s => s === end ? { ...s, notes: s.notes.map(m => ({ ...m, l: round(c.bar - s.t - 0.15) })) } : s); } if ((taste.density ?? 1) < 0.85 && g.length > 2) g = g.filter((s, k) => !k || weight(c, s.t) >= 0.3 || roll() < taste.density);
    g.forEach((s, k) => {
      const then = h.get(Math.max(from + s.t, 0)), next = chord(t0 + s.t), voices = s.notes.map(m => m.n), sorted = [...voices].sort((a, b) => a - b); const again = k && was && next && was.root === next.root && sorted.join() === g[k - 1].notes.map(m => m.n).sort((a, b) => a - b).join() && now.length === sorted.length; let v = again ? kept : then && next && then.root === next.root && voices.every(m => next.pcs.has(pc(m))) ? sorted : lead(sorted.length === now.length && k ? now : sorted, sorted.length === now.length && k ? was : then, next, lo, hi);
      kept = v; if (way === 2 && v.length > 1 && (i % 2 === 0 || v.length === 2)) { const w = [...v.slice(1), v[0] + 12]; if (w.at(-1) <= hi + 5) v = w; } now = v; was = next; const long = way === 1 && all > 1 ? round(Math.max(...s.notes.map(m => m.l), (g[k + 1]?.t ?? c.bar) - s.t - 0.12)) : 0;
      s.notes.forEach(m => out.push({ t: round(t0 + m.t), l: long ? Math.min(long, c.bar - m.t) : m.l, v: m.v, x: m.x, b: m.b, n: v[sorted.indexOf(m.n)] ?? v.at(-1) }));
    });
  } }
  return { title: empty ? 'Chords to start with' : ['Goes on with the chords', all1(c) ? 'Struck twice as often' : 'With more air', 'The same, voiced higher'][way], notes: out };
}
const all1 = c => strokes(c.bars[c.next - 1] || []).length < 2;

/** a broken chord: the figure stays, the chord under it changes */
export function arp(c, h, clash, { n, idea, close, taste }) {
  const way = idea % 3, [lo, hi] = range(c), src = sources(c, n), roll = dice(idea * 17 + c.next), chord = h.chord, slots = []; for (let i = 0; i < n; i++) {
    const t0 = c.at + i * c.bar, from = c.line(src[i]); let b = c.bars[src[i]].map(m => ({ ...m, n: carry(m.n, h.get(Math.max(from + m.t, 0)), chord(t0 + m.t), c.key, lo, hi) })); b = strokes(b).flatMap((s, k) => { if (s.notes.length < 2) return s.notes; const was = c.bars[src[i]].filter(m => s.notes.some(o => o.i === m.i)), v = lead(was.map(m => m.n), h.get(Math.max(from + s.t, 0)), chord(t0 + s.t), lo, hi), row = [...was].sort((x, y) => x.n - y.n); return s.notes.map(m => ({ ...m, n: v[row.findIndex(o => o.i === m.i)] ?? m.n })); });   // notes that start together stay a chord
     if (way === 1) { const times = [...new Set(b.map(m => m.t))], flip = t => times[times.length - times.indexOf(t)] ?? t; b = b.map(m => ({ ...m, t: m.t === times[0] ? m.t : flip(m.t) })).sort((x, y) => x.t - y.t); } if (way === 2) b = thin(c, b, b.length > 4 ? 0.4 : 0.2, roll); if ((taste.density ?? 1) < 0.85) b = thin(c, b, 1 - taste.density, roll); if (i === n - 1 && close === 'full' && way !== 1) { const end = b.filter(m => m.t <= c.bar / 2 + EPS).at(-1); if (end) b = b.filter(m => m.t <= end.t).map(m => m === end ? { ...m, l: round(c.bar - m.t - 0.1) } : m); } slots.push(...b.map(m => ({ ...m, t: round(t0 + m.t) })));
  }
  return { title: ['The figure goes on', 'The figure turned round', 'The figure with gaps'][way], notes: slots.map(s => ({ t: s.t, l: s.l, v: s.v, x: s.x, b: s.b, n: s.n })) };
}
