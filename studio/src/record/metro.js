// The metronome: clicks and count-in, straight to the loudspeaker, so that no effect and no solo touches them. And the marks that nobody hears (recorder.js).
import { wav } from '../dsp.js';

/** a short, clear tick; `high` for the first beat of a bar. PAD: silence first, because the engine opens every sample softly, over 2 ms; play() starts it that much earlier */
const PAD = 256, tick = high => wav([Float32Array.from({ length: PAD + 1764 }, (_, k) => k < PAD ? 0 : (i => 0.8 * Math.sin(2 * Math.PI * (high ? 1760 : 1175) * (i + 8) / 44100) * Math.exp(-i / 260) * Math.min((1764 - i) / 200, 1))(k - PAD))], 44100, 16).buffer;

export class Metro {
  constructor(app) { this.app = app; this.sent = -Infinity; }
  async ready() {
    const pl = this.app.player, e = (await pl.wake(), await pl.resuming, pl.engine); if (e.ticks) return e; await e.prepare({ scale: { basic_mono_player: [] }, samples: {} }); const dot = new Float32Array(1024); dot.fill(1, PAD, PAD + 8);
    const load = async b => { const n = e.nextBuf++; await e.fill(n, b, true); return n; }; e.ticks = { high: await load(tick(true)), low: await load(tick(false)), mark: await load(wav([dot], 44100, 16).buffer) }; return e;
  }
  play(buf, at, amp) { const e = this.app.player.engine; e.send([['/s_new', 'sonic-pi-basic_mono_player', e.alloc.node(), 0, 0, 'buf', buf, 'amp', 1.4142 * amp, 'out_bus', e.alloc.out]], at - PAD / 44100); }
  /** the count-in: so many beats before t0 */
  count(beats, t0, spb) { const { bar } = this.app.project, { ticks } = this.app.player.engine; for (let b = 0; b < beats; b++) this.play(b % bar < 1e-6 ? ticks.high : ticks.low, t0 - (beats - b) * spb, 0.5); }
  /** while the song plays: a moment ahead, in step with everything that is repeated or changed */
  beat(on) {
    const pl = this.app.player, bar = this.app.project?.bar; if (!on || !bar) { this.sent = Math.max(this.sent, pl.sent); return; }
    for (const r of pl.runs) { const end = Math.min(r.stop ?? Infinity, pl.sent); for (let b = Math.ceil(r.from - 1e-6); b < r.to - 1e-6; b++) { const t = r.t0 + (b - r.from) * r.spb; if (t >= end - 1e-6) break; if (t <= this.sent + 0.02) continue; this.play(Math.abs(b / bar - Math.round(b / bar)) < 1e-6 ? pl.engine.ticks.high : pl.engine.ticks.low, t, 0.4); this.sent = t; } }
  }
}
