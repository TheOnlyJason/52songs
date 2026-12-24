import { FFT, hann } from '../split/core.js';

const N = 4096, HOP = 512, H = N / 2 + 1, SEAM = 0.03, BEATEN = 0.03, TAU = 2 * Math.PI;

const around = (x, n) => i => x[((i % n) + n) % n];
const median = (list, buffer) => { for (let i = 0; i < list.length; i++) buffer[i] = list[i]; for (let i = 1; i < list.length; i++) { const v = buffer[i]; let j = i - 1; while (j >= 0 && buffer[j] > v) { buffer[j + 1] = buffer[j]; j--; } buffer[j + 1] = v; } return buffer[list.length >> 1]; };

// Two real channels in one complex transform cost half as much
function pair(fft, l, r, at, w, size, out) {
  const { re, im } = out; for (let i = 0; i < size; i++) { const k = at + i - size / 2; re[i] = l(k) * w[i]; im[i] = r(k) * w[i]; } fft.go(re, im);
}
const split = ({ re, im }, k, size) => { const m = (size - k) % size; return [(re[k] + re[m]) / 2, (im[k] - im[m]) / 2, (im[k] + im[m]) / 2, (re[m] - re[k]) / 2]; };

// A hit is a line across all pitches, a note a line along the time. Hits smear when they are stretched like notes, so the two are told apart first
export function apart(channels, n) {
  const size = 2048, hop = 512, half = size / 2 + 1, w = hann(size), fft = new FFT(size), l = around(channels[0], n), r = around(channels[1] || channels[0], n), T = Math.ceil(n / hop) + 1, mags = Array.from({ length: T }, () => new Float32Array(half)), box = { re: new Float64Array(size), im: new Float64Array(size) };
  for (let t = 0; t < T; t++) { pair(fft, l, r, t * hop, w, size, box); for (let k = 0; k < half; k++) { const [a, b, c, d] = split(box, k, size); mags[t][k] = Math.sqrt(a * a + b * b + c * c + d * d); } }
  const held = channels.map(() => new Float32Array(n + size)), sum = new Float32Array(n + size), along = new Float32Array(17), across = new Float32Array(17), sort = new Float32Array(17);
  for (let t = 0; t < T; t++) {
    pair(fft, l, r, t * hop, w, size, box); const { re, im } = box, m = mags[t];
    for (let k = 0; k < half; k++) {
      for (let d = -8; d <= 8; d++) { along[d + 8] = mags[(t + d + T) % T][k]; across[d + 8] = m[Math.min(Math.max(k + d, 0), half - 1)]; } const a = median(along, sort) ** 2, b = median(across, sort) ** 2, g = a / (a + b + 1e-12); re[k] *= g; im[k] *= g; if (k && k < size / 2) { re[size - k] *= g; im[size - k] *= g; }
    }
    for (let i = 0; i < size; i++) im[i] = -im[i]; fft.go(re, im); for (let i = 0; i < size; i++) { const at = t * hop + i - size / 2; if (at < 0 || at >= n) continue; held[0][at] += re[i] / size * w[i]; if (held[1]) held[1][at] -= im[i] / size * w[i]; sum[at] += w[i] * w[i]; }
  }
  const out = held.map(x => { const y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = x[i] / Math.max(sum[i], 1e-3); return y; }); return { held: out, sharp: out.map((x, c) => x.map((v, i) => channels[c][i] - v)) };
}

