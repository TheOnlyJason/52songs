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
const TONE = 800, WIDE = 2048, NOTES = Array.from({ length: 44 }, (_, i) => 131 * 2 ** (i / 12) * WIDE / RATE);
/** how loud each pitch is, every twentieth of a second, against the others of that moment and against itself: parts of a song have the same drums, but other notes */
function pitches(x) {
  const m = Math.max(Math.floor((x.length - WIDE) / TONE), 0), out = NOTES.map(() => new Float32Array(m)), re = new Float64Array(WIDE), im = new Float64Array(WIDE), win = Float64Array.from(re, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / WIDE));
  for (let i = 0; i < m; i++) { for (let k = 0; k < WIDE; k++) { re[k] = x[i * TONE + k] * win[k]; im[k] = 0; } fft(re, im); let s = 0; const now = NOTES.map(f => { const k = Math.round(f); let v = 0; for (let j = k - 1; j <= k + 1; j++) v = Math.max(v, Math.hypot(re[j], im[j])); return Math.log(v + 1e-2); }); for (const v of now) s += v / now.length; now.forEach((v, q) => { out[q][i] = v - s; }); }
  for (const b of out) { let s = 0; for (const v of b) s += v / Math.max(m, 1); for (let i = 0; i < m; i++) b[i] -= s; } return out;
}
/** how alike a piece of a film and each place of something longer are, 0 to 1: the best place, and how alike the best one is that lies elsewhere */
function likest(piece, long) {
  const n = piece[0].length, m = long[0].length; if (m < n) return { at: 0, how: 0 }; let size = 1; while (size < n + m) size *= 2; const sum = new Float64Array(size), power = new Float64Array(m + 1); let own = 0;
  for (let q = 0; q < piece.length; q++) { const ar = new Float64Array(size), ai = new Float64Array(size), br = new Float64Array(size), bi = new Float64Array(size); ar.set(piece[q]); br.set(long[q]); fft(ar, ai); fft(br, bi); const re = new Float64Array(size), im = new Float64Array(size); for (let i = 0; i < size; i++) { re[i] = br[i] * ar[i] + bi[i] * ai[i]; im[i] = -(bi[i] * ar[i] - br[i] * ai[i]); } fft(re, im); for (let i = 0; i < size; i++) sum[i] += re[i]; for (const v of piece[q]) own += v * v; for (let i = 0; i < m; i++) power[i + 1] += long[q][i] ** 2; }
  for (let i = 0; i < m; i++) power[i + 1] += power[i]; let best = { at: 0, how: 0 }; for (let k = 0; k <= m - n; k++) { const p = power[k + n] - power[k], how = p > 1e-6 ? sum[k] / size / Math.sqrt(own * p) : 0; if (how > best.how) best = { at: k * TONE / RATE, how }; } return best;
}
const PIECE = 12, OTHER = 1.25, HEARD = 0.3, CLEAR = 0.45;
/**
 * Which part of the song a film has in it. A film that was made while the song played, and not the clip, fits the clip a little everywhere: same drums, same tempo. So it is asked whether the whole song fits it better anywhere.
 * -> {here: the clip is in it, other: another part is, begins: the second of the song at which the film begins}, null for a film that is too short to tell. clip, film from thin(); song: () => a promise of the same, only called when the clip alone does not settle it. Choruses that sound the same are the same
 */
export async function elsewhere(clip, song, film) {
  const n = Math.min(Math.round(PIECE * RATE), film.length); if (n < RATE * 3) return null; const from = Math.floor((film.length - n) / 2), rounds = Math.ceil(n / clip.length) + 1, round = new Float32Array(clip.length * rounds); for (let i = 0; i < rounds; i++) round.set(clip, i * clip.length);
  const piece = pitches(film.subarray(from, from + n)), here = likest(piece, pitches(round)); if (here.how > CLEAR) return { here: true, other: false, begins: 0 }; const there = likest(piece, pitches(await song())); return { here: here.how > HEARD, other: there.how > HEARD && there.how > here.how * OTHER, begins: there.at - from / RATE };
}
export const LINE_RATE = RATE;
