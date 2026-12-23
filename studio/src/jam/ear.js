// What the band hears in the notes, once there is a beat: key, chords, what is being repeated, where it leaves room, how hard it is played. Pure.
// Notes: {b: beat (band's count), n: pitch, v: 0..1, l: beats held}. Everything is worked out again on every beat from the last notes: nothing to get stuck in.
const mod = (a, n) => ((a % n) + n) % n;
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];
/** how much each step of a scale is used in tunes; the last number: a note outside */
const USE = { major: [0.21, 0.11, 0.14, 0.09, 0.17, 0.10, 0.08], minor: [0.21, 0.10, 0.14, 0.11, 0.17, 0.07, 0.10], out: 0.018 };
const FLATS = new Set(['major5', 'major10', 'major3', 'major8', 'major1', 'major6', 'minor2', 'minor7', 'minor0', 'minor5', 'minor10', 'minor3']);
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
export const keyName = k => `${(FLATS.has(k.mode + k.tonic) ? FLAT : SHARP)[k.tonic]} ${k.mode}`;
export const chordName = (c, key) => `${(FLATS.has(key.mode + key.tonic) ? FLAT : SHARP)[c.root]}${c.minor ? 'm' : ''}${c.dim ? 'dim' : ''}`;

/** the likeliest keys for these notes: [{tonic, mode, score, share}], and `sure`: how much speaks for the notes of the first one against keys with other notes. now: beat; notes fade with a half-life of `half` beats */
export function keysOf(notes, now, { half = 24, first } = {}) {
  const w = new Float64Array(12), base = new Float64Array(12); let all = 0, deepest = 200; for (const m of notes) deepest = Math.min(deepest, m.n);
  for (const m of notes) { const x = 0.5 ** ((now - m.b) / half) * (0.5 + 0.5 * Math.min(m.l || 0.5, 2)) * (0.6 + 0.5 * m.v) * (m.odd ? 0.3 : 1); w[mod(m.n, 12)] += x; all += x; const strong = Math.abs(m.b - Math.round(m.b)) < 0.15 && mod(Math.round(m.b), 4) === 0; base[mod(m.n, 12)] += x * (m.n <= deepest + 9 ? 0.7 : 0.1) * (strong ? 2 : 1); }
  if (!all) return { list: [], sure: 0, w }; const low = base.reduce((a, b) => a + b, 0) || 1, size = Math.min(all, 14), list = [];
  for (const mode of ['major', 'minor']) for (let tonic = 0; tonic < 12; tonic++) {
    const steps = mode === 'major' ? MAJOR : MINOR, p = new Array(12).fill(USE.out); steps.forEach((s, i) => { p[(tonic + s) % 12] = USE[mode][i]; }); let s = 0; for (let k = 0; k < 12; k++) if (w[k]) s += w[k] / all * size * Math.log(p[k] * 7);
    list.push({ tonic, mode, score: s + 3.2 * base[tonic] / low + 0.8 * base[(tonic + 7) % 12] / low + (first === tonic ? 0.8 : 0) + (w[tonic] ? 0 : -1.5) });
  }
  list.sort((a, b) => b.score - a.score); const top = list[0].score, sum = list.reduce((a, k) => a + Math.exp(k.score - top), 0); for (const k of list) k.share = Math.exp(k.score - top) / sum;
  const own = scaleOf(list[0]); return { list, w, sure: list.reduce((a, k) => a + ([...scaleOf(k)].every(x => own.has(x)) ? k.share : 0), 0) * Math.min(all / 3.5, 1) * Math.min(w.filter(x => x > 0.1).length / 3, 1) };
}
export const scaleOf = k => new Set((k.mode === 'major' ? MAJOR : MINOR).map(s => (k.tonic + s) % 12));
/** the notes the band uses: the key's, but where the person plays the neighbour instead (a raised sixth, a flat seventh), theirs; and what they have made part of it by playing it again (`liked`) */
export function palette(key, w, liked = new Set()) {
  const own = scaleOf(key), out = new Set(own), all = w.reduce((a, b) => a + b, 0) || 1;
  for (const pc of own) { if (pc === key.tonic || pc === (key.tonic + 7) % 12) continue; for (const o of [mod(pc + 1, 12), mod(pc - 1, 12)]) if (!own.has(o) && w[o] > 0.05 * all && w[o] > 3 * w[pc]) { out.delete(pc); out.add(o); break; } } for (const pc of liked) out.add(pc); return out;
}
/** the triads that can be made of these notes: [{root, minor, dim, pcs}] */
export function triads(notes, key) { const out = []; for (const root of notes) { const has = x => notes.has((root + x) % 12); if (has(4) && has(7)) out.push({ root, minor: false, pcs: [root, (root + 4) % 12, (root + 7) % 12] }); if (has(3) && has(7)) out.push({ root, minor: true, pcs: [root, (root + 3) % 12, (root + 7) % 12] }); } if (!out.length) { const m = key.mode === 'minor'; out.push({ root: key.tonic, minor: m, pcs: [key.tonic, (key.tonic + (m ? 3 : 4)) % 12, (key.tonic + 7) % 12] }); } return out; }

