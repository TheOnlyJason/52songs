import { Engine, STOPS } from './engine.js';
import { compile, held, LATE } from './compile.js';
import { banded } from './mixer/groups.js';
import { Session, acts, perform, laneLevels, waysOf, SOON } from './session.js';
import { lengthOf } from './model.js';
import { without } from './players/feel.js';
import { Speaker } from './speakers.js';
import { Flow } from './flow.js';

const TICK = 40, AHEAD = 0.35, AHEAD_HIDDEN = 1.7, IDLE = 25, FADE = 0.05, NAP = 10;   // NAP: seconds without sound after which nothing begins again by itself: who opens a laptop in company does not want music
const near = (a, b) => Math.abs(a - b) < 1e-3, MOVES = /^(amp|note|cutoff|res|pan|detune|divisor|depth|pulse_width|sub_amp|mod_range)$/, STIFF = /-(piano|pluck)$/;
/** two layers that sound the same but for things that can be sent to the running one: those, or null when it has to begin anew */
const nudge = (a, b) => {
  if (a.def !== b.def || a.buf !== b.buf || Math.abs(a.dt - b.dt) > 1e-6 || JSON.stringify(a.ctl) !== JSON.stringify(b.ctl)) return null; const d = {};
  for (const k of new Set([...Object.keys(a.a), ...Object.keys(b.a)])) if (a.a[k] !== b.a[k]) { if (!MOVES.test(k) || b.a[k] === undefined || (STIFF.test(a.def) && k !== 'amp') || a.ctl.some(c => k in c.a)) return null; d[`${k}_slide`] = 0.03; d[k] = b.a[k]; } return d;
};

// AudioContext.currentTime stands still for as long as one piece of script runs: after a long one it is up to a tenth of a second old
const fresh = () => new Promise(r => setTimeout(r));

export class Player {
  constructor() { this.subs = new Set(); this.status = 'off'; this.playing = false; this.turn = 0; this.rest = 0; this.home = 0; this.loop = null; this.pattern = null; this.clip = null; this.volume = this.evened = 1; this.hint = 'playback'; this.flow = new Flow(); this.cut = null; this.stands = null; this.fingers = new Set(); this.round = null; this.runs = []; this.lights = []; this.lit = new Map(); this.gone = []; this.heard = []; this.voices = []; this.dips = []; this.glides = [];
    document.addEventListener('visibilitychange', () => this.playing && this.tick());   // hidden pages get few timer calls: send more at once
    for (const ev of ['touchend', 'pointerup', 'keydown']) document.addEventListener(ev, () => { if (this.status === 'loading' && this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {}); }, true);   // iPhone: sound may start when the finger goes up, not when it comes down
  }
  /** fn(what): 'status' (off, loading, ready, failed), 'play', 'stop', 'progress', 'seek' */
  on(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }
  tell(what) { for (const fn of [...this.subs]) fn(what); }

