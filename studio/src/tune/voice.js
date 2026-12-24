export const HOP = 0.005, LOW = 60, HIGH = 1400;
const st = hz => 69 + 12 * Math.log2(hz / 440), hz = n => 440 * 2 ** ((n - 69) / 12), clamp = (v, a, b) => Math.min(Math.max(v, a), b);
export { st, hz };

export function thinner(x, k) {
  if (k < 2) return x; const half = 8 * k, w = new Float32Array(2 * half + 1); let s = 0; for (let i = -half; i <= half; i++) { const t = i / k * 0.9, v = (i ? Math.sin(Math.PI * t) / (Math.PI * t) : 1) * (0.5 + 0.5 * Math.cos(Math.PI * i / (half + 1))); w[i + half] = v; s += v; }
  const out = new Float32Array(Math.floor(x.length / k)); for (let j = 0; j < out.length; j++) { let v = 0; const c = j * k; for (let i = Math.max(-half, -c), e = Math.min(half, x.length - 1 - c); i <= e; i++) v += x[c + i] * w[i + half]; out[j] = v / s; } return out;
}
const exact = (x, c, p, k, w) => { let min = 1; for (let t = Math.max(Math.round(p) - k, 1); t <= p + k; t++) { const a = Math.round(c - (t + w) / 2); let s = 0, u = 1e-12; for (let i = Math.max(a, 0), e = Math.min(a + w, x.length - t); i < e; i += 2) { const v = x[i] - x[i + t]; s += v * v; u += x[i] * x[i] + x[i + t] * x[i + t]; } min = Math.min(min, s / u); } return min; };
export function track(x, rate, { onProgress = () => {}, low = LOW, high = HIGH } = {}) {
  const k = Math.max(Math.floor(rate / 11000), 1), y = thinner(x, k), r = rate / k, frames = Math.max(Math.floor(x.length / rate / HOP), 1), lo = Math.floor(r / high), hi = Math.ceil(r / low) + 1, W = Math.round(r * 0.026), d = new Float64Array(hi + 2), N = 5;
  const cands = new Float32Array(frames * N), cost = new Float32Array(frames * N).fill(9), loud = new Float32Array(frames); let top = 1e-9;
  for (let j = 0; j < frames; j++) {
    const c = Math.round((j + 0.5) * HOP * r); { let e = 0; const a = Math.max(c - (W >> 1), 0), b = Math.min(c + (W >> 1), y.length); for (let i = a; i < b; i++) e += y[i] * y[i]; loud[j] = e / W; if (loud[j] > top) top = loud[j]; } if (!(j & 255)) onProgress(j / frames * 0.8);
    if (loud[j] < 1e-9) continue; let sum = 0; d[0] = 1;
    for (let t = 1; t <= hi; t++) { const a = c - ((t + W) >> 1); let s = 0; for (let i = Math.max(a, 0), e = Math.min(a + W, y.length - t); i < e; i++) { const v = y[i] - y[i + t]; s += v * v; } sum += s; d[t] = sum > 0 ? s * t / sum : 1; }   // around the moment, so that a glide is not found late
    let n = 0; const best = []; for (let t = lo; t < hi; t++) if (d[t] < d[t - 1] && d[t] <= d[t + 1] && d[t] < 0.6) { const q = d[t - 1] - 2 * d[t] + d[t + 1], u = q > 0 ? 0.5 * (d[t - 1] - d[t + 1]) / q : 0; let v = d[t] - (q > 0 ? 0.25 * (d[t - 1] - d[t + 1]) * u : 0); if (t < 28 && k > 1 && v > 0.01) v = Math.min(v, exact(x, (c + 0.5) * k, (t + u) * k, k, W * k)); best.push([v, t + u]); }   // high voices: a period is only a few of these samples long, and one that fits between two of them looks worse than it is
    best.sort((a, b) => a[0] + a[1] / hi * 0.08 - b[0] - b[1] / hi * 0.08); for (const [v, t] of best.slice(0, N)) { cands[j * N + n] = st(r / t); cost[j * N + n++] = Math.max(v, 0) + t / hi * 0.08; }   // twice as long a period fits as well: the shorter one is the pitch
  }
  const S = N + 1, back = new Uint8Array(frames * S), gate = Math.max(top * 10 ** -5, 1e-8); let now = new Float64Array(S).fill(0), next = new Float64Array(S);
  for (let j = 0; j < frames; j++) {
    const quiet = loud[j] < gate; for (let s = 0; s < S; s++) {
      const own = s === N ? (quiet ? 0 : 0.3) : quiet ? 5 : cost[j * N + s], f = cands[j * N + s]; let min = Infinity, w = 0;
      if (j) for (let q = 0; q < S; q++) { let c = now[q]; if ((q === N) !== (s === N)) c += 0.5; else if (s !== N) { const g = Math.abs(f - cands[(j - 1) * N + q]); c += g < 0.8 ? g * 0.12 : 0.1 + Math.min(g, 14) * 0.11; } if (c < min) { min = c; w = q; } } else min = 0;
      next[s] = min + own; back[j * S + s] = w;
    } [now, next] = [next, now];
  }
  const f = new Float32Array(frames); let s = 0; for (let q = 1; q < S; q++) if (now[q] < now[s]) s = q; for (let j = frames - 1; j >= 0; j--) { f[j] = s === N ? 0 : cands[j * N + s]; s = back[j * S + s]; }
  for (let j = 0; j < frames; j++) if (f[j]) {
    const p = rate / hz(f[j]), m = Math.max(Math.min(Math.round(0.012 * rate / p), 4), 1), L = p * m, w = Math.round(clamp(p * 2, rate * 0.012, rate * 0.026)), c = Math.round((j + 0.5) * HOP * rate), t0 = Math.round(L), span = Math.max(Math.ceil(L * 0.02), 2), e = []; if (!(j & 255)) onProgress(0.8 + j / frames * 0.2);
    for (let t = t0 - span; t <= t0 + span; t++) { const a = c - ((t + w) >> 1); let s = 0, u = 0; for (let i = Math.max(a, 0), z = Math.min(a + w, x.length - t); i < z; i++) { const v = x[i] - x[i + t]; s += v * v; u += x[i] * x[i] + x[i + t] * x[i + t]; } e.push(u ? s / u : 1); }
    let b = 1; for (let i = 1; i < e.length - 1; i++) if (e[i] < e[b]) b = i; const q = e[b - 1] - 2 * e[b] + e[b + 1], u = q > 0 ? clamp(0.5 * (e[b - 1] - e[b + 1]) / q, -1, 1) : 0; if (e[b] <= e[b - 1] && e[b] <= e[b + 1]) f[j] = st(rate * m / (t0 - span + b + u));
  }
  // specks shorter than 30 ms are no singing; holes of 15 ms in it are filled
  const run = (is, least, fn) => { for (let a = 0; a < frames;) { if (Boolean(f[a]) !== is) { a++; continue; } let b = a; while (b < frames && Boolean(f[b]) === is) b++; if (b - a < least) fn(a, b); a = b; } };
  run(false, 4, (a, b) => { if (a && b < frames && Math.abs(f[a - 1] - f[b]) < 1.5) for (let i = a; i < b; i++) f[i] = f[a - 1] + (f[b] - f[a - 1]) * (i - a + 1) / (b - a + 1); }); run(true, 6, (a, b) => f.fill(0, a, b));
  for (let j = 0; j < frames; j++) loud[j] = 10 * Math.log10(Math.max(loud[j], 1e-12)); onProgress(1); return { hop: HOP, f, loud };
}

