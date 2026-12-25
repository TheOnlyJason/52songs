import { FFT } from './core.js';

export const RANGES = { bass: { lo: 24, hi: 62, thin: 8, win: 0.07 }, melody: { lo: 36, hi: 88, thin: 4, win: 0.036 } };
const BIAS = 0.06, hz = m => 440 * 2 ** ((m - 69) / 12), midi = f => 69 + 12 * Math.log2(f / 440);

function thin(x, n, k) {
  const half = 8 * k, h = Float64Array.from({ length: 2 * half + 1 }, (_, i) => { const t = (i - half) / k * 0.85; return (t ? Math.sin(Math.PI * t) / (Math.PI * t) : 1) * (0.5 + 0.5 * Math.cos(Math.PI * (i - half) / (half + 1))); }), sum = h.reduce((a, b) => a + b, 0), m = Math.floor(n / k), y = new Float32Array(m), src = Float32Array.from({ length: n }, (_, i) => x(i));
  for (let i = 0; i < m; i++) { let s = 0; const c = i * k, a = Math.max(-half, -c), b = Math.min(half, n - 1 - c); for (let j = a; j <= b; j++) s += src[c + j] * h[j + half]; y[i] = s / sum; } return y;
}

export function follow(x, n, range = RANGES.bass, rate = 44100) {
  const y = thin(x, n, range.thin), r = rate / range.thin, hop = r / 100, W = Math.round(range.win * r), least = Math.max(Math.floor(r / hz(range.hi + 0.6)), 2), most = Math.ceil(r / hz(range.lo - 0.6)), size = 2 ** Math.ceil(Math.log2(2 * W + 2 * most)), T = Math.floor(y.length / hop), fft = new FFT(size), re = new Float64Array(size), im = new Float64Array(size), level = new Float64Array(T), sets = [], d = new Float64Array(most + 2);
  let top = 0; for (let i = 0; i < y.length; i++) top = Math.max(top, Math.abs(y[i])); if (top < 0.005) return { pitch: new Float64Array(T), level: level.fill(-200), r: 100 };   // the noise floor would otherwise become notes
  for (let t = 0; t < T; t++) {
    const a = Math.round(t * hop - (W + most / 2) / 2), v = i => (a + i >= 0 && a + i < y.length ? y[a + i] : 0); let e = 0; const len = Math.round(r * 0.024), c = Math.round(t * hop - len / 2); for (let i = 0; i < len; i++) { const q = y[c + i] || 0; e += q * q; } level[t] = 10 * Math.log10(e / len + 1e-10); if (level[t] < 20 * Math.log10(top) - 46) { sets.push([]); continue; }
    // two real signals in one complex transform cost half as much
    re.fill(0); im.fill(0); for (let i = 0; i < W; i++) re[i] = v(i); for (let i = 0; i < W + most + 1; i++) im[i] = v(i); fft.go(re, im);
    const pr = new Float64Array(size), pi = new Float64Array(size); for (let k = 0; k < size; k++) { const m = (size - k) % size, ar = (re[k] + re[m]) / 2, ai = (im[k] - im[m]) / 2, br = (im[k] + im[m]) / 2, bi = (re[m] - re[k]) / 2; pr[k] = ar * br + ai * bi; pi[k] = -(ar * bi - ai * br); } fft.go(pr, pi);   // the inverse, as the forward one of the conjugate
    let e0 = 0, e1 = 0; for (let i = 0; i < W; i++) e0 += v(i) ** 2; e1 = e0; let sum = 0; d[0] = 1; for (let l = 1; l <= most + 1; l++) { e1 += v(W + l - 1) ** 2 - v(l - 1) ** 2; const q = Math.max(e0 + e1 - 2 * pr[l] / size, 0); sum += q; d[l] = sum > 0 ? q * l / sum : 1; }
    const set = []; for (let l = least; l <= most; l++) if (d[l] < 0.55 && d[l] <= d[l - 1] && d[l] < d[l + 1]) { const s = (d[l - 1] - d[l + 1]) / (2 * (d[l - 1] - 2 * d[l] + d[l + 1]) || 1); set.push([midi(r / (l + s)), d[l] + BIAS * Math.log2(l / least)]); } sets.push(set.sort((p, q) => p[1] - q[1]).slice(0, 6));
  }
  const NONE = 0.32, cost = [], from = []; for (let t = 0; t < T; t++) { const now = [[0, NONE], ...sets[t]], was = t ? [[0, NONE], ...sets[t - 1]] : null; cost[t] = []; from[t] = []; for (const [i, [m, c]] of now.entries()) { let best = Infinity, b = 0; if (!was) best = 0; else for (const [j, [k]] of was.entries()) { const s = cost[t - 1][j] + (!m && !k ? 0 : !m || !k ? 0.12 : Math.min(Math.abs(m - k) * 0.12, 0.36)); if (s < best) { best = s; b = j; } } cost[t][i] = best + c; from[t][i] = b; } }
  const pitch = new Float64Array(T); if (T) for (let t = T - 1, i = cost[t].indexOf(Math.min(...cost[t])); t >= 0; t--) { pitch[t] = i ? sets[t][i - 1][0] : 0; i = from[t][i]; } return { pitch, level, r: 100 };
}

