// What a sound is like, in numbers: pitch, brightness, low end, attack, length, punch, noise, width, loudness, spectrum. Pure: the same code measures
// the library (tools/studio_sounds.py), the instruments of a song and the person's own files.
import { fft, db } from '../dsp.js';

/** middle frequencies of the bands: third octaves from 31.5 Hz to 16 kHz */
export const BANDS = Array.from({ length: 28 }, (_, i) => 1000 * 2 ** ((i - 15) / 3));
const LOG2 = Math.log2, dB = x => 10 * Math.log10(Math.max(x, 1e-14)), R = (x, d = 1) => Math.round(x / d) * d, tidy = x => Number(x.toPrecision(3));
/** how much an ear makes of this frequency (the K curve of loudness meters), as a factor of power */
export function ear(f) { const hp = f * f / (f * f + 38 * 38 * 1.9), sh = 1 + 1.52 / (1 + (1500 / Math.max(f, 1)) ** 4); return hp * hp * sh * 0.86; }

/** and how bright it takes it to be: the A curve, in which low tones count for little at the level people listen at */
export function shine(f) { const q = f * f; return (12194 ** 2 * q * q / ((q + 20.6 ** 2) * Math.sqrt((q + 107.7 ** 2) * (q + 737.9 ** 2)) * (q + 12194 ** 2)) * 1.2589) ** 2; }

/** power spectrum (Hann) of n samples from `at`; bins of rate / size Hz */
export function bins(x, at, n, size) {
  const re = new Float64Array(size), im = new Float64Array(size); let w2 = 0; for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / n); re[i] = (x[at + i] || 0) * w; w2 += w * w; }
  fft(re, im); const out = new Float64Array(size / 2 + 1), k2 = 2 / (w2 * size); for (let k = 0; k <= size / 2; k++) out[k] = (re[k] * re[k] + im[k] * im[k]) * k2; return out;
}
/** the exact place of a peak near bin k, in bins */
const top = (s, k) => { const a = Math.log(s[k - 1] + 1e-20), b = Math.log(s[k] + 1e-20), c = Math.log(s[k + 1] + 1e-20), d = a - 2 * b + c; return Math.abs(d) < 1e-12 ? k : k + Math.max(-0.5, Math.min(0.5, 0.5 * (a - c) / d)); };
/** level in short steps: the greatest power of either channel in windows of `ms`, a value every ms/2 */
export function envelope(l, r, rate, ms = 6) { const n = Math.max(Math.round(rate * ms / 1000), 8), h = n >> 1, out = []; for (let i = 0; i + n <= l.length; i += h) { let a = 0; for (let k = i; k < i + n; k++) a += l[k] * l[k] + r[k] * r[k]; out.push(a / n / 2); } return { v: out, step: h / rate }; }

/** the pitch as an ear would name it: {hz, clear 0..1}, by the normalised difference of the sound with itself (YIN), or null for noise */
export function pitchOf(x, rate, at, n, lo = 26, hi = 2200) {
  const m = Math.min(Math.ceil(rate / lo), n >> 1), w = n - m, d = new Float64Array(m + 1); if (w < 64) return null; let size = 1; while (size < n + w) size *= 2;   // by fast correlation
  const ar = new Float64Array(size), ai = new Float64Array(size), br = new Float64Array(size), bi = new Float64Array(size); let e0 = 0; for (let i = 0; i < w; i++) { const v = x[at + i] || 0; ar[i] = v; e0 += v * v; } for (let i = 0; i < n; i++) br[i] = x[at + i] || 0; if (e0 < 1e-9) return null;
  fft(ar, ai); fft(br, bi); for (let k = 0; k < size; k++) { const re = ar[k] * br[k] + ai[k] * bi[k], im = ar[k] * bi[k] - ai[k] * br[k]; ar[k] = re; ai[k] = -im; } fft(ar, ai);   // the inverse, by the conjugate
  let e = e0, sum = 0; d[0] = 1; const raw = new Float64Array(m + 1); for (let t = 1; t <= m; t++) { e += (br_(x, at + w + t - 1)) ** 2 - (br_(x, at + t - 1)) ** 2; raw[t] = Math.max(e0 + e - 2 * ar[t] / size, 0); sum += raw[t]; d[t] = sum ? raw[t] * t / sum : 1; }
  const min = Math.max(Math.floor(rate / hi), 2); let best = -1; for (let t = min; t < m; t++) if (d[t] < 0.12) { while (t + 1 < m && d[t + 1] < d[t]) t++; best = t; break; } if (best < 0) { let v = 9; for (let t = min; t < m; t++) if (d[t] < v) { v = d[t]; best = t; } }
  if (best < 2 || best >= m) return null; const a = raw[best - 1], b = raw[best], c = raw[best + 1], q = a - 2 * b + c, t = q > 0 ? best + 0.5 * (a - c) / q : best; return { hz: rate / t, clear: Math.max(0, 1 - d[best]) };
}
const br_ = (x, i) => x[i] || 0;

