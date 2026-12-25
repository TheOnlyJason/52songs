// The microphone and what the engine plays go into one worklet (ear-worklet.js), so both have the same clock. Before the first beat the engine plays marks
// that nobody hears (timing.js, marksAt): they tell which sample is the first beat. What is left is the way from there to the loudspeaker, through the air
// and the microphone back into the page: measured with clicks or claps, or heard in the recording itself when the song is in it, or what the browser says.
import * as M from '../model.js';
import { choose, judge } from './judge.js';
import { leak, marksAt, roundTrip, sides } from './timing.js';
import { hearing, settings } from './mic.js';
import { Metro } from './metro.js';
import { Draft } from './draft.js';
import { stood, straighten, taped } from './tape.js';

const MARKS = [0, 0.0073, 0.0151, 0.0236, 0.0329, 0.0427, 0.0513, 0.0606], LEAD = 0.14, wait = ms => new Promise(r => setTimeout(r, ms)), LONG = 20 * 60, PRE = 2, NEEDS = 640, MOST = 24, NAP = 120, AGAIN = 3;   // LEAD: seconds before the count-in in which the marks are played; NAP: ms without a beat of the page
const median = l => { const s = [...l].sort((a, b) => a - b); return s[s.length >> 1] ?? 0; };

const sectionsOf = p => JSON.stringify(p?.sections.map(s => [s.i, s.k, s.t, s.len]));

export class Recorder {
  constructor(app, mic) { Object.assign(this, { app, mic, metro: new Metro(app), phase: 'idle', subs: new Set(), opts: { count: 1, click: true, side: 'auto', ...settings.get() } }); this.opts.delays ||= {};
    app.player.on(w => { if (!/count|on/.test(this.phase)) return; if (w === 'gap') { if (this.app.player.ctx?.state !== 'running' || !this.froze(this.app.player.flow.lost)) this.broken('The sound stopped for a moment'); } else if (w === 'jump') app.player.pause(); else if (w === 'stop') this.finish(); });
    app.on(what => { if (!/count|on/.test(this.phase)) return; if (this.stage() !== this.staged || (what.has('project') && (app.project?.bpm !== this.bpm || sectionsOf(app.project) !== sectionsOf(this.was)))) app.player.pause(); else if (what.has('project') && this.quiet) app.player.update(this.quiet()); }); app.on(what => { if (what.has('week') && this.opts.row) this.set({ row: '' }); });   // beats would be somewhere else from here on
    mic.on(s => { if (s !== 'on') { this.unwire(); if (/count|on/.test(this.phase)) app.player.pause(); } });
    addEventListener('beforeunload', e => { if (/count|on|saving/.test(this.phase)) e.preventDefault(); }); }
  stage() { const { week, side, mode, loop, looping } = this.app.state; return JSON.stringify([week, side, mode, loop, looping]); }
  on(fn) { this.subs.add(fn); } tell() { for (const fn of this.subs) fn(this.phase); } be(phase) { if (phase !== 'idle') this.loss?.take(); this.phase = phase; if (phase === 'idle') this.drop = false; this.tell(); }
  set(patch) { Object.assign(this.opts, patch); settings.set(patch); this.tell(); }

  get key() { return `${this.mic.device || 'default'}${this.mic.echo ? ' echo' : ''}`; }
  out() { const l = this.app.player.latency; (this.lags ||= []).push(l); if (this.lags.length > 25) this.lags.shift(); return median(this.lags); }
  /** After a hiccup the browser's store may hold more or less than at the test, for as long as the microphone stays on (`way`, tape.js). {s: seconds from the engine to the ear of the page and back, how: 'clicks' | 'claps' | 'song' | 'guess'} */
  get delay() { const known = this.opts.delays[this.key], out = this.out(); if (known?.s !== undefined) { const d = out - known.out, w = known.way && this.way ? this.way - known.way : 0; return { s: Math.max(known.s + (Math.abs(d) > 0.015 ? d : 0) + (Math.abs(w) > 0.006 ? w : 0), 0), how: known.how }; } return { s: out + (this.app.player.ctx?.baseLatency || 0) + (+this.mic.settings?.latency || 0.01), how: 'guess' }; }
  know(s, how) { const { delays } = this.opts; this.set({ delays: { ...delays, [this.key]: { s, out: this.out(), way: this.way, how, at: Date.now() } } }); }

