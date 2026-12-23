// Compare: the changed part again and again, before and after in turn. The song on the screen stays as it is, only the player gets the other version,
// just before a round begins (player.js, `round` and `join`), without a gap.
import { STOPS } from '../engine.js';
import { db, power, spectrum } from '../dsp.js';
import * as M from '../model.js';
import { heard, spotFor } from './diff.js';

const LONGEST = 8, SHORTEST = 2;   // bars
/** which bars to repeat: [in the song before, in the version], beats. near: where the playhead is */
export function stretch(before, after, near = -1) {
  const h = heard(after, before), bar = after.bar, all = Math.ceil(after.length / bar), spot = spotFor(after, h, near), a = Math.max(Math.floor((spot ?? Math.max(near, 0)) / bar + 1e-3), 0), span = h.spans.find(([x, y]) => a * bar >= x - 1e-3 && a * bar < y - 1e-3), n = Math.min(Math.max(span ? Math.round(span[1] / bar) - a : 4, SHORTEST), LONGEST), from = Math.max(Math.min(a, all - n), 0) * bar, to = Math.min(from + n * bar, M.lengthOf(after));
  const was = M.follow(after, before, [from, to]), len = to - from, end = M.lengthOf(before), at = Math.max(Math.min(was ? was[0] : from, end - len), 0); return [[at, Math.min(at + len, end)], [from, to]];
}

const BANDS = [40, 80, 160, 320, 640, 1280, 2560, 5120, 10240, 20000];
/** how loud a sound is in each octave, dB, and as a whole; the ear hardly hears the lowest ones */
function octaves([l, r], rate) { const s = [spectrum(l), spectrum(r)], hz = rate / 2 / (s[0].length - 1 || 1), out = BANDS.slice(1).map((to, k) => { let p = 0; for (const x of s) for (let i = Math.max(Math.round(BANDS[k] / hz), 1); i < Math.min(Math.round(to / hz), x.length); i++) p += x[i]; return db(p); }); const ear = [-12, -5, -1.5, 0, 0, 1.5, 3.5, 4, 2]; return { out, all: db(out.reduce((p, x, k) => p + 10 ** ((x + ear[k]) / 10), 0)) }; }
/** by how many dB `b` is louder than `a` when that is all that is different, or 0. Two sounds: {mix: [left, right], rate} */
export function onlyLouder(a, b) {
  if (power(a.mix[0]) + power(a.mix[1]) < 1e-9 || power(b.mix[0]) + power(b.mix[1]) < 1e-9) return 0; const x = octaves(a.mix, a.rate), y = octaves(b.mix, b.rate), top = Math.max(...x.out), d = y.all - x.all;
  return Math.abs(d) >= 0.4 && x.out.every((v, k) => v < top - 30 || Math.abs(y.out[k] - v - d) < 1.2) ? d : 0;
}

