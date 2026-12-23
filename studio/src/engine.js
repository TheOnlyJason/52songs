// The sound engine: SuperSonic (scsynth, the synthesizer behind Sonic Pi, compiled to WebAssembly) with the synths,
// effects and samples of the songs. Used by the live player and by the file export.
import { Alloc, outlet } from './session.js';
import { defOf } from './compile.js';
import { ownFiles } from './model.js';
import { blobs } from './blobs.js';
import { cutUp } from './zones.js';

const HOME = new URL('./', import.meta.url).href, VENDOR = `${HOME}vendor/`;
let lib, defs;
const library = () => lib ||= import('./vendor/engine/client/supersonic.js').then(m => m.SuperSonic).catch(e => { lib = null; throw e; });
const synthdefs = () => defs ||= fetch(`${VENDOR}synthdefs.json`).then(r => { if (!r.ok) throw new Error('sound data missing'); return r.json(); }).catch(e => { defs = null; throw e; });
const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer;

/** can a sound context that computes a file be stopped on the way? Not in Firefox, which is also how the page knows that it is in Firefox */
export const STOPS = Boolean(globalThis.OfflineAudioContext?.prototype.suspend);

const FULL = /allocation failed/;
const ALWAYS = ['sonic-pi-basic_mixer', 'sonic-pi-mixer', 'studio_strip', 'studio_handover', 'studio_tap', 'studio_scope', 'studio_glide_mono', 'studio_glide_stereo', 'studio_pluck', 'studio_time'];

