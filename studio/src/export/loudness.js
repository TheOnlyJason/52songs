const dB = p => 10 * Math.log10(Math.max(p, 1e-14));

/** coefficients of BS.1770's two filters for any sample rate; its tables are for 48 kHz only */
function weighting(rate) {
  const K = Math.tan(Math.PI * 1681.974450955533 / rate), Q = 0.7071752369554196, V = 10 ** (3.999843853973347 / 20), W = V ** 0.4996667741545416, a = 1 + K / Q + K * K, k = Math.tan(Math.PI * 38.13547087602444 / rate), q = 0.5003270373238773, b = 1 + k / q + k * k;
  return [[(V + W * K / Q + K * K) / a, 2 * (K * K - V) / a, (V - W * K / Q + K * K) / a, 2 * (K * K - 1) / a, (1 - K / Q + K * K) / a], [1, -2, 1, 2 * (k * k - 1) / b, (1 - k / q + k * k) / b]];
}
/** loudness as streaming services measure it (LUFS, BS.1770-4) and the highest sample in dB */
export function measure(channels, rate) {
  const step = Math.round(rate / 10), n = Math.floor(channels[0].length / step), tenth = new Float64Array(n), [[b0, b1, b2, a1, a2], [, , , c1, c2]] = weighting(rate); let peak = 0;
  for (const x of channels) {
    let p1 = 0, p2 = 0, q1 = 0, q2 = 0, r1 = 0, r2 = 0; for (let i = 0; i < x.length; i++) {
      const v = x[i], w = b0 * v + b1 * p1 + b2 * p2 - a1 * q1 - a2 * q2, z = w - 2 * q1 + q2 - c1 * r1 - c2 * r2, h = v < 0 ? -v : v; p2 = p1; p1 = v; q2 = q1; q1 = w; r2 = r1; r1 = z; if (h > peak) peak = h; const k = Math.floor(i / step); if (k < n) tenth[k] += z * z / step;
    }
  }
  const blocks = []; for (let k = 0; k + 4 <= n; k++) blocks.push((tenth[k] + tenth[k + 1] + tenth[k + 2] + tenth[k + 3]) / 4);
  const mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0, loud = blocks.filter(p => dB(p) - 0.691 > -70), gate = mean(loud) / 10, rest = loud.filter(p => p > gate); return { lufs: rest.length ? dB(mean(rest)) - 0.691 : -Infinity, peak: 20 * Math.log10(Math.max(peak, 1e-7)) };
}

/** A file holds nothing above 0 dB and would cut it off: a sound that goes over is turned down as a whole. One that fits is left as it is, bit for bit */
export function fit(channels) { let top = 0; for (const x of channels) for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > top) top = v; } if (top > 1) for (const x of channels) for (let i = 0; i < x.length; i++) x[i] *= 0.98 / top; return top; }
