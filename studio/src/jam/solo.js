// What the lead plays: the person's own phrase, thrown back with a twist. Pure.
// A phrase is [{q: beat within it, n: pitch, l: beats, v}], one note at a time, `len` beats long.
import { luck } from './band.js';
const mod = (a, n) => ((a % n) + n) % n, clamp = (x, a, b) => Math.min(Math.max(x, a), b), R = x => Math.round(x * 1e4) / 1e4;
export const LOW = 60, HIGH = 86;

/** the tune in what somebody played between two beats: the top note of every chord, on the grid. notes: {b, n, v, l} */
export function phraseOf(notes, from, len, per) {
  const at = new Map(); for (const m of notes) { if (m.b === null || m.b < from - 0.12 || m.b >= from + len - 0.12 || m.odd) continue; const s = Math.max(Math.round((m.b - from) * per), 0), o = at.get(s); if (!o || m.n > o.n) at.set(s, m); }
  const list = [...at].sort((a, b) => a[0] - b[0]); return list.map(([s, m], i) => ({ q: s / per, n: m.n, v: m.v, l: Math.max(Math.min(m.l, (list[i + 1]?.[0] ?? len * per) / per - s / per), 0.12) }));
}
/** the nearest pitch whose name is in the set */
export const near = (n, set, way = 0) => { for (let d = 0; d < 12; d++) for (const s of way ? [way] : [1, -1]) if (set.has(mod(n + d * s, 12))) return n + d * s; return n; };
/** `k` steps up or down within these notes */
export const steps = (n, k, set) => { let x = near(n, set); for (let i = Math.abs(k); i > 0;) { x += Math.sign(k); if (set.has(mod(x, 12))) i--; } return x; };

