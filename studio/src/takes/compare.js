import { STOPS } from '../engine.js';
import { db, power, spectrum } from '../dsp.js';
import * as M from '../model.js';
import { heard, spotFor } from './diff.js';
import { bring } from '../arrive.js';

const LONGEST = 8, SHORTEST = 2, SHOWN = 2;   // bars
export function stretch(before, after, near = -1) {
  const h = heard(after, before), bar = after.bar, all = Math.ceil(after.length / bar), spot = spotFor(after, h, near), a = Math.max(Math.floor((spot ?? Math.max(near, 0)) / bar + 1e-3), 0), span = h.spans.find(([x, y]) => a * bar >= x - 1e-3 && a * bar < y - 1e-3), n = Math.min(Math.max(span ? Math.round(span[1] / bar) - a : 4, SHORTEST), LONGEST), from = Math.max(Math.min(a, all - n), 0) * bar, to = Math.min(from + n * bar, M.lengthOf(after));
  const was = M.follow(after, before, [from, to]), len = to - from, end = M.lengthOf(before), at = Math.max(Math.min(was ? was[0] : from, end - len), 0); return [[at, Math.min(at + len, end)], [from, to]];
}

const BANDS = [40, 80, 160, 320, 640, 1280, 2560, 5120, 10240, 20000];
function octaves([l, r], rate) { const s = [spectrum(l), spectrum(r)], hz = rate / 2 / (s[0].length - 1 || 1), out = BANDS.slice(1).map((to, k) => { let p = 0; for (const x of s) for (let i = Math.max(Math.round(BANDS[k] / hz), 1); i < Math.min(Math.round(to / hz), x.length); i++) p += x[i]; return db(p); }); const ear = [-12, -5, -1.5, 0, 0, 1.5, 3.5, 4, 2]; return { out, all: db(out.reduce((p, x, k) => p + 10 ** ((x + ear[k]) / 10), 0)) }; }
const silent = x => power(x.mix[0]) + power(x.mix[1]) < 1e-9;
/** how much louder b is to the ear. The louder of two songs always seems the better one, so then and now are played equally loud whatever else differs */
export function louderBy(a, b) { if (silent(a) || silent(b)) return 0; const d = octaves(b.mix, b.rate).all - octaves(a.mix, a.rate).all; return Math.abs(d) >= 0.4 ? d : 0; }
export function onlyLouder(a, b) {
  if (silent(a) || silent(b)) return 0; const x = octaves(a.mix, a.rate), y = octaves(b.mix, b.rate), top = Math.max(...x.out), d = y.all - x.all;
  return Math.abs(d) >= 0.4 && x.out.every((v, k) => v < top - 30 || Math.abs(y.out[k] - v - d) < 1.2) ? d : 0;
}

