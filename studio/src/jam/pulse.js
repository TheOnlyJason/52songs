export const SLOWEST = 1.05, FASTEST = 0.33;   // seconds per beat: 57 to 182 bpm
const TOGETHER = 0.045, WINDOW = 9, SIGMA = 0.026, NOISE = 0.12;
const STRAIGHT = [0, 0.5, 0.25, 0.75], SWUNG = [0, 2 / 3, 1 / 3];
const HABITS = [[0.4, 0.06, 0.02, 0.03], [0.8, 0.12, 0.02, 0.05], [0.82, 0.55, 0.05, 0.08], [0.55, 0.6, 0.06, 0.18], [0.85, 0.6, 0.36, 0.42]], SWINGS = [[0.85, 0.5, 0.08], [0.7, 0.3, 0.05], [0.85, 0.7, 0.55]];
const wrap = x => x - Math.round(x);

/** For the beat it is enough that two chords share a note (chords change on beats, too); for the length of a riff they have to be `alike`. */
export function repeats(hits, longest = 13, alike = related) {
  const n = hits.length, out = []; if (n < 6) return out; const seen = new Map(), end = hits[n - 1].t;
  for (let i = n - 1; i > 0 && i > n - 30; i--) for (let j = i - 1; j >= 0; j--) { const d = hits[i].t - hits[j].t; if (d > longest) break; if (d < 0.9 || !alike(hits[i], hits[j])) continue; const k = Math.round(d / 0.03); seen.set(k, (seen.get(k) || 0) + 1); }
  const top = [...seen].map(([k, c]) => [k, c + 0.7 * ((seen.get(k - 1) || 0) + (seen.get(k + 1) || 0))]).sort((a, b) => b[1] - a[1]).slice(0, 24);
  for (const [k] of top) {
    let lag = k * 0.03, near = [], tries = 0, fit = 0;
    for (let round = 0; round < 2; round++) {
      near = []; tries = fit = 0; for (let i = n - 1; i >= 0; i--) { const h = hits[i], at = h.t - lag; if (at < hits[0].t - 0.06) break; tries++; let best = null; for (let j = i - 1; j >= 0; j--) { const d = hits[j].t - at; if (d < -0.09) break; if (d < 0.09 && (!best || Math.abs(d) < Math.abs(best[0]))) best = [d, alike(h, hits[j])]; } if (best) { fit += best[1] ? 1 : 0.35; if (best[1]) near.push(h.t - at - best[0]); } }
      if (near.length < 3) break; near.sort((a, b) => a - b); const mid = near[near.length >> 1]; let s = 0, m = 0; for (const x of near) if (Math.abs(x - mid) < 0.05) { s += x; m++; } lag = s / m;
    }
    if (tries >= 4 && near.length >= 3 && end - lag > hits[0].t) { const f = fit / tries * Math.min(1, 0.55 + tries / 16); if (!out.some(o => Math.abs(o.lag - lag) < 0.05)) out.push({ lag, fit: f }); }
  }
  return out.sort((a, b) => b.fit - a.fit).slice(0, 5);
}
const related = (a, b) => a.ns.some(x => b.ns.some(y => (x - y) % 12 === 0));
/** Am and F share two notes, and are not a repeat */
export const alike = (a, b) => { if (a.ns.length === 1 && b.ns.length === 1) return (a.ns[0] - b.ns[0]) % 12 === 0; const A = new Set(a.ns.map(x => x % 12)), B = new Set(b.ns.map(x => x % 12)); let both = 0; for (const x of A) if (B.has(x)) both++; return both >= 0.6 * (A.size + B.size - both); };
const LOOPS = { 1: -2.2, 2: -0.8, 3: -1.4, 4: 0, 5: -2, 6: -1, 7: -2, 8: 0, 10: -2.4, 12: -1, 14: -2.2, 16: 0.1 };
function loopFits(p, reps) {
  const good = reps.filter(r => r.fit > Math.max(0.6, reps[0].fit - 0.1)); if (!good.length) return null; let sum = 0, m = 0;
  for (const { lag, fit } of good) { const x = lag / p, k = Math.round(x), off = (x - k) * p / 0.035, trust = Math.min((fit - 0.5) * 2.4, 1.1) * (m ? 0.6 : 1); sum += trust * ((LOOPS[k] ?? -2.8) - Math.min(off * off / 2, 5)); m += trust; } return sum / Math.max(m, 0.8);
}

