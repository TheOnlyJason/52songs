// One voice into notes: follows the pitch of a bass or a melody (the YIN way: at which delay does the sound repeat itself), then cuts it where the pitch or the attack says so. Pure.
import { FFT } from './core.js';

/** the voices this can follow: lowest and highest note, how much the sound is thinned out first, the window in seconds */
export const RANGES = { bass: { lo: 24, hi: 62, thin: 8, win: 0.07 }, melody: { lo: 43, hi: 88, thin: 4, win: 0.036 } };
const BIAS = 0.06, hz = m => 440 * 2 ** ((m - 69) / 12), midi = f => 69 + 12 * Math.log2(f / 440);

/** x at rate / k, with what lies above removed first */
function thin(x, n, k) {
  const half = 8 * k, h = Float64Array.from({ length: 2 * half + 1 }, (_, i) => { const t = (i - half) / k * 0.85; return (t ? Math.sin(Math.PI * t) / (Math.PI * t) : 1) * (0.5 + 0.5 * Math.cos(Math.PI * (i - half) / (half + 1))); }), sum = h.reduce((a, b) => a + b, 0), m = Math.floor(n / k), y = new Float32Array(m), src = Float32Array.from({ length: n }, (_, i) => x(i));
  for (let i = 0; i < m; i++) { let s = 0; const c = i * k, a = Math.max(-half, -c), b = Math.min(half, n - 1 - c); for (let j = a; j <= b; j++) s += src[c + j] * h[j + half]; y[i] = s / sum; } return y;
}

/** the pitch 100 times a second: {pitch: MIDI number or 0 (none), level: dB}. x: function(i) -> sample */
export function follow(x, n, range = RANGES.bass, rate = 44100) {
  const y = thin(x, n, range.thin), r = rate / range.thin, hop = r / 100, W = Math.round(range.win * r), least = Math.max(Math.floor(r / hz(range.hi + 0.6)), 2), most = Math.ceil(r / hz(range.lo - 0.6)), size = 2 ** Math.ceil(Math.log2(2 * W + 2 * most)), T = Math.floor(y.length / hop), fft = new FFT(size), re = new Float64Array(size), im = new Float64Array(size), level = new Float64Array(T), sets = [], d = new Float64Array(most + 2);
  let top = 0; for (let i = 0; i < y.length; i++) top = Math.max(top, Math.abs(y[i])); if (top < 0.005) return { pitch: new Float64Array(T), level: level.fill(-200), r: 100 };   // next to nothing
  for (let t = 0; t < T; t++) {
    const a = Math.round(t * hop - (W + most / 2) / 2), v = i => (a + i >= 0 && a + i < y.length ? y[a + i] : 0); let e = 0; const len = Math.round(r * 0.024), c = Math.round(t * hop - len / 2); for (let i = 0; i < len; i++) { const q = y[c + i] || 0; e += q * q; } level[t] = 10 * Math.log10(e / len + 1e-10); if (level[t] < 20 * Math.log10(top) - 46) { sets.push([]); continue; }
    // the correlation of the window with what follows it: x[0..W) in the real part, x[0..W+most) in the imaginary part
    re.fill(0); im.fill(0); for (let i = 0; i < W; i++) re[i] = v(i); for (let i = 0; i < W + most + 1; i++) im[i] = v(i); fft.go(re, im);
    const pr = new Float64Array(size), pi = new Float64Array(size); for (let k = 0; k < size; k++) { const m = (size - k) % size, ar = (re[k] + re[m]) / 2, ai = (im[k] - im[m]) / 2, br = (im[k] + im[m]) / 2, bi = (re[m] - re[k]) / 2; pr[k] = ar * br + ai * bi; pi[k] = -(ar * bi - ai * br); } fft.go(pr, pi);   // the inverse, as the forward one of the conjugate
    let e0 = 0, e1 = 0; for (let i = 0; i < W; i++) e0 += v(i) ** 2; e1 = e0; let sum = 0; d[0] = 1; for (let l = 1; l <= most + 1; l++) { e1 += v(W + l - 1) ** 2 - v(l - 1) ** 2; const q = Math.max(e0 + e1 - 2 * pr[l] / size, 0); sum += q; d[l] = sum > 0 ? q * l / sum : 1; }
    const set = []; for (let l = least; l <= most; l++) if (d[l] < 0.55 && d[l] <= d[l - 1] && d[l] < d[l + 1]) { const s = (d[l - 1] - d[l + 1]) / (2 * (d[l - 1] - 2 * d[l] + d[l + 1]) || 1); set.push([midi(r / (l + s)), d[l] + BIAS * Math.log2(l / least)]); } sets.push(set.sort((p, q) => p[1] - q[1]).slice(0, 6));
  }
  // the smoothest way through what every moment offers; "none" costs as much as a poor match
  const NONE = 0.32, cost = [], from = []; for (let t = 0; t < T; t++) { const now = [[0, NONE], ...sets[t]], was = t ? [[0, NONE], ...sets[t - 1]] : null; cost[t] = []; from[t] = []; for (const [i, [m, c]] of now.entries()) { let best = Infinity, b = 0; if (!was) best = 0; else for (const [j, [k]] of was.entries()) { const s = cost[t - 1][j] + (!m && !k ? 0 : !m || !k ? 0.12 : Math.min(Math.abs(m - k) * 0.12, 0.36)); if (s < best) { best = s; b = j; } } cost[t][i] = best + c; from[t][i] = b; } }
  const pitch = new Float64Array(T); if (T) for (let t = T - 1, i = cost[t].indexOf(Math.min(...cost[t])); t >= 0; t--) { pitch[t] = i ? sets[t][i - 1][0] : 0; i = from[t][i]; } return { pitch, level, r: 100 };
}