/** cents by which the partial at `hz` is off (its middle, if several voices make it broad), or null when there is none within 80 cents; over n samples from `at` */
export function centsOff(x, rate, at, n, hz) {
  let size = 1; while (size < n * 2) size *= 2; const s = bins(x, at, n, size), a = Math.max(Math.floor(hz * 2 ** (-80 / 1200) * size / rate), 2), b = Math.ceil(hz * 2 ** (80 / 1200) * size / rate); let k = a; for (let i = a; i <= b; i++) if (s[i] > s[k]) k = i;
  let all = 0; for (const v of s) if (v > all) all = v; if (s[k] < all * 1e-5 || k <= a || k >= b) return null; const cents = i => 1200 * LOG2(i * rate / size / hz), one = cents(top(s, k)); let w = 0, c = 0, near = 0; for (let i = a; i <= b; i++) { w += s[i]; c += s[i] * cents(i); if (Math.abs(i - k) < 2.2 * size / n) near += s[i]; }
  return near > w * 0.9 ? one : c / w;
}

/**
 * Everything about one sound: left, right (Float32Array), rate.
 *   held   seconds until the note is let go, if it is one    note   its pitch as a MIDI number, if it is known
 * Returns null for silence, else
 *   {db     loudness of its loudest moment (0.12 s or more) as an ear hears it     peak    highest sample
 *    hz     its pitch: the fundamental, or the lowest strong tone of a drum; 0 for noise          clear  how sure that is, 0..1
 *    bright the middle of what an ear hears of it, in Hz         top     up to where it reaches, in Hz (30 dB below its strongest band)
 *    low    share of its energy below 150 Hz, 0..1               attack  ms until it is at its loudest, nearly
 *    decay  seconds from there until it is 20 dB down            len     seconds until nobody hears it (40 dB down)
 *    tail   seconds it goes on after it was let go               punch   dB by which its first 40 ms stand out from the 200 ms after them
 *    noise  0 tone .. 1 noise                                    width   0 in the middle .. 1 all sides
 *    bands  its spectrum, dB per third octave, strongest = 0     hit     the same for its first 90 ms, when much of it is low}
 */
