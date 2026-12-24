// Between the microphone and the worklet lies a small store of the browser. When the page or the machine stands still it runs over or runs dry, and everything after that lies up to a tenth of a second
// beside its place, while the worklet's count of samples looks right. The track itself, read past that store, has every piece with the time at which it was heard: it says when the worklet's sound can no
// longer be trusted, and is taken in its place from there on. Only Chrome and Edge give it (MediaStreamTrackProcessor); elsewhere straighten() finds at least what the sound card's count itself lost.
import { fft } from '../dsp.js';

const HOLD = 40, STEP = 0.012, NEAR = 4, FADE = 0.005, FAR = 0.9, AHEAD = 0.03, BLOCK = 512, QUIET = 1e-9, TAPS = 12, KEPT = 5, WAITS = 8, LATEST = 4, BACK = 9;   // HOLD: pieces looked ahead: after a hiccup a whole row of them can be late and nothing lost, so the earliest tells; BACK: parts, so that the track is there already; STEP, FAR, AHEAD, KEPT, WAITS: seconds. A hiccup right at the start is found, too, because the first parts wait until the place is known
const energy = x => { let s = 0; for (const v of x) s += v * v; return s; };
/** hiss is what two ways of changing the rate do differently */
const dull = x => { const o = new Float32Array(x.length); for (let i = 0; i < x.length; i++) o[i] = (x[i] + (x[i - 1] || 0) + (x[i - 2] || 0) + (x[i - 3] || 0)) / NEAR; return o; };

