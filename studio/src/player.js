// Live playback: sends sounds to the engine a moment ahead of time, follows edits while playing, loops, plays single notes.
import { Engine, STOPS } from './engine.js';
import { compile } from './compile.js';
import { Session, acts, perform, shaped, stripArgs, trackLevels, SOON } from './session.js';
import { lengthOf } from './model.js';

const TICK = 40, AHEAD = 0.35, AHEAD_HIDDEN = 1.7, IDLE = 25, FADE = 0.05;
/** sounds and effects a project is played with: another plan needs other mixers, and perhaps sounds that are not loaded yet */
const plans = new WeakMap(), plan = p => { if (!plans.has(p)) plans.set(p, JSON.stringify([Object.keys(p.scale), Object.keys(p.samples), p.master, [p.mix?.rack || 0, shaped(p.mix)], p.tracks.map(t => [t.id, t.fx.map(u => [u.fx, u.up, u.a, Boolean(u.on)]), t.rack || 0])])); return plans.get(p); };

export class Player {
  constructor() { this.subs = new Set(); this.status = 'off'; this.playing = false; this.turn = 0; this.rest = 0; this.home = 0; this.loop = null; this.pattern = null; this.clip = null; this.volume = 1; this.runs = []; this.lights = []; this.lit = new Map(); this.gone = []; this.heard = []; this.rolling = [];
    document.addEventListener('visibilitychange', () => this.playing && this.tick());   // hidden pages get few timer calls: send more at once
    for (const ev of ['touchend', 'pointerup', 'keydown']) document.addEventListener(ev, () => { if (this.status === 'loading' && this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {}); }, true);   // iPhone: sound may start when the finger goes up, not when it comes down
  }
  /** fn(what): 'status' (off, loading, ready, failed), 'play', 'stop', 'progress', 'seek' */
  on(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }
  tell(what) { for (const fn of [...this.subs]) fn(what); }