export const median = a => { const s = Float64Array.from(a).sort(); return s.length ? s[s.length >> 1] : 0; };
/** semitones a second, measured over `r` steps to both sides */
const slopes = (f, a, b, r, hop) => { const o = new Float32Array(b - a); for (let i = a; i < b; i++) { const l = Math.max(i - r, a), h = Math.min(i + r, b - 1); o[i - a] = h > l ? (f[h] - f[l]) / (h - l) / hop : 0; } return o; };
const SLIDE = 7, PASSING = 14, TURNING = 22;   // people slide over half an octave and more, much further than anybody would play it
export function notes(tr) {
  const { hop, f, loud } = tr, out = [], N = f.length, COST = 8, slow = still(tr);
  for (let a = 0; a < N;) {
    if (!f[a]) { a++; continue; } let b = a; while (b < N && f[b]) b++;
    // the cheapest way through steps of half a semitone, where every change costs something: vibrato and slides do not pay for it
    let lo = Infinity, hi = -Infinity; for (let i = a; i < b; i++) { lo = Math.min(lo, f[i]); hi = Math.max(hi, f[i]); } lo = Math.floor(lo * 2) / 2; const S = Math.ceil((hi - lo) * 2) + 1, L = b - a, from = new Int16Array(L * S), c = new Float64Array(S);
    for (let i = 0; i < L; i++) { let m = 0; for (let s = 1; s < S; s++) if (c[s] < c[m]) m = s; const least = c[m] + (i ? COST : 0); for (let s = 0; s < S; s++) { from[i * S + s] = c[s] <= least ? s : m; c[s] = Math.min(c[s], least) + Math.min(Math.abs(f[a + i] - lo - s / 2), 3); } }
    let s = 0; for (let q = 1; q < S; q++) if (c[q] < c[s]) s = q; const cuts = [b]; for (let i = L - 1; i > 0; i--) { const q = from[i * S + s]; if (q !== s) cuts.push(a + i); s = q; } cuts.push(a);
    // a dip in loudness of 7 dB between two louder parts: sung again
    for (let i = a + 12; i < b - 12; i++) { let l = -200, r = -200; for (let k = 4; k <= 16; k++) { l = Math.max(l, loud[Math.max(i - k, a)]); r = Math.max(r, loud[Math.min(i + k, b - 1)]); } if (Math.min(l, r) - loud[i] > 7 && loud[i] <= loud[i - 1] && loud[i] < loud[i + 1] && cuts.every(x => Math.abs(x - i) > 10)) cuts.push(i); }
    cuts.sort((x, y) => x - y); const ps = []; for (let k = 0; k + 1 < cuts.length; k++) ps.push({ a: cuts[k], b: cuts[k + 1] }); const turn = p => { let k = p.a, d = 0; for (let i = p.a; i < p.b; i++) { const v = Math.abs(f[i] - f[p.a] - (f[p.b - 1] - f[p.a]) * (i - p.a) / Math.max(p.b - 1 - p.a, 1)); if (v > d) { d = v; k = i; } } return [k, d]; }, moves = p => { const v = Array.from(f.subarray(p.a, p.b)).sort((x, y) => x - y), e = Math.floor(v.length * 0.15); return v[v.length - 1 - e] - v[e]; }, mid = p => { const e = Math.min(Math.floor((p.b - p.a) * 0.2), 12); return median(f.subarray(p.a + e, p.b - e)); };
    // the last swing of a wide vibrato: the note beside it has been as high, or as low, before
    const swing = (o, p, way) => { if (!o || o.b - o.a < 48) return false; const w = f.subarray(way > 0 ? Math.max(o.a, o.b - 80) : o.a + 8, way > 0 ? o.b - 8 : Math.min(o.b, o.a + 80)), v = mid(p); let lo = Infinity, hi = -Infinity; for (const x of w) { lo = Math.min(lo, x); hi = Math.max(hi, x); } return v > lo && v < hi && hi - lo < 2.4; };
    // A slide is on its way even in the calmest quarter of its piece. Two real voices: there more than 15 semitones a second, notes at most 12; the turn of a deep scoop shows only in the line itself
    const steep = [slopes(slow, a, b, 5, hop), slopes(f, a, b, 3, hop)], calmest = (s, p) => { const v = Array.from(s.subarray(p.a - a, p.b - a), Math.abs).sort((x, y) => x - y); return v[v.length >> 2]; }, slides = p => (p.b - p.a) * hop < 0.35 && (calmest(steep[0], p) > PASSING || calmest(steep[1], p) > TURNING);
    for (;;) { let k = -1; if (ps.length > 1) ps.forEach((p, i) => { if ((p.b - p.a < 14 || slides(p) || (p.b - p.a < 24 && (Math.abs(f[p.b - 1] - f[p.a]) > 0.45 || moves(p) > 0.4 || swing(ps[i - 1], p, 1) || swing(ps[i + 1], p, -1)))) && (k < 0 || p.b - p.a < ps[k].b - ps[k].a)) k = i; }); if (k < 0) break; const p = ps[k], v = mid(p), l = ps[k - 1], r = ps[k + 1], [low, deep] = turn(p); if (l && r && deep > 0.6) { l.b = r.a = low; ps.splice(k, 1); continue; } const left = !r || (l && Math.abs(mid(l) - v) < Math.abs(mid(r) - v)); if (left) l.b = p.b; else r.a = p.a; ps.splice(k, 1); }   // too short for a note: part of the glide into or out of its neighbour, or, where it turns round, of both
    for (const p of ps) if (p.b - p.a >= 8) out.push({ a: p.a * hop, b: p.b * hop, n: centre({ hop, f }, p.a * hop, p.b * hop) }); a = b;
  }
  return out.map(n => ({ a: +n.a.toFixed(3), b: +n.b.toFixed(3), n: +n.n.toFixed(3) }));
}
export function centre({ hop, f }, a, b) {
  const i = Math.max(Math.round(a / hop), 0), j = Math.min(Math.round(b / hop), f.length), l = j - i, x = [], steep = slopes(still({ hop, f }), i, Math.max(j, i), 5, hop);   // where the voice rests, not where it passes by
  for (let k = i; k < j; k++) if (f[k]) x.push([f[k], Math.sin(Math.PI * Math.min((k - i + 0.5) / l / 0.7, (j - k - 0.5) / l / 0.7, 0.5)) ** 2 / (1 + (steep[k - i] / SLIDE) ** 2)]); if (!x.length) return 0;
  const m = median(x.map(v => v[0])); let s = 0, w = 0; for (const [v, g] of x) if (Math.abs(v - m) < 1.2) { s += v * g; w += g; } return w ? s / w : m;
}

