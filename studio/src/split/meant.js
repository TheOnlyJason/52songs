const SCALE = [0, 2, 4, 5, 7, 9, 11], STEP = 0.05, REACH = 14, SPREAD = 0.3, WALK = 0.12, FEWEST = 5, EVEN = 0.6, CRACKLE = 0.75, SCOOP = 0.26, TOUCHING = 0.03;

/** 0 to 1: how much all notes lie on the keys of one piano, however it is tuned */
export function evenness(list) { let a = 0, b = 0, all = 0; for (const { p, len } of list) { a += len * Math.cos(2 * Math.PI * p); b += len * Math.sin(2 * Math.PI * p); all += len; } return all ? Math.hypot(a, b) / all : 1; }

/** How like itself the sound of a note is half its period later */
function half(x, rate, { at, len, p }) {
  const T = rate / (440 * 2 ** ((p - 69) / 12)), lag = Math.round(T / 2), W = Math.round(2 * T), end = Math.min((at + 0.9 * len) * rate, x.length) - W - lag, r = [];
  for (let a = Math.round((at + 0.2 * len) * rate); a < end; a += Math.round(rate * 0.01)) { let s = 0, e = 0, f = 0; for (let i = a; i < a + W; i++) { const u = x[i], v = x[i + lag]; s += u * v; e += u * u; f += v * v; } r.push(s / (Math.sqrt(e * f) || 1)); }
  return r.length ? r.sort((q, v) => q - v)[r.length >> 1] : 0;
}
/** Where a voice crackles every second beat of it is weaker, and it is read an octave too low. The sound alone does not tell: some vowels are nearly all second overtone. But nobody leaps an octave down or up within one breath and is still like themselves half a period on */
export function uncrackled(list, x, rate) {
  const beside = (o, q) => q && Math.abs(q.p - o.p - 12) < 0.9 && Math.max(q.at - o.at - o.len, o.at - q.at - q.len) < TOUCHING; return list.map((o, i) => (beside(o, list[i - 1]) || beside(o, list[i + 1])) && half(x, rate, o) > CRACKLE ? { ...o, p: o.p + 12, n: o.n + 12 } : o);
}

function nearest(p, tonic) { let n = 0, off = Infinity; const o = Math.floor((p - tonic) / 12); for (let q = o; q <= o + 1; q++) for (const s of SCALE) { const m = tonic + 12 * q + s, d = Math.abs(p - m); if (d < off) { off = d; n = m; } } return [n, off]; }

/** Hardly anybody hums on the keys of a piano: single notes lie beside them, and without a band the whole tune sinks. Rounded one by one, such notes belong to no key. So the scale is looked for in which all of them together need the least excuse, and the drift with it. Whoever sings evenly is taken at their word, notes outside the scale included */
export function meant(list) {
  if (list.length < FEWEST || evenness(list) > EVEN) return list; const drift = Array.from({ length: 2 * REACH + 1 }, (_, i) => (i - REACH) * STEP); let best = null;
  for (let tonic = 0; tonic < 12; tonic++) {
    let cost = drift.map(d => d * d); const from = [], tone = [];
    for (const [i, { p, len }] of list.entries()) {
      const spread = SPREAD * (len < 0.2 ? 1.5 : len < 0.4 ? 1.2 : 1), now = [], back = [], n = [];
      for (const [a, d] of drift.entries()) { let c = i ? Infinity : cost[a], b = a; if (i) for (const [e, was] of drift.entries()) { const v = cost[e] + (d - was) ** 2 / (2 * WALK * WALK); if (v < c) { c = v; b = e; } } const [m, off] = nearest(p - d, tonic); now.push(c + off * off / (2 * spread * spread)); back.push(b); n.push(m); }
      cost = now; from.push(back); tone.push(n);
    }
    const total = Math.min(...cost); if (best && total >= best.total) continue; let a = cost.indexOf(total); const notes = []; for (let i = list.length - 1; i >= 0; i--) { notes[i] = { ...list[i], sung: list[i].p - drift[a], p: tone[i][a], n: tone[i][a] }; a = from[i][a]; } best = { total, notes };
  }
  return gathered(best.notes).map(({ sung, ...o }) => o);
}
/** Whoever feels for a note comes to it from beside it: without a new attack that is no note of its own */
function gathered(list) {
  const out = []; for (const o of list) { const was = out.at(-1); if (was && !o.struck && o.at - was.at - was.len < TOUCHING && (was.n === o.n || was.len < SCOOP && Math.abs(o.sung - was.sung) < 1.2)) out[out.length - 1] = { ...o, at: was.at, len: o.at + o.len - was.at, v: Math.max(was.v, o.v), struck: was.struck }; else out.push(o); } return out;
}