  /** another song: stop, forget the old one */
  load(project) { this.stop(true); this.retire(); this.project = project; this.levels = trackLevels(project); this.rest = this.home = 0; this.loop = null; this.pattern = this.clip = null; if (this.engine) { this.waking = null; if (this.status === 'loading') { this.status = 'off'; this.tell('status'); } } }
  /**
   * Make sound possible; call it from a click or key press. Loads the engine and the song's sounds on first use.
   * The audio context is made at once, inside the click, because browsers allow sound only there.
   */
  wake() {
    if (!this.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC || !window.AudioWorkletNode) { this.unfit = true; this.fail(new Error('this browser cannot play it')); return Promise.reject(this.error); } this.ctx = new AC({ sampleRate: 44100, latencyHint: 'playback' }); if (navigator.audioSession) navigator.audioSession.type = 'playback'; const c = this.ctx; c.onstatechange = () => { if (c === this.ctx && this.playing && c.state !== 'running') this.pause(); }; }   // iPhone: sound also in silent mode; a call or Siri takes the sound away: pause, or everything missed would play at once afterwards
    if (this.ctx.state !== 'running') this.resuming = this.engine ? this.engine.sc.resume() : this.ctx.resume();
    clearTimeout(this.sleep); if (this.waking) return this.waking;
    this.status = 'loading'; this.progress = 0; this.tell('status');
    const project = this.project, job = this.waking = (async () => {
      try {
        await this.resuming; this.engine ||= await Engine.create(this.ctx);
        if (!this.meter) { this.meter = this.ctx.createAnalyser(); this.meter.fftSize = 1024; this.engine.sc.node.connect(this.meter); this.wave = new Float32Array(1024); }
        this.engine.tidy(project); await this.engine.prepare(project, (n, of) => { if (this.waking === job) { this.progress = n / of; this.tell('progress'); } }, { late: true });
        if (plan(project) !== plan(this.project)) { if (this.waking === job) this.waking = null; return this.wake(); }   // another song, or a version with other sounds, was opened meanwhile
        this.fresh(); this.status = 'ready'; this.tell('status'); this.idle();
      } catch (e) { if (this.waking === job) { this.waking = null; if (!this.engine) { this.ctx?.close().catch(() => {}); this.ctx = null; } this.fail(e); } throw e; }   // a sound context remembers a file that did not come: the next try needs a new one
    })();
    return job;
  }
  fail(e) { this.error = e; this.status = 'failed'; this.tell('status'); }
  /** switch the sound card off after a while without sound */
  idle() { clearTimeout(this.sleep); if (!this.playing) this.sleep = setTimeout(() => { if (!this.playing && this.engine) this.engine.sc.suspend(); }, IDLE * 1000); }

  /** a new set of mixers and effects to play into, in place of the one before */
  fresh() { this.retire(); const e = this.engine; this.session = new Session(this.project, { bufs: e.bufs, alloc: e.alloc }); e.send(this.session.open(trackLevels(this.project))); if (this.volume !== 1) e.send(this.session.volume(this.volume)); this.used = false; this.heard = []; }
  /** fade the current set out and drop it with everything it plays */
  retire() { const s = this.session; if (!s) return; this.session = null; this.surely(s.fade(FADE)); setTimeout(() => this.surely(s.close()), FADE * 2000 + 40); }
  /** drop everything that is on its way to the engine. That can hit the messages that end an old set, too, and the set would run on for good: they are sent again after every purge, until there has been none for a second */
  async purge() { await this.engine.sc.purge(); this.surely(); }
  surely(m) { this.gone = [...this.gone, ...(m || [])].slice(-400); const now = m || this.gone; if (now.length) this.engine.send(now); clearTimeout(this.sure); this.sure = setTimeout(() => { this.gone = []; }, 1000); }

  /** `turn` counts what was asked for: whoever comes back from waiting and finds a later wish leaves it at that */
  async play(from) {
    const turn = ++this.turn; await this.wake(); await this.resuming; if (turn !== this.turn) return; const r = this.region; from ??= this.rest;
    if (r) from = from >= r[1] - 1e-3 || from < r[0] ? r[0] : from; else if (from >= this.end - 1e-3) from = 0;
    this.halt(); clearTimeout(this.sleep); this.playing = true; this.rest = from; this.home = r ? r[0] : from;
    if (this.used) { await this.purge(); if (turn !== this.turn) return; this.fresh(); }
    this.used = true; const first = this.run(from, 0); first.t0 = this.engine.now() + 0.12 + this.engine.lead(); this.runs = [first]; this.timer = setInterval(() => this.tick(), TICK); this.tick(); this.tell('play');   // working out the song takes a slow phone longer than those 0.12 s
  }
  /** what is repeated: the loop region, or in loop mode the open loop */
  get region() { if (this.pattern) { const p = this.project.patterns.find(q => q.id === this.pattern); if (!p) return null; const c = this.project.tracks.find(t => t.id === p.track)?.kind === 'audio' && (this.project.clips.find(k => k.id === this.clip && k.p === p.id) || this.project.clips.find(k => k.p === p.id)); return [0, c ? c.len : p.len]; } return this.loop; }
  get end() { return lengthOf(this.project); }

  /** a stretch of song that starts at beat `from` at time `t0` */
  run(from, t0, chase = true) {
    const r = this.region, to = r && from < r[1] - 1e-3 ? r[1] : Infinity, c = compile(this.project, { pattern: this.pattern, clip: this.clip, from, to, chase });
    return { from, to, t0, spb: c.spb, list: acts(c), i: 0, end: to < Infinity ? to : Math.max(c.end, Math.min(this.end, c.end + 8)) };
  }
  tick() {
    const e = this.engine, until = e.now() + (document.hidden ? AHEAD_HIDDEN : AHEAD) + e.lead(); if (!this.playing || !this.runs.length) return;
    if (this.dirty && this.sent) this.splice();
    for (let guard = 0; guard < 500; guard++) {
      const r = this.runs[this.runs.length - 1], time = b => r.t0 + (b - r.from) * r.spb;
      while (r.i < r.list.length) {
        const a = r.list[r.i], t = time(a.t); if (t >= until) break;
        if ((a.t >= r.to - 1e-6 && a.k !== 3) || (a.k === 1 && t < e.now() - 0.05)) { r.i++; continue; }   // past the repeated part, or missed while the computer stood still: not all of it at once now
        if (a.k === 3 && r.to < Infinity && a.t > r.to) { r.i++; continue; }   // effects still ringing at the loop's end are closed below
        for (const [dt, m] of perform(a, this.session)) if (m.length) { e.send(m, t + dt); if (a.n?.rec) this.rolling.push({ key: a.n.rec, id: m[0][2], t: t + dt, end: t + (a.n.end - a.n.t) * r.spb }); }
        if (a.k === 1 && a.n) this.lights.push({ t, track: a.n.track, v: Math.min(a.n.note.v ?? 1, 1.2) });
        r.i++;
      }
      this.sent = until; if (r.to === Infinity || time(r.to) >= until) break;
      const t1 = time(r.to), kd = 2; for (const k of this.session.timed) e.send(this.session.closeInst(k), t1 + kd);
      this.runs.push(this.run(this.region ? this.region[0] : r.to, t1)); if (this.runs.length > 4) this.runs.shift();
    }
    const r = this.runs[this.runs.length - 1]; if (r.to === Infinity && r.i >= r.list.length && e.now() > r.t0 + (r.end - r.from) * r.spb + 0.4) this.stop();
  }
  /** the project changed while playing: keep what is already on its way, continue with the new version after it */
  splice() {
    const r = this.runs[this.runs.length - 1], at = Math.max(r.from + (this.sent - r.t0) / r.spb, r.from); this.dirty = false;
    if (this.session.project.bpm !== this.project.bpm) this.engine.send(this.session.retempo(this.project), this.sent); this.session.project = this.project;
    const reg = this.region, from = reg && at >= reg[1] ? reg[0] : at, n = this.run(from, this.sent, false), kept = new Set(n.list.filter(a => a.k === 0).map(a => a.i.key));
    for (const k of this.session.timed) if (!kept.has(k)) this.engine.send(this.session.closeInst(k), this.sent + 2);
    this.reroll(n, from); r.stop = this.sent; this.runs.push(n); if (this.runs.length > 4) this.runs.shift();
  }
  /** recordings are long: one that was moved, cut, faded or taken away while it sounds stops at once, and what the new version plays at this moment comes in midway */
  reroll(run, from) {
    const now = this.sent, on = this.rolling.filter(x => x.end > now + 0.02 && x.t < now), want = this.project.tracks.some(t => t.kind === 'audio') ? compile(this.project, { pattern: this.pattern, clip: this.clip, from, to: from + 1e-3, hold: run.to, chase: true }).notes.filter(n => n.rec && (from - n.t) > -1e-3) : [], heard = new Set(on.map(x => x.key));
    for (const x of on) if (!want.some(n => n.rec === x.key)) this.engine.send([['/n_set', x.id, 'amp_slide', 0.03, 'amp', 0]], Math.max(now, x.t + SOON)), this.engine.send([['/n_free', x.id]], Math.max(now, x.t + SOON) + 0.05);
    this.rolling = on.filter(x => want.some(n => n.rec === x.key)); const there = new Set(run.list.filter(a => a.n?.rec).map(a => `${a.n.rec} ${a.t.toFixed(3)}`)); run.list.unshift(...want.filter(n => !heard.has(n.rec) && !there.has(`${n.rec} ${n.t.toFixed(3)}`)).map(n => ({ t: from, k: 1, n })));
  }
  /** sounds that were missing are there now */
  renew() { if (!this.engine) return; const at = this.position, on = this.playing; this.waking = null; if (on) { this.halt(); this.play(at).catch(() => {}); } }
  forget(src) { const e = this.engine; if (e) { for (const [s, from] of e.from) if (from === src) e.drop(s); e.lost.add(src); } }
  halt() { this.rolling = []; clearInterval(this.timer); this.playing = false; this.runs = []; this.sent = 0; this.dirty = false; this.lights = []; }
  pause() { if (!this.playing) return; this.rest = this.position; this.hush(); }
  /** stop and go back to where playback began; a second stop goes to the start of the song */
  stop(quiet) { const was = this.playing; this.turn++; this.rest = was ? this.home : this.region ? this.region[0] : 0; if (was) this.hush(); else if (!quiet) this.tell('seek'); }
  hush() { const turn = ++this.turn; this.halt(); this.purge().then(() => { if (turn === this.turn && this.session) this.fresh(); }); this.idle(); this.tell('stop'); }
  seek(beat) { const b = Math.max(0, beat); this.rest = b; if (this.playing) this.play(b).catch(() => {}); else this.tell('seek'); }

  /** beat heard at this moment */
  get position() {
    if (!this.playing || !this.runs.length) return this.rest;
    const t = this.engine.now() - this.latency; let r = this.runs[0]; for (const x of this.runs) if (x.t0 <= t) r = x;
    return Math.max(r.from, Math.min(r.from + (t - r.t0) / r.spb, r.to));
  }
  /** how long a sound is on its way to the loudspeaker. Never ask Firefox: there the question can freeze the whole page while the engine computes */
  get latency() { return !this.ctx ? 0 : STOPS ? this.ctx.outputLatency || this.ctx.baseLatency || 0 : 0.045; }

  /** the project was edited: levels at once, everything else with the next sounds */
  update(project) {
    const old = this.project, only = old && old.clips === project.clips && old.patterns === project.patterns && old.bpm === project.bpm && ![old, project].some(p => p.tracks.some(t => t.duck)) && project.tracks.every((t, i) => { const o = old.tracks[i]; return o === t || (o?.id === t.id && (o.tr || 0) === (t.tr || 0) && o.fx === t.fx && o.voices === t.voices); });   // nothing but levels
    this.project = project; const now = trackLevels(project), was = this.levels || {}; this.levels = now;
    if (this.session && (plan(old) !== plan(project) || !this.engine.has(project))) { const at = this.position, on = this.playing; this.halt(); this.waking = null; if (on) this.play(at).catch(() => {}); else this.retire(); return; }   // a version from before the song itself was revised
    if (this.session) { if (!this.playing) { if (this.session.project.bpm !== project.bpm) this.engine.send(this.session.retempo(project)); this.session.project = project; } for (const id in now) if (now[id] !== was[id]) this.engine.send(this.session.level(id, now[id])); this.reshape(old, project, now); }
    if (this.playing && !only) this.dirty = true;
  }
  /** channel settings (balance, tone, ducking, the whole mix) that changed: at once, while it plays */
  reshape(old, project, levels) {
    const same = (a, b) => JSON.stringify(stripArgs(a)) === JSON.stringify(stripArgs(b)) && shaped(a) === shaped(b), was = new Map(old.tracks.map(t => [t.id, t]));
    for (const t of project.tracks) { const o = was.get(t.id); if (o && o !== t && !same(o, t)) this.engine.send(this.session.reshape(t, levels[t.id])); }
    if (this.session.mixStrip !== undefined && !same(old.mix, project.mix)) this.engine.send([['/n_set', this.session.mixStrip, ...Object.entries(stripArgs(project.mix)).flat()]]); if ((old.mix?.vol ?? 1) !== (project.mix?.vol ?? 1)) this.engine.send(this.session.volume(this.volume));
  }
  /** repeat [a, b) of the song, or null; loop mode: play one loop alone (clip: the block it was opened from) */
  setLoop(range) { this.loop = range; this.changed(); }
  setPattern(id, clip = null) {
    if (id === this.pattern && clip === this.clip) return; const was = this.pattern; if (!was && id) this.songAt = this.position; this.pattern = id; this.clip = clip; if (!was !== !id) this.rest = this.home = id ? 0 : this.songAt || 0;
    if (this.playing) { if (!was !== !id) this.play(this.rest).catch(() => {}); else this.dirty = true; return; }
    if (id && this.region && this.rest >= this.region[1] - 1e-3) this.rest = this.home = 0; this.tell('seek');   // a shorter loop than the one before
  }
  changed() { if (!this.playing) return; const p = this.position, r = this.region; if (r && (p < r[0] || p >= r[1])) this.play(r[0]).catch(() => {}); else this.dirty = true; }
  setVolume(v) { this.volume = v; if (this.session) this.engine.send(this.session.volume(v)); }

  /** play one note as this block would: {n, l, x, b, v} in the loop's own pitch; short, for feedback while editing */
  async audition(clip, note, track) {
    const p = this.project, max = 1.1 * p.bpm / 60, asleep = this.status !== 'ready' || this.ctx.state !== 'running'; const t = Date.now();
    try { await this.wake(); await this.resuming; } catch { return; } if (asleep && Date.now() - t > 1500) return;
    const c = clip || { t: 0 }, at = Math.max(0, c.t + (note.t || 0)), tmp = { ...p, patterns: [{ id: '~', track, len: 1e3, notes: [{ ...note, t: 0, l: Math.min(note.l || 0.5, max) }] }], clips: [{ ...c, id: '~', p: '~', t: at, len: 1, off: 0, mute: false }] };
    const e = this.engine, s = this.session, when = e.now() + 0.02, comp = compile(tmp, { from: at }); if (!s) return; if (!this.playing) this.used = true;
    const keys = new Map(comp.insts.map((i, n) => [i.key, `${i.key}~${e.alloc.nextNode + n}`])); comp.insts.forEach(i => { i.key = keys.get(i.key); if (typeof i.up === 'string') i.up = keys.get(i.up); }); comp.notes.forEach(n => { n.unit = keys.get(n.unit) ?? n.unit; });
    for (const [id, t] of this.heard) e.send([['/n_set', id, 'amp_slide', 0.03, 'amp', 0]], Math.max(when, t + SOON)); this.heard = [];   // the taste before this one ends here: a note pulled over many rows would pile up to a cluster
    for (const a of acts(comp)) for (const [dt, m] of perform(a, s)) if (m.length) { const t = when + (a.t - at) * comp.spb + dt; for (const x of m) if (x[0] === '/s_new' && !/-fx_/.test(x[1])) this.heard.push([x[2], t]); e.send(m, t); }
    if (!this.playing) this.idle();
  }

  /** loudness now, 0..1, and how brightly each track's light burns */
  get peak() { if (!this.meter || !this.playing) return 0; this.meter.getFloatTimeDomainData(this.wave); let m = 0; for (const x of this.wave) m = Math.max(m, Math.abs(x)); return Math.min(m, 1); }
  light(track) {
    const now = this.engine ? this.engine.now() - this.latency : 0; if (!this.playing) return 0;
    if (this.lights.length && this.lights[0].t <= now) { const keep = []; for (const l of this.lights) l.t <= now ? this.lit.set(l.track, l) : keep.push(l); this.lights = keep; }
    const l = this.lit.get(track); return l ? Math.max(0, l.v * Math.exp((l.t - now) * 7)) : 0;
  }
}