// Phase vocoder with locked peaks: the bins around a peak turn together with it, in both channels alike, so chords stay clear and the stereo image stands
export function smooth(channels, n, long) {
  const by = long / n, w = hann(N), fft = new FFT(N), l = around(channels[0], n), r = around(channels[1] || channels[0], n), lead = Math.ceil(N / HOP) * HOP, size = long + lead + N, out = channels.map(() => new Float32Array(size)), sum = new Float32Array(size), box = { re: new Float64Array(N), im: new Float64Array(N) }, back = { re: new Float64Array(N), im: new Float64Array(N) };
  const now = [0, 1, 2, 3].map(() => new Float64Array(H)), mag = new Float64Array(H), phase = new Float64Array(H), was = new Float64Array(H), turn = new Float64Array(H), sounding = new Float64Array(H); let first = true;
  const read = (at, target, all) => { pair(fft, l, r, at, w, N, box); for (let k = 0; k < H; k++) { const [a, b, c, d] = split(box, k, N), sr = a + c, si = b + d, quiet = sr * sr + si * si < 0.02 * (a * a + b * b + c * c + d * d); target[k] = quiet ? Math.atan2(b, a) : Math.atan2(si, sr); if (all) { now[0][k] = a; now[1][k] = b; now[2][k] = c; now[3][k] = d; mag[k] = Math.sqrt(a * a + b * b + c * c + d * d); } } };
  for (let j = -lead / HOP; j * HOP < long + N / 2; j++) {
    const at = Math.round(j * HOP / by); read(at - HOP, was, false); read(at, phase, true);
    if (first) { turn.fill(0); first = false; } else {
      const peaks = []; for (let k = 1; k < H - 1; k++) if (mag[k] > mag[k - 1] && mag[k] >= mag[k + 1] && mag[k] > (mag[k - 2] || 0) && mag[k] >= (mag[k + 2] || 0)) peaks.push(k);
      if (peaks.length) for (let i = 0; i < peaks.length; i++) { const peak = peaks[i], next = peaks[i + 1], e = TAU * peak * HOP / N; let d = phase[peak] - was[peak] - e; d -= TAU * Math.round(d / TAU); const from = i ? (peaks[i - 1] + peak + 1) >> 1 : 0, to = next === undefined ? H : (peak + next + 1) >> 1, t = sounding[peak] + e + d - phase[peak]; for (let k = from; k < to; k++) turn[k] = t; }
    }
    turn[0] = turn[H - 1] = 0;   // these two are real numbers: turned, they would leak from one channel into the other
    for (let k = 0; k < H; k++) sounding[k] = phase[k] + turn[k];
    const { re, im } = back; for (let k = 0; k < H; k++) { const c = Math.cos(turn[k]), s = Math.sin(turn[k]), a = now[0][k] * c - now[1][k] * s, b = now[0][k] * s + now[1][k] * c, p = now[2][k] * c - now[3][k] * s, q = now[2][k] * s + now[3][k] * c; re[k] = a - q; im[k] = b + p; if (k && k < N / 2) { re[N - k] = a + q; im[N - k] = p - b; } }
    for (let i = 0; i < N; i++) im[i] = -im[i]; fft.go(re, im); for (let i = 0; i < N; i++) { const t = j * HOP + i - N / 2 + lead; if (t < 0 || t >= size) continue; out[0][t] += re[i] / N * w[i]; if (out[1]) out[1][t] -= im[i] / N * w[i]; sum[t] += w[i] * w[i]; }
  }
  return { sound: out.map(x => x.map((v, i) => v / Math.max(sum[i], 0.1))), lead };
}

export function resampled(x, by, long, start = 0) {
  if (by === 1 && Number.isInteger(start)) return Float32Array.from({ length: long }, (_, i) => x[start + i] || 0);
  const REACH = 24, STEPS = 512, f = Math.min(1, 1 / by), table = new Float32Array((STEPS + 1) * 2 * REACH); for (let p = 0; p <= STEPS; p++) for (let k = 0; k < 2 * REACH; k++) { const d = p / STEPS - (k - REACH + 1), z = Math.PI * d; table[p * 2 * REACH + k] = Math.abs(d) >= REACH ? 0 : (Math.abs(d) < 1e-9 ? f : Math.sin(z * f) / z) * (0.5 + 0.5 * Math.cos(z / REACH)); }
  const y = new Float32Array(long); for (let i = 0; i < long; i++) {
    const c = start + i * by, a = Math.floor(c), q = (c - a) * STEPS, p = Math.floor(q), g = q - p, lo = p * 2 * REACH, hi = lo + 2 * REACH, from = a - REACH + 1; let s = 0, t = 0; for (let k = 0; k < 2 * REACH; k++) { const v = x[from + k] || 0; s += v * table[lo + k]; t += v * table[hi + k]; } y[i] = s + (t - s) * g;
  } return y;
}

