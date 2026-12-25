import { Pulse, alike, repeats } from './pulse.js';
import { Heat, barFor, chordName, harmony, keyName, keysOf, palette, riffOf, struck, threes } from './ear.js';
import * as play from './band.js';
import { Leader } from './leader.js';
import { lostBy } from './back.js';
const mod = (a, n) => ((a % n) + n) % n, clamp = (x, a, b) => Math.min(Math.max(x, a), b);

const sameNotes = (a, b) => a.mode !== b.mode && mod(a.mode === 'minor' ? a.tonic + 3 : a.tonic, 12) === mod(b.mode === 'minor' ? b.tonic + 3 : b.tonic, 12);
export class Jam {
  constructor({ seed = 1 } = {}) {
    Object.assign(this, { seed, pulse: new Pulse(), heat: new Heat(), notes: [], held: new Map(), phase: 'listen', clock: null, bar: 4, one: 0, loop: 0, per: 4, riff: null, key: null, keySure: 0, tones: null, liked: new Set(), degree: 0, on: { drums: false, bass: false, keys: false, lead: false }, looks: [], log: [], last: -1, voicing: null, events: [], solid: false, marks: [], bars: [], shifts: [], slips: [] }); this.boss = new Leader(this);
  }
  say(kind, more = {}) { this.events.push({ kind, t: this.now, ...more }); }

  mark(b, kind) { this.marks.push({ b, t: this.timeOf(b), kind }); this.say('mark', { what: kind }); }
  ask(kind) { return this.clock && this.on.drums ? this.boss.ask(kind, this.beatOf(this.now)) : null; }
  /** bar and first beat stay as they are once the bass has come in by itself; a bass that was called for early changes nothing about what is known */
  get fixed() { return this.on.bass && !this.hasty; }
  finish() { this.on = { drums: false, bass: false, keys: false, lead: false }; this.phase = 'over'; this.say('end'); }
  plays(who) { return Boolean(this.clock && this.on[who] && !this.lost && this.boss.plays(who, this.beatOf(this.now))) || (this.lost && who === 'drums'); }

  down(t, n, v = 0.8) { const m = { t, n, v, l: 0.4, b: this.clock ? this.beatOf(t) : null }; this.notes.push(m); if (this.notes.length > 12000) this.notes.shift(); this.held.set(n, m); this.last = t; this.pulse.hit(t, n, v); this.due = t + 0.05; this.now = Math.max(this.now || 0, t); return m; }
  up(t, n) { const m = this.held.get(n); if (!m) return; this.held.delete(n); m.end = t; m.l = this.clock ? clamp((t - m.t) / this.clock.p, 0.05, 16) : 0.4; }

  /** the band's own beat: laid out half a beat at a time. What has been laid stays; what comes leans towards the person */
  beatOf(t) { const c = this.clock; let k = c.laid.length - 1; while (k > 0 && c.laid[k][1] > t) k--; const [b, at] = c.laid[k], next = c.laid[k + 1], half = next ? next[1] - at : c.p / 2; return b + (t - at) / half * 0.5; }
  timeOf(b) { const c = this.clock; let k = c.laid.length - 1; while (k > 0 && c.laid[k][0] > b + 1e-6) k--; const [b0, at] = c.laid[k], next = c.laid[k + 1]; return at + (b - b0) * 2 * (next ? next[1] - at : c.p / 2); }
  start(t) {
    const p = this.pulse.beat, first = this.notes.find(m => m.t > t - 14 && !this.notes.some(o => o.t < m.t && o.t > m.t - 2.5)) || this.notes[0], back = Math.round((p.at - first.t) / p.p); p.n = back; this.clock = { p: p.p, laid: [[0, p.at - back * p.p]], from: 0 }; const c = this.clock;
    for (let b = 0.5; this.timeOf(b) < t + 0.02; b += 0.5) c.laid.push([b, c.laid[0][1] + b * p.p]);
    for (const m of this.notes) { m.b = (m.t - c.laid[0][1]) / p.p; if (m.end) m.l = clamp((m.end - m.t) / p.p, 0.05, 16); }
    this.per = p.swung ? 3 : 4; this.came = Math.ceil(this.beatOf(t)); this.at = null;
  }
  lay() {
    const c = this.clock, p = this.pulse.beat, [b, t] = c.laid.at(-1), k = Math.round((t - p.at) / p.p * 2) / 2, aim = p.at + (k + 0.5) * p.p; const step = p.p / 2, off = aim - (t + step); c.off = off; c.p = p.p; c.laid.push([b + 0.5, t + step + clamp(off * 0.6, -0.07 * step, 0.07 * step)]); if (c.laid.length > 20000) c.laid.shift();
  }