  ready() { return this.metro.ready(); }
  /** One connection as long as the microphone is on, always drawn from: the browser buffers every new or resting one a little differently, some ms, and the measured way would not hold for the next take */
  line(ctx) {
    const { stream } = this.mic, l = this.wire; if (l && l.ctx === ctx && l.stream === stream) return l.src; this.unwire(); const src = ctx.createMediaStreamSource(stream), sink = ctx.createGain(); sink.gain.value = 0; src.connect(sink).connect(ctx.destination); this.wire = { ctx, stream, src, sink }; return src;
  }
  unwire() { const l = this.wire; this.wire = null; if (l) { l.src.disconnect(); l.sink.disconnect(); } }
  play(buf, at, amp) { this.metro.play(buf, at, amp); }
  /** A browser that cannot bring a microphone of another rate into the engine's clock (Firefox) gets two worklets and compares their clocks */
  async listen() {
    const pl = this.app.player, { ctx } = pl, song = pl.engine.sc.node;
    const one = await hearing(ctx), got = { mic: [], song: [], micRate: ctx.sampleRate, rate: ctx.sampleRate, two: false }, off = []; song.connect(one, 0, 1); off.push(() => { try { song.disconnect(one, 0, 1); } catch { /* the engine is another one now */ } });
    try { const src = this.line(ctx); src.connect(one, 0, 0); off.push(() => { try { src.disconnect(one); } catch { /* the microphone is off */ } }); } catch { got.two = true; }
    const give = d => { got.mic.push(d); this.draft?.add(d); }, tape = taped(this.mic.track, got.two ? this.mic.ctx.sampleRate : ctx.sampleRate, give), heard = tape ? tape.part : give; const ends = [], hook = (n, fn) => { ends.push(new Promise(r => { n.port.onmessage = ({ data }) => { if (data.end) r(); else fn(data); }; })); off.push(() => { n.port.postMessage({ gone: true }); n.disconnect(); }); };
    hook(one, ({ frame, wall, still, mic, song: x }) => { if (got.song.length < NEEDS) { const d = { frame, wall, song: x }; got.song.push(d); this.draft?.add(d); } if (!got.two) { heard({ frame, wall, still, mic }); this.hears(mic, ctx.sampleRate, frame); } }); const nodes = [one];
    if (got.two) { const c = this.mic.ctx, n = await hearing(c); this.mic.src.connect(n, 0, 0); off.push(() => { try { this.mic.src?.disconnect(n); } catch { /* closed */ } }); got.micRate = c.sampleRate; hook(n, ({ frame, wall, still, mic }) => { heard({ frame, wall, still, mic }); this.hears(mic, c.sampleRate, frame); }); nodes.push(n); }
    for (const n of nodes) n.port.postMessage({ on: true });
    return { got, get mended() { return Boolean(tape?.tape.from); }, stop: async () => { for (const n of nodes) n.port.postMessage({ on: false }); await Promise.race([Promise.all(ends), wait(600)]); off.forEach(f => f()); tape?.stop(); if (tape) { got.true = tape.tape.sure; got.lost = tape.tape.lost; this.way = tape.tape.way; } } };
  }
  /** empties `parts` on the way: twenty minutes twice in memory are too much for a phone */
  join(parts, pick) { if (!parts.length) return null; const first = parts[0].frame, end = parts.at(-1).frame + pick(parts.at(-1))[0].length, n = Math.max(...parts.map(p => pick(p).length)); const ch = Array.from({ length: n }, () => new Float32Array(end - first)); while (parts.length) { const p = parts.pop(), c = pick(p); ch.forEach((x, i) => x.set(c[i] || c[0], p.frame - first)); } return { first, ch }; }
  bridge(got) { straighten(got.song, got.rate); const lost = got.true ? got.lost || [] : straighten(got.mic, got.micRate), still = got.true ? [] : stood(got.mic), wall = l => Math.min(...l.slice(0, NEEDS).map(p => p.wall)), w = wall(got.song), shift = got.two ? (w - wall(got.mic)) / 1000 * got.micRate : 0, k = got.micRate / got.rate, mic = this.join(got.mic, p => p.mic), song = this.join(got.song, p => [p.song]); if (!mic || !song) return null; return { at: ms => (ms - w) / 1000 * got.rate - song.first, mic: mic.ch, song: song.ch[0], rate: got.micRate, lost: lost.map(l => ({ at: l.frame - mic.first, n: l.n })), still: still.map(f => f - mic.first), to: i => (i + song.first) * k + shift - mic.first, from: i => (i + mic.first - shift) / k - song.first }; }

