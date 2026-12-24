import { Alloc, outlet } from './session.js';
import { compile, defOf } from './compile.js';
import { ownFiles } from './model.js';
import { blobs } from './blobs.js';
import { cutUp } from './zones.js';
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
  if (!p.clips?.length) return null; if (!needs.has(p)) { const placed = new Set(p.clips.map(c => c.p)), loose = p.patterns.filter(q => !placed.has(q.id)).map(q => ({ id: `${q.id}@loose`, p: q.id, t: 0, len: q.len })), l = new Set(); for (const n of compile({ ...p, clips: [...p.clips, ...loose] }, { level: false, plain: true }).notes) for (const la of n.layers) if (typeof la.buf === 'string' && la.buf.includes('@')) l.add(la.buf); needs.set(p, l); } return needs.get(p);
}
const PROBES = 12, SLIP = 0.005, AGREE = 0.003, APART = 350, BEGUN = 1000;
const ALWAYS = ['sonic-pi-basic_mixer', 'sonic-pi-mixer', 'studio_strip', 'studio_channel', 'studio_handover', 'studio_tap', 'studio_scope', 'studio_glide_mono', 'studio_glide_stereo', 'studio_pluck', 'studio_time'];

// for echoes and rooms, in KB. A phone closes a page that asks for too much
const ROOM = globalThis.matchMedia?.('(pointer: coarse)').matches ? 65536 : 131072;

