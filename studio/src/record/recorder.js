// Recording into the song: count-in, metronome, one take or several over a repeated part. What was sung lands on the beat it was sung to.
//
// The microphone and what the engine plays go into one worklet (ear-worklet.js), so both have the same clock. Before the first beat the engine plays marks
// that nobody hears (timing.js, marksAt): they tell which sample is the first beat. What is left is the way from there to the loudspeaker, through the air
// and the microphone back into the page: measured with clicks or claps, or heard in the recording itself when the song is in it, or what the browser says.
import * as M from '../model.js';
import { wav } from '../dsp.js';
import { leak, marksAt, roundTrip, sides } from './timing.js';
import { settings } from './mic.js';

const MARKS = [0, 0.0073, 0.0151, 0.0236, 0.0329, 0.0427, 0.0513, 0.0606], LEAD = 0.14, wait = ms => new Promise(r => setTimeout(r, ms)), LONG = 20 * 60, PRE = 2;   // LEAD: seconds before the count-in in which the marks are played
const median = l => { const s = [...l].sort((a, b) => a - b); return s[s.length >> 1] ?? 0; };
/** a short, clear tick; `high` for the first beat of a bar */
const PAD = 256, tick = high => wav([Float32Array.from({ length: PAD + 1764 }, (_, k) => k < PAD ? 0 : (i => 0.8 * Math.sin(2 * Math.PI * (high ? 1760 : 1175) * (i + 8) / 44100) * Math.exp(-i / 260) * Math.min((1764 - i) / 200, 1))(k - PAD))], 44100, 16).buffer;   // PAD: silence first, because the engine opens every sample softly, over 2 ms; play() starts it that much earlier

export class Recorder {
  constructor(app, mic) { Object.assign(this, { app, mic, phase: 'idle', subs: new Set(), opts: { count: 1, click: true, side: 'auto', ...settings.get() } }); this.opts.delays ||= {};
    app.player.on(w => { if (w === 'stop' && /count|on/.test(this.phase)) this.finish(); });
    app.on(what => { if (!/count|on/.test(this.phase)) return; if (['week', 'side', 'mode', 'loop', 'looping'].some(k => what.has(k)) || (what.has('project') && app.project?.bpm !== this.bpm)) app.player.pause(); });   // beats would be somewhere else from here on
    mic.on(s => { if (s === 'failed' && /count|on/.test(this.phase)) app.player.pause(); }); }
  on(fn) { this.subs.add(fn); } tell() { for (const fn of this.subs) fn(this.phase); } be(phase) { this.phase = phase; this.tell(); }
  set(patch) { Object.assign(this.opts, patch); settings.set(patch); this.tell(); }

  // ---- the way of the sound
  get key() { return `${this.mic.device || 'default'}${this.mic.echo ? ' echo' : ''}`; }
  out() { const l = this.app.player.latency; (this.lags ||= []).push(l); if (this.lags.length > 25) this.lags.shift(); return median(this.lags); }
  /** {s: seconds from the engine to the ear of the page and back, how: 'clicks' | 'claps' | 'song' | 'guess'} */
  get delay() { const known = this.opts.delays[this.key], out = this.out(); return known ? { s: Math.max(out + known.extra, 0), how: known.how } : { s: out + (this.app.player.ctx?.baseLatency || 0) + (+this.mic.settings?.latency || 0.01), how: 'guess' }; }
  know(s, how) { const { delays } = this.opts; this.set({ delays: { ...delays, [this.key]: { extra: s - this.out(), how, at: Date.now() } } }); }

