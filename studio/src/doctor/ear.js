// The ear of the Mix Doctor: sound -> numbers. Pure; runs in the page, in a worker and in Node.
// A sound is cut into frames of 46 ms (HOP) and every frame into BANDS: 20 of a sixth of an octave from 20 to 202 Hz, where bass and kick
// live, and 19 of a third above. For each of them the power left, right and what the two have in common is kept. That is enough to foretell what
// a level, an equaliser, a balance or a ducking would do (change.js) without computing the sound again.

export const HOP = 2048, LOWS = 20, HIGHS = 19, BANDS = LOWS + HIGHS, DOWN = 16;
/** the borders of the bands in Hz, and their middles */
export const EDGES = Float64Array.from({ length: BANDS + 1 }, (_, k) => k <= LOWS ? 20 * 2 ** (k / 6) : 20 * 2 ** (LOWS / 6 + (k - LOWS) / 3)), MIDDLES = Float64Array.from({ length: BANDS }, (_, k) => Math.sqrt(EDGES[k] * EDGES[k + 1]));
export const db = p => 10 * Math.log10(Math.max(p, 1e-14)), pow = d => 10 ** (d / 10);
/** the number of the band a frequency falls into */
export const bandOf = hz => { let k = 0; while (k < BANDS - 1 && hz >= EDGES[k + 1]) k++; return k; };

/** |H|² of a digital filter with these coefficients at a frequency */
const square = ([b0, b1, b2, a1, a2], hz, rate) => { const w = 2 * Math.PI * hz / rate, c = Math.cos(w), s = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w); return ((b0 + b1 * c + b2 * c2) ** 2 + (b1 * s + b2 * s2) ** 2) / ((1 + a1 * c + a2 * c2) ** 2 + (a1 * s + a2 * s2) ** 2); };
/** how much each band counts for loudness (ITU-R BS.1770: the ear is deaf for the lowest and keen on the upper middle) */
export const LOUD = Float64Array.from(MIDDLES, f => square([1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585], f, 48000) * square([1, -2, 1, -1.99004745483398, 0.99007225036621], f, 48000));

const plans = new Map();
/** a fast Fourier transform of this length, in place */
function transform(n) {
  let f = plans.get(n); if (f) return f; const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2), turn = new Uint32Array(n), bits = Math.log2(n); for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = Math.sin(2 * Math.PI * i / n); } for (let i = 0; i < n; i++) turn[i] = (turn[i >> 1] >> 1) | ((i & 1) << (bits - 1));
  plans.set(n, f = (re, im) => {
    for (let i = 0; i < n; i++) { const j = turn[i]; if (j > i) { let x = re[i]; re[i] = re[j]; re[j] = x; x = im[i]; im[i] = im[j]; im[j] = x; } }
    for (let half = 1; half < n; half <<= 1) for (let k = 0, step = n / 2 / half; k < half; k++) { const c = cos[k * step], s = sin[k * step]; for (let i = k; i < n; i += half << 1) { const j = i + half, x = re[j] * c + im[j] * s, y = im[j] * c - re[j] * s; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y; } }
  }); return f;
}
/** which bins of a transform belong to which bands, with the share of each: bands [a, b) */
function sorting(n, rate, a, b) {
  const out = [], w = rate / n; for (let k = a; k < b; k++) { const lo = EDGES[k] / w, hi = EDGES[k + 1] / w; for (let i = Math.max(Math.floor(lo + 0.5), 1); i - 0.5 < hi && i < n / 2; i++) { const share = Math.min(hi, i + 0.5) - Math.max(lo, i - 0.5); if (share > 0) out.push([i, k, share]); } } return { bin: Uint16Array.from(out, x => x[0]), band: Uint8Array.from(out, x => x[1]), share: Float64Array.from(out, x => x[2]) };
}
const hann = n => Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));