  load(project) { this.stop(true); this.retire(); this.project = project; this.levels = this.lv(project); this.rest = this.home = 0; this.loop = null; this.pattern = this.clip = null; this.live = this.coming = null; this.turned = 0; if (this.engine) { this.waking = null; if (this.status === 'loading') { this.status = 'off'; this.tell('status'); } } }
  /** the sound context, made inside a click: what it is to play can come later. false: this browser cannot */
  allow() {
    if (!this.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC || !window.AudioWorkletNode) { this.unfit = true; this.fail(new Error('this browser cannot play it')); return false; } this.ctx = new AC({ sampleRate: 44100, latencyHint: this.hint }); if (navigator.audioSession) navigator.audioSession.type = 'playback'; const c = this.ctx; c.onstatechange = () => { if (c === this.ctx) this.state(c.state); }; }   // iPhone: sound also in silent mode; a call or Siri takes the sound away: pause, or everything missed would play at once afterwards
    return true;
  }
  /** the system took the sound away, or gives it back: soon after, it goes on where it was, unless somebody pressed something meanwhile */
  state(now) {
    if (now !== 'running') { if (this.playing) { this.flow.lost = 0; this.tell('gap'); if (!this.playing) return; const { home } = this; this.pause(); this.cut = { at: Date.now(), turn: this.turn, home }; } return; }
    const { cut } = this; this.cut = null; if (cut && cut.turn === this.turn && Date.now() - cut.at < NAP * 1000) this.play(this.rest, { again: cut.home }).catch(() => {});
  }
  /** true while the sound stands still although it should run (flow.js): nothing is sent then. When it comes back, the song goes on where it was heard last, or with `onward` (a recording) where it would be by now */
  stuck() {
    const e = this.engine, now = e.now(), f = this.ctx.state === 'running' ? this.flow.look(this.ctx, now) : null; if (!f) { this.stands = null; return false; }
    if (this.stands === null) { this.stands = this.placeAt(now - (f.lost ?? f.back)); if (f.held) { this.tell('gap'); if (!this.playing) return true; if (!this.onward) this.purge().catch(() => {}); } }
    if (f.held) return true; if (this.onward) { this.stands = null; return false; } const at = this.stands, { home } = this; this.stands = null; if (f.back > NAP) { this.stands = at; this.pause(); return true; }
    this.play(at, { again: home }).catch(() => {}); return true;
  }
  /**
   * Make sound possible; call it from a click or key press. Loads the engine and the song's sounds on first use.
   * The audio context is made at once, inside the click, because browsers allow sound only there.
   */
  /** the engine alone, while the song that will play is still being made: with wake() the sounds of the one before would load first */
  rouse() { const { ctx } = this; if (!ctx || this.engine || this.building) return this.building; return this.building = this.made(ctx).finally(() => { this.building = null; }); }
  async made(ctx) { await (this.resuming || ctx.resume()); const e = await Engine.create(ctx); if (this.ctx !== ctx || this.engine) return void e.shutdown(); this.engine = e; if (this.first) this.compare(); }
  wake() {
    if (!this.allow()) return Promise.reject(this.error);
    if (this.ctx.state !== 'running') this.resuming = this.engine ? this.engine.sc.resume() : this.ctx.resume();
    clearTimeout(this.sleep); if (this.waking) return this.waking;
    this.status = 'loading'; this.progress = 0; this.tell('status');
    const project = this.project, job = this.waking = (async () => {
      try {
        await this.resuming; await this.building?.catch(() => {}); if (!this.engine) { const { ctx } = this, made = await Engine.create(ctx); if (this.ctx === ctx) this.engine ||= made; if (this.engine !== made) made.shutdown(); if (this.ctx !== ctx) return this.waking || this.wake(); if (this.first) this.compare(); }
        if (!this.meter) { this.meter = this.ctx.createAnalyser(); this.meter.fftSize = 1024; this.engine.sc.node.connect(this.meter); this.wave = new Float32Array(1024); this.speaker = new Speaker(this.ctx, this.engine.sc.node); this.speaker.set(this.place); }
        await this.engine.prepare(project, (n, of) => { if (this.waking === job) { this.progress = n / of; this.tell('progress'); } }, { late: true, quick: this.trying });
        if (this.waking !== job) return this.waking || this.wake(); if (!this.engine.ready(this.project)) { if (this.waking === job) this.waking = null; return this.wake(); }   // another song, or a version with other sounds, was opened meanwhile
        this.fresh(); this.status = 'ready'; this.tell('status'); this.idle();
      } catch (e) { if (this.waking === job) { this.waking = null; if (!this.engine) { this.ctx?.close().catch(() => {}); this.ctx = null; } this.fail(e); } throw e; }   // a sound context remembers a file that did not come: the next try needs a new one
    })();
    return job;
  }
  /** a sound that follows the finger at once, for playing live: that takes another sound context, and the engine again. It stays until relax() */
  async quick() { if (this.hint !== 'interactive') this.renewed('interactive'); return this.wake(); }
  /** back to longer blocks when nobody plays by hand any more: with short ones a device drops sound at half the work. Only while nothing plays */
  async relax() { if (this.hint !== 'interactive' || this.sounding) return; this.renewed('playback'); return this.wake(); }
  renewed(hint) { this.hint = hint; const { ctx, engine } = this; if (!ctx) return; if (this.playing) this.pause(); this.turn++; this.status = 'off'; this.ctx = this.engine = this.session = this.waking = this.meter = this.speaker = this.live = this.coming = null; clearTimeout(this.sure); this.gone = []; setTimeout(() => { try { engine?.shutdown(); } catch { /* gone already */ } ctx.close().catch(() => {}); }, 400); }
  fail(e) { this.error = e; this.status = 'failed'; this.tell('status'); }
  idle() { clearTimeout(this.sleep); if (!this.playing) this.sleep = setTimeout(() => { if (!this.playing && this.engine) this.engine.sc.suspend(); }, IDLE * 1000); }

  /** a new set of mixers and effects to play into, in place of the one before. While the sounds of the newest version are on their way, it is the one before */
  fresh() { this.retire(); const e = this.engine, p = e.ready(this.project) ? this.project : this.coming && this.live; if (!p) { this.waking = null; return; } if (p === this.project) this.coming = null; this.live = p; e.tidy(p); this.voices = []; this.session = new Session(p, { bufs: e.bufs, alloc: e.alloc }); this.session.loud = this.output; this.session.spare = this.spare; e.send(this.session.open(this.lv(p))); this.used = false; this.heard = []; if (this.metering) { this.hear(); e.send(this.session.watch()); this.looks(e.now() + 0.02); } this.tell('fresh'); }
  retire() { const s = this.session; if (!s) return; this.session = null; const e = this.engine; this.surely(s.fade(FADE)); setTimeout(() => { if (this.engine === e) this.surely(s.close()); }, FADE * 2000 + 40); }   // another engine has other sounds under the same numbers
  /** drop everything that is on its way to the engine. That can hit the messages that end an old set, too, and the set would run on for good: they are sent again after every purge, until there has been none for a second */
  async purge() { const e = this.engine; await e.sc.purge(); if (this.engine === e) this.surely(); }
  surely(m) { this.gone = [...this.gone, ...(m || [])].slice(-400); const now = m || this.gone; if (now.length) this.engine.send(now); clearTimeout(this.sure); this.sure = setTimeout(() => { this.gone = []; }, 1000); }

  /**
   * A ready-made recording of the song's first bars, for the press of a button: it sounds at once and goes round until the engine is there, which takes over at the next bar line (play()).
   * To be called inside the click. load: a promise of {buffer, at} (firsts.js). It lasts over the opening of the new song, as long as `kept` is set.
   */
  begin(load, { beats, bpm, from = 0, kept = true, round = true }) {
    if (this.place || !this.allow()) return null; if (this.playing) this.pause(); this.endFirst(); const { ctx } = this, f = this.first = { beats, spb: 60 / bpm, from, kept, round }; if (ctx.state !== 'running') this.resuming = this.engine ? this.engine.sc.resume() : ctx.resume(); if (this.engine) this.compare();
    return load.then(async x => { await fresh(); if (!x || this.first !== f || this.playing) return; f.gain = ctx.createGain(); f.gain.gain.value = this.output; f.gain.connect(ctx.destination); f.src = ctx.createBufferSource(); f.src.buffer = x.buffer; f.src.loop = round; f.src.loopStart = x.at; f.src.loopEnd = x.at + beats * f.spb; f.src.connect(f.gain); f.t0 = ctx.currentTime + 0.03; f.src.start(f.t0, x.at); this.tell('play'); }).catch(() => {});
  }
  endFirst(at) { const f = this.first; if (!f) return; if (!f.src) { this.first = null; return; } const t = at ?? this.ctx.currentTime + 0.005, g = f.gain.gain; g.setValueAtTime(this.output, t); g.linearRampToValueAtTime(0, t + 0.008); f.src.stop(t + 0.02); if (at) f.until = at; else this.first = null; }
  /** the person wants silence, also while the new song is still being opened, which stops the one before it */
  quit(back) { this.turn++; const f = this.first; if (f && !f.kept) this.rest = back ? f.from : this.position; this.endFirst(); this.tell('stop'); }
  get sounding() { return this.playing || this.first?.t0 !== undefined; }
  /** The engine goes by the computer's clock, everything else by that of the sound card, and nothing tells how far they are apart: it depends on the device. So both play one short signal that nobody can hear, and an analyser sees them side by side. Resolves with seconds, without what send() made up for (Engine.early), or null */
  async measured() {
    const { engine: e, ctx } = this, wait = ms => new Promise(r => setTimeout(r, ms)), R = ctx.sampleRate; try {
      await e.prepare({ scale: { beep: [] }, samples: {}, tracks: [], patterns: [], clips: [] }); const a = ctx.createAnalyser(), x = new Float32Array(a.fftSize = 8192), one = ctx.createBuffer(1, 1, R); one.getChannelData(0)[0] = -0.01; e.sc.node.connect(a);
      let had = null; try { for (let k = 0; k < 8; k++) {
        let d = Infinity; for (let i = 0; i < 12; i++) { d = Math.min(d, e.now() - ctx.currentTime); await wait(3); } const at = Math.ceil((ctx.currentTime + 0.07) * R) / R, T = at + d, s = ctx.createBufferSource(); s.buffer = one; s.connect(a); s.start(at); e.send([['/s_new', 'sonic-pi-beep', e.alloc.node(), 1, 0, 'note', 120, 'amp', 3e-5, 'attack', 0, 'sustain', 0.002, 'release', 0, 'out_bus', 0]], T); const { early } = e;
        for (let i = 0; i < 30; i++) { await wait(10); if (ctx.currentTime > at + 0.06) break; } a.getFloatTimeDomainData(x); const own = x.findIndex(v => v < -0.005), its = x.findIndex((v, i) => Math.abs(i - own) > 1 && Math.abs(v) > 3e-6); let end = its; for (let i = its; i >= 0 && i < x.length; i++) if (Math.abs(i - own) > 1 && Math.abs(x[i]) > 3e-6) end = i;
        if (own < 0 || its < 0 || end - its > 0.015 * R) { had = null; continue; } const apart = T + early - at - (its - own) / R; if (had !== null && Math.abs(apart - had) < 0.0035) { this.far = d; return (apart + had) / 2; } had = apart;   // something else came out of the engine just then: only a short sound by itself counts, and only when two agree
      } } finally { e.sc.node.disconnect(a); }
    } catch { /* then it begins as usual */ } return null;
  }
  /** `apart` is known soon and becomes more exact as long as the first sound plays alone: the engine still moves by some hundredths of a second in its first two seconds */
  async compare() {
    const on = this.first; this.apart = this.measured(); await this.apart;
    while (this.first === on && !this.playing) { const again = await this.measured(); if (again !== null && this.first === on) this.apart = Promise.resolve(again); await new Promise(r => setTimeout(r, 200)); }
  }
  /** `turn` counts what was asked for: whoever comes back from waiting and finds a later wish leaves it at that */
  async play(from, { wait = 0, again } = {}) {   // wait: seconds of silence before it, for a count-in. again: nobody asked for it, the sound was away and goes on; where Stop leads back to
    if (this.playing && again === undefined) this.tell('jump');
    if (again === undefined) this.leave?.();
    const turn = ++this.turn, r0 = this.region, ahead = this.begun; if (!this.engine && !wait && !this.first && ahead?.project === this.project && !this.pattern && near(from ?? this.rest, ahead.from) && (!r0 || (ahead.from >= r0[0] && ahead.from + ahead.beats <= r0[1] + 1e-3))) { from = undefined; this.begin(Promise.resolve(ahead), { ...ahead, bpm: this.project.bpm, kept: false, round: false }); } const on = from === undefined && !wait && this.first; if (!on) this.endFirst(); const awake = async () => { for (;;) { const w = this.wake(); await w; await this.resuming; if (turn !== this.turn) return false; if (this.session) return true; if (this.waking === w) this.waking = null; } }; if (!await awake()) return;   // a version with other sounds can come while it waits
    if (this.pattern && !this.has(this.live, this.pattern) && this.has(this.project, this.pattern)) { await this.engine.prepare(this.project); if (turn !== this.turn || !await awake()) return; if (this.engine.ready(this.project)) this.take(); }
    const r = this.region; from ??= this.rest; let apart = null; if (on && on === this.first) { apart = on.src ? await this.apart ?? null : null; if (apart !== null && Math.abs(this.engine.now() - this.ctx.currentTime - this.far) > 0.08) apart = await this.measured(); if (turn !== this.turn) return;   // the sound stopped since then, as when headphones connect: the clocks are further apart now
      if (apart === null) this.endFirst(); }
    if (r) from = from >= r[1] - 1e-3 || from < r[0] ? r[0] : from; else if (from >= this.end - 1e-3 && !this.endless) from = 0;
    this.halt(); clearTimeout(this.sleep); this.playing = true; this.rest = from; this.home = r ? r[0] : again ?? from;
    if (this.used) { await this.purge(); if (turn !== this.turn) return; this.fresh(); if (!this.session && !await awake()) return; }
    this.used = true; let first, at; do {   // on a slow device making the notes ready takes longer than expected: then it is the bar after
      if (apart !== null) { const bar = this.project.bar, k = Math.ceil((this.ctx.currentTime + 0.25 - on.t0) / (bar * on.spb)); at = on.t0 + k * bar * on.spb; this.rest = from = on.from + (on.round ? k * bar % on.beats : k * bar); } first = this.run(from, 0);
      if (apart !== null) { await fresh(); if (turn !== this.turn) return; }
    } while (apart !== null && at - this.ctx.currentTime < 0.18); if (apart !== null) this.endFirst(at);
    this.engine.hold(); first.t0 = apart !== null ? at + apart - this.engine.early : this.engine.now() + 0.12 + this.engine.lead() + wait; this.runs = [first]; this.timer = setInterval(() => this.tick(), TICK); this.tick(); this.tell('play'); return first;   // with 0.06 s the first note came up to 25 ms late now and then
  }
  has(p, id) { return Boolean(p?.patterns.some(q => q.id === id)); }
  /** the loop that plays alone: the open one, or the one before it until the version that has it sounds */
  get alone() { return !this.pattern || this.has(this.song, this.pattern) ? this.pattern : this.has(this.song, this.lone) ? this.lone : null; }
  get region() { const id = this.alone; if (this.pattern) { const p = this.song.patterns.find(q => q.id === id); if (!p) return null; const has = k => k.p === id, c = this.song.tracks.find(t => t.id === p.track)?.kind === 'audio' && (this.song.clips.find(k => k.id === this.clip && has(k)) || this.song.clips.find(has)); return [0, c ? c.len : p.len]; } return this.loop; }
  get end() { return lengthOf(this.song); }
  /** the version that sounds. While the sounds of a new one are still being loaded, the one before goes on */
  get song() { return this.playing && this.live ? this.live : this.project; }

  run(from, t0, chase = true, past = from, on = false) {
    const r = this.region, to = r && from < r[1] - 1e-3 ? r[1] : Infinity, p = this.song, c = compile(p, { pattern: this.lone = this.alone, clip: this.clip, from, to, chase, past, on }), has = new Set((c.lines || []).map(l => l.track));
    for (const track of this.session.curve.keys()) if (!has.has(track)) (c.lines ||= []).push({ t: from - 0.012 / c.spb, track, v: null, d: 0.03, first: true });
    return { from, to, t0, past, spb: c.spb, pass: this.passes = (this.passes || 0) + 1, list: acts(c), i: 0, end: to < Infinity ? to : Math.max(c.end, Math.min(this.end, c.end + 8)) };
  }
  tick() {
    if (this.playing && this.runs.length && this.stuck()) return; const e = this.engine, until = e.now() + (document.hidden ? AHEAD_HIDDEN : this.ahead ?? AHEAD) + e.lead(); if (!this.playing || !this.runs.length) return;
    { const m = this.session.sweep(e.now()); if (m.length) e.send(m); } if (this.dirty && this.sent) this.splice();
    for (let guard = 0; guard < 500; guard++) {
      const r = this.runs[this.runs.length - 1], time = b => r.t0 + (b - r.from) * r.spb;
      while (r.i < r.list.length) {
        const a = r.list[r.i], t = time(a.t); if (t >= until) break;
        if ((a.t >= r.to - 1e-6 && a.k !== 3) || (a.k === 1 && t < e.now() - 0.05)) { r.i++; continue; }   // past the repeated part, or missed while the computer stood still: not all of it at once now
        if (a.line && !a.line.first && r.to < Infinity && a.t > r.to - 0.013 / r.spb) { r.i++; continue; }   // it would come after the first level of the next round, which is sent 12 ms early
        if (a.k === 3 && r.to < Infinity && a.t > r.to) { r.i++; continue; }
        if (a.line && this.held?.has(a.line.track)) { r.i++; continue; }
        if (this.sparing && a.k === 1 && a.n && this.levels[a.n.track] === 0) { this.lights.push({ t, track: a.n.track, v: Math.min(a.n.note.v ?? 1, 1.2) }); r.i++; continue; }
        const was = a.line && this.session.curve.get(a.line.track); for (const [dt, m] of perform(a, this.session, t)) if (m.length) e.send(m, t + dt);
        if (a.line) { this.glides.push({ t, line: a.line, was }); if (this.glides.length > 6000) this.glides.splice(0, 3000); }
        if (a.k === 1 && a.n) this.keep(a.n, r, t); else if (a.dip) { this.dips.push({ t, track: a.dip }); if (this.dips.length > 200) this.dips.splice(0, 100); }
        if (a.k === 1 && a.n) this.lights.push({ t, track: a.n.track, v: Math.min(a.n.note.v ?? 1, 1.2) });
        r.i++;
      }
      this.sent = until; if (r.to === Infinity || time(r.to) >= until) break;
      const t1 = time(r.to), kd = 2; for (const k of this.session.timed) if (!this.fingers.has(k)) e.send(this.session.closeInst(k), this.ringing(k, t1) + kd);
      this.round?.(t1); const next = this.run(this.region ? this.region[0] : r.to, t1); this.wind(next, t1); this.runs.push(next); if (this.runs.length > 4) this.runs.shift();
    }
    const r = this.runs[this.runs.length - 1]; if (!this.endless && r.to === Infinity && r.i >= r.list.length && e.now() > r.t0 + (r.end - r.from) * r.spb + 0.4) this.stop();
  }
  /** time effects that are under way at time t, where the song goes on with `run`: they end, unless that has them too. on: at the same place of the song */
  wind(run, t, on) { const has = new Map(run.list.filter(a => a.tape?.first && a.t < run.from + 1e-3).map(a => [a.tape.lane, a.tape.text])); if (on) for (const [lane, s] of this.session.tapes) if (has.get(lane) === s.text) has.set(lane, null); const m = this.session.rewind(t, new Set(has.keys()), on && new Set([...has].filter(([, x]) => x === null).map(([l]) => l))); if (m.length) this.engine.send(m, t); }
  /** remember a note that is on its way, with the synths it became, until it has ended */
  keep(n, r, t) { const end = t + (n.end - n.t) * r.spb, at = n.was?.t ?? n.t, layers = n.was?.layers || n.layers, ids = layers.map((_, k) => n.ids[n.was ? n.layers.findIndex(la => la.k === k) : k]); this.session.busy(n.lane, end); this.voices.push({ n, ids, t, t0: t - (n.t - at) * r.spb, end, pass: r.pass, at, layers, lane: n.lane }); if (this.voices.length > 600 || this.voices[0].end < t - 2) { const now = this.engine.now() - 0.1; this.voices = this.voices.filter(v => v.end > now); } }
  /** a hand on a knob while the song plays: it is heard at once, also where a curve or a movement tells the knob something else, until release() */
  hold(id, key, v) {
    const k = key === 'vol' ? id : `${id}|${key}`; if (!this.session) return; (this.held ||= new Map()).set(k, v); const now = this.engine.now(); for (const g of this.glides) if (g.line.track === k && g.t > now) this.engine.send(this.session.bend(k, v, 0.03), g.t + 0.0004); const m = this.session.bend(k, v, 0.03); if (m.length) this.engine.send(m);
  }
  /** where a knob that moves is at this moment: what was sent for it lies up to a third of a second ahead */
  knobAt(id, key) { const k = `${id}|${key}`, now = this.engine?.now() ?? 0; for (let i = this.glides.length - 1; i >= 0; i--) { const g = this.glides[i]; if (g.line.track === k && g.t <= now) return g.line.v ?? undefined; } return undefined; }
  /** these effects rest while one listens, on a device that cannot keep up: ['bass/2', ...]. [] brings all of them back */
  relieve(keys) { const now = new Set(keys), was = this.spare || new Set(); if (now.size === was.size && keys.every(k => was.has(k))) return; this.spare = now; if (this.session) { const m = this.session.relieve(now); if (m.length) this.engine.send(m); } this.tell('spare'); }
  release(id, key) { const k = key === 'vol' ? id : `${id}|${key}`; if (!this.held?.delete(k)) return; if (this.playing) this.dirty = true; else this.session?.hold(k, null); }
  /** the project changed while playing: keep what is already on its way, continue with the new version after it. Notes that are being held go on when the new version holds them too, follow it when only their level or pitch is another, and make way for its own otherwise */
  splice() {
    const e = this.engine, r = this.runs[this.runs.length - 1], T = Math.max(this.sent, this.turned || 0, r.t0, e.now() + 0.02 + e.lead()), at = Math.max(r.from + (T - r.t0) / r.spb, r.from); this.dirty = false;
    const reg = this.region, from = reg && at >= reg[1] ? reg[0] : at, n = this.run(from, T, from === at, from === at ? r.past : from, from === at && at > r.from + 1e-6), kept = new Set(n.list.filter(a => a.k === 0).map(a => a.i.key));
    for (const k of this.session.timed) if (!kept.has(k) && !this.fingers.has(k)) e.send(this.session.closeInst(k), this.ringing(k, T) + 2);
    for (const a of n.list) if (a.line?.first && from === at) a.t = from; else if (a.k > 2) a.t = Math.max(a.t, from + (this.ringing(a.i.key, 0) - T) / n.spb + 1 / n.spb); n.list.sort((a, b) => a.t - b.t || a.k - b.k);
    this.wind(n, T, from === at); if (from === at) { n.pass = r.pass; n.list = this.meet(n.list, at, T, r); } r.stop = T; this.runs.push(n); if (this.runs.length > 4) this.runs.shift();
  }
  /** when the last note that plays through this effect has died away, T at the earliest */
  ringing(key, T) { for (const v of this.voices) if (v.end > T && typeof v.n.unit === 'string') for (const k of this.session.around(v.n.unit)) if (k === key) T = v.end; return T; }
  /** the notes of a new version that begins at beat `at`, time T, without those that sound already */
  meet(list, at, T, r) {
    const e = this.engine, own = this.voices.filter(v => v.pass === r.pass && v.end > T - 0.05 && v.ids.some(Boolean)), taken = new Set(), over = new Set(), one = (n, m) => n.track === m.track && n.note.i === m.note.i && near(n.on ?? n.t, m.on ?? m.t) && (n.clip === m.clip || (n.note.n === m.note.n && (n.note.x || 0) === (m.note.x || 0))), same = (v, n, t) => !taken.has(v) && v.n.track === n.track && (near(v.at, t) || (v.n.on !== undefined && one(v.n, n)));
    const text = l => JSON.stringify(l.map(la => [la.def, la.buf, la.dt, la.a, la.ctl]), (k, x) => typeof x === 'number' ? Math.round(x * 1e5) / 1e5 : x), late = list.filter(a => a.k === 1 && a.n && a.n.was), lanes = this.session.lanes, home = v => v.lane === lanes.get(v.n.track);
    for (const a of list) if (a.k === 1 && a.n && !a.n.was && a.n.t < at + 1e-3) { const v = own.find(v => same(v, a.n, a.n.t) && text(v.layers) === text(a.n.layers)); if (v) { taken.add(v); over.add(a); } }   // on the very edge: sent already
    // the feel moves notes: what sounded already does not come again, and what was still to come is not lost, wherever the new version has it
    const waits = r.list.slice(r.i).filter(a => a.k === 1 && a.n && !a.n.was), done = this.voices.filter(v => v.pass === r.pass && !v.n.was), moved = n => n.on !== undefined && !near(n.on, n.t);
    for (const a of list) if (a.k === 1 && a.n && !a.n.was && !over.has(a) && (a.n.edge ? !waits.some(w => one(w.n, a.n)) : done.some(v => (moved(v.n) || moved(a.n)) && one(v.n, a.n)))) over.add(a);
    for (const exact of [true, false]) for (const a of late) {
      if (over.has(a)) continue; const { was, unit } = a.n, v = own.find(v => same(v, a.n, was.t) && home(v) && v.n.unit === unit && v.layers.length === was.layers.length && (exact ? text(v.layers) === text(was.layers) : v.layers.every((la, k) => nudge(la, was.layers[k])))); if (!v) continue;
      taken.add(v); over.add(a); if (!exact) { v.layers.forEach((la, k) => { const d = nudge(la, was.layers[k]), id = v.ids[k]; if (id && Object.keys(d).length && this.lasts(v, k, T)) e.send([['/n_set', id, ...Object.entries(d).flat()]], this.soonest(v, la, T)); }); v.layers = was.layers; }
    }
    for (const v of own) if (!taken.has(v) && v.at + v.n.note.l > at + LATE) { let some = false; v.layers.forEach((la, k) => { const id = v.ids[k]; if (!id || !this.lasts(v, k, T)) return; some = true; const t = this.soonest(v, la, T); e.send([['/n_set', id, 'amp_slide', 0.03, 'amp', 0]], t); e.send([['/n_free', id]], t + 0.05); }); if (some) v.end = T; }
    const quiet = new Set([...over].filter(a => !a.n.was).map(a => a.n)); return list.filter(a => !over.has(a) && !(a.dip && quiet.has(a.of)));
  }
  /** is this layer of a sounding note still being held at time T, long enough to do something about it? */
  lasts(v, k, T) { const la = v.layers[k]; return held(la) > 0 && v.t0 + la.dt + held(la) > T + 0.08; }
  /** when a sounding note can be told something: not before it has begun */
  soonest(v, la, T) { return Math.max(T, v.t + SOON, v.t0 + la.dt + SOON); }
  /** sounds that were missing are there now: they come in while the song goes on */
  renew() { const e = this.engine; if (!e) return; e.lost.clear(); if (!this.playing) { this.waking = null; return; } this.again = true; if (!this.coming) this.bring(); }
  forget(src) { const e = this.engine; if (e) { for (const [s, from] of e.from) if (from === src) e.drop(s); e.lost.add(src); } }
  halt() { this.met = undefined; this.engine?.free(); this.flow.reset(); this.stands = null; this.cut = null; clearInterval(this.timer); this.playing = false; this.voices = []; this.dips = []; this.glides = []; this.runs = []; this.sent = 0; this.dirty = false; this.lights = []; }
  pause() { if (!this.playing) { this.turn++; if (this.first && !this.first.kept) this.quit(); return; } this.rest = this.position; this.hush(); }
  stop(quiet) { const was = this.playing; this.turn++; this.rest = was ? this.home : this.region ? this.region[0] : 0; if (was) this.hush(); else if (this.first && !this.first.kept) this.quit(true); else if (!quiet) this.tell('seek'); }
  hush() { this.endFirst(); const turn = ++this.turn; this.halt(); this.purge().then(() => { if (turn === this.turn && this.session) this.fresh(); }); this.idle(); this.tell('stop'); }
  seek(beat) { const b = Math.max(0, beat); this.rest = b; if (this.playing) this.play(b).catch(() => {}); else this.tell('seek'); }

  get position() {
    const f = this.first; if (f?.t0 !== undefined) { const t = this.ctx.currentTime - this.latency; if (f.until === undefined || t < f.until) return this.met = f.from + (f.round ? Math.max((t - f.t0) / f.spb, 0) % f.beats : Math.max((t - f.t0) / f.spb, 0)); if (this.playing) this.first = null; }
    if (!this.playing || !this.runs.length) return this.rest;
    if (this.stands !== null) return this.stands; const b = this.placeAt(this.engine.now()); if (this.met === undefined) return b;
    // the clocks of recording and engine are read apart: at the join the playhead waits a moment instead of stepping back
    if (b < this.met && this.met - b < 0.5) return this.met; this.met = undefined; return b;
  }
  placeAt(now) {
    const t = now - this.latency; let r = this.runs[0]; for (const x of this.runs) if (x.t0 <= t) r = x;
    return Math.max(r.from, Math.min(r.from + (t - r.t0) / r.spb, r.to));
  }
  /** how long a sound is on its way to the loudspeaker. Never ask Firefox: there the question can freeze the whole page while the engine computes */
  get latency() { return !this.ctx ? 0 : STOPS ? this.ctx.outputLatency || this.ctx.baseLatency || 0 : 0.045; }

  /** the project was edited, or another version of it takes its place: it is heard from the next moment on, without a stop. Sounds that are not there yet are loaded first; until then the version before goes on */
  own = g => banded(g) || Boolean(this.session?.lanes.has(g.id));
  lv(p) { return laneLevels(p, this.own); }
  update(project) {
    const old = this.project; this.project = project; if (old === project) return; const now = this.levels = this.lv(project); if (!this.session) { if (this.status === 'ready' && !this.engine.ready(project)) this.waking = null; return; }
    // where an instrument goes another way, its level has to wait until that way is there
    if (!this.live || waysOf(this.live, this.own) === waysOf(project, this.own)) this.levelled(now); if (this.engine.ready(project)) return this.take();
    if (!this.playing) { this.waking = null; this.coming = null; this.retire(); return; }
    if (!this.coming) this.bring();
  }
  /** the notes of instruments that are muted, or not solo, are not computed (mixer/relief.js): nobody hears them. The price: one that is switched on again comes in a third of a second later */
  spares(on) { if (Boolean(this.sparing) === on) return; this.sparing = on; if (!on && this.playing) this.dirty = true; }
  levelled(now) { if (this.sparing && this.playing && [...this.session.lanes].some(([id, l]) => l.level === 0 && now[id] > 0)) this.dirty = true; const at = Math.max(this.engine.now(), (this.turned || 0) + SOON); for (const [id, lane] of this.session.lanes) if (now[id] !== undefined && now[id] !== lane.level) this.engine.send(this.session.level(id, now[id]), at); }
  /** The glides of volume curves are sent ahead. When `change` makes new channels at time `at`, those still to come were sent to the channels before: they are sent again */
  anew(at, change) {
    const s = this.session, later = this.glides.filter(g => g.t > at), first = new Map(); for (const g of later) if (!first.has(g.line.track)) first.set(g.line.track, g.was); for (const [track, v] of first) s.hold(track, v);
    change(); for (const { t, line } of later) { const m = s.bend(line.track, line.v, line.d); if (m.length) this.engine.send(m, Math.max(t, at + SOON)); }
  }
  /** the mixer panel is open: `loud` (channel -> {l, r, t}: highest levels of the last 24th of a second, before the song's own level) and `gain` ({comp, dip}: factors) of the channel it looks at */
  meters(on) {
    if (Boolean(this.metering) === on) return; this.metering = on; this.loud ||= new Map(); const e = this.engine, s = this.session; if (!on) this.seen = null; if (!s) return; this.hear();
    e.send(on ? s.watch() : s.unwatch(), Math.max(e.now() + 0.01, (this.turned || 0) + SOON)); if (on) this.looks(e.now() + 0.03);
  }
  hear() {
    const e = this.engine; e.sc.send('/notify', this.metering ? 1 : 0); if (e.heard) return; e.heard = true;
    e.sc.on('in', m => { const s = this.session; if (!s?.meters) return; if (m[0] === '/studio/level') { const id = s.meters.get(m[2]); if (id) { const t = performance.now(), own = id === 'mix' ? v => s.capped(v) : v => v, o = this.loud.get(id), both = o && t - o.t < 25; this.loud.set(id, { l: both ? Math.max(o.l, own(m[3])) : own(m[3]), r: both ? Math.max(o.r, own(m[4])) : own(m[4]), t }); } } else if (m[0] === '/studio/limit') { if (s.end?.id === m[1] || s.mixChain.units.some(u => u.id === m[1])) this.limit = { by: -20 * Math.log10(Math.max(1 - m[3], 1e-3)), t: performance.now() }; } else if (m[0] === '/studio/gain' && s.seen?.strip === m[1]) this.gain = { comp: m[3], dip: m[4], t: performance.now() }; });
  }
  look(id) { if (this.seen === id) return; this.seen = id; this.gain = null; if (this.session?.meters) this.looks(this.engine.now() + 0.01); }
  looks(at) { const m = this.session.look(this.seen ?? null); if (m.length) this.engine.send(m, Math.max(at, (this.turned || 0) + SOON)); }
  scope() { return this.session?.seen ? this.engine.sc.getScope(0, 4096) : null; }
  async bring() {
    const turn = this.coming = {}; let wrong; try { while (this.coming === turn && !this.engine.ready(this.project)) { const p = this.project; await this.engine.prepare(p, undefined, { late: true }); if (p === this.project && !this.engine.ready(p)) break; } } catch (e) { wrong = e; }
    if (this.coming !== turn) return; this.coming = null; if (!this.session) return; if (wrong) { this.waking = null; this.fail(wrong); setTimeout(() => { if (this.session && this.playing && !this.coming && !this.engine.ready(this.project)) this.bring(); }, 5000); return; } if (this.status === 'failed') { this.status = 'ready'; this.tell('status'); } this.take();
  }
  take() {
    const old = this.live, p = this.project, e = this.engine; this.coming = null; if (this.again) { this.again = false; this.dirty = this.playing; } if (old === p) return; this.live = p; const s = this.session, t = this.turned = Math.max(e.now() + 0.02 + e.lead(), this.turned || 0), strips = new Map([...s.lanes].map(([id, l]) => [id, l.chain.strip])); this.anew(t, () => { for (const [dt, m] of s.turn(p, this.lv(p), t)) if (m.length) e.send(m, t + dt); }); this.levelled(this.levels = this.lv(p)); if (s.meters) this.looks(t + SOON);
    if (this.playing) { const T = t + 2 * SOON, r = this.runs.findLast(x => x.t0 <= T) || this.runs[0], m = r ? s.sync(r.from + (T - r.t0) / r.spb) : []; if (m.length) e.send(m, T); }
    for (const d of this.dips) if (d.t > t + SOON && s.lanes.has(d.track) && strips.get(d.track) !== s.lanes.get(d.track).chain.strip) e.send(s.dip(d.track).slice(0, 1), d.t);   // ducking that was on its way to the channel before
    const goes = q => [q.mix, ...q.groups || [], ...q.tracks].map(o => o?.moves ? o : o?.lines), was = goes(old);   // a movement goes on from where its knob stands: it hears of everything in its channel
    const only = old.clips === p.clips && was.length === goes(p).length && goes(p).every((o, i) => o === was[i]) && old.times === p.times && old.patterns === p.patterns && old.bpm === p.bpm && old.tracks.length === p.tracks.length && ![old, p].some(q => q.tracks.some(t => t.duck)) && p.tracks.every((t, i) => { const o = old.tracks[i]; return o === t || (o.id === t.id && o.group === t.group && (o.tr || 0) === (t.tr || 0) && o.fx === t.fx && o.voices === t.voices); });   // nothing but levels, tone and effects of the channels
    if (this.playing && !only) this.dirty = true; else if (!this.playing) { const m = this.session.sweep(e.now()); if (m.length) e.send(m); }
  }
  // messages for time t are sent ahead of it, so what is told before then must not touch the round that still sounds
  join(project, loop, gain, t) {
    const e = this.engine; this.project = this.live = project; this.levels = this.lv(project); this.coming = null; this.dirty = false; this.loop = loop; this.evenedBefore = this.evened; this.evened = gain; this.turned = t;
    for (const [dt, m] of this.session.turn(project, this.levels, t, true)) if (m.length) e.send(m, t + dt); if (this.session.meters) this.looks(t + SOON); this.levelled(this.levels); e.send(this.session.volume(this.output), t);
  }
  /** repeat [a, b) of the song, or null; loop mode: play one loop alone (clip: the block it was opened from) */
  setLoop(range) { this.loop = range; this.changed(); }
  setPattern(id, clip = null) {
    if (id === this.pattern && clip === this.clip) return; const was = this.pattern; if (!was && id) this.songAt = this.position; this.pattern = id; this.clip = clip; if (!was !== !id) this.rest = this.home = id ? 0 : this.songAt || 0;
    if (this.playing) { if (!was !== !id) this.play(this.rest).catch(() => {}); else this.dirty = true; return; }
    if (id && this.region && this.rest >= this.region[1] - 1e-3) this.rest = this.home = 0; this.tell('seek');   // a shorter loop than the one before
  }
  changed() { if (!this.playing) return; const p = this.position, r = this.region; if (r && (p < r[0] || p >= r[1])) this.play(r[0]).catch(() => {}); else this.dirty = true; }
  setVolume(v) {
    this.volume = v; if (this.first?.gain && this.first.until === undefined) this.first.gain.gain.value = this.output; this.tell('volume'); if (!this.session) return; const e = this.engine, ahead = this.turned > e.now(); if (ahead) e.send(this.session.volume(v * (this.evenedBefore ?? this.evened))); e.send(this.session.volume(this.output), ahead ? this.turned + SOON : undefined);
  }
  /** id: one of PLACES in speakers.js, or null. No file ever changes by it */
  setPlace(id) { this.place = id || null; this.speaker?.set(this.place); this.tell('place'); }
  setEvened(g) { if (g === this.evened) return; this.evened = g; if (this.session) this.engine.send(this.session.volume(this.output), Math.max(this.engine.now(), (this.turned || 0) + SOON)); }
  get output() { return this.volume * this.evened; }

  /** a song of this one note, with effects of its own */
  single(clip, note, track) {
    const p = this.live && this.playing ? this.live : this.project, e = this.engine, c = clip || { t: 0 }, at = Math.max(0, c.t + (note.t || 0)), tmp = { ...without(p), patterns: [{ id: '~', track, len: 1e3, notes: [{ ...note, t: 0 }] }], clips: [{ ...c, id: '~', p: '~', t: at, len: Math.max(note.l || 0, 1), off: 0, mute: false }] }, comp = compile(tmp, { from: at, level: false, plain: true }); if (!this.playing) this.used = true;
    const keys = new Map(comp.insts.map((i, n) => [i.key, `${i.key}~${e.alloc.nextNode + n}`])); comp.insts.forEach(i => { i.key = keys.get(i.key); if (typeof i.up === 'string') i.up = keys.get(i.up); }); comp.notes.forEach(n => { n.unit = keys.get(n.unit) ?? n.unit; }); return { comp, at };
  }
  /** a key goes down: the note sounds at once and until let() gets what this returns. null: nothing to play it with yet */
  press(clip, note, track) {
    this.touched = performance.now(); const s = this.session, e = this.engine; if (!s || this.status !== 'ready') return null; if (this.ctx.state !== 'running') this.wake(); clearTimeout(this.sleep); const { comp, at } = this.single(clip, { ...note, l: 32 }, track), now = e.now(), on = [];
    for (const a of acts(comp)) { if (a.k > 2) continue; for (const [dt, m] of perform(a, s)) if (m.length) { const t = now + (a.t - at) * comp.spb + dt; e.send(m, dt > 0 || a.t > at ? t : undefined); } if (a.k === 1 && a.n) { a.n.layers.forEach((la, k) => { if (a.n.ids[k] && held(la)) on.push({ id: a.n.ids[k], t: now + (la.dt || 0), rel: Math.min(Math.max(la.a.release || 0, 0.05), 2) }); }); } }
    this.lights.push({ t: now, track, v: note.v ?? 1 }); for (const i of comp.insts) this.fingers.add(i.key); return { on, ends: acts(comp).filter(a => a.k > 2), s, at, spb: comp.spb, now };
  }
  let(h) { const e = this.engine; for (const a of h?.ends || []) this.fingers.delete(a.i.key); if (!h || h.s !== this.session || !e) return; const now = e.now(); let last = now; for (const { id, t, rel } of h.on) { const at = Math.max(now, t + SOON); e.send([['/n_set', id, 'amp_slide', rel, 'amp', 0]], at); e.send([['/n_free', id]], at + rel + 0.05); last = Math.max(last, at + rel); } for (const a of h.ends) for (const [dt, m] of perform(a, h.s)) if (m.length) e.send(m, last + 1.5 + dt); if (!this.playing) this.idle(); }

  /** play one note as this block would, or several together: {n, l, x, b, v} in the loop's own pitch; short, for feedback while editing */
  async audition(clip, note, track) {
    const l = [note].flat(), p = this.project, max = (l[0].s ? 3 : 1.1) * p.bpm / 60, asleep = this.status !== 'ready' || this.ctx.state !== 'running'; const t = Date.now();
    try { await this.wake(); await this.resuming; if (!this.engine.ready(p)) await this.engine.prepare(p); if (this.live !== p && this.project === p) this.take(); } catch { return; } if (asleep && Date.now() - t > 1500) return;
    if (!this.session) return; const e = this.engine, when = e.now() + 0.02, s = this.session;
    for (const [id, t] of this.heard) e.send([['/n_set', id, 'amp_slide', 0.03, 'amp', 0]], Math.max(when, t + SOON)); this.heard = [];   // the taste before this one ends here: a note pulled over many rows would pile up to a cluster
    for (const own of l) { const { comp, at } = this.single(clip, { ...own, l: Math.min(own.l || 0.5, max) }, track); for (const a of acts(comp)) for (const [dt, m] of perform(a, s)) if (m.length) { const t = when + (a.t - at) * comp.spb + dt; for (const x of m) if (x[0] === '/s_new' && !/-fx_/.test(x[1])) this.heard.push([x[2], t]); e.send(m, t); } }
    if (!this.playing) this.idle();
  }

  get peak() { if (!this.meter || !this.playing) return 0; this.meter.getFloatTimeDomainData(this.wave); let m = 0; for (const x of this.wave) m = Math.max(m, Math.abs(x)); return Math.min(m, 1); }
  light(track) {
    const now = this.engine ? this.engine.now() - this.latency : 0; if (!this.playing) return 0;
    if (this.lights.length && this.lights[0].t <= now) { const keep = []; for (const l of this.lights) l.t <= now ? this.lit.set(l.track, l) : keep.push(l); this.lights = keep; }
    const l = this.lit.get(track); return l ? Math.max(0, l.v * Math.exp((l.t - now) * 7)) : 0;
  }
}