  /** anew: how often it has counted again by itself, because the sound stopped before anybody could sing */
  async start({ track, hum = null, anew = 0 } = {}) {
    this.anew = anew;
    const { app } = this, pl = app.player; if (this.phase !== 'idle') return; if (app.readOnly) return app.edit(); if (this.mic.state !== 'on') { app.say('Switch the microphone on first'); return; }
    this.drop = false; this.why = this.until = this.near = undefined; this.fars = null; this.since = 0; this.naps = []; this.stuck = null; this.hum = hum; if (app.state.mode === 'loop' && !hum) app.set({ mode: 'song' }); this.be('wait'); const was = pl.playing; if (!was) pl.turn++;   // a start that still waits for its sounds would come in the middle and move the playhead
    this.metro.sent = -Infinity;
    try {
      let calm = was ? null : pl.engine?.steady(); await this.ready(); if (was) { pl.pause(); await wait(220); } calm = Promise.all([calm, pl.engine.steady()]);   // beside everything that takes its time anyway, so that nobody waits for it
      if (this.mic.state !== 'on') return this.be('idle'); this.held = null; this.draft = new Draft({}); this.ear = await this.listen(); this.live = null; await wait(60);
      this.staged = this.stage(); const p = app.project, spb = 60 / p.bpm, r = pl.region, from = r ? r[0] : Math.min(Math.max(Math.round(pl.rest * 4) / 4, 0), app.length), count = Math.max(0, hum?.count ?? this.opts.count) * p.bar; const own = app.index.tracks.get(track)?.kind === 'audio'; this.quiet = own ? () => this.hushed(app.project, track, this.from, r ? r[1] : Infinity) : hum?.alone ? () => ({ ...app.project, tracks: app.project.tracks.map(t => ({ ...t, mute: true })) }) : null; if (hum?.heard) { const { quiet } = this; this.quiet = () => hum.heard(quiet ? quiet() : app.project); } this.from = from; if (this.quiet) pl.update(this.quiet()); Object.assign(this, { was: p, bpm: p.bpm, spb, from, region: r ? [...r] : null, week: app.state.week, track, count, wave: { per: 0, hi: [], lo: [] }, told: false });
      pl.endless = pl.onward = true; await calm; await pl.engine.steady(); const first = await pl.play(from, { wait: LEAD + count * spb }); if (!first) throw new Error('another start'); if (this.mic.state !== 'on') { pl.pause(); throw new Error('no microphone'); } this.t0 = first.t0; this.wall0 = Date.now() + (first.t0 - pl.engine.now()) * 1000; this.zero = first.t0 - count * spb - LEAD; MARKS.forEach(m => this.play(pl.engine.ticks.mark, this.zero + m, 2e-4));
      this.metro.count(count, this.t0, spb); const { got } = this.ear; this.draft.about = { ...(hum?.tune ? { sketch: true } : {}), ...this.spot(), micRate: got.micRate, rate: got.rate, two: got.two, true: Boolean(this.mic.track && window.MediaStreamTrackProcessor), way: this.delay.s };
      this.beaten = performance.now(); this.timer = setInterval(() => this.beat(), 40); this.be(count ? 'count' : 'on'); this.beat(); if (this.drop) this.stop();   // cancelled while it was getting ready
    } catch (e) { pl.endless = pl.onward = false; this.quiet = null; if (app.project) pl.update(app.project); await this.ear?.stop(); this.ear = null; this.draft?.drop(); this.be('idle'); console.error(e); app.say(this.mic.state === 'failed' ? this.mic.words : 'Recording could not start. Try it once more.'); }
  }
  spot() { const { week, from, region, bpm, spb, track, count, t0, zero, wall0 } = this; return { week, from, region, bpm, spb, track, count, t0, zero, wall0 }; }
  /** The sound broke off, or goes to other headphones now, which are earlier or later: what is sung from here on would lie beside the beat. What was sung before stays */
  broken(why, late = this.app.player.flow.lost) { this.why = why; this.until = this.time - late; this.app.player.pause(); }
  /** The whole computer stood still, not only the loudspeaker: this page was asleep as long as the sound was lost. The band goes on where it would be by now, and the take keeps its beat; a loudspeaker that stops alone is one that is being changed. In the count-in nothing is sung yet, and the take would lie beside the beat: that counts as a stop either way */
  froze(lost) { if (this.time < 0) return false; const t = performance.now(); this.naps = this.naps.filter(n => t - n[0] < 6000); const nap = t - (this.beaten ?? t); return this.naps.reduce((s, n) => s + n[1], nap > NAP ? nap : 0) / 1000 > lost - 0.08; }
  /** What is recorded lies as far behind as the loudspeaker was when it began. A gap in the count-in counts as well: the first beat was planned before it, and the whole take would come too early */
  moves() {
    const { player } = this.app, l = player.latency, t = performance.now(), { far } = player.flow; if (!Number.isFinite(far)) { this.fars = null; return; } this.fars = [...(this.fars || []).filter(f => t - f[0] < 4000), [t, far]]; const jump = far - this.fars[0][1];
    if (player.stands !== null) this.stuck ??= t; else this.stuck = null; if (this.stuck && t - this.stuck > 1000) return this.broken('The sound stopped for a moment'); if (jump > 0.08 && !this.froze(jump)) return this.broken('The sound stopped for a moment', (t - this.fars.find(f => f[1] - this.fars[0][1] > jump / 2)[0]) / 1000 + 1 + jump);
    if (this.time < 0.3) return; this.near ??= l; if (Math.abs(l - this.near) < 0.04) { this.since = 0; return; } this.since ||= performance.now(); if (performance.now() - this.since > 400) this.broken('The sound goes to other headphones or speakers now', 0.4);
  }
  /** what lies on a row where something else is recorded is not heard meanwhile */
  hushed(p, track, a, b) { const on = q => q.clips.filter(c => M.trackOf(q, c.id).id === track).map(c => c.id); let q = p; for (const at of [a, b]) if (at < Infinity) q = M.splitClips(q, on(q), at)[0]; const s = new Set(on(q)); return { ...q, clips: q.clips.map(c => s.has(c.id) && c.t > a - 1e-3 && c.t < b - 1e-3 ? { ...c, mute: true } : c) }; }
  get time() { const pl = this.app.player; return pl.engine ? pl.engine.now() - pl.latency - this.t0 : 0; }
  beat() {
    const t = performance.now(); if (t - this.beaten > NAP) this.naps.push([t, t - this.beaten]); this.beaten = t;
    const pl = this.app.player, bar = this.app.project?.bar; if (!pl.playing || !bar) return; this.moves(); if (!pl.playing) return; if (!this.since) this.out(); if (this.phase === 'count' && this.time >= 0) this.be('on'); if (this.time > LONG) { this.app.say('Twenty minutes are the most that one recording can hold'); return pl.pause(); }
    if (this.hum && this.time > this.hum.beats * this.spb + 0.15) return pl.pause(); this.metro.beat(this.hum ? this.hum.click : this.opts.click);
  }
  hears(mic, rate, frame) { this.tap?.(mic, rate); const w = this.wave; if (!w || !/count|on/.test(this.phase)) return; const x = mic[0]; w.first ??= frame; w.rate = rate; let hi = 0; const n = Math.round(rate / 25); w.per = n; w.sum ??= 0; w.at ??= 0; for (const v of x) { if (v > hi || -v > hi) hi = Math.abs(v); w.sum = Math.max(w.sum, hi); if (++w.at === n) { w.hi.push(w.sum); w.sum = w.at = hi = 0; } } }
  /** where a beat of the song at the start lies now, when sections were moved meanwhile; null: its section is gone */
  moved(beat) { const { app, was } = this; return !was || app.state.week !== this.week ? beat : M.follow(was, app.project, [beat, beat + 0.01])?.[0] ?? null; }
  stop() { if (/count|on/.test(this.phase)) this.app.player.pause(); }
  cancel() { if (/wait|count|on/.test(this.phase) || this.recounts) this.drop = true; this.stop(); }

