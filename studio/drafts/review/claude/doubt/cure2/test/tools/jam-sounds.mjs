import { dice } from './jam-players.mjs';
const RATE = 48000, freq = n => 440 * 2 ** ((n - 69) / 12);
export const blank = (secs, hiss = 0.0006, seed = 5) => { const r = dice(seed), x = new Float32Array(Math.ceil(secs * RATE)); for (let i = 0; i < x.length; i++) x[i] = (r() - 0.5) * 2 * hiss; return x; };
/** a string by Karplus and Strong, picked off its middle so that its overtones are uneven as on a real one */
export function pluck(x, t, n, len, v = 0.5, seed = 1) {
  const r = dice(seed), P = RATE / freq(n), N = Math.floor(P - 0.5), frac = P - 0.5 - N, d = new Float32Array(N + 1), at = Math.round(t * RATE), c = (1 - frac) / (1 + frac); let s = 0; for (let i = 0; i < N; i++) { s += 0.5 * ((r() - 0.5) * 2 - s); d[i] = s; } const pick = Math.max(1, Math.round(N * 0.17)), e = d.slice(0, N).map((y, i) => y - 0.8 * d[(i + N - pick) % N]); let p = 0, last = 0, ax = 0, ay = 0; const keep = 0.996 ** (110 / freq(n)); let mean = 0; for (const y of e) mean += y / N;
  for (let i = 0; i < N; i++) e[i] -= mean; const L = Math.min(x.length - at, Math.round((len + 0.08) * RATE)); for (let i = 0; i < L; i++) { const y = e[p], f = keep * 0.5 * (y + last); last = y; const o = c * f + ax - c * ay; ax = f; ay = o; e[p] = o; p = (p + 1) % N; const off = i / RATE - len; x[at + i] += y * v * (off > 0 ? Math.exp(-off * 60) : 1); }
}
/** a hummed or sung line: [[t, n, len, v]]; joined: notes that touch are sung as one breath, with a slide between them */
export function hum(x, notes, { vibrato = 0.25, slide = 0.05, off = 0.12, breath = 0.01, seed = 3, open = 0.45 } = {}) {
  const r = dice(seed); let ph = 0, vib = 0, noise = 0, g = 0, cur = null; const bias = notes.map(() => (r() - 0.5) * 2 * off); let k = 0; for (let i = 0; i < x.length; i++) { const t = i / RATE; while (k < notes.length - 1 && t >= notes[k + 1][0]) k++; const [a, n, len, v] = notes[k], on = t >= a && t < a + len, want = n + bias[k]; if (cur === null || (g < 0.02 && on)) cur = want - 0.6; cur += (want - cur) / (slide * 0.35 * RATE); vib += 5.3 / RATE; g += ((on ? v ?? 0.5 : 0) - g) / ((on ? 0.018 : 0.03) * RATE); const f = freq(cur + (t - a > 0.25 ? vibrato : 0) * Math.sin(2 * Math.PI * vib)); ph += f / RATE; noise += 0.3 * ((r() - 0.5) * 2 - noise); let y = 0; for (let h = 1; h <= 8; h++) y += Math.sin(2 * Math.PI * ph * h) * open ** (h - 1); x[i] += g * (0.45 * y + breath * noise * 4); }
}
export { RATE };