export const TRUST = { accents: 1.2, loop: 2.4, tempo: 2, swung: 2, triplets: 3, usual: 0.54, first: 2, soft: 1.6 };
export function weigh(hits, now, { window = WINDOW, near } = {}) {
  const from = now - window, H = hits.filter(h => h.t > from); if (H.length < 4) return []; const n = H.length, first = H[0].t, span = now - first, w = H.map(h => 0.35 + 0.65 * (h.t - first) / Math.max(span, 1)), mean = w.reduce((a, b) => a + b, 0) / n, reps = repeats(hits), out = [];
  const loud = H.map(h => h.v + 0.05 * (h.ns.length - 1)), mid = loud.reduce((a, b) => a + b, 0) / n, long = H.map((h, i) => Math.min(((H[i + 1]?.t ?? now) - h.t), 1.5)), gap = long.reduce((a, b) => a + b, 0) / n, low = H.map(h => Math.min(...h.ns)), deep = low.reduce((a, b) => a + b, 0) / n, heavy = H.map((h, i) => Math.max(-1, Math.min(1.4, (loud[i] - mid) * 3 + (long[i] / gap - 1) * 0.35 + (deep - low[i]) * 0.055 )));
  const start = hits.findLast((h, i) => !i || h.t - hits[i - 1].t > 2.5).t;   // who begins to play mostly begins on a beat
  for (let p = near ? near * 0.8 : FASTEST; p < (near ? near * 1.25 : SLOWEST); p *= 1.007) for (const swung of [false, true]) {
    const k = swung ? 3 : 4, unit = p / k; let re = 0, im = 0; for (let i = 0; i < n; i++) { const a = 2 * Math.PI * (H[i].t - first) / unit; re += w[i] * Math.cos(a); im += w[i] * Math.sin(a); }
    const clear = Math.hypot(re, im) / (mean * n); if (clear < 0.32) continue; const at0 = first + Math.atan2(im, re) / (2 * Math.PI) * unit; for (let j = 0; j < k; j++) out.push({ p, at: at0 + j * unit, swung, clear });
  }
  const value = c => {
    const places = c.swung ? SWUNG : STRAIGHT, habits = c.swung ? SWINGS : HABITS, sum = habits.map(() => 0), g = 1 / (SIGMA * 2.5066); let accents = 0;
    for (let i = 0; i < n; i++) { const x = (H[i].t - c.at) / c.p, d = places.map(q => { const e = wrap(x - q) * c.p / SIGMA; return e * e < 24 ? g * Math.exp(-e * e / 2) : 0; }); habits.forEach((h, m) => { let l = NOISE; for (let q = 0; q < d.length; q++) l += d[q] * h[q] / c.p * c.p; sum[m] += w[i] * Math.log(l); }); accents += w[i] * heavy[i] * (d[0] * 0.55 - (d[1] * 0.05 + ((d[2] || 0) + (d[3] || 0)) * 0.4)) / g; }
    const beats = span * mean / c.p; let best = -1e9; habits.forEach((h, m) => { const s = sum[m] - beats * h.reduce((a, b) => a + b, 0); if (s > best) { best = s; c.habit = m; } });
    const loop = loopFits(c.p, reps), o = Math.log2(c.p / TRUST.usual) / 0.42; const e = Math.abs(wrap((start - c.at) / c.p)) * c.p / 0.05, begins = now - start > 14 ? 0 : TRUST.first * Math.exp(-e * e / 2); return best + begins + accents * TRUST.accents - o * o * TRUST.tempo - (c.swung ? TRUST.swung + (c.habit === 2 ? TRUST.triplets : 0) : 0) + (loop === null ? 0 : loop * TRUST.loop);
  };
  for (const c of out) c.score = value(c); out.sort((a, b) => b.score - a.score);
  const kept = []; for (const c of out) { if (kept.length >= 14) break; if (!kept.some(o => o.swung === c.swung && same(o, c, now))) kept.push(c); }
  for (const c of kept) { settle(c, H, w); c.score = value(c); }
  kept.sort((a, b) => b.score - a.score); const list = []; for (const c of kept) if (!list.some(o => o.swung === c.swung && same(o, c, now))) list.push(c);
  const top = list[0]?.score ?? 0, chance = c => Math.exp((c.score - top) / TRUST.soft), sum = list.reduce((s, c) => s + chance(c), 0); for (const c of list) c.share = chance(c) / sum; return list;
}
const same = (a, b, t) => Math.abs(a.p / b.p - 1) < 0.03 && Math.abs(wrap((a.at - b.at + Math.round((t - a.at) / a.p) * a.p - Math.round((t - b.at) / b.p) * b.p) / a.p)) < 0.12;
function settle(c, H, w) {
  const places = c.swung ? SWUNG : STRAIGHT; for (let r = 0; r < 2; r++) { let s = 0, x1 = 0, y1 = 0, xx = 0, xy = 0; H.forEach((h, i) => { const x = (h.t - c.at) / c.p; let q = 0, e = 9; for (const pl of places) { const d = wrap(x - pl); if (Math.abs(d) < Math.abs(e)) { e = d; q = x - d; } } const m = w[i] / (1 + (e * c.p / SIGMA) ** 2); s += m; x1 += m * q; y1 += m * h.t; xx += m * q * q; xy += m * q * h.t; }); const den = s * xx - x1 * x1; if (den < 1e-6) return; const p = (s * xy - x1 * y1) / den; if (Math.abs(p / c.p - 1) > 0.02) return; c.p = p; c.at = (y1 - p * x1) / s; }
}