/** the notes of a followed voice: [{at, len: seconds, n: MIDI number, v: 0..1}]; `off`: by how many semitones the recording is tuned beside 440 Hz */
export function notes({ pitch, level }, { least = 0.06, rise = 4 } = {}) {
  const T = pitch.length; let a = 0, b = 0; for (const p of pitch) if (p) { a += Math.cos(2 * Math.PI * p); b += Math.sin(2 * Math.PI * p); } const off = Math.atan2(b, a) / (2 * Math.PI), out = [], K = Math.round(least * 100);
  const mid = new Float64Array(T); for (let t = 0; t < T; t++) if (pitch[t]) { const w = []; for (let k = Math.max(t - 3, 0); k <= Math.min(t + 3, T - 1); k++) if (pitch[k]) w.push(pitch[k]); mid[t] = w.sort((p, q) => p - q)[w.length >> 1] - off; }
  const attack = new Uint8Array(T); for (let t = 4; t < T - 3; t++) { const up = level[t + 2] - Math.min(level[t - 1], level[t - 2], level[t - 3], level[t - 4]), step = level[t + 1] - level[t - 1]; if (up > rise && step >= level[t] - level[t - 2] && step >= level[t + 2] - level[t]) attack[t] = 1; }
  /** the sound of a note begins before its pitch is clear: back to where the level began to rise, 80 ms at most */
  const begin = (t, floor) => { let k = t; while (k > floor && t - k < 8 && level[k - 1] < level[k] - 0.3) k--; if (k === t) for (let j = t - 1; j > floor && t - j < 6; j--) if (level[j + 1] - level[j - 1] > rise) { k = j; while (k > floor && t - k < 8 && level[k - 1] < level[k] - 0.3) k--; break; } return k; };
  let now = null; const end = t => { if (now && t - now.t >= K) { const w = Array.from(mid.subarray(now.t, t)).sort((p, q) => p - q); out.push({ t: begin(now.t, out.at(-1)?.to ?? 0), to: t, n: Math.round(w[w.length >> 1]) }); } now = null; };
  for (let t = 0; t < T; t++) {
    if (!mid[t]) { end(t); continue; } if (!now) { now = { t, n: Math.round(mid[t]) }; continue; }
    if (attack[t] && t - now.t >= 4) { end(t); now = { t, n: Math.round(mid[Math.min(t + 3, T - 1)] || mid[t]) }; continue; }
    if (Math.abs(mid[t] - now.n) > 0.65) { let k = t; while (k < T && mid[k] && Math.abs(mid[k] - now.n) > 0.55 && k - t < K) k++; if (k - t >= Math.min(K, 5)) { const n = Math.round(mid[Math.min(t + 3, k - 1)]); if (n !== now.n) { if (t - now.t < K) now = { t: now.t, n }; else { end(t); now = { t, n }; } } } }
  }
  end(T);
  // where two notes overlap, the pitch passes through something that nobody played: far below both, or a moment beside the note that comes
  for (let i = out.length - 1; i >= 0; i--) { const o = out[i], l = out[i - 1], r = out[i + 1], len = o.to - o.t; if (len < 22 && r && r.t - o.to < 4 && r.n - o.n > 9 && (!l || l.n - o.n > 9 || o.t - l.to > 10) || len < 11 && r && r.t - o.to < 2 && Math.abs(r.n - o.n) <= 2 && !attack[r.t] && !attack[r.t - 1] && !attack[r.t + 1]) { r.t = o.t; out.splice(i, 1); } }
  const loud = out.map(o => { let m = -200; for (let t = o.t; t < o.to; t++) m = Math.max(m, level[t]); return m; }), top = [...loud].sort((p, q) => q - p)[Math.floor(loud.length / 10)] ?? 0;
  return { off, notes: out.map((o, i) => ({ at: o.t / 100, len: (o.to - o.t) / 100, n: o.n, v: Math.min(Math.max(10 ** ((loud[i] - top) / 40), 0.2), 1) })).filter((_, i) => loud[i] > top - 26) };
}