export function features(left, right, rate, { held, note } = {}) {
  right ||= left; const { v, step } = envelope(left, right, rate), max = Math.max(...v); if (!(max > 1e-9)) return null;
  const on = v.findIndex(x => x > max * 1e-3), peakAt = v.findIndex(x => x > max * 0.7), down = (x, from) => { let k = v.length - 1; while (k > from && v[k] < max * x) k--; return k; }, first = Math.round(on * step * rate), n = left.length;
  let peak = 0, mid2 = 0, side2 = 0; const m = new Float32Array(n - first); for (let i = first; i < n; i++) { const a = left[i], b = right[i]; peak = Math.max(peak, Math.abs(a), Math.abs(b)); m[i - first] = (a + b) / 2; mid2 += (a + b) ** 2 / 4; side2 += (a - b) ** 2 / 4; }
  const decay = (down(1e-2, peakAt) - peakAt) * step, end = down(1e-4, peakAt), len = (end - on) * step;
  // spectrum: power of left and right, windows of 8192 half over each other, over what can be heard of it
  const N = 8192, S = new Float64Array(N / 2 + 1), stop = Math.max(Math.min(Math.round(len * rate), rate * 6), 256), win = Math.min(N, Math.max(stop, 1024)); let loudest = 0, tonal = 0, seen = 0;
  for (let at = first; at < first + stop; at += win >> 1) { const a = bins(left, at, win, N), b = right === left ? a : bins(right, at, win, N); let k1 = 0; for (let k = 1; k <= N / 2; k++) { const p = (a[k] + b[k]) / 2; S[k] += p; k1 += p * ear(k * rate / N); } loudest = Math.max(loudest, k1 * win / Math.max(win, rate * 0.12)); if (at === first && stop <= win / 2) break; }
  let all = 0, low = 0, k = 0, kf = 0; for (let i = 1; i <= N / 2; i++) { const f = i * rate / N, p = S[i], e = p * shine(f); all += p; if (f < 150) low += p; if (f > 20) { k += e; kf += e * LOG2(f); } }
  const bands = bandsOf(S, rate / N), most = Math.max(...bands), reach = bands.reduce((a, x, i) => x > most - 30 ? i : a, 0);
  // noise: how flat the spectrum is within bands where the energy is
  let fl = 0, flw = 0; const s1 = bins(m, Math.round(Math.max(peakAt - on, 0) * step * rate), Math.min(N, Math.max(m.length >> 1, 1024)), N); for (let i = 0; i < BANDS.length; i++) { const a = Math.max(Math.round(BANDS[i] * 0.891 * N / rate), 1), b = Math.min(Math.round(BANDS[i] * 1.122 * N / rate), N / 2); if (b - a < 6) continue; let g = 0, s = 0; for (let j = a; j <= b; j++) { g += Math.log(s1[j] + 1e-20); s += s1[j]; } const c = b - a + 1; fl += Math.min(Math.exp(g / c) / (s / c) / 0.56, 1) * s; flw += s; } let sAll = 0; for (const x of s1) sAll += x; const noise = sAll ? fl / sAll : 0;
  // pitch, where it has settled
  const settle = Math.round((peakAt * step - on * step + Math.min(0.04, len / 4)) * rate), room = Math.min(m.length - settle, Math.round(rate * 0.26), Math.max(Math.round((len - 0.02) * rate), 1500)); let hz = 0, clear = 0; const y = room > 900 ? pitchOf(m, rate, settle, room) : null; if (y && y.clear > 0.55 && noise < 0.5) { hz = y.hz; clear = y.clear; }
  if (low / all > 0.5 || !hz) { const at = Math.round(Math.max(peakAt - on, 0) * step * rate), w = Math.min(m.length - at, Math.round(rate * 0.18)), s = bins(m, at, w, 32768), a = Math.round(28 * 32768 / rate), b = Math.round(1200 * 32768 / rate); let j = a, sum = 0; for (let i = a; i <= b; i++) { sum += s[i]; if (s[i] > s[j]) j = i; } const strong = s[j] / (sAll || 1); if (low / all > 0.5 && (!hz || Math.abs(LOG2(hz * 32768 / rate / j)) > 0.6 && clear < 0.8) || (!hz && noise < 0.35 && strong > 0)) { hz = top(s, j) * rate / 32768; clear = Math.max(clear, 0.5); } }
  if (note !== undefined && hz) { const want = 440 * 2 ** ((note - 69) / 12); if (Math.abs(LOG2(hz / want)) < 0.06) clear = 1; }
  const part = (a, b) => { let s = 0, c = 0; for (let i = Math.round(a / step) + on; i < Math.round(b / step) + on && i < v.length; i++) { s += v[i]; c++; } return c ? s / c : 0; }, body = part(0.05, 0.25);
  const out = { db: R(dB(loudest), 0.1), peak: tidy(peak), hz: hz ? tidy4(hz) : 0, clear: R(clear, 0.01), bright: Math.round(2 ** (kf / Math.max(k, 1e-20))), top: Math.round(BANDS[reach]), low: R(low / all, 0.01), attack: Math.round(rise(v, on, peakAt) * step * 1000), decay: R(decay, 0.01), len: R(len, 0.01), punch: Math.round(dB(part(0, 0.04)) - dB(Math.max(body, max * 1e-5))), noise: R(noise, 0.01), width: R(side2 / Math.max(mid2 + side2, 1e-20), 0.01), bands: bands.map(x => Math.max(Math.round(x - most), -60)) };
  if (held !== undefined) out.tail = R(Math.max(end * step - held, 0), 0.01);
  if (out.low > 0.3) { const h = bandsOf(bins(m, 0, Math.min(Math.round(rate * 0.09), m.length), N), rate / N), t = Math.max(...h); out.hit = h.map(x => Math.max(Math.round(x - t), -60)); }
  for (const q in out) if (typeof out[q] === 'number') out[q] = Number(out[q].toFixed(3)); return out;
}
const tidy4 = x => Number(x.toPrecision(5));
const rise = (v, on, at) => { let k = at; while (k + 1 < v.length && v[k + 1] > v[k] * 1.02 && k - at < 200) k++; const max = v[k]; let a = on; while (a < k && v[a] < max * 0.05) a++; let b = a; while (b < k && v[b] < max * 0.8) b++; return b - a; };
/** power per third octave, in dB; below 250 Hz a band is narrower than what the bins can tell apart, and shares are taken */
export function bandsOf(s, hz) { return BANDS.map(f => { const a = f * 2 ** (-1 / 6) / hz, b = f * 2 ** (1 / 6) / hz; let p = 0; for (let k = Math.max(Math.floor(a + 0.5), 1); k <= Math.min(Math.floor(b + 0.5), s.length - 1); k++) p += s[k] * Math.max(Math.min(k + 0.5, b) - Math.max(k - 0.5, a), 0); return dB(p); }); }
/** the spectrum of a sound when it is played `semis` higher */
export const moved = (bands, semis) => { const d = semis / 4; return bands.map((_, i) => { const x = i - d, a = Math.floor(x), t = x - a; return x < 0 ? bands[0] - (-x) * 6 : x > bands.length - 1 ? -60 : bands[a] * (1 - t) + (bands[a + 1] ?? -60) * t; }); };
/** two sounds together, in dB */
export const together = list => BANDS.map((_, i) => db(list.reduce((n, b) => n + 10 ** (b[i] / 10), 0)));