const TUNED = 0.6;   // below this the pitches are scattered: somebody sings unevenly, and a common shift would only move the errors
function tuning(list) {
  let a = 0, b = 0, all = 0; for (const o of list) { const w = o.to - o.t; a += w * Math.cos(2 * Math.PI * o.p); b += w * Math.sin(2 * Math.PI * o.p); all += w; } return all && Math.hypot(a, b) / all > TUNED ? Math.atan2(b, a) / (2 * Math.PI) : 0;
}
const median = l => [...l].sort((p, q) => p - q)[l.length >> 1];

export function notes({ pitch, level }, { least = 0.06, rise = 4, sung = true, quietest = sung ? 36 : 26 } = {}) {
  const T = pitch.length, out = [], K = Math.round(least * 100), RECENT = 25;
  const mid = new Float64Array(T); for (let t = 0; t < T; t++) if (pitch[t]) mid[t] = median(pitch.slice(Math.max(t - 3, 0), t + 4).filter(Boolean));
  const attack = new Uint8Array(T); for (let t = 4; t < T - 3; t++) { const up = level[t + 2] - Math.min(level[t - 1], level[t - 2], level[t - 3], level[t - 4]), step = level[t + 1] - level[t - 1]; if (up > rise && step >= level[t] - level[t - 2] && step >= level[t + 2] - level[t]) attack[t] = 1; }
  // The pitch is clear only some time after the note has begun.
  const begin = (t, floor) => { let k = t; while (k > floor && t - k < 8 && level[k - 1] < level[k] - 0.3) k--; if (k === t) for (let j = t - 1; j > floor && t - j < 6; j--) if (level[j + 1] - level[j - 1] > rise) { k = j; while (k > floor && t - k < 8 && level[k - 1] < level[k] - 0.3) k--; break; } return k; };
  let from = -1; const end = t => { if (from >= 0 && t - from >= K) out.push({ t: begin(from, out.at(-1)?.to ?? 0), to: t, p: median(mid.subarray(from, t)) }); from = -1; };
  for (let t = 0; t < T; t++) {
    if (!mid[t]) { end(t); continue; } if (from < 0) { from = t; continue; } if (attack[t] && t - from >= 4) { end(t); from = t; continue; }
    // a voice slides into its note: until the note is old enough there is nothing to leave
    if (t - from < K) continue; const here = median(mid.subarray(Math.max(from, t - RECENT), t)); if (Math.abs(mid[t] - here) <= 0.65) continue;
    let k = t; while (k < T && mid[k] && Math.abs(mid[k] - here) > 0.55 && k - t < K) k++; if (k - t >= Math.min(K, 5)) { end(t); from = t; }
  }
  end(T); const struck = t => attack[t] || attack[t - 1] || attack[t + 1];
  // where two notes overlap, the pitch passes through something that nobody played
  for (let i = out.length - 1; i >= 0; i--) { const o = out[i], l = out[i - 1], r = out[i + 1], len = o.to - o.t; if (len < 22 && r && r.t - o.to < 4 && r.p - o.p > 8.5 && (!l || l.p - o.p > 8.5 || o.t - l.to > 10) || len < 11 && r && r.t - o.to < 2 && Math.abs(r.p - o.p) <= 2.4 && !struck(r.t)) { r.t = o.t; out.splice(i, 1); } }
  // a wavering voice is one note; a bass that repeats its note in a full mix often shows no attack
  if (sung) for (let i = out.length - 1; i > 0; i--) { const l = out[i - 1], o = out[i]; if (o.t - l.to < 2 && !struck(o.t) && Math.abs(o.p - l.p) < 0.6) { l.p = (l.p * (l.to - l.t) + o.p * (o.to - o.t)) / (l.to - l.t + o.to - o.t); l.to = o.to; out.splice(i, 1); } }
  // the same voice is up to 30 dB softer where its pitch misses the resonance of the vowel, most of all high up
  const off = tuning(out), loud = out.map(o => { let m = -200; for (let t = o.t; t < o.to; t++) m = Math.max(m, level[t]); return m; }), top = [...loud].sort((p, q) => q - p)[Math.floor(loud.length / 10)] ?? 0;
  return { off, notes: out.map((o, i) => ({ at: o.t / 100, len: (o.to - o.t) / 100, n: Math.round(o.p - off), p: o.p - off, v: Math.min(Math.max(10 ** ((loud[i] - top) / 40), 0.2), 1), struck: Boolean(struck(o.t)) })).filter((_, i) => loud[i] > top - quietest) };
}