/** beats in a bar for a riff that is `loop` beats long */
export const barFor = loop => loop % 7 === 0 ? 7 : loop % 5 === 0 ? 5 : loop % 3 === 0 && loop !== 12 ? 3 : 4;

/**
 * What is played over and over, laid on top of itself: for every step of the loop how often something is played there, how strongly, which notes.
 * from: a beat where the loop begins; per: steps in a beat (4, or 3 when it is swung). Cells: {on: 0..1, v, low, ns: Map(pitch -> weight) what begins there, hs: the same for what sounds there, busy: 0..1 share of the time something sounds}
 */
export function riffOf(notes, now, from, loop, per) {
  const size = loop * per, cells = Array.from({ length: size }, () => ({ on: 0, v: 0, low: 200, ns: new Map(), hs: new Map(), busy: 0 })), since = notes.length ? notes[0].b : now, rounds = Math.min(Math.max(Math.ceil((now - since) / loop), 1), 4), start = now - rounds * loop, sum = new Float64Array(size), hit = new Map();
  for (let s = Math.ceil(start * per); s < Math.floor(now * per + 1e-6); s++) { if (s / per < since - 0.3) continue; sum[mod(s - from * per, size)] += 0.55 ** Math.floor((now - s / per) / loop); }
  for (const m of notes) { if (m.b < start - 0.1) continue; const s = Math.round(m.b * per), c = cells[mod(s - from * per, size)], w = 0.55 ** Math.floor((now - m.b) / loop); if (!hit.has(s)) { hit.set(s, 1); c.on += w; } c.v = Math.max(c.v, m.v); c.low = Math.min(c.low, m.n); c.ns.set(m.n, (c.ns.get(m.n) || 0) + w); for (let k = 0; k < Math.max(Math.round((m.l || 0.25) * per), 1) && k < size; k++) { const h = cells[mod(s + k - from * per, size)]; h.busy += w; h.hs.set(m.n, (h.hs.get(m.n) || 0) + w); } }
  cells.forEach((c, i) => { const z = Math.max(sum[i], 0.55 ** 3); c.on = Math.min(c.on / z, 1); c.busy = Math.min(c.busy / z, 1); for (const l of [c.ns, c.hs]) for (const [n, w] of l) l.set(n, Math.min(w / z, 1)); }); return cells;
}
/** the triad that is struck in one go, whatever the key: from the pitches of one chord, or null. The lowest note says which when several fit */
export function struck(ns) { const pcs = new Set(ns.map(n => mod(n, 12))), low = mod(Math.min(...ns), 12); if (pcs.size < 3) return null; let best = null; for (const root of pcs) for (const minor of [false, true]) { const own = [root, (root + (minor ? 3 : 4)) % 12, (root + 7) % 12]; if (own.every(x => pcs.has(x)) && (!best || root === low)) best = { root, minor, pcs: own, sure: 1 }; } return best; }
/** a chord for every half bar of the loop (whole bars where nothing speaks for a change), from what is played there, the lowest notes most: [{root, minor, pcs, sure}] */
export function harmony(cells, per, bar, loop, key, notes) {
  const all = triads(notes, key), half = bar % 2 ? bar : bar / 2, n = Math.max(Math.round(loop / half), 1), out = []; let before = null;
  const slot = (a, z) => { const w = new Float64Array(12); let low = 200, deep = -1, early = 1, total = 0; for (let i = a * per; i < z * per && i < cells.length; i++) for (const [m, x] of cells[i].ns) { const g = 0.6 * x * (i % per ? 0.7 : 1) * (i === a * per ? 1.5 : 1) * (0.5 + cells[i].v); w[mod(m, 12)] += g; total += g; if (x > 0.4 && m < low - 0.5) { low = m; deep = mod(m, 12); early = i < (a + z) * per / 2 ? 1 : 0.35; } } for (let i = a * per; i < z * per && i < cells.length; i++) for (const [m, x] of cells[i].hs) { const g = 1.6 * x / per; w[mod(m, 12)] += g; total += g; } return { w, deep, early, total }; };
  const fit = (s, c) => { if (s.total < 0.2) return 0; let x = 0; for (const pc of c.pcs) x += s.w[pc]; return 1.7 * x / s.total + (s.deep < 0 ? 0 : (s.deep === c.root ? 0.7 : c.pcs.includes(s.deep) ? 0.1 : -0.3) * Math.min(3 * s.w[s.deep] / s.total, 1) * s.early) + 0.25 * Math.min(s.w[c.root] / s.total * 3, 1); };
  for (let b = 0; b < n; b++) {
    const at = b * half, s = slot(at, at + half), head = at % bar === 0; let best = null, top = -9; for (const c of all) { let v = fit(s, c) + (c.root === key.tonic ? 0.14 : c.root === (key.tonic + 7) % 12 || c.root === (key.tonic + 5) % 12 ? 0.05 : 0) + (before && before.root === c.root && before.minor === c.minor ? head ? 0.12 : 0.45 : 0); if (v > top) { top = v; best = c; } } out.push(before = { ...best, sure: Math.min(top / 2.6, 1) });
  }
  return { half, list: out };
}