  /**
   * The person is at beat `at` of the band when strike x sounds, `s` beats later than the band thought. The next half beat waits (or hurries) until it lands on theirs.
   * What is laid never moves, so the count goes on: the place of the one changes, and what was played before is moved along with it, so that the riff stays whole. b0: where it really was
   */
  back({ s, x, at, asked }, now) {
    const c = this.clock, { p } = this.pulse.beat, [b, t] = c.laid.at(-1), next = b + 0.5; let h = Math.ceil((at + (Math.max(t + 0.15 * p, now + 0.05) - x.t) / p) * 2) / 2; if ((next - h) % 1) h += 0.5; const up = next - h; c.laid.push([next, x.t + (h - at) * p]); c.p = p;
    for (const m of this.notes) if (m.b !== null) { m.b0 ??= m.b; m.b = m.t < x.t - 0.02 ? m.b + up : at + up + (m.t - x.t) / p; } this.one += up; this.slips.push({ t: x.t, b: next, up }); for (const k of ['proved', 'missed', 'turn']) if (this[k] > -90) this[k] += up; for (const q of this.shifts) q[0] += up; if (this.coming) for (const who in this.coming) { const to = this.coming[who] + mod(this.one - this.coming[who], this.bar); for (const l of this.looks) if (l.who === who && l.what === 'in' && l.at === this.coming[who]) l.at = to; this.coming[who] = to; }
    this.pulse.back(x.t, at - Math.floor(at), s * p); this.say('caught', { by: s, asked });
  }
  /** where the one was when the band was at beat b */
  oneAt(b) { return this.slips.reduce((one, q) => b < q.b ? one - q.up : one, this.one); }
  /** a little faster or slower, or beside the beat: the same music goes on, nobody begins anew */
  nearly(now) { const { at } = this.pulse.beat, b = this.beatOf(at), to = Math.round(b); if (Math.abs(b - to) > 0.08) this.back({ s: b - to, x: { t: at }, at: to }, now); }
  /** the first beat of a bar is now: the person says so with a key */
  here(t) { if (!this.clock || !this.on.drums) return false; const b = this.beatOf(t), s0 = mod(b - this.one, this.bar), s = s0 > this.bar / 2 ? s0 - this.bar : s0; if (Math.abs(s) < 0.08) { this.say('caught', { by: 0, asked: true }); return true; } this.back({ s, x: { t }, at: b - s, asked: true }, Math.max(this.now, t)); return true; }