export class Tape {
  constructor(rate, give) { Object.assign(this, { rate, give, held: [], pieces: [], queue: [], end: 0, off: 0, place: null, from: null, lost: [], over: false, last: 0, count: 0, tried: -Infinity }); }
  /** at: seconds on the clock of performance.now() */
  hear(at, rate, ch) {
    if (this.over) return; if (this.own && this.own !== rate) return this.fail(); if (!this.own) { this.own = rate; this.t0 = at; this.k = this.rate / rate; } this.count++;
    this.held.push({ ch, n: ch[0].length, late: (at - this.t0) * rate - this.last }); this.last += ch[0].length; while (this.held.length > HOLD) this.take(); this.work();
  }
  take() {
    const { held, pieces, own } = this, p = held[0], more = Math.min(...held.map(h => h.late)) - this.off; held.shift(); let at = this.end;
    if (more < -STEP * own) { this.off += Math.round(more); at += Math.round(more); this.gaps?.pop(); } if (more > STEP * own) { const n = Math.round(more), f = Math.round(FADE * own), was = pieces.at(-1); this.off += n; at += n; if (was) for (const x of was.ch) for (let i = 0; i < Math.min(f, x.length); i++) x[x.length - 1 - i] *= i / f; for (const x of p.ch) for (let i = 0; i < Math.min(f, x.length); i++) x[i] *= i / f; this.gaps = [...this.gaps || [], [at - n, n]]; }
    pieces.push({ at, ch: p.ch, n: p.n }); this.end = at + p.n; const old = (this.need ?? this.end - WAITS * own) - KEPT * own; while (pieces.length > 1 && pieces[0].at + pieces[0].n < old) pieces.shift();
  }
  /** the last piece may still be faded out */
  get known() { return this.done ? this.end : this.pieces.at(-1)?.at ?? 0; }
  /** n samples at the worklet's rate, from sample `a` of the track (a fraction counts) */
  read(a, n) {
    const { pieces, k } = this, lo = Math.floor(a) - TAPS, hi = Math.ceil(a + n / k) + TAPS, width = Math.max(1, ...pieces.map(p => p.ch.length)), flat = Array.from({ length: width }, () => new Float32Array(hi - lo)), whole = Math.abs(k - 1) < 1e-9 && Math.abs(a - Math.round(a)) < 1e-3;
    for (const p of pieces) { const s = Math.max(p.at, lo), e = Math.min(p.at + p.n, hi); if (e > s) flat.forEach((x, c) => x.set((p.ch[c] || p.ch[0]).subarray(s - p.at, e - p.at), s - lo)); } if (whole) return flat.map(x => x.slice(Math.round(a) - lo, Math.round(a) - lo + n));
    const cut = Math.min(k, 1); return flat.map(x => { const o = new Float32Array(n); for (let i = 0; i < n; i++) { const q = a + i / k - lo, j = Math.floor(q), f = q - j; let s = 0; for (let t = 1 - TAPS; t <= TAPS; t++) { const d = f - t, u = Math.PI * d * cut, w = 0.5 + 0.5 * Math.cos(Math.PI * d / (TAPS + 1)); s += (x[j + t] || 0) * (Math.abs(d) < 1e-9 ? cut : Math.sin(u) / u * cut) * w; } o[i] = s; } return o; });
  }
  /** wall: performance.now() at sample 0 of the worklet, as in ear-worklet.js */
  part(p) { if (this.over) return this.give(p); this.queue.push(p); this.work(); if (this.queue.length && !this.watch && !this.over) this.guard(this.count, 6); }
  /** gives up on a track that is silent for 1.5 s. Counted in short steps: after a long hiccup a single timer would be due before the pieces that wait are read */
  guard(count, left) { this.watch = setTimeout(() => { this.watch = null; if (!this.queue.length) return; if (this.count !== count) return this.guard(this.count, 6); if (left > 1) this.guard(count, left - 1); else this.fail(); }, 250); }
  covers(frame) { return this.place === null ? false : (frame - this.place) / this.k + TAPS < this.known; }
  work() {
    while (this.queue.length) {
      const p = this.queue[0], n = p.mic[0].length;
      if (this.place === null) { while (this.place === null && this.lock()); if (this.place !== null) continue; if (this.queue.length * n < WAITS * this.rate) return; this.queue.shift(); this.give(p); continue; }
      if (!this.covers(p.frame + n)) return; this.queue.shift();
      if (this.from === null) { const at = this.odd(p); if (at === null) { this.need = (p.frame + n - this.place) / this.k; this.give(p); continue; } if (at) this.give({ ...p, mic: p.mic.map(x => x.slice(0, at)) }); this.from = p.frame + at; }
      this.fill(p.frame + n);
    }
  }
  fill(to) { const n = to - this.from; if (n <= 0) return; const a = (this.from - this.place) / this.k; this.give({ frame: this.from, wall: Infinity, mic: this.read(a, n) }); this.need = a + n / this.k; this.from = to; }
  odd(p) {
    const a = dull(p.mic[0]), b = dull(this.read((p.frame - this.place) / this.k, a.length)[0]);
    for (let i = 0; i < a.length; i += BLOCK) { let own = 0, other = 0, off = 0; const e = Math.min(i + BLOCK, a.length); for (let j = Math.max(i, NEAR); j < e; j++) { own += a[j] ** 2; other += b[j] ** 2; off += (a[j] - b[j]) ** 2; } if (off > 0.12 * (own + other) + QUIET * (e - i)) return i; } return null;
  }
  /** where the worklet's sound lies in the track. A steady tone fits in many places: then the one nearest to the usual way is as good as any. Believed when two stretches that share nothing say the same, for the scrap of a sound at a hiccup fits a little beside its place. The earliest stretch counts: found after a hiccup, the place would be the one from there on, and the whole take beside the marks */
  lock() {
    const i = this.queue.findIndex(x => x.frame > this.tried), p = this.queue[i], q = this.queue[i + 1]; if (i < 0 || i > this.queue.length - BACK || !this.own) return false; this.wall = Math.min(...this.queue.map(x => x.wall)); const m = new Float32Array(p.mic[0].length + q.mic[0].length); m.set(p.mic[0]); m.set(q.mic[0], p.mic[0].length); 
    const { rate, own, k } = this, begin = p.frame / rate + this.wall / 1000 - this.t0, last = Math.min(...this.queue.slice(-2).map(x => x.frame));
    if (this.known < (begin + AHEAD + m.length / rate) * own + TAPS && last - p.frame < LATEST * rate) return false; this.tried = p.frame; if (q.frame !== p.frame + p.mic[0].length || energy(m) < QUIET * 10 * m.length) return true;
    const first = Math.max(Math.floor((begin - FAR) * own), this.pieces[0]?.at ?? 0), n = Math.floor((this.known - first) * k) - 2 * TAPS; if (n < m.length + 64) return true;
    const t = this.read(first, n)[0], thin = x => Float64Array.from({ length: x.length >> 2 }, (_, i) => (x[4 * i] + x[4 * i + 1] + x[4 * i + 2] + x[4 * i + 3]) / 4), a = thin(m), b = thin(t); let size = 1; while (size < a.length + b.length) size *= 2;
    const ar = new Float64Array(size), ai = new Float64Array(size), br = new Float64Array(size), bi = new Float64Array(size); ar.set(a); br.set(b); fft(ar, ai); fft(br, bi); for (let i = 0; i < size; i++) { const x = br[i] * ar[i] + bi[i] * ai[i], y = bi[i] * ar[i] - br[i] * ai[i]; ar[i] = x; ai[i] = -y; } fft(ar, ai);
    const ea = energy(a), fits = []; let eb = energy(b.subarray(0, a.length)), best = 0; const usual = (begin * own - first) * k - 0.02 * rate; const till = Math.min(b.length - a.length, ((begin + AHEAD) * own - first) * k / 4); for (let i = 0; i <= till; i++) { const r = ar[i] / size / Math.sqrt(ea * eb + 1e-20); fits.push(r); if (r > best) best = r; eb += (b[i + a.length] ?? 0) ** 2 - b[i] ** 2; } if (best < 0.85) return true;
    let at = -1; for (let i = 0; i < fits.length; i++) if (fits[i] > best - 0.01 && (at < 0 || Math.abs(4 * i - usual) < Math.abs(4 * at - usual))) at = i; const fine = i => { if (i < 0 || i + m.length > t.length) return -Infinity; let s = 0, e = 0; for (let j = 0; j < m.length; j++) { s += m[j] * t[i + j]; e += t[i + j] ** 2; } return s / Math.sqrt(energyOf(m) * e + 1e-20); }, energyOf = x => this.power ??= energy(x); this.power = undefined;
    let top = 4 * at, v = -Infinity; for (let i = 4 * at - 6; i <= 4 * at + 6; i++) { const f = fine(i); if (f > v) { v = f; top = i; } } if (v < 0.9) return true; const l = fine(top - 1), r = fine(top + 1), bend = l - 2 * v + r, part = Math.abs(k - 1) < 1e-9 || !(bend < 0) ? 0 : (l - r) / (2 * bend);
    const s = first + (top + part) / k, place = p.frame - s * k, twice = (this.guesses ||= []).some(g => p.frame - g.frame >= m.length && Math.abs(g.place - place) < 2); this.guesses.push({ frame: p.frame, place }); if (!twice) return true; this.place = place; this.guesses = null; this.way = begin - s / own; return true;
  }
  /** what the microphone gave after the last whole piece still counts */
  stop() { this.done = true; while (this.held.length) this.take(); this.work(); if (this.from !== null) { this.fill(Math.floor(this.place + this.end * this.k)); this.queue = []; } this.leave(); }
  fail() { this.failed = true; this.leave(); }
  get sure() { return this.place !== null && !this.failed; }
  leave() { this.over = true; clearTimeout(this.watch); for (const p of this.queue.splice(0)) this.give(this.from === null || p.frame >= this.from ? p : { ...p, frame: this.from, mic: p.mic.map(x => x.slice(this.from - p.frame)) }); if (this.place !== null) this.lost = (this.gaps || []).map(([at, n]) => ({ frame: Math.round(at * this.k + this.place), n: Math.round(n * this.k) })); this.pieces = this.held = []; }
}

