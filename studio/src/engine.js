// The sound engine: SuperSonic (scsynth, the synthesizer behind Sonic Pi, compiled to WebAssembly) with the synths,
// effects and samples of the songs. Used by the live player and by the file export.
import { Alloc, outlet } from './session.js';
import { defOf } from './compile.js';
import { blobs } from './blobs.js';

const HOME = new URL('./', import.meta.url).href, VENDOR = `${HOME}vendor/`;
let lib, defs;
const library = () => lib ||= import('./vendor/engine/client/supersonic.js').then(m => m.SuperSonic).catch(e => { lib = null; throw e; });
const synthdefs = () => defs ||= fetch(`${VENDOR}synthdefs.json`).then(r => { if (!r.ok) throw new Error('sound data missing'); return r.json(); }).catch(e => { defs = null; throw e; });
const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer;

/** can a sound context that computes a file be stopped on the way? Not in Firefox, which is also how the page knows that it is in Firefox */
export const STOPS = Boolean(globalThis.OfflineAudioContext?.prototype.suspend);

export class Engine {
  /** ctx: an AudioContext made in the click that starts sound, or an OfflineAudioContext. outs: how many output channels (2; more to hear instruments apart, render.js); more: options of the engine */
  static async create(ctx, { outs = 2, ...more } = {}) {
    const SuperSonic = await library();
    const sc = new SuperSonic({ baseURL: `${VENDOR}engine/client/`, coreBaseURL: `${VENDOR}engine/core/`, sampleBaseURL: `${VENDOR}samples/`, audioContext: ctx, pageLifecycle: { pagehide: 'keep' }, ...more,   // keep: the browser's Back button can bring the page back as it was
      scsynthOptions: { maxNodes: 4096, numAudioBusChannels: 1024, realTimeMemorySize: 65536, maxWireBufs: 128, ...(outs > 2 ? { numOutputBusChannels: outs } : {}) } });
    const e = new Engine(); e.sc = sc; e.ctx = ctx; e.osc = SuperSonic.osc; e.alloc = new Alloc(); e.alloc.nextBus = Math.max(e.alloc.nextBus, outs + 4); e.lost = new Set(); e.bufs = {}; e.defs = new Map(); e.nextBuf = 1;
    await sc.init(); return e;
  }
  /** load what a project needs and this engine does not have yet; onProgress(done, total). For sounds outside a song {scale, samples} is enough. `lost`: the person's own sounds that this device does not have; their notes stay silent */
  async prepare(project, onProgress = () => {}) {
    await this.line?.catch(() => {}); this.spare(project); const all = await synthdefs(), jobs = []; let done = 0;
    const job = p => jobs.push(p.then(() => onProgress(++done, jobs.length)));
    const def = name => { if (!all[name]) throw new Error(`unknown sound ${name}`); if (!this.defs.has(name)) this.defs.set(name, this.sc.loadSynthDef(bytes(all[name])).catch(e => { this.defs.delete(name); throw e; })); job(this.defs.get(name)); };   // what failed is asked for again next time
    ['sonic-pi-basic_mixer', 'sonic-pi-mixer', 'studio_strip', ...Object.keys(project.scale).map(defOf)].forEach(def);
    for (const s in project.samples) if (this.bufs[s] === undefined) { const n = this.nextBuf++, { src } = project.samples[s], own = src?.startsWith('own:'), from = own ? blobs.get(src) : Promise.resolve(src ? HOME + src : `${s}.wav`); job(from.then(x => { if (!x) { this.lost.add(s); return null; } return this.fetched(n, x, own).then(() => { this.bufs[s] = n; this.lost.delete(s); if (own) this.own.set(s, project.samples[s].dur); }, e => { if (!own) throw e; this.lost.add(s); }); })); }
    if (project.scale.piano && !this.piano) { const n = this.nextBuf++; this.piano = this.sc.loadSample(n, 'mda_piano.wav').then(() => this.sc.send('/supersonic/piano/wavetable', n)).catch(e => { this.piano = null; throw e; }); }
    if (project.scale.piano) job(this.piano);
    await Promise.all(jobs); if (this.alloc.out === undefined) for (const m of outlet(this.alloc)) this.sc.send(...m);   // at once, without a time: in a file export the engine's clock is not this computer's
    await this.sc.sync();
  }
  /** a recording can be a whole song. When those of this project need the room, the ones it does not use (undone, another song) go */
  spare(project) {
    const mine = p => Object.keys(p.samples).filter(k => p.samples[k].src?.startsWith('own:')), sum = l => l.reduce((n, d) => n + d, 0); this.own ||= new Map(); for (const k of mine(project)) if (this.bufs[k] === undefined) this.lost.delete(k);
    const held = [...this.own.keys()].filter(k => this.bufs[k] !== undefined), coming = mine(project).filter(k => this.bufs[k] === undefined).map(k => project.samples[k].dur); if (!coming.length || sum(held.map(k => this.own.get(k))) + sum(coming) < 1500) return;
    for (const k of held) if (!project.samples[k]) { this.sc.send('/b_free', this.bufs[k]); delete this.bufs[k]; this.own.delete(k); }
  }
  /** one sample into the engine. Its library refuses a sound while it is still making room for another one: ask again. The person's own go in one after the other; one that does not fit any more stays silent */
  fetched(n, x, own) {
    const go = async tries => { for (let k = 0; ; k++) try { return await this.sc.loadSample(n, own ? x.slice(0) : x); } catch (e) { if (k >= tries || !/pool allocation/.test(e.message)) throw e; await new Promise(r => setTimeout(r, 40)); } }; return own ? this.line = (this.line || Promise.resolve()).catch(() => {}).then(() => go(12)) : go(50);
  }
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
