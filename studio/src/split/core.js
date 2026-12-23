// Splitting a song, the arithmetic: sound -> spectrum -> (the networks say how much of each band belongs to whom) -> four sounds that add up to the song again.
// Pure; works in Node, too. Everything runs in pieces, so that a long song needs little more memory than its results.
export const RATE = 44100, N = 4096, HOP = 1024, BANDS = 1024;      // what the networks were trained with: the lowest 1024 of 2049 bands, up to 11 kHz
export const FRAMES = 512, STEP = 384, OVER = FRAMES - STEP;        // a piece: 11.9 s; the next one begins 8.9 s later and the two are faded into each other
export const STEMS = ['vocals', 'drums', 'bass', 'other'];
const LEVEL = 10 ** (-21 / 20), HEAD = 1.4, TOP = [700, 1000];      // the level the networks like best (measured); room above the song's peak for a part; the bands that stand for everything above 11 kHz

/** a complex FFT of one size with its tables made once: go(re, im) in place, forward */
export class FFT {
  constructor(n) {
    this.n = n; this.cos = new Float64Array(n / 2); this.sin = new Float64Array(n / 2); this.rev = new Uint32Array(n); const bits = Math.log2(n);
    for (let i = 0; i < n / 2; i++) { this.cos[i] = Math.cos(2 * Math.PI * i / n); this.sin[i] = -Math.sin(2 * Math.PI * i / n); } for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); this.rev[i] = r; }
  }
  go(re, im) {
    const { n, cos, sin, rev } = this; for (let i = 0; i < n; i++) { const j = rev[i]; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let i = 0; i < n; i += 2) { const a = re[i + 1], b = im[i + 1]; re[i + 1] = re[i] - a; im[i + 1] = im[i] - b; re[i] += a; im[i] += b; }
    for (let half = 2; half < n; half *= 2) { const s = n / (2 * half); for (let k = 0; k < half; k++) { const c = cos[k * s], d = sin[k * s]; for (let i = k; i < n; i += 2 * half) { const j = i + half, x = re[j] * c - im[j] * d, y = re[j] * d + im[j] * c; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y; } } }
  }
}
export const hann = n => Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));

/**
 * One song on its way through the networks.
 *   const s = new Splitting(left, right, ['vocals', 'drums', 'bass', 'other'])   what to make; 'backing' = everything but the vocals
 *   s.pieces; s.piece(i) -> the magnitudes a network gets, Float32Array [2, FRAMES, BANDS];  s.take(i, masks) in the order of the pieces, masks: four Float32Arrays of the same shape, in the order of STEMS
 *   s.files() -> {name: ArrayBuffer of a WAV file, 16 bit}; s.scale: how much quieter they are than in the song (all the same, so that no part is cut off at full scale)
 */