  listen(now) {
    const b = this.beatOf(now), p = this.pulse.beat; let recent = this.notes.filter(m => m.b !== null && m.b > Math.max(b - 48, this.turn ?? -99)); if (!recent.length) return;
    const reps = repeats(this.pulse.hits, 16 * p.p + 0.5, alike).map(r => ({ ...r, k: Math.round(r.lag / p.p) })).filter(r => r.fit > 0.72 && r.k >= 2 && Math.abs(r.lag / p.p - r.k) * p.p < 0.12), best = reps[0]; let loop = best ? Math.min(...reps.filter(r => r.fit > best.fit - 0.08).map(r => r.k)) : 0; if (loop && loop <= 2) loop = 4; if (this.loop && reps.some(r => this.loop % r.k === 0)) this.proved = b;
    if (loop && loop !== this.loop) { this.loopVotes = this.loopNew === loop ? (this.loopVotes || 0) + 1 : 1; this.loopNew = loop; if (!this.loop || this.loopVotes >= 6) { this.loop = loop; this.loopVotes = 0; } } else this.loopVotes = 0; if (!this.loop) this.proved = -99;
    const bar = this.loop ? barFor(this.loop, recent) : this.bar; const surely = bar === 3 && this.bar === 4 && this.loop === 12 && threes(recent) > 0.6; if (bar !== this.bar && (!this.fixed || surely)) this.bar = bar; this.downbeat(recent, b, surely);
    if (this.shifted(b)) recent = this.notes.filter(m => m.b !== null && m.b > Math.max(b - 48, this.turn ?? -99)); if (this.turned(recent, b)) recent = recent.filter(m => m.b > this.turn); if (this.shifts?.length) recent = recent.map(m => { let up = 0; for (const [at, k] of this.shifts) if (m.b < at) up += k; return up ? { ...m, n: m.n + up } : m; }); const last = recent.at(-1).b, upTo = b - last > 4 ? last + 1 : b;   // while the person rests, their riff is still what the band plays to
    const first = recent[0], k = keysOf(recent, upTo, { first: mod(first.n, 12) }); this.keySure = k.sure; if (this.key && k.sure > 0.6) this.keyTold = true; const top = k.list[0]; if (top && (!this.key || (top.tonic !== this.key.tonic || top.mode !== this.key.mode))) { const own = this.key && k.list.find(x => x.tonic === this.key.tonic && x.mode === this.key.mode), settled = own && this.keyTold && !this.lost && (sameNotes(top, this.key) || b - last > this.bar); if (settled) { /* G minor and B flat major have the same notes: whoever was told one of them is not told the other */ } else if (!own || !this.on.bass || this.lost || top.score - own.score > 2.2) { const { rival } = this; if (this.keyTold && this.on.bass && !this.lost && (rival?.tonic !== top.tonic || rival.mode !== top.mode)) this.rival = { tonic: top.tonic, mode: top.mode, since: b }; else if (!this.keyTold || !this.on.bass || this.lost || b - rival.since >= 2 * this.bar) { this.key = { tonic: top.tonic, mode: top.mode }; this.rival = null; } } else this.rival = null; } else this.rival = null;
    if (this.lost && ((k.sure > 0.6 && b - this.turn > 3) || (k.sure > 0.25 && b - this.turn > 12) || b - this.turn > 20)) { this.lost = false; this.say('key'); } this.odd(recent, b); this.tones = palette(this.key, k.w, this.liked); const size = this.loop && this.loop % this.bar === 0 ? this.loop : this.bar * (this.loop ? 1 : 1); this.size = size;
    this.riff = riffOf(recent, upTo, this.one, size, this.per); this.chords = harmony(this.riff, this.per, this.bar, size, this.key, this.tones); this.heat.feel(recent, b, this.riff, this.one, this.per);
    const l = recent.filter(m => m.b > b - 16), s = l.map(m => m.n).sort((x, y) => x - y), on = new Set(l.filter(m => m.b > b - 8).map(m => Math.round(m.b * 6))).size; this.you = { mid: s.length ? s[s.length >> 1] : this.you?.mid ?? 60, busy: on / 8, quiet: b - recent.at(-1).b };
  }
  shifted(b) {
    if (!this.tones || !this.on.bass || this.lost) return false; const l = this.notes.slice(-90).filter(m => m.b !== null), top = []; for (const m of l) { const o = top.at(-1); if (o && m.b - o.b < 0.12) { if (m.n > o.n) top[top.length - 1] = m; } else top.push(m); }
    const n = top.length, z = top.slice(-5), from = z[0]?.b; if (n < 12 || b - from > 8 || !z.some(m => !this.tones.has(mod(m.n, 12)))) return false; if (this.shifts?.length && from < this.shifts.at(-1)[0]) return false;
    for (let j = n - 7; j >= 4; j--) { const k = z[4].n - top[j].n, off = z[4].b - top[j].b; if (!mod(k, 12) || Math.abs(off - Math.round(off / this.bar) * this.bar) > 0.3) continue; let i = 0; while (i < 4 && z[3 - i].n - top[j - 1 - i].n === k && Math.abs(z[3 - i].b - top[j - 1 - i].b - off) < 0.2) i++; if (i < 4) continue; let e = n - 1, d = j; while (e > j && d >= 0 && top[e].n - top[d].n === k && Math.abs(top[e].b - top[d].b - off) < 0.3) { e--; d--; } if (z[4].b - top[e + 1].b < this.bar - 0.2) continue;   // a wrong chord is over with its bar
      const up = mod(k + 5, 12) - 5; (this.shifts ||= []).push([from - 0.1, up]); this.key = { ...this.key, tonic: mod(this.key.tonic + up, 12) }; this.liked = new Set([...this.liked].map(x => mod(x + up, 12))); this.bars = []; this.voicing = null; if (Math.abs(up) !== 5) this.say('key'); return true; }   // up or down a fourth is what a blues does without leaving its key
    return false;
  }
  /** the person has gone to another key: several notes of the last beats do not belong, and another key says more. Bass and keys then wait until it is clear */
  turned(notes, b) {
    if (!this.key || !this.tones || !this.on.bass || this.lost) return false; const l = notes.filter(m => m.b > b - Math.max(6, this.bar + 2)), out = l.filter(m => !this.tones.has(mod(m.n, 12))), pcs = new Set(out.map(m => mod(m.n, 12))); this.strange = pcs.size >= 2 && out.length >= 0.3 * l.length; if (!this.strange || out.length < 3) return false;
    // one strange bar is a wrong chord. Whoever wants another key is still there in the next one
    if (l.at(-1).b - out[0].b < this.bar - 0.3 || out.at(-1).b - out[0].b < this.bar - 0.3) return false;
    const since = l.filter(m => m.b >= out[0].b - 0.1), list = keysOf(since, b).list, own = list.find(k => k.tonic === this.key.tonic && k.mode === this.key.mode); if (list[0].score - own.score < 1.5) return false; this.turn = out[0].b - 0.1; this.lost = true; this.liked.clear(); this.bars = []; this.say('turned'); return true;
  }
  heard(from, to = Infinity) { const l = this.notes; let i = l.length - 1; for (; i >= 0 && l[i].b >= from - 0.15; i--) { if (l[i].b > to - 0.15) continue; const ns = [l[i].n]; let k = i - 1; while (k >= 0 && l[i].b - l[k].b < 0.1) ns.push(l[k--].n); const c = struck(ns); if (c) return c; i = k + 1; } return null; }
  /** once a bar: which chord was it? What followed the last time after bars like the last ones comes again: a blues of twelve bars, a verse of eight */
  remember(b) {
    const c = this.heard(b - this.bar, b) || (this.you?.quiet > this.bar - 1 ? this.guess : null); (this.bars ||= []).push(c); if (this.bars.length > 64) this.bars.shift(); const l = this.bars, n = l.length, eq = (x, y) => x && y && x.root === y.root && x.minor === y.minor; this.guess = null; this.chordal = Boolean(c && l[n - 2]); if (c && this.told && !this.told.some(x => eq(c, x))) this.missed = b;
    let best = 0; for (let j = n - 2; j >= 2; j--) { let k = 0, moved = false; while (j - k >= 0 && k < 10 && eq(l[j - k], l[n - 1 - k])) { if (k && !eq(l[j - k], l[j - k + 1])) moved = true; k++; } if (k > best && (moved ? k >= 3 : k >= 4)) { best = k; this.guess = l[j + 1]; } } if (!this.guess && eq(c, l[n - 2])) this.guess = c;
    this.told = this.chords ? Array.from({ length: Math.ceil(this.bar / this.chords.half) }, (_, i) => this.knownAt(b + i * this.chords.half)) : null;
  }
  knownAt(b) { const h = this.chords; return h.list[Math.floor(mod(b - this.one, this.size) / h.half + 1e-6) % h.list.length]; }
  chordOf(b) {
    if (!this.chords) return null; const own = this.boss.chordAt(b); if (own) return own; const head = b - mod(b - this.one, this.bar), now = this.beatOf(this.now), known = this.knownAt(b); if (!this.chordal) return known; const loose = Math.min(b, now + 1) - Math.max((this.you?.quiet ?? 0) - 1, 0) - (this.proved ?? -99) > 6 || b - (this.missed ?? -99) < 4 * this.bar, said = head <= now + 0.15 ? this.heard(head, b + 0.5) : null;
    if (said) { const low = Math.min(...this.notes.slice(-24).filter(m => m.b > head - 0.15 && m.b < b).map(m => m.n)); return !loose && mod(low, 12) === known.root ? known : said; } return loose ? this.guess : known;
  }
  downbeat(notes, b, anew) {
    if (this.fixed && !anew) return; const n = this.bar, w = new Float64Array(n), first = this.notes[0], H = new Map(); for (const m of notes) { const r = Math.round(m.b); if (Math.abs(m.b - r) > 0.2) continue; const h = H.get(r) || { v: 0, low: 200, l: 0 }; h.v = Math.max(h.v, m.v); h.low = Math.min(h.low, m.n); h.l = Math.max(h.l, m.l); H.set(r, h); } if (!H.size) return; const all = [...H.values()], mean = k => all.reduce((a, h) => a + h[k], 0) / all.length, V = mean('v'), L = mean('low'), D = mean('l');
    for (const [r, h] of H) w[mod(r, n)] += 1 + 4 * (h.v - V) + 0.09 * (L - h.low) + 0.35 * Math.min(h.l / D - 1, 1.5); const count = new Float64Array(n); for (let r = Math.ceil(notes[0].b - 0.2); r <= b; r++) count[mod(r, n)]++; for (let i = 0; i < n; i++) w[i] /= Math.max(count[i], 1);
    const f = Math.round(first.b); w[mod(f, n)] += Math.abs(first.b - f) < 0.2 ? 0.55 : 0; let top = 0; for (let i = 1; i < n; i++) if (w[i] > w[top]) top = i; const sorted = [...w].sort((x, y) => y - x); this.oneSure = sorted[0] - sorted[1]; if (anew || this.drumsBars === undefined || this.drumsBars < 2 || w[top] - w[mod(this.one, n)] > 0.7) this.one = top;
  }
  /** a wrong note played once is overheard; the same one again soon after belongs to the music */
  odd(notes, b) {
    const own = this.key && palette(this.key, new Float64Array(12)); if (!own) return; if (this.strange || this.lost) return; const seen = new Map(); for (const m of notes) { if (own.has(mod(m.n, 12))) continue; const pc = mod(m.n, 12); m.odd = !this.liked.has(pc); if (m.b < b - 17) continue; const l = seen.get(pc) || []; if (!l.length || m.b - l.at(-1) > 0.3) l.push(m.b); seen.set(pc, l); }
    // held for a bar it is one mistake, not a habit
    for (const [pc, l] of seen) if (l.length >= 2 && l.at(-1) - l[0] > this.bar - 0.5 && !this.liked.has(pc)) { this.liked.add(pc); for (const m of notes) if (mod(m.n, 12) === pc) m.odd = false; this.say('accident', { pc }); } for (const pc of this.liked) if (!seen.has(pc) && !notes.some(m => mod(m.n, 12) === pc)) this.liked.delete(pc);
  }