export class Engine {
  /** ctx: an AudioContext made in the click that starts sound, or an OfflineAudioContext. outs: how many output channels (2; more to hear instruments apart, render.js); more: options of the engine */
  static async create(ctx, { outs = 2, ...more } = {}) {
    const SuperSonic = await library();
    const sc = new SuperSonic({ baseURL: `${VENDOR}engine/client/`, coreBaseURL: `${VENDOR}engine/core/`, sampleBaseURL: `${VENDOR}samples/`, audioContext: ctx, pageLifecycle: { pagehide: 'keep' }, ...more,   // keep: the browser's Back button can bring the page back as it was
      scsynthOptions: { maxNodes: 4096, numAudioBusChannels: 1024, realTimeMemorySize: 65536, maxWireBufs: 128, ...(outs > 2 ? { numOutputBusChannels: outs } : {}) } });
    const e = new Engine(); e.sc = sc; e.ctx = ctx; e.osc = SuperSonic.osc; e.alloc = new Alloc(); e.alloc.nextBus = Math.max(e.alloc.nextBus, outs + 4); e.lost = new Set(); e.have = new Set(); e.loads = new Map(); e.from = new Map(); e.bufs = {}; e.defs = new Map(); e.nextBuf = 1;
    await sc.init(); e.purged = -Infinity; const purge = sc.purge.bind(sc); sc.purge = () => { e.purged = performance.now(); return purge().finally(() => { e.purged = performance.now(); }); }; return e;
  }
  /** load what a project needs and this engine does not have yet; onProgress(done, total). For sounds outside a song {scale, samples} is enough. `lost`: the person's own sounds that this device does not have; their notes stay silent. late: do not wait for those that have to come from the page first; Player.renew() when they are there */
  async prepare(project, onProgress = () => {}, { late = false, quick = false } = {}) {
    const all = await synthdefs(), known = quick && this.alloc.out !== undefined && this.ready(project), jobs = []; let done = 0;
    const job = p => jobs.push(p.then(() => onProgress(++done, jobs.length)));
    const def = name => { if (!all[name]) throw new Error(`unknown sound ${name}`); if (!this.defs.has(name)) this.defs.set(name, this.sc.loadSynthDef(bytes(all[name])).then(() => { this.have.add(name); }).catch(e => { this.defs.delete(name); throw e; })); job(this.defs.get(name)); };   // what failed is asked for again next time
    [...ALWAYS, ...Object.keys(project.scale).map(defOf)].forEach(def);
    const own = ownFiles(project), load = async (s, n, x, src) => { this.bufs[s] = await this.fill(n, x, Boolean(src)); if (src) this.from.set(s, src); this.lost.delete(src); }, once = (k, fn) => { if (!this.loads.has(k)) this.loads.set(k, fn().finally(() => this.loads.delete(k))); job(this.loads.get(k)); };   // asked for twice at the same time: loaded once
    for (const s in project.samples) { const { src } = project.samples[s]; if (!src?.startsWith('own:') && this.bufs[s] === undefined) once(s, () => project.samples[s].zones ? this.instrument(s, project.samples[s]) : load(s, this.nextBuf++, src ? HOME + src : `${s}.wav`)); }
    for (const [s, src] of own) if (this.bufs[s] === undefined || this.from.get(s) !== src) once(`${s} ${src}`, async () => {   // the person's own: whatever is wrong with one of them, the song plays without it
      const x = late && !await blobs.here(src) ? null : await blobs.get(src).catch(() => null); if (!x) { this.drop(s); this.lost.add(src); return; }
      try { await load(s, this.nextBuf++, x, src); } catch (e) { this.drop(s); this.lost.add(src); if (FULL.test(e.message)) globalThis.dispatchEvent?.(new Event('studio:full')); else console.warn('a recording could not be read', e); }
    });
    if (project.scale.piano && !this.piano) { const n = this.nextBuf++; this.piano = this.fill(n, 'mda_piano.wav').then(own => { this.sc.send('/supersonic/piano/wavetable', own); this.tuned = true; }).catch(e => { this.piano = null; throw e; }); }
    if (project.scale.piano) job(this.piano);
    await Promise.all(jobs); if (this.alloc.out === undefined) for (const m of outlet(this.alloc)) this.sc.send(...m);   // at once, without a time: in a file export the engine's clock is not this computer's
    if (!known) await this.sc.sync();   // the answer takes a third of a second, in which the song before dies away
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
  /** a sound into buffer n; resolves with the buffer it is in. The engine's memory grows by one request at a time and refuses the others meanwhile: those ask again. Long recordings go in one after the other */
  async fill(n, x, own) {
    const go = async () => { for (let i = 0; ; i++) try { return await this.sure(n, m => this.sc.loadSample(m, own ? x.slice(0) : x)); } catch (e) { if (i > 30 || !FULL.test(e.message)) throw e; await new Promise(r => setTimeout(r, 20 + 10 * i)); } };
    return own ? this.turn = (this.turn || Promise.resolve()).catch(() => {}).then(go) : go();
  }
  async instrument(name, s) {
    const ask = () => fetch(HOME + s.src), r = await ask().catch(() => new Promise(ok => setTimeout(ok, 800)).then(ask)); if (!r.ok) throw new Error('a sound is missing');
    for (const [k, x] of Object.entries(await cutUp(name, s, await r.arrayBuffer()))) this.bufs[k] = await this.fill(this.nextBuf++, x, true); this.bufs[name] = 0;
  }
  /** can this project be played with what is loaded? The person's own sounds that are not on this device do not count, nor those that no block plays */
  ready(project) { return ALWAYS.every(k => this.have.has(k)) && Object.keys(project.scale).every(k => this.have.has(defOf(k))) && Object.keys(project.samples).every(k => this.bufs[k] !== undefined || project.samples[k].src?.startsWith('own:')) && [...ownFiles(project)].every(([s, src]) => this.lost.has(src) || (this.bufs[s] !== undefined && this.from.get(s) === src)) && (!project.scale.piano || this.tuned); }
  /** the engine's clock in seconds */
  now() { return this.osc.ntpNow(); }
  /** how far the sound is worked out ahead of the clock, in seconds */
  lead() { return Math.min(Math.max((this.sc.getMetrics()?.clockDriftUs || 0) / 1e6, 0), 1); }
  /** send messages to be carried out at a time (or now); large sets go in several bundles */
  send(msgs, at) {
    for (let i = 0; i < msgs.length; i += 40) this.sc.sendOSC(this.osc.encodeBundle(at ?? this.now(), msgs.slice(i, i + 40)));
  }
  shutdown() { return this.sc.shutdown(); }
}