  async finish() {
    const { app } = this, pl = app.player, sung = this.phase === 'on' ? Math.max(this.until ?? this.time, 0) : 0, { why } = this, drop = this.drop, { draft, ear } = this; this.drop = false; clearInterval(this.timer); pl.endless = pl.onward = false; this.quiet = null; if (app.project) pl.update(app.project); const recount = why && sung < 0.25 && !drop && this.anew < AGAIN; this.recounts = recount; if (recount) this.phase = 'saving'; else this.be('saving'); const way = this.delay; this.ear = null;
    try {
      await wait(Math.min(way.s, 0.8) * 1000 + 120); await ear.stop(); this.recounts = false; const left = drop || this.drop; if (recount && !left) { draft.drop(); app.warn('The sound stopped for a moment. It counts again.', null, 4000); this.phase = 'idle'; app.player.seek(this.from); const { hum } = this; await this.start({ track: this.track, hum, anew: this.anew + 1 }); if (this.phase === 'idle') hum?.none(); return null; } if (sung < 0.25) { draft.drop(); if (!left) app.say(why ? `${why} before you began, so nothing was recorded. Try it once more.` : 'Nothing was recorded', null, why ? 9000 : undefined); return null; } draft.write();
      const done = await this.develop(ear.got, sung, way); if (!done) { draft.drop(); return null; } this.held = done;
      if (drop && this.hum) { draft.drop(); return null; } if (drop) { draft.drop(); app.say('Thrown away', { label: 'Keep it after all', run: () => this.keep() }, 12000); return null; } if (this.hum) { await this.hum.done(done); draft.drop(); return null; } const made = await this.place(done); this.held = null; draft.end(); if (why) app.say(`${why}, so the recording ends there. What you sang before is in the song.`, null, 9000); return made;
    } catch (e) { console.error(e); draft.about.sung = sung; draft.write(); this.loss = app.warn('The recording could not be put into the song. Nothing is lost.', { label: 'Try again', run: () => this.held ? this.keep(draft) : this.recover(draft.id, draft.about) }, 60000); return null; } finally { if (this.phase === 'saving') { this.be('idle'); this.hum?.none(); } }
  }
  async keep(draft) { const { held } = this; if (!held || this.phase !== 'idle') return; this.be('saving'); try { await this.place(held); this.held = null; draft?.end(); } catch (e) { console.error(e); this.loss = this.app.warn('The recording could not be put into the song. Nothing is lost.', { label: 'Try again', run: () => this.keep(draft) }, 60000); } finally { this.be('idle'); } }
  async recover(id, about) {
    if (this.phase !== 'idle') return; this.be('saving'); const { app } = this;
    try {
      const parts = await Draft.parts(id), last = parts.filter(p => p.mic).at(-1); if (!last) { Draft.erase(id); return app.say('Nothing was in it'); } Object.assign(this, about, { held: null, was: null }); const got = { ...about, mic: parts.filter(p => p.mic), song: parts.filter(p => p.song) };
      const done = await this.develop(got, about.sung ?? Infinity, { s: about.way, how: 'guess' }); if (done) await this.place(done); Draft.erase(id);
    } catch (e) { console.error(e); app.say('That recording could not be read.', { label: 'Try again', run: () => this.recover(id, about) }, 0); } finally { this.be('idle'); }
  }
  /** Without the marks (a page that stood still at the start) the computer's clock says where the first beat is, some ms less exactly */
  async develop(got, sung, way) {
    const { rate } = got, all = this.bridge(got); if (!all) throw new Error('nothing heard'); const mark = marksAt(all.song.subarray(0, Math.round(8 * rate)), MARKS, rate), rough = mark === null; this.marked = !rough;
    const beat = all.to(rough ? all.at(this.wall0) : mark + (this.t0 - this.zero) * rate), found = this.found = rough || way.how === 'hand' ? null : this.compare(all), sound = await this.cut(all, beat, sung, found?.s ?? way.s); if (!sound) return null; if (found) this.know(found.s, 'song'); return { sound, found, rough };
  }
  /** is the song in the microphone? Then its way is known exactly, and the person should hear about headphones */
  compare(all) { const a = Math.max(Math.round(all.to(0)), 0), n = Math.min(all.mic[0].length - a, all.song.length); if (n < all.rate * 2 || Math.abs(all.to(1) - all.to(0) - 1) > 1e-9) return null; const l = leak(all.mic[0].subarray(a, a + n), all.song.subarray(Math.max(Math.round(all.from(a)), 0)), all.rate); this.leaked = l; return l.sure > 14 && l.share > 0.02 ? { s: l.lag, share: l.share } : null; }
  async cut(all, beat, sung, delay) {
    const { rate } = all, zero = Math.round(beat + delay * rate), pre = Math.min(zero, Math.round(Math.min(PRE, this.count * this.spb || 0.25) * rate)), end = Math.min(zero + Math.round(sung * rate), all.mic[0].length), a = Math.max(zero - pre, 0); let ch = all.mic.map(x => x.slice(a, end)); if (end - zero < rate * 0.2) { this.app.say('Nothing was recorded'); return null; }
    const how = this.opts.side === 'auto' ? sides(ch[0], ch[1]) : this.opts.side; ch = how === 'right' ? [ch[1] || ch[0]] : how === 'left' || how === 'same' ? [ch[0]] : ch; let top = 0, over = 0; for (const x of ch) for (const v of x) { const m = Math.abs(v); if (m > top) top = m; if (m > 0.995) over++; }
    if (top < 5e-4) { this.app.say(`Nothing came in from "${this.mic.label}". Is the right input chosen, and is it switched on?`, { label: 'Choose', run: () => this.app.shell.show('record') }, 9000); return null; } const k = Math.min(0.89 / top, 200); for (const x of ch) for (let i = 0; i < x.length; i++) x[i] *= k;
    return { ch, rate, pre: (zero - a) / rate, secs: (end - zero) / rate, over: over > 20, lost: all.lost.filter(l => l.at + l.n > zero && l.at < end).map(l => Math.max(l.at - zero, 0) / rate), holes: all.lost.map(l => [(l.at - a) / rate, (l.at + l.n - a) / rate]), still: all.still.filter(f => f > zero && f < end).map(f => (f - zero) / rate), name: this.name() };
  }
  name() { const taken = new Set([...this.app.project.patterns.map(q => q.name), ...this.app.project.tracks.map(t => t.name)]); let n = 1; while (taken.has(`Recording ${n}`)) n++; return `Recording ${n}`; }
  /** z: the tempo may have been changed at the end; seconds are other beats then */
  async place({ sound: { ch, rate, pre, secs, over, name, lost = [], still = [] }, found, rough }) {
    const { app } = this, b = s => M.round(s / this.spb), [r0, r1] = this.region || [this.from, Infinity], long = r1 - r0, sung = b(secs), rounds = r1 < Infinity ? Math.max(Math.floor(sung / long) + (sung % long > Math.min(long / 2, app.project.bar) ? 1 : 0), 1) : 1, skip = Math.max(rounds - MOST, 0), takes = rounds - skip, last = Math.max(Math.min(Math.floor(sung / long), rounds) - 1 - skip, 0), many = takes > 1, part = many && last < takes - 1;
    const at = Array.from({ length: takes }, (_, i) => M.round(b(pre) + (i + skip ? (i + skip) * long : 0))), whole = b(ch[0].length / rate), layout = z => { const begin = at.map(v => M.round(v * z)), i = many ? k : 0; return { off: begin[i], len: M.round(Math.min(long, whole - at[i], many ? long : sung) * z), ...(many ? { tk: { k, at: begin } } : {}) }; };
    const { tunes, odd } = last > 0 ? await judge(ch, rate, at.map(v => v * this.spb), long * this.spb, app.key.pcs) : { tunes: [], odd: [] }, { k, sure } = choose(tunes, last, odd);
    const kept = await app.record.store(ch, rate, { name, bits: 16, spot: { week: this.week, t: this.from, bpm: this.bpm, more: layout(1) }, ...(tunes.length ? { tunes, odd } : {}) }), aside = () => { this.aside = true; app.say(`"${name}" is kept: the panel Recording has it under "Not in this song"`, null, 8000); return null; };
    if (app.state.week !== this.week) return aside(); if (app.readOnly) app.set({ side: 'mine' }); const start = this.moved(this.from); if (start === null) return aside(); const own = app.index.tracks.get(this.track)?.kind === 'audio', made = app.record.place([kept], { t: start, track: own ? this.track : app.project.tracks.find(t => t.kind === 'audio' && !t.mute && !app.index.lanes.get(t.id)?.length)?.id, clear: own, role: 'vocal', more: layout(app.project.bpm / this.bpm), label: many ? `record ${takes} takes` : 'record' }); if (!made) return aside();
    const { bar } = app.project, barOf = s => Math.floor((start + (s / this.spb) % long) / bar + 1e-6), from = still.length ? barOf(still[0]) : 0, gone = still.length ? [] : [...new Set(lost.map(barOf))], again = still.length && !many ? { label: `Again from bar ${from + 1}`, now: true, run: () => this.onward(from * bar, made[0]) } : gone.length && !many && { label: gone.length > 1 ? `Sing bar ${gone[0] + 1} again` : 'Sing that bar again', now: true, run: () => this.bar(gone[0] * bar, made[0]) };
    const lines = [many ? `${takes} takes recorded. Number ${k + 1} plays now${sure ? ': the one sung best' : last ? ': the last whole one' : ''}` : own ? 'Recorded, in place of what was there' : 'Recorded', part && `Number ${takes} was stopped before its end`, still.length && `This computer stood still for a moment in bar ${from + 1}, so what you ${many ? 'recorded' : 'played or sang'} after that can lie a little beside the beat`, gone.length && `This computer lost a moment of sound in ${gone.length > 1 ? `bars ${gone.slice(0, 3).map(b => b + 1).join(', ')}${gone.length > 3 ? ' and more' : ''}` : `bar ${gone[0] + 1}`}. The rest is on the beat`, skip && `Those are the last ${MOST}`, rough && 'The start could not be measured, so it may lie a little beside the beat', over && 'It was too loud in places: turn the input down', found && found.share > 0.12 && 'The song is in the recording, too: with headphones it is not']; app.say(`${lines.filter(Boolean).join('. ')}.`, again || (many ? { label: 'Compare the takes', now: true, run: () => app.openAudio(made[0]) } : app.tune?.finish ? { label: 'Make it sit in the song', now: true, run: () => app.tune.finish(made[0]) } : { label: 'Undo', now: true, run: () => app.undo() }), over || found || again ? 12000 : 9000); this.last = made[0]; if (many && app.state.tool === 'record') app.openAudio(made[0]); return made[0];
  }