export function shifts({ hop, f }, list) {
  const N = f.length, out = new Float32Array(N), slow = still({ hop, f }), own = new Float32Array(N), has = new Uint8Array(N);
  for (const n of list) { const a = Math.max(Math.round(n.a / hop), 0), b = Math.min(Math.round(n.b / hop), N), move = (n.to ?? n.n) - n.n, vib = n.vib ?? 1, flat = n.flat ?? 0; for (let i = a; i < b; i++) if (f[i]) { has[i] = 1; own[i] = move - flat * (slow[i] - n.n) + (vib - 1) * (f[i] - slow[i]); } }
  out.set(own); const near = list.filter(n => n.b > n.a).sort((x, y) => x.a - y.a);
  for (let k = 0; k < near.length; k++) {   // from one note into the next without a step; at the ends, where nothing follows, the shift simply stays
    const n = near[k], m = near[k + 1], cut = Math.round(n.b / hop); if (!m || Math.abs(m.a - n.b) > hop * 1.5 || cut <= 0 || cut >= N) continue;
    const g = Math.min(m.glide ?? 0.06, (n.b - n.a) * 0.8, (m.b - m.a) * 0.8), h = Math.max(Math.round(g / hop / 2), 0), l = out[cut - 1], r = out[cut]; for (let i = -h; i < h; i++) { const p = cut + i; if (p < 0 || p >= N) continue; const e = 0.5 - 0.5 * Math.cos(Math.PI * (i + h + 0.5) / (2 * h)); out[p] += i < 0 ? (r - l) * e : (l - r) * (1 - e); }
  }
  for (let i = 0; i < N; i++) if (!has[i]) out[i] = 0; return out;
}
const calmed = new WeakMap(), still = tr => { let c = calmed.get(tr.f); if (!c) calmed.set(tr.f, c = calm(tr)); return c; };   // the same for every step of a drag
export function calm({ hop, f }) {
  const N = f.length, out = new Float32Array(N), h = Math.round(0.14 / hop); for (let a = 0; a < N;) { if (!f[a]) { a++; continue; } let b = a; while (b < N && f[b]) b++; for (let i = a; i < b; i++) { let s = 0, w = 0; const r = Math.min(h, Math.max(i - a, 6), Math.max(b - 1 - i, 6)); for (let k = -r; k <= r; k++) if (i + k >= a && i + k < b) { const g = 0.5 + 0.5 * Math.cos(Math.PI * k / (r + 1)); s += f[i + k] * g; w += g; } out[i] = s / w; } a = b; } return out;
}