  // ---- the engine: clicks and marks
  async ready() {
    const pl = this.app.player, e = (await pl.wake(), await pl.resuming, pl.engine); if (e.ticks) return e; await e.prepare({ scale: { basic_mono_player: [] }, samples: {} }); const dot = new Float32Array(1024); dot.fill(1, PAD, PAD + 8);
    const load = async b => { const n = e.nextBuf++; await e.fill(n, b, true); return n; }; e.ticks = { high: await load(tick(true)), low: await load(tick(false)), mark: await load(wav([dot], 44100, 16).buffer) }; return e;
  }
  play(buf, at, amp) { const e = this.app.player.engine; e.send([['/s_new', 'sonic-pi-basic_mono_player', e.alloc.node(), 0, 0, 'buf', buf, 'amp', 1.4142 * amp, 'out_bus', e.alloc.out]], at - PAD / 44100); }
  /** both ends into the worklet. A browser that cannot bring a microphone of another rate into the engine's clock (Firefox) gets two worklets and compares their clocks */
  async listen() {
    const pl = this.app.player, { ctx } = pl, song = pl.engine.sc.node, url = new URL('./ear-worklet.js', import.meta.url), ear = async c => { if (!c.eared) { await c.audioWorklet.addModule(url); c.eared = true; } const n = new AudioWorkletNode(c, 'ear', { numberOfInputs: 2, numberOfOutputs: 1, outputChannelCount: [1] }); n.connect(c.destination); return n; };
    const one = await ear(ctx), got = { mic: [], song: [], micRate: ctx.sampleRate, rate: ctx.sampleRate, two: false }, off = []; song.connect(one, 0, 1); off.push(() => { try { song.disconnect(one, 0, 1); } catch { /* the engine is another one now */ } });
    let src = null; try { src = ctx.createMediaStreamSource(this.mic.stream); src.connect(one, 0, 0); off.push(() => src.disconnect()); } catch { got.two = true; }
    const ends = [], hook = (n, fn) => { ends.push(new Promise(r => { n.port.onmessage = ({ data }) => { if (data.end) r(); else fn(data); }; })); off.push(() => { n.port.postMessage({ gone: true }); n.disconnect(); }); };
    hook(one, d => { got.song.push(d); if (!got.two) { got.mic.push(d); this.hears(d.mic, ctx.sampleRate, d.frame); } }); const nodes = [one];
    if (got.two) { const c = this.mic.ctx, n = await ear(c); this.mic.src.connect(n, 0, 0); off.push(() => { try { this.mic.src?.disconnect(n); } catch { /* closed */ } }); got.micRate = c.sampleRate; hook(n, d => { got.mic.push(d); this.hears(d.mic, c.sampleRate, d.frame); }); nodes.push(n); }
    for (const n of nodes) n.port.postMessage({ on: true });
    return { got, stop: async () => { for (const n of nodes) n.port.postMessage({ on: false }); await Promise.race([Promise.all(ends), wait(600)]); off.forEach(f => f()); } };
  }
  /** parts -> one stretch: {first: frame, ch: [..]} */
  join(parts, pick) { if (!parts.length) return null; const first = parts[0].frame, end = parts.at(-1).frame + pick(parts.at(-1))[0].length, n = Math.max(...parts.map(p => pick(p).length)); const ch = Array.from({ length: n }, () => new Float32Array(end - first)); for (const p of parts) { const c = pick(p); ch.forEach((x, i) => x.set(c[i] || c[0], p.frame - first)); } return { first, ch }; }
  /** where a sample of the song lies in the microphone's samples */
  bridge(got) { const mic = this.join(got.mic, p => p.mic), song = this.join(got.song, p => [p.song]); if (!mic || !song) return null; const wall = l => Math.min(...l.map(p => p.wall)), k = got.micRate / got.rate, shift = got.two ? (wall(got.song) - wall(got.mic)) / 1000 * got.micRate : 0; return { mic: mic.ch, song: song.ch[0], rate: got.micRate, to: i => (i + song.first) * k + shift - mic.first, from: i => (i + mic.first - shift) / k - song.first }; }

