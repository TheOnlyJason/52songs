// Small sound tools without the engine: spectrum, levels, WAV files. Pure; works in Node, too.
/** in place; the length must be a power of two */
export function fft(re, im) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let size = 2; size <= n; size <<= 1) { const half = size >> 1, a = -2 * Math.PI / size, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += size) { let r = 1, m = 0; for (let k = i; k < i + half; k++) { const x = re[k + half] * r - im[k + half] * m, y = re[k + half] * m + im[k + half] * r; re[k + half] = re[k] - x; im[k + half] = im[k] - y; re[k] += x; im[k] += y; const t = r * wr - m * wi; m = r * wi + m * wr; r = t; } } }
}
/** mean power per bin (n/2 + 1 of them, bin k = k * rate / n Hz) of a stretch of sound, Hann windows half over each other; a full-scale sine sums to 0.5 */
export function spectrum(x, { n = 4096, from = 0, to = x.length } = {}) {
  const w = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)), out = new Float64Array(n / 2 + 1), re = new Float64Array(n), im = new Float64Array(n); let count = 0;
  for (let s = from; s + n <= Math.max(to, from + n); s += n / 2) { for (let i = 0; i < n; i++) { re[i] = (x[s + i] || 0) * w[i]; im[i] = 0; } fft(re, im); for (let k = 0; k <= n / 2; k++) out[k] += re[k] * re[k] + im[k] * im[k]; count++; }
  const scale = (n * n * 0.375) / 1; for (let k = 0; k <= n / 2; k++) out[k] = out[k] / Math.max(count, 1) / scale * (k && k < n / 2 ? 2 : 1); return out;
}
export const db = power => 10 * Math.log10(Math.max(power, 1e-14));
/** mean power of a stretch */
export function power(x, from = 0, to = x.length) { let s = 0; for (let i = from; i < to; i++) s += x[i] * x[i]; return s / Math.max(to - from, 1); }
export function peak(x, from = 0, to = x.length) { let m = 0; for (let i = from; i < to; i++) { const v = Math.abs(x[i]); if (v > m) m = v; } return m; }
/** channels: [Float32Array, ...]; bits 16 or 24. Returns the bytes of a WAV file */
export function wav(channels, rate, bits = 24) {
  const c = channels.length, n = channels[0].length, b = bits / 8, size = n * c * b, out = new Uint8Array(44 + size), v = new DataView(out.buffer), word = (o, s) => { for (let i = 0; i < s.length; i++) out[o + i] = s.charCodeAt(i); };
  word(0, 'RIFF'); v.setUint32(4, 36 + size, true); word(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, c, true); v.setUint32(24, rate, true); v.setUint32(28, rate * c * b, true); v.setUint16(32, c * b, true); v.setUint16(34, bits, true); word(36, 'data'); v.setUint32(40, size, true);
  const top = 2 ** (bits - 1) - 1; let o = 44; for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) { const s = Math.round(Math.max(-1, Math.min(1, channels[k][i])) * top); if (bits === 16) v.setInt16(o, s, true); else { out[o] = s & 255; out[o + 1] = (s >> 8) & 255; out[o + 2] = (s >> 16) & 255; } o += b; }
  return out;
}