export function marks(x, rate, { hop, f }) {
  const at = [], sung = [], N = x.length, per = s => { const v = f[clamp(Math.floor(s / rate / hop), 0, f.length - 1)]; return v ? rate / hz(v) : 0; }, gap = Math.round(rate * 0.006); let pos = 0;
  const fill = (a, b) => { const k = Math.max(Math.round((b - a) / gap), 1); for (let i = 1; i < k; i++) { at.push(a + (b - a) * i / k); sung.push(0); } };
  for (let j = 0; j < f.length;) {
    if (!f[j]) { j++; continue; } let e = j; while (e < f.length && f[e]) e++; const A = Math.round(j * hop * rate), B = Math.min(Math.round(e * hop * rate), N - 1);
    // begin at the strongest vibration of the loudest place and go both ways, each time to where the sound is most like the last one
    let c = A, top = -1; for (let s = A; s < B; s++) { const v = Math.abs(x[s]); if (v > top) { top = v; c = s; } } const here = [c];
    for (const way of [-1, 1]) { let m = c; for (;;) { const p = per(clamp(m + way * per(m) * 0.5, A, B - 1)) || per(m); if (!p) break; const want = m + way * p; if (want < A - 1 || want > B + 1) break;
      const w = Math.round(p * 0.6), span = Math.max(Math.round(p * 0.08), 2), base = Math.round(want), m0 = Math.round(m), v = []; for (let d = -span - 1; d <= span + 1; d++) { let s = 0, u = 1e-9, z = 1e-9; for (let i = -w; i <= w; i++) { const g = x[m0 + i] || 0, h = x[base + d + i] || 0; s += g * h; u += g * g; z += h * h; } v.push(s / Math.sqrt(u * z)); }
      let b = 1; for (let i = 1; i < v.length - 1; i++) if (v[i] > v[b]) b = i; const q = v[b - 1] - 2 * v[b] + v[b + 1], o = q < 0 ? clamp(0.5 * (v[b - 1] - v[b + 1]) / q, -0.5, 0.5) : 0, next = v[b] > 0.3 ? base + b - span - 1 + o + (m - m0) : want; if (Math.abs(next - m) < p * 0.5) break; m = next; here.push(m); } }
    here.sort((a, b) => a - b); const ok = here.filter(s => s > pos + 1 && s < N - 1); if (ok.length) { fill(pos, ok[0]); for (const s of ok) { at.push(s); sung.push(1); } pos = ok.at(-1); } j = e;
  }
  fill(pos, N); return { at: Float64Array.from(at), sung: Uint8Array.from(sung) };
}
const warp = map => { const m = map?.length ? map : [[0, 0]]; return t => { if (t < m[0][1]) return [m[0][0] + t - m[0][1], 1]; let k = 0, h = m.length - 1; if (t >= m[h][1]) return [m[h][0] + t - m[h][1], 1]; while (h - k > 1) { const c = (k + h) >> 1; if (m[c][1] <= t) k = c; else h = c; } const r = (m[k + 1][0] - m[k][0]) / (m[k + 1][1] - m[k][1]); return [m[k][0] + (t - m[k][1]) * r, r]; }; };
export function sing(channels, rate, tr, { shift, map, dur, spots, onProgress = () => {} } = {}) {
  const n = channels[0].length, { at, sung } = spots || marks(channels.length > 1 ? Float32Array.from(channels[0], (v, i) => (v + channels[1][i]) / 2) : channels[0], rate, tr), M = at.length, back = warp(map), end = map?.length ? map.at(-1)[1] + n / rate - map.at(-1)[0] : n / rate, len = Math.max(Math.round((dur ?? end) * rate), 1), out = channels.map(() => new Float32Array(len));
  if (!M) { channels.forEach((c, k) => out[k].set(c.subarray(0, len))); return out; }
  const add = shift || new Float32Array(tr.f.length), semis = s => add[clamp(Math.floor(s / rate / tr.hop), 0, add.length - 1)] || 0;
  let t = null, k = 0, last = -1, round = 0, gone = 0;
  const near = s => { while (k + 1 < M && Math.abs(at[k + 1] - s) <= Math.abs(at[k] - s)) k++; while (k && Math.abs(at[k - 1] - s) < Math.abs(at[k] - s)) k--; return k; };
  for (;;) {
    if (t === null) { near(back(0)[0] * rate); t = at[k] + (0 - back(0)[0] * rate); } if (t >= len + rate * 0.02) break; const [src, slope] = back(t / rate), s = src * rate; near(s);
    if (!sung[k] && Math.abs(slope - 1) < 1e-9) { if (k <= last) { if (last + 1 >= M) break; k = last + 1; } t = at[k] + t - s; }   // nothing sung and nothing stretched: exactly where it was
    const L = k ? at[k] - at[k - 1] : at[k], R = k + 1 < M ? at[k + 1] - at[k] : n - at[k], again = k === last; round = again ? round + 1 : 0; const flip = !sung[k] && round % 2 === 1, shiftBy = sung[k] ? semis(at[k]) : 0, ratio = 2 ** (shiftBy / 12), gain = 1 / Math.sqrt(ratio);
    const c = at[k], a = Math.ceil(t - (flip ? R : L)), b = Math.floor(t + (flip ? L : R)), whole = Math.abs(t - c - Math.round(t - c)) < 1e-4 && !flip, off = Math.round(t - c);
    for (let q = 0; q < out.length; q++) { const x = channels[q], y = out[q]; for (let i = Math.max(a, 0), e = Math.min(b, len - 1); i <= e; i++) {
      const u = flip ? t - i : i - t, w = u < 0 ? (k || flip ? 0.5 + 0.5 * Math.cos(Math.PI * u / L) : 1) : k + 1 < M ? 0.5 + 0.5 * Math.cos(Math.PI * u / R) : 1; let v; if (whole) v = x[i - off] || 0; else { const p = c + u, j = Math.floor(p), z = p - j, x0 = x[j - 1] || 0, x1 = x[j] || 0, x2 = x[j + 1] || 0, x3 = x[j + 2] || 0; v = x1 + 0.5 * z * (x2 - x0 + z * (2 * x0 - 5 * x1 + 4 * x2 - x3 + z * (3 * (x1 - x2) + x3 - x0))); } y[i] += v * w * gain; } }
    last = k; if (!(++gone & 1023)) onProgress(t / len); if (s > n) break; t += Math.max(R / ratio, 8);
  }
  onProgress(1); return out;
}

