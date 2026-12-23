const biquad = (x, [b0, b1, b2, a0, a1, a2]) => {
  const out = new Float32Array(x.length), B0 = b0 / a0, B1 = b1 / a0, B2 = b2 / a0, A1 = a1 / a0, A2 = a2 / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = B0 * v + B1 * x1 + B2 * x2 - A1 * y1 - A2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = Math.abs(y) < 1e-20 ? 0 : y; out[i] = y; } return out;
};
export { biquad as filtered };

// ITU-R BS.1770 gives its two filters for 48 kHz only; these are the analogue ones behind them, fitted to the rate at hand.
function weighting(rate) {
  const K = Math.tan(Math.PI * 1681.974450955533 / rate), Q = 0.7071752369554196, V = 10 ** (3.999843853973347 / 20), B = V ** 0.4996667741545416, k = Math.tan(Math.PI * 38.13547087602444 / rate), q = 0.5003270373238773;
  return [[V + B * K / Q + K * K, 2 * (K * K - V), V - B * K / Q + K * K, 1 + K / Q + K * K, 2 * (K * K - 1), 1 - K / Q + K * K], [1, -2, 1, 1 + k / q + k * k, 2 * (k * k - 1), 1 - k / q + k * k].map((v, i) => i < 3 ? v * (1 + k / q + k * k) : v)];
}
const TENTH = 0.1, lufs = p => -0.691 + 10 * Math.log10(Math.max(p, 1e-10));
export function blocks(sound, rate) {
  const n = Math.round(rate * TENTH), steps = Math.floor(sound[0].length / n), tenth = new Float64Array(steps); for (const c of sound) { const y = weighting(rate).reduce(biquad, c); for (let s = 0; s < steps; s++) { let e = 0; for (let i = s * n; i < (s + 1) * n; i++) e += y[i] * y[i]; tenth[s] += e / n; } }
  return Float64Array.from({ length: Math.max(steps - 3, 0) }, (_, i) => (tenth[i] + tenth[i + 1] + tenth[i + 2] + tenth[i + 3]) / 4);
}
/** weights: how many seconds of the song a block stands for, when only pieces of it were heard */
export function integrated(power, weights) {
  const mean = over => { let s = 0, w = 0; power.forEach((p, i) => { if (p > over) { const g = weights ? weights[i] : 1; s += p * g; w += g; } }); return w ? s / w : 0; }, loud = 10 ** ((-70 + 0.691) / 10), gate = mean(loud) / 10; return lufs(mean(Math.max(gate, loud)));
}
export const loudnessOf = (sound, rate) => integrated(blocks(sound, rate));

const PHASES = 4, HALF = 12, sinc = Array.from({ length: PHASES - 1 }, (_, p) => Float64Array.from({ length: 2 * HALF }, (_, i) => { const x = i - HALF + 1 - (p + 1) / PHASES; return Math.sin(Math.PI * x) / (Math.PI * x) * Math.cos(Math.PI * x / (2 * HALF)) ** 2; }));
export function truePeak(sound) {
  let top = 0; for (const c of sound) for (let i = 0; i < c.length; i++) if (Math.abs(c[i]) > top) top = Math.abs(c[i]); const near = top * 0.7;   // between two samples the sound can only rise far above them where they are loud already
  for (const c of sound) for (let i = HALF; i < c.length - HALF; i++) { if (Math.abs(c[i]) < near && Math.abs(c[i + 1]) < near) continue; for (const h of sinc) { let y = 0; for (let k = 0; k < 2 * HALF; k++) y += c[i + k - HALF + 1] * h[k]; if (Math.abs(y) > top) top = Math.abs(y); } }
  return 20 * Math.log10(Math.max(top, 1e-6));
}
