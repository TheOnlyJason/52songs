// Sound -> FLAC, without loss: a third to two thirds of the size of a WAV, and every browser reads it. Pure; runs in flac-worker.js.
// Fixed predictors (order 0 to 4), Rice coding in partitions, middle and side for stereo.

const BLOCK = 4096, RATES = { 8000: 4, 16000: 5, 22050: 6, 24000: 7, 32000: 8, 44100: 9, 48000: 10, 88200: 1, 96000: 11, 176400: 2, 192000: 3 };
const T8 = new Uint8Array(256), T16 = new Uint16Array(256); for (let i = 0; i < 256; i++) { let a = i, b = i << 8; for (let k = 0; k < 8; k++) { a = a & 128 ? (a << 1) ^ 7 : a << 1; b = b & 0x8000 ? (b << 1) ^ 0x8005 : b << 1; } T8[i] = a; T16[i] = b; }

class Bits {
  constructor(size) { this.b = new Uint8Array(size); this.n = 0; this.acc = 0; this.k = 0; }   // acc: the bits (fewer than 8) that do not fill a byte yet
  room(bytes) { if (this.n + bytes < this.b.length) return; const c = new Uint8Array(Math.max(this.b.length * 2, this.n + bytes + 1024)); c.set(this.b); this.b = c; }
  put(v, bits) { while (bits > 16) { bits -= 16; this.put(Math.floor(v / 2 ** bits) & 0xffff, 16); } this.acc = (this.acc << bits) | (v & (2 ** bits - 1)); this.k += bits; while (this.k >= 8) { this.k -= 8; this.b[this.n++] = this.acc >>> this.k; } this.acc &= (1 << this.k) - 1; }
  zeros(count) { while (count > 16) { this.put(0, 16); count -= 16; } if (count) this.put(0, count); }
  align() { if (this.k) this.put(0, 8 - this.k); }
}
/** what a predictor of this order leaves over */
function rest(x, n, order, out) {
  if (order === 0) for (let i = 0; i < n; i++) out[i] = x[i]; else if (order === 1) for (let i = 1; i < n; i++) out[i] = x[i] - x[i - 1]; else if (order === 2) for (let i = 2; i < n; i++) out[i] = x[i] - 2 * x[i - 1] + x[i - 2];
  else if (order === 3) for (let i = 3; i < n; i++) out[i] = x[i] - 3 * x[i - 1] + 3 * x[i - 2] - x[i - 3]; else for (let i = 4; i < n; i++) out[i] = x[i] - 4 * x[i - 1] + 6 * x[i - 2] - 4 * x[i - 3] + x[i - 4];
}
/** the predictor that leaves the least: [order, sum of what is left] */
function choose(x, n) {
  const s = [0, 0, 0, 0, 0]; let a = 0, b = 0, c = 0, d = 0;
  for (let i = 0; i < n; i++) { const v = x[i], e1 = v - a, e2 = e1 - b, e3 = e2 - c, e4 = e3 - d; if (i > 3) { s[0] += Math.abs(v); s[1] += Math.abs(e1); s[2] += Math.abs(e2); s[3] += Math.abs(e3); s[4] += Math.abs(e4); } a = v; b = e1; c = e2; d = e3; }
  const top = n < 5 ? 0 : s.indexOf(Math.min(...s)); return [top, s[top]];
}
const left = new Int32Array(BLOCK);
function subframe(w, x, n, bits) {
  let flat = true; for (let i = 1; i < n && flat; i++) flat = x[i] === x[0]; if (flat) { w.put(0, 8); w.put(x[0] < 0 ? x[0] + 2 ** bits : x[0], bits); return; }
  const [order] = choose(x, n), signed = v => v < 0 ? v + 2 ** bits : v; rest(x, n, order, left);
  // partitions: the finest division that pays for its own headers
  let deep = 0; while (deep < 5 && n % (2 << deep) === 0 && (n >> (deep + 1)) > order + 16) deep++; const fine = 1 << deep, len = n / fine, sums = new Float64Array(fine); let worst = 0;
  for (let p = 0; p < fine; p++) { let s = 0; for (let i = p ? p * len : order; i < (p + 1) * len; i++) { const v = left[i]; s += v < 0 ? -2 * v - 1 : 2 * v; } sums[p] = s; }
  const cost = (s, m) => { let k = 0; while (k < 30 && m * 2 ** (k + 1) < s) k++; let best = Infinity, at = 0; for (const j of [k, k + 1]) { const c = m * (j + 1) + s / 2 ** j; if (c < best) { best = c; at = j; } } return [Math.min(at, 30), best]; };
  let best = Infinity, ks = null, po = 0; for (let d = deep, s = sums; ; d--) { const m = n >> d, now = Array.from(s, (v, p) => cost(v, p ? m : m - order)), c = now.reduce((a, b) => a + b[1] + 5, 0); if (c < best) { best = c; ks = now.map(v => v[0]); po = d; } if (!d) break; const h = new Float64Array(s.length / 2); for (let i = 0; i < h.length; i++) h[i] = s[2 * i] + s[2 * i + 1]; s = h; }
  if (best + order * bits > n * bits) { w.put(2, 8); for (let i = 0; i < n; i++) w.put(signed(x[i]), bits); return; }   // noise at full level: as it is
  w.put((8 + order) << 1, 8); for (let i = 0; i < order; i++) w.put(signed(x[i]), bits); w.put(1, 2); w.put(po, 4); const m = n >> po;
  for (let p = 0; p < ks.length; p++) { const k = ks[p], mask = 2 ** k; w.put(k, 5); for (let i = p ? p * m : order; i < (p + 1) * m; i++) { const v = left[i], u = v < 0 ? -2 * v - 1 : 2 * v, q = Math.floor(u / mask); w.zeros(q); w.put(1, 1); if (k) w.put(u % mask, k); } }
}
/** channels: [Float32Array, ...] (one or two), bits 16 or 24. Returns the bytes of a FLAC file */
export function flac(channels, rate, bits = 24, onProgress = () => {}) {
  const c = channels.length, n = channels[0].length, w = new Bits(Math.max(n * c * bits / 16, 4096)), top = 2 ** (bits - 1) - 1, whole = [0, 1].map(() => new Int32Array(BLOCK)), mid = new Int32Array(BLOCK), side = new Int32Array(BLOCK);
  for (const ch of 'fLaC') w.put(ch.charCodeAt(0), 8); w.put(0x80, 8); w.put(34, 24); w.put(BLOCK, 16); w.put(BLOCK, 16); w.put(0, 24); w.put(0, 24); w.put(rate, 20); w.put(c - 1, 3); w.put(bits - 1, 5); w.put(Math.floor(n / 2 ** 32), 4); w.put(Math.floor(n / 65536) % 65536, 16); w.put(n % 65536, 16); w.zeros(128);
  const speed = RATES[rate] || (rate < 65536 ? 13 : 0);   // WebKit's decoder refuses a file whose blocks do not say the rate themselves (13: written out in Hz)
  for (let f = 0; f * BLOCK < n; f++) {
    const at = f * BLOCK, m = Math.min(BLOCK, n - at); w.room(m * c * 5 + 64); const from = w.n;
    for (let k = 0; k < c; k++) { const x = channels[k], o = whole[k]; for (let i = 0; i < m; i++) { const v = x[at + i]; o[i] = Math.round((v > 1 ? 1 : v < -1 ? -1 : v || 0) * top); } }
    let how = c - 1; if (c === 2) { const [l, r] = whole; for (let i = 0; i < m; i++) { side[i] = l[i] - r[i]; mid[i] = (l[i] + r[i]) >> 1; } const [a, b, x, y] = [l, r, mid, side].map(v => choose(v, m)[1]), all = [a + b, a + y, y + b, x + y]; how = [1, 8, 9, 10][all.indexOf(Math.min(...all))]; }
    w.put(0xfff8, 16); w.put(m === BLOCK ? 12 : 7, 4); w.put(speed, 4); w.put(how, 4); w.put(bits === 16 ? 4 : 6, 3); w.put(0, 1);
    if (f < 128) w.put(f, 8); else if (f < 2048) { w.put(0xc0 | f >> 6, 8); w.put(0x80 | f & 63, 8); } else if (f < 65536) { w.put(0xe0 | f >> 12, 8); w.put(0x80 | f >> 6 & 63, 8); w.put(0x80 | f & 63, 8); } else { w.put(0xf0 | f >> 18, 8); w.put(0x80 | f >> 12 & 63, 8); w.put(0x80 | f >> 6 & 63, 8); w.put(0x80 | f & 63, 8); }
    if (m !== BLOCK) w.put(m - 1, 16); if (speed === 13) w.put(rate, 16); let h = 0; for (let i = from; i < w.n; i++) h = T8[h ^ w.b[i]]; w.put(h, 8);
    if (how < 8) for (let k = 0; k < c; k++) subframe(w, whole[k], m, bits); else { subframe(w, how === 8 ? whole[0] : how === 9 ? side : mid, m, how === 9 ? bits + 1 : bits); subframe(w, how === 9 ? whole[1] : side, m, how === 9 ? bits : bits + 1); }
    w.align(); let q = 0; for (let i = from; i < w.n; i++) q = (q << 8 & 0xffff) ^ T16[q >> 8 ^ w.b[i]]; w.put(q, 16); if (f % 64 === 0) onProgress(at / n);
  }
  return w.b.slice(0, w.n);
}
