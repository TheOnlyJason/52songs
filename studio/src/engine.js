import { Alloc, outlet } from './session.js';
import { compile, defOf } from './compile.js';
import { ownFiles } from './model.js';
import { blobs } from './blobs.js';
import { besides, cutUp } from './zones.js';
import { bring } from './arrive.js';
import { PACKED } from './packs.js';

const HOME = new URL('./', import.meta.url).href, VENDOR = `${HOME}vendor/`;
let lib, defs;
const library = () => lib ||= bring('vendor/engine/client/supersonic.js', { quiet: true }).then(m => m.SuperSonic).catch(e => { lib = null; throw e; });
const synthdefs = () => defs ||= fetch(`${VENDOR}synthdefs.json`).then(r => { if (!r.ok) throw new Error('sound data missing'); return r.json(); }).catch(e => { defs = null; throw e; });
const binary = b64 => { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); return a.buffer; };
/** a file of the page as bytes. Engine and samples come as base64 in .txt: other kinds of files do not reach everybody the page is shared with */
const whole = async url => { const r = await fetch(url); if (!r.ok) throw new Error('a sound is missing'); return url.endsWith('.txt') ? r.text() : r.arrayBuffer(); };
const packs = new Map(), pack = url => { if (!packs.has(url)) { packs.set(url, whole(url)); packs.get(url).then(() => setTimeout(() => packs.delete(url), 6e4), () => packs.delete(url)); } return packs.get(url); };
const fetched = async url => { const at = PACKED[url.slice(HOME.length)], b = at ? (await pack(HOME + at[0])).slice(at[1], at[2]) : await whole(url); return typeof b === 'string' ? binary(b) : b; };
export const bytesOf = fetched;
const unpacked = async url => new Response(new Blob([await fetched(url)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
let core; const wasm = () => core ||= unpacked(`${VENDOR}engine/core/wasm/clockwork-scsynth.txt`).catch(e => { core = null; throw e; });
const early = new Map(), sampleURL = (s, src) => src ? HOME + src : `${VENDOR}samples/${s}.txt`, PIANO = sampleURL('mda_piano');
/** fetch what Play will need before anybody presses it. Without a sound context, which only a click may make; what does not arrive is asked for again when it is needed */
export async function warm(project) {
  const urls = Object.entries(project.samples).filter(([, x]) => !x.src?.startsWith('own:')).map(([s, x]) => sampleURL(s, x.src)); if (project.scale.piano) urls.push(PIANO);
  for (const u of early.keys()) if (!urls.includes(u)) early.delete(u);
  // engine and sounds side by side: one behind the other, they were there a second later, and those of a song that had been left meanwhile came as well
  await Promise.all([library(), wasm(), synthdefs(), fetch(`${VENDOR}engine/core/workers/clockwork_audio_worklet.js`).then(r => r.arrayBuffer()), ...urls.map(u => { if (!early.has(u)) early.set(u, fetched(u).catch(() => null)); return early.get(u); })].map(p => p.catch(() => {})));
}
const again = f => f().catch(() => new Promise(ok => setTimeout(ok, 800)).then(f)), taken = async url => { const b = early.get(url); early.delete(url); return await b || again(() => fetched(url)); };

/** can a sound context that computes a file be stopped on the way? Not in Firefox, which is also how the page knows that it is in Firefox */
export const STOPS = Boolean(globalThis.OfflineAudioContext?.prototype.suspend);

// SuperSonic asks for the whole channel once for every single sample value, millions of times: a plain function answers that three times faster than the browser does
function handy(ctx) { const decode = ctx.decodeAudioData.bind(ctx); ctx.decodeAudioData = async bytes => { const b = await decode(bytes), l = Array.from({ length: b.numberOfChannels }, (_, k) => b.getChannelData(k)); b.getChannelData = k => l[k]; return b; }; return ctx; }
const FULL = /allocation failed/;
const needs = new WeakMap();
/** the stretches of recorded instruments that a song plays, also in loops that stand nowhere; null for a bare list of sounds, which means all */
function needed(p) {
  if (!p.clips?.length) return null; if (!needs.has(p)) { const placed = new Set(p.clips.map(c => c.p)), loose = p.patterns.filter(q => !placed.has(q.id)).map(q => ({ id: `${q.id}@loose`, p: q.id, t: 0, len: q.len })), l = new Set(); for (const n of compile({ ...p, clips: [...p.clips, ...loose] }, { level: false, plain: true }).notes) for (const la of n.layers) if (typeof la.buf === 'string' && la.buf.includes('@') && !l.has(la.buf)) { const name = la.buf.slice(0, la.buf.lastIndexOf('@')); for (const b of besides(name, p.samples[name], la.buf)) l.add(b); } needs.set(p, l); } return needs.get(p);
}
// after the engine has set its clock its figure shoots up to 45 ms too high and comes down again: until two in a row agree, only a large error counts. An error below HEARD is left alone, and the figure is no exacter than SLIP
const CALM = 700, LARGE = 0.06, EVEN = 0.004, STILL = 350, HEARD = 0.01, SLIP = 0.005, STALE = 400, CREEP = 2e-6;
const ALWAYS = ['sonic-pi-basic_mixer', 'sonic-pi-mixer', 'studio_strip', 'studio_channel', 'studio_handover', 'studio_tap', 'studio_scope', 'studio_glide_mono', 'studio_glide_stereo', 'studio_pluck', 'studio_time'];

// for echoes and rooms, in KB. A phone closes a page that asks for too much
const ROOM = globalThis.matchMedia?.('(pointer: coarse)').matches ? 65536 : 131072;

export class Engine {
  /** ctx: an AudioContext made in the click that starts sound, or an OfflineAudioContext. live: false where the clock is not this computer's (render.js); outs: how many output channels (2; more to hear instruments apart, render.js); more: options of the engine */
  static async create(ctx, { outs = 2, live = true, ...more } = {}) {
    const heard = live && globalThis.AudioContext && ctx instanceof AudioContext, gauge = heard && ctx.audioWorklet.addModule(new URL('./load-worklet.js', import.meta.url)).then(() => true, () => false), [SuperSonic, core, gauged] = await Promise.all([library(), wasm(), gauge]);
    const sc = new SuperSonic({ baseURL: `${VENDOR}engine/client/`, coreBaseURL: `${VENDOR}engine/core/`, wasmBytes: core.slice(0), skipHeadRequests: true, audioContext: handy(ctx), pageLifecycle: { pagehide: 'keep' }, ...more,   // keep: the browser's Back button can bring the page back as it was
      scsynthOptions: { maxNodes: 4096, numAudioBusChannels: 1024, realTimeMemorySize: ROOM, maxWireBufs: 128, ...(outs > 2 ? { numOutputBusChannels: outs } : {}) } });
    const e = new Engine(); e.sc = sc; e.ctx = ctx; e.osc = SuperSonic.osc; e.alloc = new Alloc(); e.alloc.nextBus = Math.max(e.alloc.nextBus, outs + 4); e.lost = new Set(); e.have = new Set(); e.loads = new Map(); e.from = new Map(); e.bufs = {}; e.defs = new Map(); e.nextBuf = 1; e.early = e.told = e.slept = 0; e.anchored = e.since = -Infinity; e.pending = new Map(); e.zones = new Map(); e.live = live;
    // what does not fit into the engine's memory is left out without a sound, notes as well as effects
    sc.on('in', m => { if (m[0] === '/fail' && m.some(x => /real time memory/.test(String(x)))) globalThis.dispatchEvent?.(new Event('studio:crowded')); });
    await sc.init(); e.purged = -Infinity; const purge = sc.purge.bind(sc); sc.purge = () => { e.purged = performance.now(); return purge().then(() => e.again()).finally(() => { e.purged = performance.now(); }); }; if (heard) e.watchTime(); if (gauged) e.weigh(); return e;
  }
  /** load what a project needs and this engine does not have yet; onProgress(done, total). For sounds outside a song {scale, samples} is enough. `lost`: the person's own sounds that this device does not have; their notes stay silent. late: do not wait for those that have to come from the page first; Player.renew() when they are there */
  // purge() also drops a synth that is on its way just then, and the library calls it loaded as soon as it is sent. Without it, a set stays silent for good: what must arrive once and for all goes out again behind every purge, before the first note of the new set
  lasting(go) { (this.sent ||= []).push({ at: performance.now(), go }); return go(); }
  /** the engine has done everything it was sent. The question itself can get lost in a purge, so it is asked again */
  async synced() {
    for (let i = 0; ; i++) { const at = performance.now(), answer = this.sc.sync().then(() => true); answer.catch(() => {}); let got; do { let timer; got = await Promise.race([answer, new Promise(r => { timer = setTimeout(r, 400); })]).finally(() => clearTimeout(timer)); } while (!got && this.purged < at); if (got || i > 20) { if (this.purged < at) this.sent = (this.sent || []).filter(x => x.at > at); return; } }
  }
  again() { const now = performance.now(); this.sent = (this.sent || []).filter(s => now - s.at < 3000); return Promise.all(this.sent.map(s => { s.at = now; return Promise.resolve(s.go()).catch(() => {}); })); }
  async prepare(project, onProgress = () => {}, { late = false, quick = false } = {}) {
    const all = await synthdefs(), known = quick && this.alloc.out !== undefined && this.ready(project), jobs = []; let done = 0;
    const job = p => jobs.push(p.then(() => onProgress(++done, jobs.length)));
    const def = name => { if (!all[name]) throw new Error(`unknown sound ${name}`); if (!this.defs.has(name)) this.defs.set(name, this.lasting(() => this.sc.loadSynthDef(binary(all[name]))).then(() => { this.have.add(name); }).catch(e => { this.defs.delete(name); throw e; })); job(this.defs.get(name)); };   // what failed is asked for again next time
    [...ALWAYS, ...Object.keys(project.scale).map(defOf)].forEach(def);
    const own = ownFiles(project), load = async (s, n, x, src) => { this.bufs[s] = await this.fill(n, x, Boolean(src)); if (src) this.from.set(s, src); this.lost.delete(src); }, once = (k, fn) => { if (!this.loads.has(k)) this.loads.set(k, fn().finally(() => this.loads.delete(k))); job(this.loads.get(k)); };   // asked for twice at the same time: loaded once
    for (const s in project.samples) { const { src } = project.samples[s]; if (!src?.startsWith('own:') && this.bufs[s] === undefined) once(s, () => project.samples[s].zones ? this.instrument(s, project.samples[s], needed(project)) : load(s, this.nextBuf++, sampleURL(s, src))); }
    if (this.pending.size) { const need = needed(project), more = {}; for (const k of this.pending.keys()) { const name = k.slice(0, k.lastIndexOf('@')); if (this.bufs[name] === 0 && (need ? need.has(k) : project.samples[name])) (more[name] ||= []).push(k); } for (const name in more) job(this.batch(name, more[name])); }
    for (const [s, src] of own) if (this.bufs[s] === undefined || this.from.get(s) !== src) once(`${s} ${src}`, async () => {   // the person's own: whatever is wrong with one of them, the song plays without it
      const x = late && !await blobs.here(src) ? null : await blobs.get(src).catch(() => null); if (!x) { this.drop(s); this.lost.add(src); return; }
      try { await load(s, this.nextBuf++, x, src); } catch (e) { this.drop(s); this.lost.add(src); if (FULL.test(e.message)) globalThis.dispatchEvent?.(new Event('studio:full')); else console.warn('a recording could not be read', e); }
    });
    if (project.scale.piano && !this.piano) { const n = this.nextBuf++; this.piano = this.fill(n, PIANO).then(own => { this.lasting(() => this.sc.send('/supersonic/piano/wavetable', own)); this.tuned = true; }).catch(e => { this.piano = null; throw e; }); }
    if (project.scale.piano) job(this.piano);
    await Promise.all(jobs); if (this.alloc.out === undefined) for (const m of outlet(this.alloc)) this.lasting(() => this.sc.send(...m));   // at once, without a time: in a file export the engine's clock is not this computer's
    if (!known) await this.synced();   // the answer takes a third of a second, in which the song before dies away
  }
  /** recordings that this project does not play make room, a little later: what fades out may still need them */
  tidy(project) { const want = ownFiles(project); for (const s of this.from.keys()) if (!want.has(s)) this.drop(s); }
  drop(s) { const n = this.bufs[s]; if (!this.from.has(s)) return; delete this.bufs[s]; this.from.delete(s); if (n !== undefined) setTimeout(() => { try { this.sc.send('/b_free', n); } catch { /* the engine is gone */ } }, 600); }
  // On a busy computer purge() also drops a sound that is on its way just then. Nobody answers that request any more and its buffer stays blocked, so it is asked for again with another one.
  async sure(n, ask) {
    for (let wait = 1000; ; wait = Math.min(wait * 1.5, 8000)) {
      const asked = performance.now(), answer = ask(n).then(() => true); answer.catch(() => {});
      for (;;) { let timer; const got = await Promise.race([answer, new Promise(r => { timer = setTimeout(r, wait); })]).finally(() => clearTimeout(timer)); if (got) return n; if (this.purged > asked - 1500) break; }
      n = this.nextBuf++;
    }
  }
  /** a sound into buffer n; resolves with the buffer it is in. The engine's memory grows by one request at a time and refuses the others meanwhile: those ask again. Long recordings go in one after the other, and so do recorded instruments, each with all its notes at once */
  async fill(n, x, own, wait = own) {
    if (!own) x = await taken(x); const go = async () => { for (let i = 0; ; i++) try { return await this.sure(n, m => this.sc.loadSample(m, x.slice(0))); } catch (e) { if (i > 30 || !FULL.test(e.message)) throw e; await new Promise(r => setTimeout(r, 20 + 10 * i)); } };
    return wait ? this.queued(go) : go();
  }
  /** one after the other; what the song that is to be heard now needs goes first (`first`: names of its samples) */
  queued(go, name) {
    return new Promise((done, fail) => {
      (this.line ||= []).push({ go, name, done, fail }); if (this.filling) return; this.filling = true;
      (async () => { while (this.line.length) { const i = Math.max(this.line.findIndex(x => this.first?.has(x.name)), 0), [x] = this.line.splice(i, 1); await x.go().then(x.done, x.fail); } this.filling = false; })();
    });
  }
  /** a recorded instrument: with the notes in `need` it counts as there, the others follow while the song plays already. need: null for all of them */
  async instrument(name, s, need) {
    const file = await taken(sampleURL(name, s.src)), parts = await cutUp(name, s, file), all = Object.keys(parts); for (const k of all) this.pending.set(k, async () => { this.bufs[k] = await this.fill(this.nextBuf++, parts[k](), true, false); this.pending.delete(k); });
    const now = need ? all.filter(k => need.has(k)) : all; await this.batch(name, now); this.bufs[name] = 0; if (now.length === all.length || !this.live) return;
    (async () => { for (const k of all) { if (this.gone) return; if (!this.pending.has(k)) continue; await new Promise(r => setTimeout(r, 40)); await this.batch(name, [k]).catch(() => {}); } })();
  }
  /** these together: every answer of the engine takes some hundredths of a second, and a recorded kit has dozens of stretches */
  batch(name, keys) { return this.queued(() => Promise.all(keys.map(k => this.zone(k))), name); }
  /** one stretch of a recorded instrument, asked for once however many wait for it */
  zone(k) { const go = this.pending.get(k); if (!go) return undefined; if (!this.zones.has(k)) this.zones.set(k, go().finally(() => this.zones.delete(k))); return this.zones.get(k); }
  /** can this project be played with what is loaded? The person's own sounds that are not on this device do not count, nor those that no block plays */
  ready(project) { return (!this.pending.size || ![...needed(project) || []].some(k => this.pending.has(k))) && ALWAYS.every(k => this.have.has(k)) && Object.keys(project.scale).every(k => this.have.has(defOf(k))) && Object.keys(project.samples).every(k => this.bufs[k] !== undefined || project.samples[k].src?.startsWith('own:')) && [...ownFiles(project)].every(([s, src]) => this.lost.has(src) || (this.bufs[s] !== undefined && this.from.get(s) === src)) && (!project.scale.piano || this.tuned); }
  /** The engine reads the computer's clock with Date.now(), the page with performance.now(), which stands still while a Mac sleeps: from then on everything would come too late, by as long as it slept */
  now() { const apart = (Date.now() - performance.timeOrigin - performance.now()) / 1000; if (Math.abs(apart - this.slept) > 0.03) this.slept = apart; return this.osc.ntpNow() + this.slept; }
  lead() { return Math.min(Math.max((this.sc.getMetrics()?.clockDriftUs || 0) / 1e6 - this.early, 0), 1); }
  /**
   * The engine counts its samples and compares that with the computer's clock (`clockDriftUs`). It does so where sound is computed, so a busy page does not disturb it. After the device has dropped sound it is up to 0.15 s early or some hundredths late, and comes back by only a thousandth of a second per second; a new engine nearly always begins like that, 10 to 60 ms early.
   * The band would play beside the singer, and a note beside the beat it was played on. send() makes up for it (`early`, in seconds; below 0: late), for everybody who goes by now().
   */
  keepTime() {
    const m = this.sc.getMetrics(), t = performance.now(); if (!m) return;
    if (m.clockAnchors !== this.anchors) { this.anchors = m.clockAnchors; this.anchored = this.still = t; this.early = 0; } else if (t - this.woke < STALE) return;   // until it has set its clock after a rest, it says what was so before
    // sound is computed in bursts of one buffer, so that the engine is a fifth of it ahead when all is well
    const off = m.clockDriftUs / 1e6 - 0.2 * (this.ctx.baseLatency || 0), d = Math.abs(off); if (off !== this.figure) { this.even = Math.abs(off - this.figure) < EVEN; this.figure = off; }
    if (!(Math.abs(off - this.stood) < EVEN)) { this.stood = off; this.still = t; }
    const calm = this.even && t - this.anchored > CALM; if (this.anchored <= this.since && calm) { this.apart ??= off - this.early; const by = off - this.apart - this.early, most = CREEP * Math.min(t - (this.crept ?? t), 1000); this.crept = t; this.early = Math.abs(by) > LARGE ? off - this.apart : this.early + Math.min(Math.max(by, -most), most); return; }
    const was = this.early, to = d < (was ? HEARD / 2 : calm ? HEARD : LARGE) ? 0 : Math.abs(off - was) > SLIP ? off : was; if (this.anchored > this.since || Math.abs(to - was) > LARGE) this.early = to;
  }
  /** While a song plays, it stays as far beside the clock as it was at the first note: a correction would be heard as a stumble. But the engine's own error goes on shrinking, a hundredth of a second in ten, and has to be followed, no faster than that (CREEP: seconds in a millisecond), for on a busy computer the figure jumps by itself: or the band slides beside a recording that sounds already or is just being made. It gives way only when the engine has set its clock anew */
  hold() { this.since = performance.now(); this.apart = this.crept = undefined; }
  free() { this.since = -Infinity; }
  /** Where a microphone is turned on, some devices stop the sound for a moment, and the engine's error then moves for a second or two. What must lie exactly beside what comes later (the marks of a recording) waits until it stands still, which it does already nearly always; `most`: ms after which it goes on all the same */
  async steady(most = 3000) {
    this.free(); for (const end = performance.now() + most; performance.now() < end && this.ctx.state === 'running'; await new Promise(r => setTimeout(r, 40))) { this.keepTime(); const t = performance.now(); if (t - this.woke > STALE && t - this.still > STILL && Math.abs(this.stood - this.early) < HEARD) return; }
  }
  /** `load`: how much of its time the sound thread needs, 0..1 and more, over the last half second (load-worklet.js); undefined where nobody can say */
  weigh() { const n = this.gauge = new AudioWorkletNode(this.ctx, 'studio-load', { numberOfInputs: 0 }); n.port.onmessage = ({ data }) => { this.load = data; }; n.connect(this.ctx.destination); }
  /** A rest of the sound ends every error, for the engine sets its clock when it wakes */
  watchTime() {
    let timer; const { ctx } = this, begin = () => { this.early = 0; this.woke = performance.now(); this.look(); }; this.look = () => { clearTimeout(timer); if (this.gone || ctx.state !== 'running') return; this.keepTime(); timer = setTimeout(this.look, performance.now() - this.told > 3000 ? 1000 : 100); }; ctx.addEventListener('statechange', begin); this.unwatch = () => { clearTimeout(timer); ctx.removeEventListener('statechange', begin); }; begin();   // seldom when nothing is played: a page that rests costs a phone no power
  }
  send(msgs, at) {
    const t = performance.now(), idle = t - this.told > 300; this.told = t; if (idle) this.look?.();
    for (let i = 0; i < msgs.length; i += 40) this.sc.sendOSC(this.osc.encodeBundle(at === undefined ? this.now() : at + this.early, msgs.slice(i, i + 40)));
  }
  shutdown() { this.gone = true; this.gauge?.port.postMessage(1); this.gauge?.disconnect(); this.unwatch?.(); return this.sc.shutdown(); }
}
