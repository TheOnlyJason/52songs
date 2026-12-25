import { Engine, STOPS } from '../engine.js';
import { Session, SOON } from '../session.js';
import { noteLayers } from '../compile.js';
import { DRUMS, stage } from './kit.js';

/** keeps the loudest moments from breaking up without looking ahead (a limiter that does costs 20 ms): straight up to 0.7, rounded above */
const soft = () => { const n = 4097, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * 2, a = Math.abs(x); c[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28)); } return c; };
export class Stand {
  loudness(v) { this.level = v; if (this.out) this.out.gain.value = v; }
  /** what the outlet adds: a band that plays alone has no song beside it to be as loud as */
  get loud() { return 2.4; }
  constructor() { this.status = 'off'; this.project = stage(); this.tracks = new Map(this.project.tracks.map(t => [t.id, t])); this.held = new Map(); this.early = new Map(); this.hushing = null; this.sound = 'electric'; this.level = 1; this.wakes = 0; this.hits = []; }
  /** call it from a click or a key: browsers allow sound only there */
  wake(onProgress = () => {}) {
    if (!this.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC || !window.AudioWorkletNode) return Promise.reject(new Error('This browser cannot play live.')); this.ctx = new AC({ latencyHint: 'interactive', sampleRate: 48000 }); this.ctx.onstatechange = () => this.changed?.(this.ctx.state); if (navigator.audioSession) navigator.audioSession.type = 'playback'; }
    clearTimeout(this.sleep); this.wakes++; const on = this.ctx.state === 'running' ? null : this.engine ? this.engine.sc.resume() : this.ctx.resume();
    return this.waking ||= (async () => {
      try {
        await on; const e = this.engine ||= await Engine.create(this.ctx, { autoConnect: false });
        if (!this.out) {
          const { ctx } = this, half = ctx.createGain(), bend = ctx.createWaveShaper(); half.gain.value = 0.3; bend.curve = soft(); this.out = ctx.createGain(); this.out.gain.value = this.level; this.meter = ctx.createAnalyser(); this.meter.fftSize = 1024; e.sc.node.connect(half).connect(bend).connect(this.out).connect(ctx.destination); this.out.connect(this.meter);
          e.alloc.out = e.alloc.bus();   // the studio's own outlet has a limiter that looks ahead; here nothing may be late
        }
        await e.prepare(this.project, (n, of) => onProgress(n / of)); if (!this.outlet) { this.outlet = true; e.send([['/s_new', 'sonic-pi-basic_mixer', e.alloc.node(), 1, 0, 'in_bus', e.alloc.out, 'out_bus', 0, 'amp', this.loud]]); }
        this.open(); this.status = 'ready';
      } catch (e) { this.waking = null; if (!this.engine) { this.ctx?.close().catch(() => {}); this.ctx = null; } throw e; }
    })();
  }
  open() { const e = this.engine; this.session = new Session(this.project, { bufs: e.bufs, alloc: e.alloc }); e.send(this.session.open(Object.fromEntries(this.project.tracks.map(t => [t.id, t.vol ?? 1])))); }
  now() { return this.engine.now(); }
  at(event) { const gap = (performance.now() - event.timeStamp) / 1000; return this.now() - (gap > 0 && gap < 0.3 ? gap : 0); }
  get latency() { return !this.ctx ? 0 : STOPS ? this.ctx.outputLatency || this.ctx.baseLatency || 0 : 0.03; }
  get lead() { return this.engine.lead(); }

  /** how many hits of this drum came before: the recordings of one and the same hit take turns */
  again(track, x) { if (track !== 'drums') return 0; const n = this.hits[x] || 0; this.hits[x] = n + 1; return n; }
  send(track, note, t, bpm, glide) {
    const { layers } = noteLayers({ ...this.project, bpm }, this.tracks.get(track), note, { turn: this.again(track, note.x || 0) }), ids = [], e = this.engine; if (glide) for (const la of layers) { const to = la.a.note; la.a.note = to + glide.up; la.ctl.push({ dt: 0, a: { note: to, note_slide: glide.over } }); }
    for (const [dt, m] of this.session.note({ track, unit: -1, layers })) { e.send(m, t + dt); for (const x of m) if (x[0] === '/s_new') ids.push(x[2]); } return ids;
  }
  play(m) { if (!this.session) return; const x = m.x ? DRUMS.indexOf(m.x) : 0; this.send(m.who, { t: 0, n: m.n, l: m.d, v: m.v, ...(x > 0 ? { x } : {}) }, m.t, 60, m.up ? { up: m.up, over: m.over * (m.p || 0.5) } : null); }
  replay(m) { if (!this.session) return; if (m.sound) this.send(`you-${m.sound}`, { t: 0, n: m.n, l: m.d, v: m.v }, m.t, 60); else this.play(m); }
  /** while the sound is being cleared away a key has to wait a moment, but may not be lost */
  press(n, v) { if (!this.session) { if (this.hushing) this.early.set(n, { v, up: false }); return; } this.release(n); const t = this.now(); this.held.set(n, { t, ids: this.send(`you-${this.sound}`, { t: 0, n, l: 8, v }, t, 60) }); }
  release(n) { const e = this.early.get(n); if (e) e.up = true; const h = this.held.get(n); if (!h) return; this.held.delete(n); this.engine.send(h.ids.map(id => ['/n_set', id, 'amp_slide', 0.09, 'amp', 0]), Math.max(this.now(), h.t + SOON)); }
  releaseAll() { for (const n of [...this.held.keys()]) this.release(n); }
  fade(track, level, seconds = 0.05, at) { if (this.session) this.engine.send([['/n_set', this.session.strips.get(track), 'amp_slide', seconds, 'amp', level * (this.tracks.get(track).vol ?? 1)]], at); }
  hush(seconds) { return this.hushing ||= this.clear(seconds).finally(() => { this.hushing = null; if (this.session) for (const [n, { v, up }] of this.early) { this.press(n, v); if (up) this.release(n); } this.early.clear(); }); }
  async clear(seconds = 0.12) { const s = this.session, e = this.engine; if (!s) return; this.session = null; this.held.clear(); e.send(s.fade(seconds)); const end = () => e.send(s.close()); await e.sc.purge(); e.send(s.fade(seconds)); setTimeout(end, seconds * 1000 + 60); setTimeout(end, 1000); this.open(); }
  /** the browser took the sound away (a call, a locked screen): ask for it back; only from a key, a click or a touch */
  get silent() { return Boolean(this.ctx) && this.ctx.state !== 'running'; }
  resume() { return this.engine.sc.resume(); }
  /** nobody plays any more: give the sound card back after a while. wakes: what `this.wakes` was when that was decided; somebody may have come back since */
  rest(wakes = this.wakes) { if (wakes !== this.wakes) return; clearTimeout(this.sleep); this.sleep = setTimeout(() => (this.engine ? this.engine.sc.suspend() : this.ctx?.suspend()), 1500); }
  get peak() { if (!this.meter) return 0; this.wave ||= new Float32Array(1024); this.meter.getFloatTimeDomainData(this.wave); let m = 0; for (const x of this.wave) m = Math.max(m, Math.abs(x)); return m; }
}