  // ---- recording
  async start({ track } = {}) {
    const { app } = this, pl = app.player; if (this.phase !== 'idle') return; if (app.readOnly) return app.edit(); if (this.mic.state !== 'on') { app.say('Switch the microphone on first'); return; }
    if (app.state.mode === 'loop') app.set({ mode: 'song' }); this.be('wait'); const was = pl.playing;
    try {
      await this.ready(); if (was) { pl.pause(); await wait(220); } if (this.mic.state !== 'on') return this.be('idle'); this.ear = await this.listen(); this.live = null; await wait(60);
      const p = app.project, spb = 60 / p.bpm, r = pl.region, from = r ? r[0] : Math.min(Math.max(Math.round(pl.rest * 4) / 4, 0), app.length), count = Math.max(0, this.opts.count) * p.bar; const own = app.index.tracks.get(track)?.kind === 'audio'; if (own) pl.update(this.hushed(p, track, from, r ? r[1] : Infinity)); Object.assign(this, { bpm: p.bpm, spb, from, region: r ? [...r] : null, week: app.state.week, track, count, sent: -Infinity, wave: { per: 0, hi: [], lo: [] }, told: false });
      pl.endless = true; const first = await pl.play(from, { wait: LEAD + count * spb }); if (!first) throw new Error('another start'); this.t0 = first.t0; this.zero = first.t0 - count * spb - LEAD; MARKS.forEach(m => this.play(pl.engine.ticks.mark, this.zero + m, 2e-4));
      for (let b = 0; b < count; b++) this.play(b % p.bar < 1e-6 ? pl.engine.ticks.high : pl.engine.ticks.low, this.t0 - (count - b) * spb, 0.5);
      this.timer = setInterval(() => this.beat(), 40); this.be(count ? 'count' : 'on'); this.beat();
    } catch (e) { pl.endless = false; await this.ear?.stop(); this.ear = null; this.be('idle'); console.error(e); app.say('Recording could not start. Try it once more.'); }
  }
  /** what lies on a row where something else is recorded is not heard meanwhile */
  hushed(p, track, a, b) { const on = q => q.clips.filter(c => M.trackOf(q, c.id).id === track).map(c => c.id); let q = p; for (const at of [a, b]) if (at < Infinity) q = M.splitClips(q, on(q), at)[0]; const s = new Set(on(q)); return { ...q, clips: q.clips.map(c => s.has(c.id) && c.t > a - 1e-3 && c.t < b - 1e-3 ? { ...c, mute: true } : c) }; }
  /** seconds since the first beat; negative during the count-in */
  get time() { const pl = this.app.player; return pl.engine ? pl.engine.now() - pl.latency - this.t0 : 0; }
  /** while it runs: the metronome a moment ahead, in step with everything that is repeated or changed */
  beat() {
    const pl = this.app.player, bar = this.app.project?.bar; if (!pl.playing || !bar) return; this.out(); if (this.phase === 'count' && this.time >= 0) this.be('on'); if (this.time > LONG) { this.app.say('Twenty minutes are the most that one recording can hold'); return pl.pause(); }
    if (!this.opts.click) { this.sent = Math.max(this.sent, pl.sent); return; }
    for (const r of pl.runs) { const end = Math.min(r.stop ?? Infinity, pl.sent); for (let b = Math.ceil(r.from - 1e-6); b < r.to - 1e-6; b++) { const t = r.t0 + (b - r.from) * r.spb; if (t >= end - 1e-6) break; if (t <= this.sent + 0.02) continue; this.play(Math.abs(b / bar - Math.round(b / bar)) < 1e-6 ? pl.engine.ticks.high : pl.engine.ticks.low, t, 0.4); this.sent = t; } }
  }
  /** the waveform while it grows, 25 points a second, for the timeline */
  hears(mic, rate, frame) { const w = this.wave; if (!w || !/count|on/.test(this.phase)) return; const x = mic[0]; w.first ??= frame; w.rate = rate; let hi = 0; const n = Math.round(rate / 25); w.per = n; w.sum ??= 0; w.at ??= 0; for (const v of x) { if (v > hi || -v > hi) hi = Math.abs(v); w.sum = Math.max(w.sum, hi); if (++w.at === n) { w.hi.push(w.sum); w.sum = w.at = hi = 0; } } }
  stop() { if (/count|on/.test(this.phase)) this.app.player.pause(); }
  /** take back what is running, keep nothing */
  cancel() { this.drop = true; this.stop(); }

