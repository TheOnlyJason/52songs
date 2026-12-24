import { fft } from '../dsp.js';

const RATE = 16000, HOP = 80, SIZE = 512, EDGES = [8, 16, 28, 48, 80, 130, 200, 256], SURE = 0.055;
/** to one channel at 16 kHz: enough for finding a place, and small enough for a film of minutes */
export function thin(channels, rate) {
  const by = rate / RATE, n = Math.floor(channels[0].length / by), out = new Float32Array(n); for (let i = 0; i < n; i++) { const a = Math.floor(i * by), b = Math.max(Math.floor((i + 1) * by), a + 1); let s = 0; for (const x of channels) for (let k = a; k < b; k++) s += x[k] || 0; out[i] = s / (b - a) / channels.length; } return out;
}
/** how much each band grows from one moment to the next: a small loudspeaker, a room and a voice on top change the sound, but not when things begin */
function growth(x) {
  const m = Math.max(Math.floor((x.length - SIZE) / HOP), 0), bands = EDGES.length - 1, out = Array.from({ length: bands }, () => new Float32Array(m)), re = new Float64Array(SIZE), im = new Float64Array(SIZE), win = Float64Array.from(re, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / SIZE)); let was = null;
  // two moments in one transform: one as the real, one as the imaginary part
  for (let i = 0; i < m; i += 2) { const a = i * HOP, b = a + HOP; for (let k = 0; k < SIZE; k++) { re[k] = x[a + k] * win[k]; im[k] = (x[b + k] || 0) * win[k]; } fft(re, im); const now = [new Float64Array(bands), new Float64Array(bands)]; for (let q = 0; q < bands; q++) { let s = 0, t = 0; for (let k = EDGES[q]; k < EDGES[q + 1]; k++) { const j = SIZE - k, p = re[k] + re[j], o = im[k] - im[j], u = im[k] + im[j], v = re[j] - re[k]; s += Math.sqrt(p * p + o * o) / 2; t += Math.sqrt(u * u + v * v) / 2; } now[0][q] = Math.log(s + 1e-3); now[1][q] = Math.log(t + 1e-3); } now.forEach((l, d) => { if (was && i + d < m) for (let q = 0; q < bands; q++) out[q][i + d] = Math.max(l[q] - was[q], 0); was = l; }); }
  for (const b of out) { let s = 0; for (const v of b) s += v; s /= Math.max(m, 1); for (let i = 0; i < m; i++) b[i] -= s; } return out;
}
/**
 * Where in the film the clip begins: {at: seconds, sure, whole: the film covers all of it}. clip and film from thin(). A clip that played over and over is in the film several times: the best one that is there from beginning to end wins.
 * sure: how far the place stands out from all others; below 1 nobody should trust it.
 */
export function lineUp(clip, film) {
  const a = growth(clip), b = growth(film), n = a[0].length, m = b[0].length; if (n < 100 || m < 100) return { at: 0, sure: 0, whole: false }; let size = 1; while (size < n + m) size *= 2; const sum = new Float64Array(size);
  for (let q = 0; q < a.length; q++) { const ar = new Float64Array(size), ai = new Float64Array(size), br = new Float64Array(size), bi = new Float64Array(size); ar.set(a[q]); br.set(b[q]); fft(ar, ai); fft(br, bi); const re = new Float64Array(size), im = new Float64Array(size); for (let i = 0; i < size; i++) { re[i] = br[i] * ar[i] + bi[i] * ai[i]; im[i] = -(bi[i] * ar[i] - br[i] * ai[i]); } fft(re, im); for (let i = 0; i < size; i++) sum[i] += re[i]; }
  const get = k => sum[(k + size) % size]; let top = -Infinity, best = 0; for (let k = -n + 200; k < m - 200; k++) if (get(k) > top) { top = get(k); best = k; }
  // the same place one round earlier or later, when that one is in the film completely
  const covers = k => k >= -6 && k + n <= m + 6; let at = best; if (!covers(at)) for (let r = -20; r <= 20; r++) { const c = best + r * n; for (let k = c - 6; k <= c + 6; k++) if (covers(k) && get(k) > top * 0.55 && (!covers(at) || get(k) > get(at))) at = k; }
  // how alike the two are where they lie on each other, against the best place that is no beat away: another song at the same tempo fits on every beat a little
  let other = 0; for (let k = -n + 200; k < m - 200; k++) { const d = ((k - at) % n + n) % n; if (Math.min(d, n - d) > 40 && get(k) > other) other = get(k); } const ahead = get(at) > 1e-3 ? 1 - other / get(at) : 0; const y0 = get(at - 1), y1 = get(at), y2 = get(at + 1), bend = y0 - 2 * y1 + y2, off = bend < 0 ? Math.max(Math.min((y0 - y2) / (2 * bend), 0.5), -0.5) : 0;
  return { at: (at + off) * HOP / RATE, sure: ahead / SURE, whole: covers(at) };
}
export const LINE_RATE = RATE;