/** Between the sung stretches [a, b] (seconds) only a trace is left: breaths, the room, the band in the headphones. A little before them stays open for consonants, a little behind them for the end of the word */
export function hush(channels, rate, spans, floor = 0.12, between = 0.62) {
  const N = channels[0].length, open = [], ms = v => Math.round(v * rate); for (const [a, b] of [...spans].sort((x, y) => x[0] - y[0])) { const l = open.at(-1), from = a - 0.11, to = b + 0.14; if (l && from - l[1] < 0.16) l[1] = Math.max(l[1], to); else open.push([from, to]); } if (!open.length) return channels;
  const gain = new Float32Array(N).fill(floor), up = ms(0.025), down = ms(0.09); for (const [a, b] of open) { const i = ms(a), j = ms(b); for (let k = Math.max(i - up, 0); k < Math.min(j + down, N); k++) { const g = k < i ? 0.5 - 0.5 * Math.cos(Math.PI * (k - i + up) / up) : k < j ? 1 : 0.5 + 0.5 * Math.cos(Math.PI * (k - j) / down); gain[k] = Math.max(gain[k], floor + (between - floor) * g); } }
  // consonants and breaths beside a note: what comes behind this, a compressor, lifts them by about as much as they are held back here
  for (const [a, b] of spans) { const i = ms(a), j = ms(b), soft = ms(0.012); for (let k = Math.max(i - soft, 0); k < Math.min(j + soft, N); k++) { const g = k < i ? (k - i + soft) / soft : k < j ? 1 : 1 - (k - j) / soft; gain[k] = Math.max(gain[k], between + (1 - between) * g); } } return channels.map(x => x.map((v, i) => v * gain[i]));
}