export class Compare {
  constructor(app, takes) {
    // whoever edits goes on with the idea on the screen
    Object.assign(this, { app, takes, on: null }); app.model.on(() => { if (this.keeps()) return; if (!takes.hold && takes.open) takes.open.meant = null; this.stop(); }); app.player.on(what => { if (what === 'stop' || what === 'seek') this.stop(false, true); });
    app.on(what => { if (['side', 'mode', 'pattern', 'loop', 'looping'].some(k => what.has(k)) && !this.keeps()) this.stop(); });
  }
  toggle(t = this.takes.open) { const same = this.on?.t === t; if (this.on) { this.stop(); this.app.player.stop(); } if (!same) this.start(t); }
  /** a small repair arrives before its idea is on its way to the ear: nobody has heard that one yet, so it simply takes its place there */
  keeps() { const { on } = this, k = on ? on.ks.indexOf(on.t.shown) : -1; if (!on?.itself || !this.takes.hold || this.takes.open !== on.t || k < 1 || on.side >= k) return false; on.songs[k] = this.app.model.project; return true; }
  /** itself: the page begins it, with two bars of each, and then it is quiet */
  start(t = this.takes.open, { itself = false } = {}) {
    const { app, takes } = this, v = app.player; if (!t || this.on) return; if (takes.open && !itself) takes.open.pressed = true; if (app.readOnly) app.set({ side: 'mine' }); const near = v.playing ? v.position : -1; if (app.state.mode !== 'song') app.set({ mode: 'song' });
    const song = k => t === takes.open && k === t.shown ? app.model.project : t.lines[k + 1].project, ideas = t.songs || t.versions[t.last].mix ? [] : [...t.versions.keys()].filter(k => !t.versions[k].mix), many = ideas.length > 1, k = t.songs ? 0 : t.last, ks = many ? [-1, ...ideas] : [-1, k], songs = t.songs || ks.map(song), pair = t.spans || stretch(songs[0], many ? song(k) : songs[1], near), all = many ? [pair[0], ...ideas.map(i => i === k ? pair[1] : stretch(songs[0], song(i), pair[0][0])[1])] : pair, spans = itself ? all.map(([a, b]) => [a, Math.min(b, a + SHOWN * app.project.bar)]) : all, on = this.on = { t, itself, songs, spans, ks, side: 0, gain: songs.map(() => 1), louder: 0, k, stop: new AbortController() }; app.views.song?.reveal(...spans[1]);
    v.round = at => this.round(at); v.loop = spans[0]; v.setEvened(1); v.update(songs[0]); v.play(spans[0][0]).catch(() => this.stop()); v.leave = () => this.stop(true); this.level(on); takes.tell(); app.announce(t.songs ? 'Both in turn, the one on the screen first' : many ? 'Before, then each idea' : 'Before and after in turn, Before first');
    v.wake().then(() => this.load(on, 1)).catch(() => this.failed(on));
  }
  async load(on, k) { if (on.loading) return; on.loading = true; try { await this.app.player.engine.prepare(on.songs[k]); } catch { this.failed(on); } finally { on.loading = false; } }
  failed(on) { if (this.on === on) { this.stop(); this.app.say('The sounds of this change could not be loaded. Try again.'); } }
  round(at) {
    const { on } = this, v = this.app.player, k = on ? (on.side + 1) % on.songs.length : 0; if (!on) return; if (on.itself && !k) return this.rest(on, at); if (!v.engine.ready(on.songs[k])) return void this.load(on, k);   // the player drops recordings that the version it starts with does not have
    on.heard = on.side; on.side = k; const mine = on.t === this.takes.open; if (k && mine) on.t.listened = true; v.join(on.songs[k], on.spans[k], on.gain[k], at);
    setTimeout(() => { if (this.on === on && on.side === k) { on.heard = undefined; if (k && mine && on.songs.length > 2) on.t.meant = on.ks[k]; this.takes.tell(); } }, Math.max((at - v.engine.now() + v.latency) * 1000, 0) + 15);
  }
  /** all were heard: silence, for deciding. A song without blocks takes over, so that what still rings may ring out */
  rest(on, at) {
    const { app, takes } = this, v = app.player, p = app.model.project, k = Math.max(on.ks.indexOf(on.t.shown), 1), [from, to] = on.spans[k]; on.itself = false; on.heard = on.side; v.join(M.prepare({ ...p, clips: [] }), [from, to], 1, at);
    setTimeout(() => { if (this.on !== on) return; on.side = k; on.heard = undefined; takes.itself.taken(); this.stop(); v.pause(); v.seek(from); takes.tell(); }, Math.max((at - v.engine.now() + v.latency) * 1000, 0) + 350);
  }
  get heard() { const { on } = this; return on && on.ks[on.heard ?? on.side]; }
  async level(on) {
    if (!STOPS || on.songs.length > 2 || !on.t.even && (on.t.songs || !this.takes.pieces(on.t, on.k).every(h => /^(vol|mix|master|comp|drive|tone)$/.test(h.kind) || /louder|quieter|softer/.test(h.text)))) return;
    try {
      const { renderParts } = await bring('render.js', { quiet: true }), x = []; for (const k of [0, 1]) x.push(await renderParts(on.songs[k], { from: on.spans[k][0], to: on.spans[k][1], tracks: [], tail: 0, signal: on.stop.signal })); if (this.on !== on) return; const d = on.t.even ? louderBy(...x) : onlyLouder(...x); if (!d) return;
      on.louder = d; on.gain = d > 0 ? [1, 10 ** (-d / 20)] : [10 ** (d / 20), 1]; this.app.player.setEvened(on.gain[on.side]); this.takes.tell(); this.app.announce(this.words);
    } catch { /* without a measurement both play as they are */ }
  }
  get words() { const { on } = this, d = on?.louder; if (on?.t.even) return `You hear ${this.takes.label(this.heard, on.t)}${d ? '. Both are played equally loud' : ''}`; return d ? `${this.takes.label(this.on.k, this.on.t)} is ${Math.abs(d).toFixed(1)} dB ${d > 0 ? 'louder' : 'quieter'}. You hear both equally loud` : ''; }
  /** quiet: the player has stopped already */
  stop(playsAnew = false, quiet = false) {
    const { on, app } = this, v = app.player, run = this.takes.itself?.run, own = Boolean(on) && run === on.t && !playsAnew && !quiet; if (!on) return; this.on = null; if (own || playsAnew) this.takes.itself?.taken(); on.stop.abort(); v.round = v.leave = null; v.loop = app.state.looping && app.state.loop || null;
    const pos = v.position, atStart = !v.playing && Math.abs(pos - on.spans[0][0]) < 1e-3, heard = on.songs[atStart ? 0 : on.heard ?? on.side], at = M.follow(heard, app.project, [pos, pos + 0.01])?.[0] ?? pos;
    // the gain last: a version that is taken over sets the volume, too
    v.update(app.project); v.setEvened(1);
    // when the next round is on its way to the engine already, only a new start takes it back
    if (own) { v.pause(); if (app.state.mode === 'song') { v.rest = v.home = at; v.tell('seek'); } }   // nobody has pressed Play: what the page began, the page ends
    else if (v.playing && !playsAnew) { if (app.state.mode !== 'song') { if (on.heard !== undefined) v.play(0).catch(() => {}); else v.changed(); } else if (Math.abs(at - pos) > 0.02 || on.heard !== undefined) v.play(at).catch(() => {}); else v.changed(); }
    else if (!v.playing && at !== pos && app.state.mode === 'song') { v.rest = v.home = at; v.tell('seek'); }
    this.takes.tell();
  }
}
