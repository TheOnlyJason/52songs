// const h = new Hearing(rate, {down(t, pitch, level), up(t, pitch)}); h.push(samples, t): t is the time of the first sample. Pure.
import { fft } from '../dsp.js';
const NOISY = 105;   // six strings have at most about 60 strong partials, a clap in a room more than 150
const HOP = 0.01, LOW = 72, HIGH = 1150, midi = f => 69 + 12 * Math.log2(f / 440), freq = n => 440 * 2 ** ((n - 69) / 12), dB = p => 10 * Math.log10(p + 1e-12), median = l => [...l].sort((a, b) => a - b)[l.length >> 1];
export class Hearing {
  constructor(rate, on) {
    this.on = on; this.step = Math.max(1, Math.round(rate / 24000)); this.rate = rate / this.step; this.hop = Math.round(this.rate * HOP); this.size = 4096; this.buf = new Float32Array(this.size * 4); this.n = 0; this.fill = 0; this.acc = 0; this.k = 0; this.lp = [0, 0]; this.hp = [0, 0];
    this.top = Math.ceil(this.rate / LOW); this.least = Math.floor(this.rate / HIGH); this.win = Math.round(this.rate * 0.028); this.floor = -70; this.gate = 12; this.track = []; this.levels = []; this.highs = []; this.sounding = new Map(); this.begun = null; this.t = 0; this.level = -90;
  }
  push(x, t) {
    const a = 1 - Math.exp(-2 * Math.PI * 9000 / (this.rate * this.step)), h = 1 - 2 * Math.PI * 55 / this.rate;
    for (let i = 0; i < x.length; i++) {
      this.lp[0] += a * (x[i] - this.lp[0]); this.lp[1] += a * (this.lp[0] - this.lp[1]); if (++this.k < this.step) continue; this.k = 0; const y = this.lp[1], z = this.hp[1] = h * (this.hp[1] + y - this.hp[0]); this.hp[0] = y;
      if (this.n === this.buf.length) { this.buf.copyWithin(0, this.size); this.n -= this.size; } this.buf[this.n++] = z; if (this.n >= this.size && ++this.fill >= this.hop) { this.fill = 0; this.frame(t + i / (this.rate * this.step)); } else if (this.n < this.size) this.fill = 0;
    }
  }
  /** McLeod's normalised difference: 1 where the sound repeats itself exactly. The first peak near the best one is the pitch, later ones are octaves below it */
  pitch() {
    const { buf, win, top, least } = this, end = this.n - win - top, d = this.d ||= new Float32Array(top + 1); let m0 = 0; for (let i = 0; i < win; i++) m0 += buf[end + top + i] ** 2; let best = 0; for (let l = least - 1; l <= top; l++) { let r = 0, m = 0; const o = end + top, p = o - l; for (let i = 0; i < win; i++) { r += buf[o + i] * buf[p + i]; m += buf[p + i] ** 2; } d[l] = 2 * r / (m0 + m + 1e-9); }
    const peaks = []; for (let l = least; l < top; l++) if (d[l] > 0.3 && d[l] >= d[l - 1] && d[l] > d[l + 1]) { peaks.push(l); best = Math.max(best, d[l]); } const l = peaks.find(p => d[p] > 0.9 * best); if (!l) return null; const a = d[l - 1], b = d[l], c = d[l + 1], x = l + (a - c) / (2 * (a - 2 * b + c) || 1), f = this.rate / x; return this.real(f) ? { n: midi(f), sure: b } : null;
  }
  /** two strings together repeat like one much lower note of which only the third and fourth overtone sound. A small microphone may lose the first of a real note, but not the first two */
  real(f) { const len = Math.round(this.rate * 0.04), o = this.n - len, m = [1, 2, 3, 4, 5].map(k => { const w = 2 * Math.cos(2 * Math.PI * f * k / this.rate); let a = 0, b = 0; for (let i = 0; i < len; i++) { const c = this.buf[o + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / len)) + w * a - b; b = a; a = c; } return a * a + b * b - w * a * b; }); return Math.max(m[0], m[1]) > 0.006 * Math.max(...m); }
  frame(t) {
    const { buf, hop } = this; let e = 0, hi = 0; for (let i = this.n - hop; i < this.n; i++) { e += buf[i] ** 2; hi += (buf[i] - buf[i - 1]) ** 2; } const l = this.level = dB(e / hop), h = dB(hi / hop); this.t = t; this.levels.push(l); this.highs.push(h); if (this.levels.length > 30) { this.levels.shift(); this.highs.shift(); }
    const quiet = Math.min(...this.levels.slice(-20)); this.floor += quiet < this.floor ? 0.2 * (quiet - this.floor) : this.sounding.size ? 0 : 0.004 * (Math.min(quiet, -30) - this.floor); const gate = Math.max(this.floor + this.gate, -58), loud = l > gate;
    const L = this.levels.length, before = Math.min(...this.levels.slice(Math.max(0, L - 6), L - 1)), hbefore = Math.min(...this.highs.slice(Math.max(0, L - 5), L - 1)), rise = l - before, hrise = h - hbefore, rested = t - (this.struck ?? -9) > 0.075;
    if (loud && rested && L > 6 && (rise > 9 || (hrise > 8 && rise > 0.8))) { this.struck = t; this.begun = { t: t - HOP * (rise > 9 && before < gate ? 0.8 : 0.7), peak: l, hard: rise > 14 || hrise > 10, seen: [] }; }
    if (this.begun) this.begun.peak = Math.max(this.begun.peak, l);
    const p = loud ? this.pitch() : null, clear = p && p.sure > 0.82; this.track.push(clear ? p.n : null); if (this.track.length > 12) this.track.shift(); const age = this.begun ? t - this.begun.t : 9;
    if (!loud) { this.low = (this.low || 0) + 1; if (this.low >= 4) this.end(t - 0.03); if (this.low > 6) this.begun = null; return; } this.low = 0;
    if (this.begun && !this.begun.done) {
      if (clear && age > (this.begun.hard ? 0.035 : 0.055)) this.begun.seen.push(p.n); const s = this.begun.seen, last = s.slice(-3); if (last.length === 3 && Math.max(...last) - Math.min(...last) < (this.begun.hard ? 0.6 : 0.3) && (p.sure > 0.93 || !this.begun.hard)) { this.begun.done = true; const n = Math.round(this.begun.hard ? median(last) : last[2]); this.end(this.begun.t); this.start(this.begun.t, n, this.begun.peak); this.mid = median(last); }
      else if (age > (this.begun.hard ? 0.17 : 0.3)) { this.begun.done = true; this.chord(); }
      return;
    }
    if (!this.sounding.size) { const s = this.track.slice(-5); if (s.length === 5 && s.every(x => x !== null) && Math.max(...s) - Math.min(...s) < 0.8) { this.start(t - 0.06, Math.round(median(s)), l); this.mid = median(s); } return; }
    if (this.sounding.size === 1) this.glide(t, l);
  }
  /** legato: another pitch without a new attack. Vibrato goes back and forth around one pitch and slides pass through: only what stays is a note */
  glide(t, l) {
    const s = this.track.slice(-6); if (s.length < 6 || s.some(x => x === null)) { if (this.track.slice(-7).every(x => x === null)) this.end(t - 0.06); return; } const m = median(s), wide = Math.max(...s) - Math.min(...s), n = Math.round(m), cur = [...this.sounding.keys()][0]; if (n === cur) { this.mid += 0.05 * (m - this.mid); return; }
    if (wide < 0.5 && Math.abs(m - this.mid) > 0.7 && !(Math.abs(Math.abs(m - this.mid) - 12) < 0.4 && this.begun?.hard)) { this.end(t - 0.095); this.start(t - 0.095, n, l); this.mid = m; }
  }
  peaks(from, to) {
    const N = 8192, re = new Float32Array(N), im = new Float32Array(N), len = Math.min(to - from, N); for (let i = 0; i < len; i++) re[i] = (this.buf[from + i] || 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / len)); fft(re, im); const bin = this.rate / N, S = new Float32Array(N / 2), out = []; for (let k = 1; k < N / 2 && k * bin < 3300; k++) S[k] = Math.hypot(re[k], im[k]) / len * 4;
    for (let k = 3; k * bin < 3200; k++) if (S[k] > S[k - 1] && S[k] >= S[k + 1]) { const [a, b, c] = [S[k - 1], S[k], S[k + 1]].map(x => Math.log(x + 1e-9)); out.push({ f: (k + (a - c) / (2 * (a - 2 * b + c) || 1)) * bin, a: S[k] }); } return out;
  }
  /** the notes of a strummed chord. What was ringing before the strings were hit is taken away; then from the lowest string up: a note that could be an overtone of one below it is left out, which costs a doubled octave and never a name */
  chord() {
    const to = this.n, from = to - Math.round(this.rate * (this.t - this.begun.t - 0.012)), gap = Math.round(this.rate * 0.02), old = this.peaks(Math.max(0, 2 * from - to - gap), from - gap), now = this.peaks(from, to), loudest = Math.max(...now.map(p => p.a)), P = now.map(p => ({ f: p.f, a: p.a, fresh: p.a - 0.9 * Math.max(0, ...old.filter(o => Math.abs(o.f - p.f) < 3 + p.f * 0.004).map(o => o.a)) })).filter(p => p.a > 0.01 * loudest);
    if (now.filter(p => p.a > 0.1 * loudest).length > NOISY) return; const at = (f, wide = 1) => P.reduce((b, p) => Math.abs(p.f - f) < (1.6 + f * 0.012) * wide && (!b || p.a > b.a) ? p : b, null), found = [];
    for (let n = 40; n <= 81; n++) {
      const f = freq(n), p = at(f); if (!p || Math.round(midi(p.f)) !== n || p.fresh < 0.35 * p.a) continue; const [two, three] = [at(2 * f), at(3 * f)], struck = three && three.a > 0.2 * loudest && three.fresh > 0.35 * three.a; if (p.fresh < (struck ? 0.05 : 0.1) * loudest) continue;   // a string struck again while it rang: its base hardly grows, its overtones do
      if (n < 64 && (!two || two.a < 0.06 * p.a) && (!three || three.a < 0.06 * p.a)) continue;
      if (found.some(x => Math.abs(p.f / x.f - Math.round(p.f / x.f)) < 0.02 * Math.round(p.f / x.f) && Math.round(p.f / x.f) > 1)) continue; found.push({ n, f: p.f, a: p.a });
    }
    const strong = Math.max(...found.map(x => x.a)), notes = found.filter(x => x.a > 0.14 * strong).slice(0, 6); if (!notes.length) return;
    this.end(this.begun.t); for (const x of notes) this.start(this.begun.t, x.n, this.begun.peak, false);
  }
  start(t, n, l, one = true) { if (this.sounding.has(n)) return; this.sounding.set(n, t); this.on.down(t, n, Math.max(0.15, Math.min(1, 0.8 + (l - (this.usual ??= l)) / 30)), this.t, l, one); this.usual += 0.15 * (l - this.usual); }
  end(t) { for (const [n, b] of this.sounding) this.on.up(Math.max(t, b + 0.03), n); this.sounding.clear(); }
}