/** chords held for two or four beats: too few notes to weigh, but as regular as a clock. Their beat is a half or a quarter of the way from one to the next */
function steady(hits) {
  const H = hits.slice(-5), d = H.slice(1).map((h, i) => h.t - H[i].t); if (d.length < 3) return null; const unit = Math.min(...d); if (unit < 1.15 || unit > 4.2) return null; const k = d.map(x => Math.round(x / unit)); if (d.some((x, i) => k[i] > 2 || Math.abs(x - k[i] * unit) > 0.05 * x + 0.02)) return null; const u = d.reduce((a, b) => a + b, 0) / k.reduce((a, b) => a + b, 0), p = [u / 2, u / 4].filter(x => x > 0.4 && x < SLOWEST).sort((a, b) => Math.abs(Math.log(a / 0.75)) - Math.abs(Math.log(b / 0.75)))[0];
  return p ? { p, at: H.at(-1).t, swung: false, habit: 0, share: 0.6 } : null;
}
const K = { steps: 5, much: 0.015, clear: 0.022, trend: 0.8, sides: 3, span: 2.9, after: 10,  near: 0.07, new: 0.002, keep: 0.93, two: 0.025, jump: 0.002, same: 2, gap: 1.6, pure: 0.8, gain: 0.85 };
export class Pulse {
  constructor() { this.hits = []; this.count = 0; this.beat = null; this.list = []; this.sure = 0; this.even = 0; this.wrong = 0; this.asked = -1; this.swing = 0.5; this.lean = 0; }
  hit(t, n, v = 0.8) {
    const last = this.hits.at(-1); if (last && t - last.t < TOGETHER) { last.ns.push(n); last.v = Math.max(last.v, v); return false; }
    this.hits.push({ t, ns: [n], v }); this.count++; if (this.hits.length > 160) this.hits.shift(); if (this.beat) this.follow(t, v); return true;
  }
  /** call it a moment after a note, so that the whole chord is there */
  think(now) {
    const n = this.hits.length; if (n < 4 || this.asked === this.count) return; this.asked = this.count; if (!this.beat) { const slow = steady(this.hits); if (slow) { this.take(slow, this.hits[n - 1].t); this.even = 1; return 'found'; } } if (n < 5) return; const { t } = this.hits[n - 1];
    const list = this.list = weigh(this.hits, t + 0.01, this.beat ? { window: 7 } : {}), top = list[0]; if (!top) return;
    if (!this.beat) {
      const span = t - this.hits[Math.max(0, n - 40)].t; this.sure = top.share; this.even = list.reduce((s, c) => s + (safe(top, c, t) ? c.share : 0), 0);
      if (top.p < 0.52 && this.everyOther(top, t)) top.p *= 2; if (this.even < 0.8 || top.score < -4 || span < 2.2 || !this.goes(top, t)) { this.held = null; return; }
      if (!this.held || !same(this.held, top, t) && !safe(top, this.held, t)) { this.held = { ...top }; if (this.even < 0.97) return; }   // twice in a row, or quite clear
      this.take(top, t); return 'found';
    }
    const mine = this.beat, own = list.filter(c => same(c, { p: mine.p, at: mine.at }, t)).reduce((s, c) => s + c.share, 0), kin = list.reduce((s, c) => s + (safe(mine, c, t) ? c.share : 0), 0); this.sure += 0.3 * (own - this.sure); this.even += 0.3 * (kin - this.even);
    const ran = this.ranJustNow;   // the look back over seconds sees the tempo they have left
    if (ran || !same(top, mine, t) || top.share < 0.3) {} else { const off = wrap((top.at - mine.at) / mine.p) * mine.p; mine.at += 0.25 * off; mine.p += 0.15 * (top.p - mine.p); }   // the longer view pulls gently
    const near = Math.abs(top.p / mine.p - 1) < 0.07 && top.swung === mine.swung, gap = wrap((top.at + Math.round((t - top.at) / top.p) * top.p - mine.at - Math.round((t - mine.at) / mine.p) * mine.p) / mine.p); if (near && !ran && !same(top, mine, t) && top.share > 0.4 && Math.abs(gap) < 0.3 && this.goes(top, t)) { this.slips = (this.slips || 0) + 1; if (this.slips > 1) { const { n } = mine; this.take({ ...top, swung: mine.swung }, t); this.beat.n = n; this.slips = 0; return 'caught'; } return; } this.slips = 0; const kind = list.filter(c => [0.5, 1, 2].some(k => Math.abs(c.p / top.p / k - 1) < 0.02)), pace = kind.reduce((s, c) => s + c.share, 0), worth = c => kind.reduce((s, x) => s + (Math.abs(x.p / c.p - 1) < 0.02 ? x.share : 0), 0) - 0.3 * Math.abs(Math.log(c.p / mine.p)) + 0.01 * c.share, next = kind.sort((a, b) => worth(b) - worth(a))[0];   // the same beat, only ran away
    const twice = next && mine.p / next.p;
    // nobody plays on twice as fast from one beat to the next. Only a beat that was far too fast or too slow from the start is put right
    if (twice > 1.9 && mine.p < 1.15 || twice < 0.53 && mine.p > 0.4) { this.wrong = 0; return; } if (ran || own > 0.12 || same(top, mine, t) || pace < 0.6 || next.share < 0.25 || !this.goes(next, t)) { this.wrong = 0; return; }
    const known = this.other && [0.5, 1, 2].some(k => Math.abs(this.other.p / next.p / k - 1) < 0.03); this.other = { ...next }; this.wrong = known ? this.wrong + 1 : 1; const [k, since] = [this.wrong, this.doubt ||= t]; if (!known) this.doubt = t;
    if (k >= 4 && t - since > (safe(mine, next, t) ? 3.2 : 1.6)) { this.take(next, t); this.doubt = 0; return 'moved'; }
  }
  /** the person stood still for `gap` seconds and goes on at t, `part` of a beat after one: as if there had been no pause */
  back(t, part, gap) { const b = this.beat; this.hits = this.hits.map(h => h.t < t - 0.05 ? { ...h, t: h.t + gap } : h).filter(h => h.t < t - 0.1 || h.t >= t - 0.05 && h.t > t - 0.06 + Math.min(gap, 0)); b.at = t - part * b.p; b.P = [4e-4, 0, b.P[2]]; this.wrong = this.slips = this.doubt = this.lean = 0; this.other = null; this.offs = []; this.side = 0; b.marks = (b.marks || []).map(m => ({ ...m, t: m.t + gap })); }
  /** a pause makes one step long, getting faster makes all of them short: without the step that says it loudest the others still have to say it */
  steady(marks, side) { const beats = []; for (let i = marks.length - 1; i >= 0 && beats.length <= K.steps; i--) if (!beats.length || marks[i].n < beats[0].n - 0.9) beats.unshift(marks[i]); const l = beats.map((m, i, a) => i ? (m.t - a[i - 1].t) / (m.n - a[i - 1].n) / this.beat.p - 1 : null).slice(1).sort((x, y) => x - y); if (l.length < 3) return false; const rest = side < 0 ? l.slice(1) : l.slice(0, -1); return side * rest.reduce((x, y) => x + y, 0) / rest.length > K.much; }
  /** getting faster or slower: whoever does that is not waiting for anything */
  get running() { return Math.abs(this.side || 0) >= K.sides; }
  get ranJustNow() { return this.ranSince < K.after; }
  get ranSince() { return this.ran === undefined ? Infinity : this.beat.n - this.ran; }
  goes(c, t) { const H = this.hits.filter(h => h.t > t - 5), places = c.swung ? SWUNG : STRAIGHT; let ok = 0; for (const h of H) if (places.some(q => Math.abs(wrap((h.t - c.at) / c.p - q)) * c.p < 0.055)) ok++; return ok >= H.length * 0.72; }
  take(c, t) { const k = Math.round((t - c.at) / c.p); this.beat = { p: c.p, at: c.at + k * c.p, n: 0, swung: c.swung, habit: c.habit, P: [2e-4, 0, 6e-5] }; this.sure = c.share; this.wrong = 0; this.lean = 0; this.other = null; this.swing = c.swung ? 0.66 : 0.5; this.beat.use = this.habits(t); this.side = 0; this.ran = this.sided = undefined; }
  /** a slow song with chords on two and four beats sounds like a fast one that leaves out every other beat: it is the slow one */
  everyOther(c, t) { const l = this.hits.filter(h => h.t > t - 9).map(h => (h.t - c.at) / c.p), odd = l.filter(x => Math.abs(wrap((x - l.at(-1)) / 2)) > 0.12); if (l.length < 5 || odd.length) return false; c.at += Math.round(l.at(-1)) * c.p; return true; }
  /** how often each place of the beat is struck, from what was heard before the band came in */
  habits(t) { const b = this.beat, places = b.swung ? [0, 0.66, 1 / 3] : [0, 0.5, 0.25, 0.75], n = places.map(() => 0.1); for (const h of this.hits) if (h.t > t - 12) { const off = places.map(q => Math.abs(wrap((h.t - b.at) / b.p - q))), i = off.indexOf(Math.min(...off)); n[i]++; } const all = n.reduce((x, y) => x + y, 0); return n.map(x => x / all); }
  follow(t, v) {
    const b = this.beat, steps = Math.floor((t - b.at) / b.p + 0.35); if (steps > 0) { const [a, c, d] = b.P; b.at += steps * b.p; b.P = [a + 2 * steps * c + steps * steps * d + 9e-6 * steps, c + steps * d, Math.min(d + steps * (0.0045 * b.p) ** 2, (0.02 * b.p) ** 2)]; b.n += steps; }
    const x = (t - b.at) / b.p, places = b.swung ? [[0, 1], [this.swing, 0.8], [1 / 3, 0.4]] : [[0, 1], [this.swing, 0.8], [0.25, 0.5], [0.75, 0.5]]; let e = 9, trust = 0, place = 0, least = Infinity, k = 0; const { use } = b;
    // somebody who plays on the beats and is early is early: that is no sixteenth, as long as none was ever heard
    for (const [i, [q, m]] of places.entries()) { const d = wrap(x - q), cost = (d * b.p / K.near) ** 2 / 2 - Math.log(use[i] + K.new); if (cost < least) { least = cost; e = d; trust = m; place = q; k = i; } } use.forEach((u, i) => { use[i] = u * K.keep + (i === k ? 1 - K.keep : 0); });
    if (place === this.swing) { if (Math.abs(e) < 0.12) this.swing = Math.min(Math.max(this.swing + 0.05 * e, b.swung ? 0.58 : 0.47), b.swung ? 0.7 : 0.6); }
    const off = e * b.p, q = Math.round(x - e - place) + place, before = this.offs?.at(-1) || 0, pull = off * before > 0 && Math.min(Math.abs(off), Math.abs(before)) > K.two; if (pull) b.P[0] = Math.max(b.P[0], K.jump); const now = b.n + q, side = Math.abs(off) > K.clear ? Math.sign(off) : 0; if (!(now - this.sided < 0.9)) { this.sided = now; this.side = !side ? (this.side || 0) * 0.5 : side === Math.sign(this.side || 0) ? this.side + side : side; } else if (side !== Math.sign(this.side || 0)) this.side *= 0.5;
    // early or late again and again: they are not beside the beat, the beat is getting faster or slower
    const n = b.n + q, marks = b.marks = [...(b.marks || []).filter(m => m.n > n - 9 && m.n < n - 0.1), { t, n }];
    if (this.running && Math.abs(off) < 0.2 && this.steady(marks, side)) { const from = marks.findLast(m => m.n <= n - K.span); this.ran = b.n; if (from) { b.p = Math.min(Math.max(b.p + K.trend * ((t - from.t) / (n - from.n) - b.p), FASTEST), SLOWEST); b.at = t - q * b.p - (1 - K.gain) * off; b.P = [2e-4, 0, 6e-5]; this.offs = []; this.was = t; return; } }
    // few chords, all on the beat: each of them says where the beat is, and waiting for the next one takes a whole bar
    const gap = (t - (this.was ?? t)) / b.p; this.was = t; if (gap > K.gap && place === 0 && use[0] > K.pure && Math.abs(off) > 0.05 && Math.abs(e) < 0.32) { b.at += K.gain * off; b.P[0] = 3e-4; this.offs = []; return; } const [a, c, d] = b.P, S = a + 2 * q * c + q * q * d, r = (0.02 ** 2) / trust + (pull ? 0 : Math.max(0, off * off - 0.0012) * 1.5); const l = this.offs = [...(this.offs || []).slice(-2), off];
    // once far from everything is a slip. Twice by the same amount: they are there now, and so should the band be
    const same = l.slice(-K.same); if (same.length === K.same && same.every(o => Math.abs(o) > 0.05 && Math.abs(o - off) < 0.045)) { b.at += same.reduce((x, y) => x + y, 0) / K.same; b.P[0] = 3e-4; this.offs = []; return; } if (Math.abs(off) > (pull ? 0.16 : 0.1)) return;
    this.lean += 0.3 * (Math.sign(off) * Math.min(Math.abs(off) / 0.02, 2) - this.lean); if (Math.abs(this.lean) > 0.75) { b.P[2] += (0.004 * b.p) ** 2; b.P[0] += 6e-5; }   // always on the same side: the tempo is changing
    const k0 = (a + q * c) / (S + r), k1 = (c + q * d) / (S + r); b.at += k0 * off; b.p = Math.min(Math.max(b.p + k1 * off, FASTEST * 0.95), SLOWEST * 1.05); b.P = [a - k0 * (a + q * c), c - k0 * (c + q * d), d - k1 * (c + q * d)];
  }
}
function safe(a, b, t) { for (let k = 0; k < 4; k++) { const x = (a.at + (Math.round((t - a.at) / a.p) + k) * a.p - b.at) / b.p, h = b.swung ? wrap(x) : wrap(x * 2) / 2; if (Math.abs(h) * b.p > 0.045) return false; } return true; }