/** how hard the person is playing, compared with how they began: quick to notice more, slow to believe in less. A rest between two phrases is part of the phrase, not playing less */
export class Heat {
  constructor() { this.base = null; this.seen = []; this.up = 0; this.long = 0; this.value = 0; }
  /** notes: the latest, beats: now, cells: what is usually played at these places (or null) */
  feel(notes, now, cells, from, per) {
    const load = (a, z) => { let v = 0, n = 0, on = new Set(), k = 0; for (let i = notes.length - 1; i >= 0 && notes[i].b >= a; i--) if (notes[i].b < z) { v += notes[i].v; n++; on.add(Math.round(notes[i].b * 6)); k++; } const at = [...on].map(x => x / 6).sort((x, y) => x - y); let time = at.length ? Math.min(Math.max(at[0] - a, 0), 1) : 0; at.forEach((x, i) => { time += Math.min((at[i + 1] ?? z) - x, 3); }); return { v: n ? v / n : 0, n: k, on: on.size / (z - a), dense: on.size ? on.size / Math.max(time, 1) : 0, thick: on.size ? n / on.size : 0 }; };
    const span = notes.length ? now - notes[0].b : 0, whole = load(now - 8, now); if (!this.base || span < 14) { if (span < 2) return this.value = 0; if (!this.base || whole.n > 3) this.base = { v: whole.v, on: whole.on * 8 / Math.min(span, 8), dense: whole.dense, thick: whole.thick }; if (span < 6) return this.value = 0; }
    const B = this.base, rel = x => x.on ? 2.6 * (x.v - B.v) + 0.55 * Math.log2(Math.max(x.dense, 0.2) / Math.max(B.dense, 0.3)) + 0.3 * Math.log2(Math.max(x.thick, 1) / Math.max(B.thick, 1)) : -0.9;
    const near = load(now - 2.02, now); let usual = 0; if (cells && near.on) { const size = cells.length; let v = 0, n = 0, e = 0; for (let s = Math.ceil((now - 2.02) * per); s < now * per; s++) { const c = cells[mod(s - from * per, size)]; e += c.on; if (c.on > 0.4) { v += c.v; n++; } } usual = e / 2.02; }   // a riff has thick and thin places: compare with the same place
    const quick = near.on ? 2.8 * (near.v - B.v) + 0.55 * Math.log2(Math.max(near.on, 0.3) / Math.max(usual ? Math.max(Math.min(usual, near.on), 0.5) * 0.5 + B.dense * 0.5 : B.dense, 0.5)) + 0.3 * Math.log2(Math.max(near.thick, 1) / Math.max(B.thick, 1)) : -0.9;
    this.quick = quick; this.long = rel(load(now - 6, now)); const aim = Math.max(this.long, quick > 0.3 ? quick : -9); this.value += (aim > this.value ? 0.75 : 0.45) * (aim - this.value); this.value = Math.min(Math.max(this.value, -1.2), 1.4);
    if (span > 16) if (whole.n > 3) for (const k of ['v', 'dense', 'thick']) B[k] += 0.003 * ((whole[k] || B[k]) - B[k]); return this.value;
  }
}