/** the track of a stream beside its worklet: what `part` is given comes out of `give`, in the right place. null where the browser cannot */
export function taped(track, rate, give) {
  if (!globalThis.MediaStreamTrackProcessor || !track) return null; let reader; try { reader = new MediaStreamTrackProcessor({ track, maxBufferSize: 1000 }).readable.getReader(); } catch { return null; }
  const tape = new Tape(rate, give), clock = Date.now() - performance.now(); let shift = null;
  (async () => { for (;;) { const { value: v, done } = await reader.read(); if (done || tape.over) { v?.close(); return; } const ch = Array.from({ length: v.numberOfChannels }, (_, c) => { const x = new Float32Array(v.numberOfFrames); v.copyTo(x, { planeIndex: c, format: 'f32-planar' }); return x; }), at = v.timestamp / 1e6, now = performance.now() / 1000; shift ??= Math.abs(now - at) < 2 ? 0 : now - at; const r = v.sampleRate; v.close(); tape.hear(at + shift, r, ch); } })().catch(() => tape.fail());
  return { tape, part: p => tape.part({ ...p, wall: p.wall - clock }), stop: () => { tape.stop(); reader.cancel().catch(() => {}); } };
}

const LATE = 20, LOOK = 6, STILL = 90;   // ms; parts; ms
/** The sound card's own count falls behind the computer's clock when it loses blocks: from there on every part belongs later. Returns what was lost. A message can only come late, so the earliest of a few tells */
export function straighten(parts, rate) {
  const lost = [], seen = parts.map(p => p.wall); let shift = 0, usual = Infinity;
  for (let i = 0; i < parts.length; i++) { const soon = Math.min(...seen.slice(i, i + LOOK)), more = soon - usual; if (more > LATE && Number.isFinite(more)) { const n = Math.round(more / 1000 * rate); lost.push({ frame: parts[i].frame + shift, n }); shift += n; usual = soon; } usual = Math.min(usual, soon) + 0.002; if (shift) parts[i].frame += shift; }
  return lost;
}
/** Where the sound stood still. What the browser's store lost or doubled meanwhile cannot be found out without the track, so nothing is moved: the person is told. Large steps are usual on some devices, hence the comparison */
export function stood(parts) { const l = parts.map(p => p.still || 0).sort((a, b) => a - b), usual = l[l.length >> 1] || 0; return parts.filter(p => p.still > Math.max(STILL, 3 * usual)).map(p => p.frame); }