export class Compare {
  /** on: null, or {side: 0 before | 1 the version, louder: dB, ...} while it runs. tell(): something to draw */
  constructor(app, takes) { Object.assign(this, { app, takes, on: null }); app.model.on(() => this.stop()); app.player.on(what => { if (what === 'stop' || what === 'seek') this.stop(); });
    app.on(what => { if (['side', 'mode', 'pattern', 'loop', 'looping'].some(k => what.has(k))) this.stop(); });
  }
  toggle(t = this.takes.open) { const same = this.on?.t === t; if (this.on) { this.stop(); this.app.player.stop(); } if (!same) this.start(t); }
  /** the open take, or an older one: then both songs are those of that time */
  start(t = this.takes.open) {
    const { app, takes } = this, v = app.player; if (!t || this.on) return; if (app.readOnly) app.set({ side: 'mine' }); const near = v.playing ? v.position : -1; if (app.state.mode !== 'song') app.set({ mode: 'song' });
    const song = k => t === takes.open && k === t.shown ? app.model.project : t.lines[k + 1].project, songs = [song(-1), song(t.last)], spans = stretch(...songs, near), on = this.on = { t, songs, spans, side: 0, gain: [1, 1], louder: 0, k: t.last, stop: new AbortController() }; app.views.song?.reveal(...spans[1]);
    v.round = at => this.round(at); v.loop = spans[0]; v.setGain(1); v.update(songs[0]); v.play(spans[0][0]).catch(() => this.stop()); v.leave = () => this.stop(true); this.level(on); takes.tell(); app.announce('Before and after in turn, Before first');
    v.wake().then(() => this.load(on, 1)).catch(() => this.failed(on));
  }
  async load(on, k) { if (on.loading) return; on.loading = true; try { await this.app.player.engine.prepare(on.songs[k]); } catch { this.failed(on); } finally { on.loading = false; } }
  failed(on) { if (this.on === on) { this.stop(); this.app.say('The sounds of this change could not be loaded. Try again.'); } }
  /** the next round begins at time `at` of the engine: the other one's turn. As long as its sounds are being loaded it is the same one again */
  round(at) {
    const { on } = this, v = this.app.player, k = on ? 1 - on.side : 0; if (!on) return; if (!v.engine.ready(on.songs[k])) return void this.load(on, k);   // the player drops recordings that the version it starts with does not have
    on.heard = on.side; on.side = k; v.join(on.songs[k], on.spans[k], on.gain[k], at);
    setTimeout(() => { if (this.on === on && on.side === k) { on.heard = undefined; this.takes.tell(); } }, Math.max((at - v.engine.now() + v.latency) * 1000, 0) + 15);
  }
  /** which one is heard at this moment: -1 before, or the number of the version */
  get heard() { const { on } = this; return on && ((on.heard ?? on.side) ? on.k : -1); }
  /** a change that only makes things louder or softer: measure both, and play them equally loud */
  async level(on) {
    if (!STOPS || !this.takes.pieces(on.t, on.k).every(h => /^(vol|mix|master|comp|drive|tone)$/.test(h.kind) || /louder|quieter|softer/.test(h.text))) return;
    try {
      const { renderParts } = await import('../render.js'), x = []; for (const k of [0, 1]) x.push(await renderParts(on.songs[k], { from: on.spans[k][0], to: on.spans[k][1], tracks: [], tail: 0, signal: on.stop.signal })); if (this.on !== on) return; const d = onlyLouder(...x); if (!d) return;
      on.louder = d; on.gain = d > 0 ? [1, 10 ** (-d / 20)] : [10 ** (d / 20), 1]; this.app.player.setGain(on.gain[on.side]); this.takes.tell(); this.app.announce(this.words);
    } catch { /* not measured: then both as they are */ }
  }
  /** said while both are played equally loud */
  get words() { const d = this.on?.louder; return d ? `${this.takes.label(this.on.k, this.on.t)} is ${Math.abs(d).toFixed(1)} dB ${d > 0 ? 'louder' : 'quieter'}. You hear both equally loud` : ''; }
  stop(playsAnew = false) {
    const { on, app } = this, v = app.player; if (!on) return; this.on = null; on.stop.abort(); v.round = v.leave = null; v.loop = app.state.looping && app.state.loop || null;
    const pos = v.position, atStart = !v.playing && Math.abs(pos - on.spans[0][0]) < 1e-3, heard = on.songs[atStart ? 0 : on.heard ?? on.side], at = M.follow(heard, app.project, [pos, pos + 0.01])?.[0] ?? pos;
    // the gain last: a version that is taken over sets the volume, too
    v.update(app.project); v.setGain(1);
    // when the next round is on its way to the engine already, only a new start takes it back
    if (v.playing && !playsAnew) { if (app.state.mode !== 'song') { if (on.heard !== undefined) v.play(0).catch(() => {}); else v.changed(); } else if (Math.abs(at - pos) > 0.02 || on.heard !== undefined) v.play(at).catch(() => {}); else v.changed(); }
    else if (!v.playing && at !== pos && app.state.mode === 'song') { v.rest = v.home = at; v.tell('seek'); }
    this.takes.tell();
  }
}