  async finish() {
    const { app } = this, pl = app.player, sung = this.phase === 'on' ? this.time : 0, drop = this.drop; this.drop = false; clearInterval(this.timer); pl.endless = false; if (app.project) pl.update(app.project); this.be('saving'); const way = this.delay;
    try {
      await wait(Math.min(way.s, 0.8) * 1000 + 120); const ear = this.ear; this.ear = null; await ear.stop(); if (drop || sung < 0.25) { this.be('idle'); if (!drop) app.say('Nothing was recorded'); return null; }
      const all = this.bridge(ear.got); ear.got.mic = ear.got.song = null; const mark = all && marksAt(all.song.subarray(0, Math.round(1.5 * ear.got.rate)), MARKS, ear.got.rate); if (!all) throw new Error('nothing heard'); this.marked = mark !== null;
      const beat = mark === null ? null : all.to(mark + (this.t0 - this.zero) * ear.got.rate); if (beat === null) throw new Error('no marks'); const found = this.found = this.compare(all), sound = await this.cut(all, beat, sung, found?.s ?? way.s); if (!sound) { this.be('idle'); return null; }
      if (found) { this.know(found.s, 'song'); } const made = await this.place(sound, found); this.be('idle'); return made;
    } catch (e) { console.error(e); this.be('idle'); app.say('The recording could not be kept. Try it once more.', null, 6000); return null; }
  }
  /** is the song in the microphone? Then its way is known exactly, and the person should hear about headphones */
  compare(all) { const a = Math.max(Math.round(all.to(0)), 0), n = Math.min(all.mic[0].length - a, all.song.length); if (n < all.rate * 2 || Math.abs(all.to(1) - all.to(0) - 1) > 1e-9) return null; const l = leak(all.mic[0].subarray(a, a + n), all.song.subarray(Math.max(Math.round(all.from(a)), 0)), all.rate); this.leaked = l; return l.sure > 14 && l.share > 0.02 ? { s: l.lag, share: l.share } : null; }
  /** the samples from a little before the first beat to the end; one channel or two */
  async cut(all, beat, sung, delay) {
    const { rate } = all, zero = Math.round(beat + delay * rate), pre = Math.min(zero, Math.round(Math.min(PRE, this.count * this.spb || 0.25) * rate)), end = Math.min(zero + Math.round(sung * rate), all.mic[0].length), a = Math.max(zero - pre, 0); let ch = all.mic.map(x => x.slice(a, end)); if (end - zero < rate * 0.2) { this.app.say('Nothing was recorded'); return null; }
    const how = this.opts.side === 'auto' ? sides(ch[0], ch[1]) : this.opts.side; ch = how === 'right' ? [ch[1] || ch[0]] : how === 'left' || how === 'same' ? [ch[0]] : ch; let top = 0, over = 0; for (const x of ch) for (const v of x) { const m = Math.abs(v); if (m > top) top = m; if (m > 0.995) over++; }
    if (top < 5e-4) { this.app.say(`Nothing came in from "${this.mic.label}". Is the right input chosen, and is it switched on?`, { label: 'Choose', run: () => this.app.shell.show('record') }, 9000); return null; } const k = Math.min(0.89 / top, 200); for (const x of ch) for (let i = 0; i < x.length; i++) x[i] *= k;
    return { ch, rate, pre: (zero - a) / rate, secs: (end - zero) / rate, over: over > 20, name: this.name() };
  }
  name() { const taken = new Set([...this.app.project.patterns.map(q => q.name), ...this.app.project.tracks.map(t => t.name)]); let n = 1; while (taken.has(`Recording ${n}`)) n++; return `Recording ${n}`; }
  /** z: the tempo may have been changed at the end; seconds are other beats then */
  async place({ ch, rate, pre, secs, over, name }, found) {
    const { app } = this, kept = await app.record.store(ch, rate, { name, bits: 16 }), b = s => M.round(s / this.spb); if (app.state.week !== this.week || app.readOnly) { app.say(`"${name}" is kept: the panel Recording has it under "Not in this song"`, null, 8000); return null; }
    const [r0, r1] = this.region || [this.from, Infinity], long = r1 - r0, sung = b(secs), takes = r1 < Infinity ? Math.max(Math.floor(sung / long) + (sung % long > long / 2 ? 1 : 0), 1) : 1, k = Math.max(Math.min(Math.floor(sung / long), takes) - 1, 0), at = Array.from({ length: takes }, (_, i) => M.round(b(pre) + (i ? i * long : 0))), whole = b(kept.dur);
    const z = app.project.bpm / this.bpm, begin = at.map(v => M.round(v * z)), off = begin[takes > 1 ? k : 0], more = { off, len: M.round(Math.min(long, whole - at[takes > 1 ? k : 0], takes > 1 ? long : sung) * z), ...(takes > 1 ? { tk: { k, at: begin } } : {}) }, track = app.index.tracks.get(this.track)?.kind === 'audio' ? this.track : undefined, made = app.record.place([kept], { t: this.from, track, clear: Boolean(track), role: 'vocal', more, label: takes > 1 ? `record ${takes} takes` : 'record' });
    if (!made) { app.say(`"${name}" is kept: the panel Recording has it under "Not in this song"`, null, 8000); return null; }
    const lines = [takes > 1 ? `${takes} takes recorded. Number ${k + 1} plays now` : 'Recorded', over && 'It was too loud in places: turn the input down', found && found.share > 0.12 && 'The song is in the recording, too: with headphones it is not']; app.say(`${lines.filter(Boolean).join('. ')}.`, takes > 1 ? { label: 'Compare the takes', now: true, run: () => app.openAudio(made[0]) } : { label: 'Undo', now: true, run: () => app.undo() }, over || found ? 12000 : 9000); this.last = made[0]; return made[0];
  }