// Every hit is played as it is, at its new place. Only what rings after it is thinned out or drawn longer, in pieces of 20 ms
export function placed(channels, n, long, hits, rate) {
  const by = long / n, early = Math.round(0.004 * rate), marks = hits.map(t => Math.round(t * rate)).filter(h => h > 2 * early && h < n).sort((a, b) => a - b), starts = [0, ...marks.map(h => h - early)], goes = [0, ...marks.map(h => Math.round(h * by) - early)], out = channels.map(() => new Float32Array(long)), W = 2 * Math.round(0.01 * rate), w = hann(W), fade = Math.round(0.003 * rate);
  starts.forEach((a, i) => {
    const z = starts[i + 1] ?? n, to = goes[i], end = goes[i + 1] ?? long, room = end - to, there = z - a, whole = Math.min(there, room, Math.round(0.09 * rate));
    for (const [c, x] of channels.entries()) {
      const piece = new Float32Array(room); if (room <= there) for (let k = 0; k < room; k++) piece[k] = x[a + k]; else {
        for (let k = 0; k < whole; k++) piece[k] = x[a + k]; const rest = there - whole, more = room - whole; if (rest > W && more > 0) { const tail = new Float32Array(more + W), sum = new Float32Array(more + W); for (let t = 0; t < more + W / 2; t += W / 2) { const src = Math.min(a + whole + Math.round(t * rest / more), z - W / 2); for (let k = 0; k < W; k++) { const o = t + k - W / 2; if (o < 0 || o >= more) continue; tail[o] += (x[src + k - W / 2] || 0) * w[k]; sum[o] += w[k]; } } for (let k = 0; k < more; k++) piece[whole + k] = tail[k] / Math.max(sum[k], 0.3); }
      }
      if (end < long || room < there) for (let k = 0; k < Math.min(fade, room); k++) piece[room - 1 - k] *= k / fade; for (let k = 0; k < room; k++) out[c][to + k] += piece[k];
    }
  }); return out;
}

// Exactly as many samples long as asked, or it would drift against the bars when it goes round
export function refit(channels, rate, { from = 0, seconds, to, up = 0, hits = [], drums = false }) {
  const a = Math.round(from * rate), n = Math.round(seconds * rate), long = Math.round(to * rate), cut = channels.map(x => { const y = new Float32Array(n); y.set(x.subarray(a, a + n)); return y; }); if (n === long && !up) return cut;
  if (drums) return placed(cut, n, long, hits, rate);
  const k = 2 ** (up / 12), parts = hits.length ? apart(cut, n) : null, power = l => l.reduce((s, x) => x.reduce((t, v) => t + v * v, s), 0), beaten = parts && power(parts.sharp) > BEATEN * power(cut), { held, sharp } = beaten ? parts : { held: cut, sharp: null }, wide = Math.round(long * k), { sound, lead } = smooth(held, n, wide), seam = Math.round(SEAM * rate), struck = sharp && placed(sharp, n, long, hits, rate);
  return sound.map((x, c) => {
    // the end runs into what would have come before the start: heard in a row, the loop has no seam
    const skip = seam + 32, y = resampled(x, k, long + skip, lead - skip * k), out = new Float32Array(long), at = i => y[i + skip];
    for (let i = 0; i < long; i++) out[i] = at(i); for (let i = 0; i < seam; i++) { const f = 0.5 - 0.5 * Math.cos(Math.PI * i / seam); out[long - seam + i] = out[long - seam + i] * (1 - f) + at(i - seam) * f; }
    if (struck) for (let i = 0; i < long; i++) out[i] += struck[c][i]; return out;
  });
}