export class Splitting {
  constructor(left, right, want = STEMS) {
    const n = this.n = left.length; this.ch = [left, right]; this.want = want; this.count = Math.ceil(n / HOP) + 3; this.pieces = Math.max(Math.ceil((this.count - OVER) / STEP), 1); this.fft = new FFT(N); this.win = hann(N);
    let sum = 0, top = 0; for (const x of this.ch) for (let i = 0; i < n; i++) { const v = x[i]; sum += v * v; const a = v < 0 ? -v : v; if (a > top) top = a; } this.silent = top < 1e-5; this.gain = LEVEL / Math.max(Math.sqrt(sum / (2 * n || 1)), 1e-6); this.scale = Math.min(0.999 / (top * HEAD || 1), 1);
    this.out = want.map(() => { const b = new ArrayBuffer(44 + n * 4); header(b, n); return new Int16Array(b, 44); }); this.tails = want.map(() => [new Float64Array(N), new Float64Array(N)]); this.held = null; this.next = 0; this.over = 0; this.spec = new Map();
  }
  /** the spectrum of frame f, both channels: the left one is the real part of the sound, the right one the imaginary part. Kept until the frame is written */
  frame(f) {
    let s = this.spec.get(f); if (s) return s; const re = new Float64Array(N), im = new Float64Array(N), at = f * HOP - (N - HOP), [l, r] = this.ch, w = this.win; for (let i = Math.max(0, -at), e = Math.min(N, this.n - at); i < e; i++) { re[i] = l[at + i] * w[i]; im[i] = r[at + i] * w[i]; }
    this.fft.go(re, im); s = [Float32Array.from(re), Float32Array.from(im)]; this.spec.set(f, s); return s;
  }
  piece(i) {
    const x = new Float32Array(2 * FRAMES * BANDS), g = this.gain / 2, right = FRAMES * BANDS;
    for (let t = 0, f = i * STEP; t < FRAMES && f < this.count; t++, f++) { const [re, im] = this.frame(f), o = t * BANDS; for (let k = 0; k < BANDS; k++) { const m = k ? N - k : 0, a = re[k], b = im[k], c = re[m], d = im[m]; x[o + k] = g * Math.sqrt((a + c) * (a + c) + (b - d) * (b - d)); x[right + o + k] = g * Math.sqrt((b + d) * (b + d) + (c - a) * (c - a)); } }
    return x;
  }
  take(i, masks) {
    if (i !== this.next) throw new Error('pieces out of order'); this.next++; const first = i * STEP, last = i === this.pieces - 1, end = last ? this.count - first : STEP, R = FRAMES * BANDS;
    if (this.held) for (let s = 0; s < 4; s++) for (const c of [0, R]) for (let t = 0; t < OVER; t++) { const b = (t + 0.5) / OVER, a = 1 - b, m = masks[s], h = this.held[s], o = c + t * BANDS, q = (c ? OVER * BANDS : 0) + t * BANDS; for (let k = 0; k < BANDS; k++) m[o + k] = a * h[q + k] + b * m[o + k]; }
    if (!last) this.held = masks.map(m => { const h = new Float32Array(2 * OVER * BANDS); h.set(m.subarray(STEP * BANDS, R)); h.set(m.subarray(R + STEP * BANDS), OVER * BANDS); return h; });
    for (let t = 0; t < end; t++) this.write(first + t, masks, t * BANDS);
  }
  /** one frame: how the bands are shared out (power 1.5 of what the networks heard), then back to sound */
  write(f, masks, o) {
    const [re, im] = this.frame(f), W = this.want.length, H = N / 2, share = this.share ||= STEMS.map(() => [new Float64Array(H + 1), new Float64Array(H + 1)]);
    for (let c = 0; c < 2; c++) {
      const at = o + c * FRAMES * BANDS; for (let k = 0; k < BANDS; k++) { let sum = 0; for (let s = 0; s < 4; s++) { const m = masks[s][at + k], p = m * Math.sqrt(m) + 1e-9; share[s][c][k] = p; sum += p; } for (let s = 0; s < 4; s++) share[s][c][k] /= sum; }
      for (let s = 0; s < 4; s++) { const q = share[s][c]; let a = 0; for (let k = TOP[0]; k < TOP[1]; k++) a += q[k]; q.fill(a / (TOP[1] - TOP[0]), BANDS); }
    }
    for (let w = 0; w < W; w++) {
      const name = this.want[w], s = STEMS.indexOf(name), [gl, gr] = share[s < 0 ? 0 : s], x = new Float64Array(N), y = new Float64Array(N);   // the inverse with a forward transform: real and imaginary part change places
      for (let k = 0; k <= H; k++) {
        const m = k ? N - k : 0, a = re[k], b = im[k], c = re[m], d = im[m], p = s < 0 ? 1 - gl[k] : gl[k], q = s < 0 ? 1 - gr[k] : gr[k], lr = (a + c) / 2 * p, li = (b - d) / 2 * p, rr = (b + d) / 2 * q, ri = (c - a) / 2 * q;
        x[k] = li + rr; y[k] = lr - ri; if (k && k < H) { x[m] = rr - li; y[m] = lr + ri; }
      }
      this.fft.go(x, y); this.add(w, f, y, x);
    }
    this.spec.delete(f);
  }
  /** lay a frame over the ones before; the part nobody adds to any more is finished */
  add(w, f, l, r) {
    const [tl, tr] = this.tails[w], win = this.win, g = this.scale * 32767 / (1.5 * N), out = this.out[w], at = f * HOP - (N - HOP); for (let i = 0; i < N; i++) { tl[i] += l[i] * win[i]; tr[i] += r[i] * win[i]; }
    for (let i = Math.max(0, -at), e = Math.min(HOP, this.n - at); i < e; i++) { let a = Math.round(tl[i] * g), b = Math.round(tr[i] * g); if (a > 32767 || a < -32768) { a = a > 0 ? 32767 : -32768; this.over++; } if (b > 32767 || b < -32768) { b = b > 0 ? 32767 : -32768; this.over++; } out[2 * (at + i)] = a; out[2 * (at + i) + 1] = b; }
    for (const t of [tl, tr]) { t.copyWithin(0, HOP); t.fill(0, N - HOP); }
  }
  files() { return Object.fromEntries(this.want.map((s, w) => [s, this.out[w].buffer])); }
}

/** the first 44 bytes of a stereo WAV file with 16 bits and n samples per channel */
function header(buffer, n) {
  const v = new DataView(buffer), word = (o, s) => { for (let i = 0; i < 4; i++) v.setUint8(o + i, s.charCodeAt(i)); }; word(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); word(8, 'WAVE'); word(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, RATE, true); v.setUint32(28, RATE * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); word(36, 'data'); v.setUint32(40, n * 4, true);
}