  // ---- the test
  /** plays eight clicks and listens. {kind, ms, spread, n} (timing.js); clicks are taken over, claps are offered */
  async measure() {
    const { app } = this, pl = app.player; if (this.phase !== 'idle' || this.mic.state !== 'on') return null; this.be('test');
    try {
      const e = await this.ready(); if (pl.playing) { pl.pause(); await wait(300); } clearTimeout(pl.sleep); const ear = await this.listen(); await wait(80); const zero = e.now() + 0.15 + e.lead(), beats = Array.from({ length: 8 }, (_, i) => 0.6 + i * 0.6); MARKS.forEach(m => this.play(e.ticks.mark, zero + m, 2e-4)); beats.forEach((b, i) => this.play(i % 4 ? e.ticks.low : e.ticks.high, zero + b, 0.7)); this.clicks = { zero, beats };
      for (let i = 0; i < 62; i++) { await wait(100); this.out(); if (this.mic.state !== 'on') break; } await ear.stop(); pl.idle(); const all = this.bridge(ear.got), mark = all && marksAt(all.song, MARKS, ear.got.rate); if (!all || mark === null) return { kind: 'nothing' };
      const a = all.mic[0], c = all.mic[1], x = c && sides(a, c) === 'right' ? c : a, res = roundTrip(x, beats.map(b => all.to(mark + b * ear.got.rate)), all.rate); if (res.kind === 'clicks') this.know(res.ms / 1000, 'clicks'); return res;
    } catch (err) { console.error(err); return { kind: 'nothing' }; } finally { this.clicks = null; this.be('idle'); }
  }
}