/** the slow part of a sound alone (below 1 kHz), every 16th sample */
const TAPS = 192, sieve = (() => { const h = Float64Array.from({ length: TAPS }, (_, i) => { const x = i - (TAPS - 1) / 2; return Math.sin(Math.PI * x * 0.75 / DOWN) / x * (0.54 - 0.46 * Math.cos(2 * Math.PI * i / (TAPS - 1))); }), s = h.reduce((a, b) => a + b); return h.map(x => x / s); })();
export function thin(x) { const n = Math.ceil(x.length / DOWN), out = new Float32Array(n), mid = TAPS / 2; for (let i = 0; i < n; i++) { let s = 0; const at = i * DOWN - mid, a = Math.max(0, -at), b = Math.min(TAPS, x.length - at); for (let k = a; k < b; k++) s += x[at + k] * sieve[k]; out[i] = s; } return out; }

/**
 * One sound (two channels): {frames, ll, rr, lr, peak}. ll, rr, lr: frames * BANDS numbers, the power left, right and in common; a full-scale sine sums to 0.5.
 * Frame i begins at sample i * HOP; its low bands look at the 186 ms from there on, the high ones at 93 ms.
 */
export function hear([l, r], rate = 44100) {
  const frames = Math.max(Math.ceil(l.length / HOP), 1), ll = new Float32Array(frames * BANDS), rr = new Float32Array(frames * BANDS), lr = new Float32Array(frames * BANDS); let top = 0; for (let i = 0; i < l.length; i++) { const a = Math.abs(l[i]), b = Math.abs(r[i]); if (a > top) top = a; if (b > top) top = b; }
  const out = { frames, ll, rr, lr, peak: top }; if (top < 1e-5) return out;
  const part = (x, y, n, hop, rate, a, b) => {
    const fft = transform(n), w = hann(n), re = new Float64Array(n), im = new Float64Array(n), { bin, band, share } = sorting(n, rate, a, b), scale = 2 / (n * n * 0.375);
    for (let f = 0; f < frames; f++) {
      const s = f * hop; let any = 0; for (let i = 0; i < n; i++) { const u = (x[s + i] || 0) * w[i], v = (y[s + i] || 0) * w[i]; re[i] = u; im[i] = v; any += u * u + v * v; } if (any < 1e-11) continue; fft(re, im);   // both channels in one transform: left as the real, right as the imaginary part
      const o = f * BANDS; for (let q = 0; q < bin.length; q++) { const k = bin[q], j = n - k, A = (re[k] + re[j]) / 2, B = (im[k] - im[j]) / 2, C = (im[k] + im[j]) / 2, D = (re[j] - re[k]) / 2, g = share[q] * scale, t = o + band[q]; ll[t] += (A * A + B * B) * g; rr[t] += (C * C + D * D) * g; lr[t] += (A * C + B * D) * g; }
    }
  };
  part(thin(l), thin(r), 512, HOP / DOWN, rate / DOWN, 0, LOWS); part(l, r, 4096, HOP, rate, LOWS, BANDS); return out;
}

/** power in every band, on average over the frames that `use` picks (all) */
export function spread(h, use) { const out = new Float64Array(BANDS); let n = 0; for (let f = 0; f < h.frames; f++) { if (use && !use[f]) continue; n++; for (let b = 0, o = f * BANDS; b < BANDS; b++) out[b] += h.ll[o + b] + h.rr[o + b]; } return n ? out.map(x => x / n) : out; }
/** how loud every frame is, as the ear weighs it (power) */
export function course(h, weight = LOUD) { const out = new Float64Array(h.frames); for (let f = 0; f < h.frames; f++) { let s = 0; for (let b = 0, o = f * BANDS; b < BANDS; b++) s += (h.ll[o + b] + h.rr[o + b]) * weight[b]; out[f] = s; } return out; }
/** loudness of a stretch in dB, with the pauses left out as the standard for loudness does it (LUFS, but from frames of 46 ms) */
export function loudness(c, from = 0, to = c.length) { const l = []; for (let f = from; f < to; f++) if (c[f] > 1e-7) l.push(c[f]); if (!l.length) return -70; const mean = x => x.reduce((a, b) => a + b, 0) / x.length, gate = mean(l) / 10; return -0.691 + db(mean(l.filter(x => x > gate))); }