  lead(b) {
    const bars = Math.floor((b - this.came) / this.bar), pos = mod(b - this.one, this.bar), head = pos === 0, quiet = this.you?.quiet ?? 0; if (!this.on.drums) return; if (head) this.remember(b); this.drumsBars = bars; if (this.boss.mode.kind !== 'groove') this.busy = b; if (quiet > 4 * this.bar && b - (this.busy ?? -99) > 4 * this.bar) { this.on = { drums: false, bass: false, keys: false, lead: false }; this.phase = 'over'; this.say('over'); return; }
    if (!this.solid && ((this.pulse.sure > 0.55 && b - this.came >= 2) || b - this.came >= this.bar * 2) && this.you) { this.solid = true; this.say('solid'); }
    const grown = !this.solid ? 0 : bars < 1 ? 1 : bars < 3 ? 2 : 3, heat = this.heat.value, aim = this.boss.bend(clamp(Math.round(grown + 2.6 * heat), this.solid ? (bars < 2 && heat < 0.3 ? 0 : 1) : 0, 6)), was = this.degree;
    if (aim > was && (Number.isInteger(b) && (aim - was > 1 || this.heat.quick > 0.35) || head)) { this.degree = aim - was > 1 && this.heat.quick > 0.3 ? aim : was + 1; this.risen = b; if ((this.degree - was > 1 || (this.degree >= 4 && was < 4)) && (heat > 0.4 || !this.crashed)) this.crash = this.crashed = true; } else if (aim < was && (head || (was - aim > 1 && pos === Math.floor(this.bar / 2))) && b - (this.risen ?? -9) > 2) { this.degree = was - aim > 1 ? was - 2 : was - 1; }
    const sure = this.keySure, long = b - this.came, ready = this.solid && this.riff && quiet < 3 && ((sure > 0.8 && long >= Math.min(this.bar, 4)) || (sure > 0.6 && long >= 10) || (sure > 0.25 && long >= 18)); if (this.hasty && ready && long >= 3 * this.bar) this.hasty = false; if (this.boss.closed) return; if (!this.on.bass && ready) this.enter('bass', b);   // a riff of two or three notes never says more about its key: then the bass stays on what is certain, the root
    if (!this.on.keys && this.on.bass && b - this.bassAt >= this.bar * 2 && (this.keySure > 0.75 || long > 30)) this.enter('keys', b);
  }
  enter(who, b) { if (this.coming?.[who] !== undefined) return; let at = b + mod(this.one - b, this.bar); while (at - b < 2) at += this.bar; (this.coming ||= {})[who] = at; this.look(who, at, 'in'); }
  look(who, at, what) { this.looks.push({ who, at, what, from: Math.max(at - 4, 0) }); if (this.looks.length > 40) this.looks.shift(); }