export class Engine {
  /** ctx: an AudioContext made in the click that starts sound, or an OfflineAudioContext. live: false where the clock is not this computer's (render.js); outs: how many output channels (2; more to hear instruments apart, render.js); more: options of the engine */
  static async create(ctx, { outs = 2, live = true, ...more } = {}) {
    const [SuperSonic, core] = await Promise.all([library(), wasm()]);
    const sc = new SuperSonic({ baseURL: `${VENDOR}engine/client/`, coreBaseURL: `${VENDOR}engine/core/`, wasmBytes: core.slice(0), skipHeadRequests: true, audioContext: handy(ctx), pageLifecycle: { pagehide: 'keep' }, ...more,   // keep: the browser's Back button can bring the page back as it was
      scsynthOptions: { maxNodes: 4096, numAudioBusChannels: 1024, realTimeMemorySize: ROOM, maxWireBufs: 128, ...(outs > 2 ? { numOutputBusChannels: outs } : {}) } });
    const e = new Engine(); e.sc = sc; e.ctx = ctx; e.osc = SuperSonic.osc; e.alloc = new Alloc(); e.alloc.nextBus = Math.max(e.alloc.nextBus, outs + 4); e.lost = new Set(); e.have = new Set(); e.loads = new Map(); e.from = new Map(); e.bufs = {}; e.defs = new Map(); e.nextBuf = 1; e.early = e.told = 0; e.pending = new Map(); e.zones = new Map(); e.live = live; e.far = 0.08; e.asking = null;
    // what does not fit into the engine's memory is left out without a sound, notes as well as effects
    sc.on('in', m => { if (m[0] === '/c_set') e.answered(m[1]); else if (m[0] === '/fail' && m.some(x => /real time memory/.test(String(x)))) globalThis.dispatchEvent?.(new Event('studio:crowded')); });
    await sc.init(); e.purged = -Infinity; const purge = sc.purge.bind(sc); sc.purge = () => { e.purged = performance.now(); return purge().then(() => e.again()).finally(() => { e.purged = performance.now(); }); }; if (live && globalThis.AudioContext && ctx instanceof AudioContext) e.watchTime(); return e;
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
    if (this.pending.size) { const need = needed(project), names = new Set(Object.keys(project.samples)); for (const k of this.pending.keys()) if (this.bufs[k.split('@')[0]] === 0 && (need ? need.has(k) : names.has(k.split('@')[0]))) job(this.zone(k)); }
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
    const file = await taken(sampleURL(name, s.src)), parts = await cutUp(name, s, file), all = Object.keys(parts); for (const k of all) this.pending.set(k, () => this.queued(async () => { this.bufs[k] = await this.fill(this.nextBuf++, parts[k](), true, false); this.pending.delete(k); }, name));
    const now = need ? all.filter(k => need.has(k)) : all; await Promise.all(now.map(k => this.zone(k))); this.bufs[name] = 0; if (now.length === all.length || !this.live) return;
    (async () => { for (const k of all) { if (this.gone) return; if (!this.pending.has(k)) continue; await new Promise(r => setTimeout(r, 40)); await this.zone(k)?.catch(() => {}); } })();
  }
  /** one stretch of a recorded instrument, asked for once however many wait for it */
  zone(k) { const go = this.pending.get(k); if (!go) return undefined; if (!this.zones.has(k)) this.zones.set(k, go().finally(() => this.zones.delete(k))); return this.zones.get(k); }
  /** can this project be played with what is loaded? The person's own sounds that are not on this device do not count, nor those that no block plays */
  ready(project) { return (!this.pending.size || ![...needed(project) || []].some(k => this.pending.has(k))) && ALWAYS.every(k => this.have.has(k)) && Object.keys(project.scale).every(k => this.have.has(defOf(k))) && Object.keys(project.samples).every(k => this.bufs[k] !== undefined || project.samples[k].src?.startsWith('own:')) && [...ownFiles(project)].every(([s, src]) => this.lost.has(src) || (this.bufs[s] !== undefined && this.from.get(s) === src)) && (!project.scale.piano || this.tuned); }
  now() { return this.osc.ntpNow(); }
  lead() { return Math.min(Math.max((this.sc.getMetrics()?.clockDriftUs || 0) / 1e6 - this.early, 0), 1); }
  /**
   * When the device drops sound for a tenth of a second, the engine sets its clock anew, a good tenth of a second wrong, and stays there; now and then it begins wrong. Everything would come early by that: the band beside the singer, notes beside the beat they were played on.
   * So the engine is asked, at times it is told ahead, and how early the answers come tells how early it is. That is inaudible and works while music plays. send() makes up for it (`early`, in seconds), for everybody who goes by now().
   */
  async ask() {
    const { sc, ctx } = this, wait = ms => new Promise(r => setTimeout(r, ms)); if (this.asking || ctx.state !== 'running') return null; const purged = this.purged, from = this.now() + this.far, due = new Map(), a = this.asking = { due, l: [] };   // each question is about a control bus that nobody uses: its number tells which answer it is, since some can get lost
    for (let i = 0; i < PROBES; i++) due.set(15000 + (this.asked = (this.asked || 0) + 1) % 1000, from + i * 0.0073);
    try { for (const [n, t] of due) sc.sendOSC(this.osc.encodeBundle(t, [['/c_get', n]])); for (let i = 0; i < 14 + this.far * 70 && a.l.length < PROBES; i++) await wait(15); if (a.l.length < PROBES * 0.7 || this.purged !== purged) return null; const early = -Math.min(...a.l);
      // questions that were due already are answered at once, which tells nothing: further ahead the next time
      if (early > this.far) { this.far = Math.min(early + 0.15, 2); return null; } return early; } catch { return null; } finally { this.asking = null; }
  }
  answered(n) { const t = this.asking?.due.get(n); if (t !== undefined) this.asking.l.push(this.now() - t); }
  async keepTime() {
    const a = await this.ask(); if (a !== null) await new Promise(r => setTimeout(r, APART)); const b = a === null ? null : await this.ask(), { ctx } = this; this.settled = b !== null && Math.abs(a - b) < Math.max(AGREE, b * 0.06); if (!this.settled) return;   // for half a second after its start, and while the device catches up, the engine is early and finds its time by itself: only what stays is made up for
    // a sound is computed up to one buffer before it is due: where the browser counts what it drops, it is known that this is right. Elsewhere the first answer has to do
    // and never the other way: a busy page only makes answers later, which says nothing about the engine
    const now = (a + b) / 2; this.right ??= ctx.playbackStats && ctx.baseLatency ? 0.8 * ctx.baseLatency : now; const early = Math.max(now - this.right, 0); if (Math.abs(early - this.early) > SLIP) { this.early = early > SLIP ? early : 0; this.settled = false; }
  }
  /** at the start, whenever the engine has set its clock anew, and every few seconds */
  watchTime() {
    let n = 0, anchors = -1, busy = false, timer = 0; const { ctx } = this, look = () => {
      timer = 0; if (this.gone || ctx.state !== 'running') return; const a = this.sc.getMetrics()?.clockAnchors; if (!busy && (a !== anchors || !this.settled || ++n >= 12)) { anchors = a; n = 0; busy = true; this.keepTime().finally(() => { busy = false; }); } later();
    }, later = () => { timer ||= setTimeout(look, this.settled && performance.now() - this.told > 3000 ? 1000 : 250); };   // seldom when nothing is played, and never while the sound rests
    ctx.addEventListener('statechange', () => { if (ctx.state === 'running' && !this.gone) { this.settled = false; clearTimeout(timer); timer = setTimeout(look, BEGUN); } }); timer = setTimeout(look, BEGUN);
  }
  send(msgs, at) {
    this.told = performance.now();
    for (let i = 0; i < msgs.length; i += 40) this.sc.sendOSC(this.osc.encodeBundle(at === undefined ? this.now() : at + this.early, msgs.slice(i, i + 40)));
  }
  shutdown() { this.gone = true; return this.sc.shutdown(); }
}
