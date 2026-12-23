import { FFT, hann } from './core.js';
import { onsets } from './find.js';
import { WEIGHTS } from './beats-weights.js';

export const DRUMS = ['kick', 'snare', 'hat'];
const BANDS = 14, LOW = 45, HIGH = 14000, SIZE = 2048;

const median = list => [...list].sort((a, b) => a - b)[list.length >> 1] ?? 0;

export function strikes(x, n, rate) {
  const { all } = onsets(x, n, rate), top = Math.max(...all); if (!(top > 0)) return [];
  const found = []; for (let t = 0; t < all.length - 1; t++) {
    const near = all.subarray(Math.max(t - 30, 0), t + 30); if (all[t] < (all[t - 1] ?? 0) || all[t] <= all[t + 1] || all[t] < 0.12 * top || all[t] < 2.2 * (median(near) + 0.02 * top)) continue;
    if (found.length && t - found.at(-1) < 5) { if (all[t] > all[found.at(-1)]) found[found.length - 1] = t; } else found.push(t);
  }
  const step = Math.round(rate / 500), level = a => { let s = 0; for (let i = Math.max(a, 0); i < Math.min(a + step, n); i++) s += x(i) ** 2; return Math.sqrt(s / step); };
  return found.map(t => {
    const mid = Math.round(t * rate / 100); let loud = 1e-9; for (let d = -10; d <= 12; d++) loud = Math.max(loud, level(mid + d * step));
    let best = -1, at = mid; for (let d = -10; d <= 10; d++) { const rise = Math.log(level(mid + d * step) + loud * 0.05) - Math.log(level(mid + (d - 1) * step) + loud * 0.05); if (rise > best) { best = rise; at = mid + d * step; } } return Math.max(at, 0);
  });
}

export function features(x, n, rate, starts) {
  const fft = new FFT(SIZE), w = hann(SIZE), re = new Float64Array(SIZE), im = new Float64Array(SIZE), edges = Array.from({ length: BANDS + 1 }, (_, b) => LOW * (HIGH / LOW) ** (b / BANDS) / rate * SIZE);
  const power = from => { for (let i = 0; i < SIZE; i++) { const a = from + i; re[i] = a >= 0 && a < n ? x(a) * w[i] : 0; im[i] = 0; } fft.go(re, im); const out = new Float64Array(BANDS); for (let b = 0; b < BANDS; b++) for (let k = Math.max(Math.floor(edges[b]), 1); k < Math.max(edges[b + 1], Math.floor(edges[b]) + 1); k++) out[b] += re[k] ** 2 + im[k] ** 2; return out; };
  const ms = v => Math.round(v * rate / 1000), raw = starts.map(a => { const was = power(a - SIZE - ms(4)), now = power(a - ms(8)), then = power(a + ms(55)), fresh = now.map((v, b) => Math.max(v - was[b], v * 0.02)); return { fresh, then, sum: fresh.reduce((p, q) => p + q, 1e-12) }; }), loudest = Math.max(...raw.map(r => r.sum));
  const top = Array.from({ length: BANDS }, (_, b) => Math.max(...raw.map(r => r.fresh[b]), 1e-12)), dB = v => Math.max(Math.log10(v + 1e-12), -5);
  return raw.map(r => [...Array.from(r.fresh, v => dB(v / r.sum)), ...Array.from(r.fresh, (v, b) => dB(v / top[b])), ...[0, 4, 8, 11].map(b => dB(r.then.slice(b, b + 3).reduce((p, q) => p + q, 0) / (r.fresh.slice(b, b + 3).reduce((p, q) => p + q, 0) + 1e-12))), dB(r.sum / loudest)]);
}

export function chances(f, { mean, dev, hidden, out } = WEIGHTS) {
  const z = f.map((v, i) => (v - mean[i]) / dev[i]), layer = (rows, v) => rows.map(r => r.reduce((s, q, i) => s + q * (i < v.length ? v[i] : 1), 0)); return layer(out, layer(hidden, z).map(Math.tanh)).map(v => 1 / (1 + Math.exp(-v)));
}

export function hits(x, n, rate = 44100) {
  const starts = strikes(x, n, rate), f = features(x, n, rate, starts), strength = f.map(v => 10 ** (v.at(-1) / 2)), out = [];
  f.forEach((v, i) => { const p = chances(v), best = p.indexOf(Math.max(...p)); if (p[best] < 0.3) return; for (const [k, drum] of DRUMS.entries()) if (k === best || p[k] > 0.5) out.push({ at: starts[i] / rate, v: Math.min(Math.max(strength[i] ** 0.5, 0.2), 1), drum, sure: p[k] }); });
  return out;
}