/** ways to twist a phrase; each keeps enough of it to be recognised */
export const TWISTS = {
  /** the same words, another ending: up to a note of the chord, and held */
  ending(p, c) { const k = Math.max(1, Math.ceil(p.length * 0.3)), head = p.slice(0, -k), tail = p.slice(-k); return [...head, ...tail.map((m, i) => ({ ...m, n: steps(m.n, (i + 1) * (c.seed % 2 ? 1 : 2), c.notes), l: i === k - 1 ? Math.max(m.l, Math.min(1.5, c.len - m.q)) : m.l }))]; },
  /** the same, two steps higher */
  higher(p, c) { return p.map(m => ({ ...m, n: steps(m.n, 2, c.notes) })); },
  /** where it went up it goes down */
  mirror(p, c) { const first = p[0].n; return p.map((m, i) => i ? { ...m, n: near(2 * first - m.n, c.notes, 1) } : m); },
  /** the first bit of it, three times, each time further on */
  chain(p, c) { const n = clamp(p.filter(m => m.q < c.len / 4 - 0.01).length, 2, 4), bit = p.slice(0, n), span = Math.max(Math.ceil((bit.at(-1).q + bit.at(-1).l - bit[0].q) * 2 - 0.05) / 2, 1), out = [], way = bit.at(-1).n >= bit[0].n ? -1 : 1; for (let k = 0; bit[0].q + k * span + span <= c.len - 0.5 && k < 4; k++) for (const m of bit) out.push({ ...m, q: m.q + k * span, n: steps(m.n, k * way * (k ? 1 : 0), c.notes) }); const last = out.at(-1); if (last) last.l = Math.max(last.l, Math.min(1.5, c.len - last.q)); return out; },
  /** the same with quick notes that lead into the long ones */
  turns(p, c) { const out = []; for (const [i, m] of p.entries()) { const next = p[i + 1]; if (m.l >= 0.75 && next && next.q - m.q >= 0.75 && out.length < 20) { const g = c.per === 3 ? 1 / 3 : 0.25, to = next.n > m.n ? 1 : -1; out.push({ ...m, l: next.q - m.q - 2 * g }, { ...m, q: next.q - 2 * g, n: steps(next.n, to * 1, c.notes), l: g, v: m.v * 0.8 }, { ...m, q: next.q - g, n: steps(next.n, -to, c.notes), l: g, v: m.v * 0.85 }); } else out.push(m); } return out; },
};
const NAMES = Object.keys(TWISTS);
/** the phrase, twisted. c: {len, per, notes: Set of pitch classes, chord(q) -> {pcs}, seed, kind?, lift?: how much higher (0..1)} */
export function answer(phrase, c) {
  let p = phrase.length > 1 ? phrase : riffFrom(c); const kind = c.kind || NAMES[mod(c.seed, NAMES.length)], mean = p.reduce((a, m) => a + m.n, 0) / p.length, up = 12 * Math.round((70 + 6 * (c.lift || 0) - mean) / 12); p = p.map(m => ({ ...m, n: m.n + up })); let out = TWISTS[kind](p, { ...c, seed: c.seed >> 1 }).filter(m => m.q < c.len - 0.05).sort((a, b) => a.q - b.q); if (!out.length) out = p;
  out = out.map((m, i) => { const strong = Math.abs(m.q - Math.round(m.q)) < 0.02 && (m.l >= 0.5 || i === out.length - 1), pcs = new Set(c.chord(m.q).pcs); let n = near(m.n, c.notes); if (strong && (i === out.length - 1 || pcs.size && ![0, 3, 4, 5, 7, 8, 9].includes(mod(n - [...pcs][0], 12)) && !pcs.has(mod(n, 12)))) n = near(n, pcs); else if (m.l > 0.3 && !pcs.has(mod(n, 12)) && [...pcs].some(x => [1, 11].includes(mod(n - x, 12)))) n = near(n, pcs); while (n > HIGH) n -= 12; while (n < LOW) n += 12; return { ...m, q: R(m.q), n, v: R(clamp(m.v, 0.45, 1)), l: R(Math.min(m.l, (out[i + 1]?.q ?? c.len) - m.q)) }; });
  return out.filter((m, i) => m.l > 0.05 && (i === 0 || m.q > out[i - 1].q));
}
/** something to begin with when the person has played nothing that could be thrown back */
export function riffFrom(c) { const out = [], five = [...c.notes]; let n = near(67, new Set(c.chord(0).pcs)); for (let q = 0; q < c.len; q += 0.5) { if (q && luck(q, c.seed, 3) < 0.35) continue; out.push({ q, n, l: 0.45, v: 0.7 }); n = steps(n, [-1, 1, 1, -2, 2][Math.floor(luck(q, c.seed, 4) * 5)], new Set(five)); } return out; }
/** a solo of several phrases: it starts from the person's tune, moves away from it, climbs, and comes home */
export function solo(phrase, k, of, c) { const kinds = ['ending', 'chain', 'turns', 'higher', 'mirror', 'chain', 'turns', 'ending']; return answer(phrase, { ...c, kind: k === of - 1 ? 'ending' : kinds[k % kinds.length], lift: Math.sin(Math.PI * (k + 0.5) / of) * 1.6 - (k === of - 1 ? 0.4 : 0), seed: c.seed + k * 7 }); }
/** a chord nobody asked for that still holds what the person plays there: from the neighbourhood of the key. heard: Map pitch class -> weight */
export function surprise(usual, key, heard) {
  const t = key.tonic, minor = key.mode === 'minor', offers = minor ? [[8, 0], [5, 0], [10, 0], [3, 0], [1, 0], [5, 1]] : [[9, 1], [2, 1], [5, 1], [10, 0], [8, 0], [4, 1], [5, 0]]; let best = null, top = 0; const all = [...heard.values()].reduce((a, b) => a + b, 0) || 1;
  for (const [i, [s, m]] of offers.entries()) { const root = (t + s) % 12, pcs = [root, (root + (m ? 3 : 4)) % 12, (root + 7) % 12]; if (root === usual.root) continue; let v = 0.5 - i * 0.03; for (const [pc, w] of heard) { const d = mod(pc - root, 12); v += w / all * (pcs.includes(pc) ? 1 : [2, 9, 10, 11].includes(d) ? 0.35 : -0.9); if (pcs.some(x => mod(pc - x, 12) === 1)) v -= 0.7 * w / all; } if (v > top) { top = v; best = { root, minor: Boolean(m), pcs, sure: 1, new: true }; } } return top > 0.75 ? best : null;
}
