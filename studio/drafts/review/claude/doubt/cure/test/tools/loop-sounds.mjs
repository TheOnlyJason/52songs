export const RATE = 44100, CHORDS = [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]];
const hz = m => 440 * 2 ** ((m - 69) / 12), dice = seed => () => (seed = seed * 16807 % 2147483647) / 1073741823.5 - 1;

export function chordLoop({ bpm = 100, up = 0, chords = CHORDS } = {}) {
  const q = 60 / bpm, n = Math.round(chords.length * 4 * q * RATE), x = new Float32Array(n), note = (m, beat, long, amp) => { const a = Math.round(beat * q * RATE), l = Math.min(Math.round(long * q * RATE), n - a), f = hz(m + up); for (let i = 0; i < l; i++) { const t = i / RATE, e = Math.min(t / 0.01, 1) * Math.exp(-t * 1.2) * Math.min((l - i) / (0.02 * RATE), 1); x[a + i] += amp * e * (Math.sin(2 * Math.PI * f * t) + 0.4 * Math.sin(4 * Math.PI * f * t) + 0.2 * Math.sin(6 * Math.PI * f * t)); } };
  chords.forEach((c, i) => { for (const m of c) note(m, i * 4, 3.9, 0.1); [0, 1, 2, 1].forEach((k, j) => note(c[k] + 12, i * 4 + j, 0.9, 0.12)); }); return x;
}
export const HITS = [0, 1, 2, 3, 4, 5, 6, 7];
export function drumLoop({ bpm = 100, beats = 8 } = {}) {
  const q = 60 / bpm, n = Math.round(beats * q * RATE), x = new Float32Array(n), r = dice(9), put = (beat, long, f) => { const a = Math.round(beat * q * RATE); for (let i = 0; i < long * RATE && a + i < n; i++) x[a + i] += f(i / RATE); };
  for (let b = 0; b < beats; b++) { if (b % 2 === 0) put(b, 0.25, t => 0.7 * Math.exp(-t * 18) * Math.sin(2 * Math.PI * (50 * t + 2.5 * (1 - Math.exp(-t * 60))))); else { let p = 0; put(b, 0.18, t => { const w = r(), h = w - 0.6 * p; p = w; return 0.4 * Math.exp(-t * 26) * h; }); } let p = 0; put(b + 0.5, 0.05, t => { const w = r(), h = w - p; p = w; return 0.16 * Math.exp(-t * 90) * h; }); } return x;
}

/** The share of the energy that is not where the chords and their first harmonics are, in dB, for each chord; and how far the strongest of their partials lie beside them, in cents */
export function measured(x, seconds, up, rate = RATE, chords = CHORDS) {
  const size = 1 << 16, out = { dirt: [], cents: 0 }; chords.forEach((c, k) => {
    const long = seconds / chords.length, a = Math.round((k * long + 0.12) * rate), z = Math.round(((k + 1) * long - 0.12) * rate), re = new Float64Array(size), im = new Float64Array(size); for (let i = a; i < z && i - a < size; i++) re[i - a] = x[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * (i - a) / Math.min(z - a, size))); fft(re, im);
    const own = [...c, ...c.map(v => v + 12)].flatMap(m => [1, 2, 3].map(h => hz(m + up) * h)); let good = 0, bad = 0; for (let i = Math.ceil(60 * size / rate); i < 6000 * size / rate; i++) { const f = i * rate / size, p = re[i] ** 2 + im[i] ** 2; if (own.some(o => Math.abs(12 * Math.log2(f / o)) < 0.6)) good += p; else bad += p; } out.dirt.push(10 * Math.log10(bad / good));
    for (const m of c) { const f = hz(m + up), at = f * size / rate; let best = 0, top = 0; for (let i = Math.floor(at * 0.975); i <= at * 1.025; i++) { const p = re[i] ** 2 + im[i] ** 2; if (p > top) { top = p; best = i; } } const l = [-1, 0, 1].map(d => Math.log(Math.hypot(re[best + d], im[best + d]) + 1e-12)), peak = best + (l[0] - l[2]) / (2 * (l[0] - 2 * l[1] + l[2])); out.cents = Math.max(out.cents, Math.abs(1200 * Math.log2(peak / at))); }
  }); return out;
}
export function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let l = 2; l <= n; l <<= 1) { const a = -2 * Math.PI / l, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += l) { let r = 1, s = 0; for (let k = 0; k < l / 2; k++) { const u = i + k, v = u + l / 2, x = re[v] * r - im[v] * s, y = re[v] * s + im[v] * r; re[v] = re[u] - x; im[v] = im[u] - y; re[u] += x; im[u] += y; const t = r * wr - s * wi; s = r * wi + s * wr; r = t; } } } }
/** by how many ms the hits of `y` lie beside those of `x`, each compared as a stretch of 30 ms */
export function late(x, y, from, to, count, rate = RATE) {
  const L = Math.round(0.03 * rate), out = []; for (let b = 0; b < count; b++) { const p = Math.round(b * from * rate), q = Math.round(b * to * rate); let best = [-1, 0]; for (let d = -Math.min(q, 700); d < 700; d++) { let a = 0, u = 0, v = 0; for (let i = 0; i < L; i += 3) { const s = x[p + i] || 0, t = y[q + d + i] || 0; a += s * t; u += s * s; v += t * t; } const c = a / Math.sqrt(u * v + 1e-12); if (c > best[0]) best = [c, d]; } out.push(best[1] / rate * 1000); } return out;
}
export function wavOf(x, rate = RATE) { const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); x.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2)); return b; }
export function midiOf(chords = CHORDS, bpm = 100) { const num = n => { const o = [n & 127]; while (n >>= 7) o.unshift(n & 127 | 128); return o; }, us = Math.round(6e7 / bpm), ev = [0, 255, 81, 3, us >> 16, us >> 8 & 255, us & 255]; for (const c of chords) { c.forEach(m => ev.push(0, 0x90, m, 90)); c.forEach((m, i) => ev.push(...num(i ? 0 : 1920), 0x80, m, 0)); } ev.push(0, 255, 47, 0); const h = Buffer.from([77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, 1, 224, 77, 84, 114, 107, 0, 0, ev.length >> 8, ev.length & 255]); return Buffer.concat([h, Buffer.from(ev)]); }
