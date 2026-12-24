import { LEVEL } from '../session.js';

const FADE = 0.03;
/**
 * The voice right after Stop, played by the page itself beside the engine, until the engine has the recording. It keeps what the microphone gave, with its place in the engine's time.
 * The two clocks are compared by how soon the pieces arrive: the least delay counts, a page that is busy only makes others later.
 */
export class Echo {
  constructor() { this.parts = []; this.lag = Infinity; this.ahead = -Infinity; }
  /** The clock of the sound context stands still between two of its steps: the greatest distance seen is the true one */
  look(pl) { this.ahead = Math.max(this.ahead, pl.ctx.currentTime - pl.engine.now()); }
  add(x, rate, pl) { const now = pl.engine.now(); this.look(pl); this.rate = rate; this.len = (this.len || 0) + x.length; this.lag = Math.min(this.lag, now - this.len / rate); this.parts.push(x); }
  /** the sound from engine time a to b, as loud as the recorder will make it */
  cut(a, b) {
    const all = new Float32Array(this.len || 0); let i = 0; for (const p of this.parts) { all.set(p, i); i += p.length; } const at = t => Math.min(Math.max(Math.round((t - this.lag) * this.rate), 0), all.length), x = all.subarray(at(a), at(b)); let top = 0; for (const v of x) top = Math.max(top, Math.abs(v)); return { x, k: top > 5e-4 ? Math.min(0.89 / top, 200) : 0, first: Math.max(at(a) / this.rate + this.lag - a, 0) };
  }
  /** plays x so that its first sample is heard at engine time `at`; `gain`: the level its block will have */
  play(pl, { x, k, first }, at, gain) {
    this.stop(); if (!x.length || !k) return false; const { ctx } = pl, b = ctx.createBuffer(1, x.length, this.rate), s = ctx.createBufferSource(), g = ctx.createGain(); b.copyToChannel(x, 0); s.buffer = b; s.connect(g).connect(ctx.destination); this.pl = pl; for (let i = 0; i < 20; i++) this.look(pl); const when = this.when(at + first); g.gain.value = 0; g.gain.setValueAtTime(0, Math.max(when, ctx.currentTime)); g.gain.linearRampToValueAtTime(k * gain * LEVEL * pl.output * (pl.project.mix?.vol ?? 1) * pl.project.master.reduce((v, u) => v * (u.fx === 'level' ? u.a.amp ?? 1 : 1), 1), Math.max(when, ctx.currentTime) + 0.004); s.start(Math.max(when, 0), Math.max(ctx.currentTime - when, 0)); this.on = { s, g }; s.onended = () => { if (this.on?.s === s) this.on = null; }; return true;
  }
  when(t) { return t + this.ahead; }
  /** the engine takes over at its time t: one gets softer as the other one comes */
  leave(t) { const { on } = this; if (!on) return; this.on = null; const w = Math.max(this.when(t), this.pl.ctx.currentTime), v = on.g.gain.value; on.g.gain.cancelScheduledValues(w); on.g.gain.setValueAtTime(v, w); on.g.gain.linearRampToValueAtTime(0, w + FADE); try { on.s.stop(w + FADE + 0.02); } catch { /* over */ } }
  stop() { if (this.on) this.leave(this.pl.engine.now()); }
}