  situation(b) {
    const pos = mod(b - this.one, this.bar), self = this, near = this.riff ? this.size : 1, bars = Math.floor((b - this.one) / this.bar), phrase = mod(bars - Math.floor((this.came - this.one) / this.bar), 4) === 3;
    const S = { b, pos, bar: this.bar, bars, per: this.per, swing: this.per === 3 ? this.pulse.swing : clamp(this.pulse.swing, 0.5, 0.58), p: this.clock.p, riff: this.riff, at: beat => mod(Math.round((beat - this.one) * this.per), near * this.per), chord: beat => this.chordOf(beat), sounds: beat => { const c = this.riff && b - (this.proved ?? -99) < 6 ? this.riff[mod(Math.round((beat - this.one) * this.per), this.riff.length)] : null, s = new Set([...this.held.keys()].map(n => mod(n, 12))); if (c) for (const [n, w] of c.hs) if (w > 0.5) s.add(mod(n, 12)); return s; }, notes: this.tones, key: this.key, degree: this.degree, heat: this.heat.value, you: this.you || { mid: 60, busy: 2 }, solid: this.solid, level: this.pulse.sure > 0.5 ? 'beat' : 'even', crash: this.crash, seed: this.seed, fill: phrase && this.degree >= 2 ? (this.degree >= 4 ? 1 : 0.5) : 0, held: this.voicing, voiced(v) { self.voicing = v; } }; if (pos === 0) this.crash = false; return S;
  }
  plan(until, now = until) {
    this.now = now; const out = [];
    if (this.due && now >= this.due) { this.due = 0; const lost = this.clock && this.on.drums && !this.lost && this.boss.mode.kind !== 'end' && this.pulse.wrong < 2 && !this.pulse.ranJustNow && this.slips.filter(q => now - q.t < 16 * this.clock.p).length < 2 && lostBy(this);   // again and again: that is another tempo, and the drummer's business
      const lately = lost && this.pulse.ranSince < 24 && Math.abs(lost.s) < 0.45;   // the rest of getting faster, not a pause
      if (lost && !lately) this.back(lost, now); const was = this.pulse.beat?.p, r = lost && !lately ? null : this.pulse.think(now); if (r === 'found') { this.start(now); this.listen(now); this.on.drums = true; this.say('found', { bpm: 60 / this.pulse.beat.p }); } else if (r === 'moved' && this.clock) { if (Math.abs(this.pulse.beat.p / was - 1) < 0.13) this.nearly(now); else this.moved(now); } }
    if (!this.clock) return out;
    for (let guard = 0; guard < 40; guard++) {
      const [b, t] = this.clock.laid.at(-1); if (t >= until) break; if (Number.isInteger(b)) { this.listen(now); this.lead(b); this.boss.beat(b); } this.lay();
      if (b < this.came || t < now - 0.03) continue; for (const e of this.half(b)) { const at = this.timeOf(e.b), m = { ...e, t: at, d: e.l * this.clock.p }; out.push(m); this.log.push(m); }
    }
    if (this.log.length > 60000) this.log.splice(0, 5000); return out;
  }
  half(b) {
    const boss = this.boss, S = { ...this.situation(b), ...boss.shape(b) }, out = []; for (const who of ['bass', 'keys']) if (this.coming?.[who] === b && boss.closed) delete this.coming[who]; else if (this.coming?.[who] === b) { this.on[who] = true; this[`${who}At`] = b; delete this.coming[who]; this.say('in', { who }); }
    if (this.lost) out.push(...play.drums(boss.plays('drums', b) ? S : { ...S, hats: true })); else if (boss.plays('drums', b)) out.push(...play.drums(S)); if (!this.on.drums) return []; if (this.lost) { this.bassAt = b + 0.5; return out; } if (this.on.bass && this.bassAt === b && (!this.chordOf(b))) this.bassAt = b + 0.5; if (boss.plays('bass', b) && this.chords) out.push(...play.bass({ ...S, enter: this.bassAt })); if (boss.plays('keys', b) && this.chords) out.push(...play.keys(S)); if (boss.plays('lead', b)) for (const m of boss.melody(b)) out.push({ who: 'lead', b: b - b % 0.5 + play.swung(S, m.b - this.one - Math.floor(m.b - this.one)) - (b % 1 ? 0.5 : 0), n: m.n, v: m.v, l: m.l }); return out;
  }
  moved(now) { const t = this.clock.laid.at(-1), p = this.pulse.beat, at = now, asked = this.boss.done.at(-1), all = asked?.kind === 'all' && asked.by === 'you' && this.beatOf(now) - asked.b < 8 * this.bar; this.onChapter?.(); this.log = this.log.filter(m => m.t < now); this.since = now; this.say('moved', { bpm: 60 / p.p }); this.looks = []; this.start(at); while (this.timeOf(this.came) < t[1]) this.came++; this.clock.laid = this.clock.laid.filter(x => x[0] <= this.came); this.solid = false; this.degree = 0; this.loop = 0; this.proved = -99; this.bars = []; this.guess = null; this.lost = false; this.turn = undefined; this.shifts = []; this.chordal = false; const { moves, last, queue, mode } = this.boss, wishes = queue.filter(q => q.by === 'you').map(q => q.kind); if (mode.kind === 'end') wishes.push('stop'); if (all && !wishes.length) wishes.push('all'); this.slips = []; this.boss = Object.assign(new Leader(this), { moves, last }); this.hasty = false; this.riff = null; this.on = { drums: true, bass: false, keys: false, lead: false }; this.coming = {}; this.listen(now); for (const w of wishes) this.boss.ask(w, this.beatOf(now)); }

  get state() { return { bpm: this.clock ? 60 / this.clock.p : null, key: this.key && this.keySure > 0.6 ? keyName(this.key) : null, chord: this.on.bass && !this.lost && (this.chordOf(this.beatOf(this.now)) || null) ? chordName(this.chordOf(this.beatOf(this.now)), this.key) : null, degree: this.degree, on: this.on, heat: this.heat.value, bar: this.bar, loop: this.loop }; }
  
}