  /** anew from a beat, on the row and in the place of what is there. Returns the row */
  back(beat, clip) { const { app } = this, track = app.index.clips.has(clip) && M.trackOf(app.project, clip)?.id; if (!track || this.phase !== 'idle') return; if (app.player.playing) app.player.pause(); app.set({ mode: 'song', looping: false }); app.player.seek(beat); return track; }
  onward(beat, clip) { const track = this.back(beat, clip); if (track) return this.start({ track }); }
  bar(beat, clip) {
    const track = this.back(beat, clip); if (!track) return; const { app } = this, beats = app.project.bar;
    return this.start({ track, hum: { beats, count: 1, click: this.opts.click, none() {}, done: async d => { d.sound.secs = Math.min(d.sound.secs, beats * this.spb); await this.place(d); } } });
  }

  /** {kind, ms, spread, n} (timing.js): clicks are taken over, claps are only offered */
  async measure() {
    const { app } = this, pl = app.player; if (this.phase !== 'idle' || this.mic.state !== 'on') return null; this.be('test');
    try {
      const e = await this.ready(); if (pl.playing) { pl.pause(); await wait(300); } clearTimeout(pl.sleep); const ear = await this.listen(); await wait(80); await e.steady(); const zero = e.now() + 0.4 + e.lead(), beats = Array.from({ length: 8 }, (_, i) => 0.6 + i * 0.6); MARKS.forEach(m => this.play(e.ticks.mark, zero + m, 2e-4)); beats.forEach((b, i) => this.play(i % 4 ? e.ticks.low : e.ticks.high, zero + b, 0.7)); this.clicks = { zero, beats };
      for (let i = 0; i < 62; i++) { await wait(100); this.out(); if (this.mic.state !== 'on') break; } await ear.stop(); pl.idle(); const all = this.bridge(ear.got), mark = all && marksAt(all.song, MARKS, ear.got.rate); if (!all || mark === null) return { kind: 'nothing' };
      const a = all.mic[0], c = all.mic[1], x = c && sides(a, c) === 'right' ? c : a, res = roundTrip(x, beats.map(b => all.to(mark + b * ear.got.rate)), all.rate); if (res.kind === 'clicks') this.know(res.ms / 1000, 'clicks'); return res;
    } catch (err) { console.error(err); return { kind: 'nothing' }; } finally { this.clicks = null; this.be('idle'); }
  }
}
