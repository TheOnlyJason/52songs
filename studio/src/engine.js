// The sound engine: SuperSonic (scsynth, the synthesizer behind Sonic Pi, compiled to WebAssembly) with the synths,
// effects and samples of the songs. Used by the live player and by the file export.
import { Alloc, outlet } from './session.js';

const VENDOR = new URL('./vendor/', import.meta.url).href;
let lib, defs;
const library = () => lib ||= import('./vendor/engine/client/supersonic.js').then(m => m.SuperSonic).catch(e => { lib = null; throw e; });
const synthdefs = () => defs ||= fetch(`${VENDOR}synthdefs.json`).then(r => { if (!r.ok) throw new Error('sound data missing'); return r.json(); }).catch(e => { defs = null; throw e; });
const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer;

/** can a sound context that computes a file be stopped on the way? Not in Firefox, which is also how the page knows that it is in Firefox */
export const STOPS = Boolean(globalThis.OfflineAudioContext?.prototype.suspend);

export class Engine {
  /** ctx: an AudioContext made in the click that starts sound, or an OfflineAudioContext */
  static async create(ctx, more = {}) {
    const SuperSonic = await library();
    const sc = new SuperSonic({ baseURL: `${VENDOR}engine/client/`, coreBaseURL: `${VENDOR}engine/core/`, sampleBaseURL: `${VENDOR}samples/`, audioContext: ctx, pageLifecycle: { pagehide: 'keep' }, ...more,   // keep: the browser's Back button can bring the page back as it was
      scsynthOptions: { maxNodes: 4096, numAudioBusChannels: 1024, realTimeMemorySize: 65536, maxWireBufs: 128 } });
    const e = new Engine(); e.sc = sc; e.ctx = ctx; e.osc = SuperSonic.osc; e.alloc = new Alloc(); e.bufs = {}; e.defs = new Map(); e.nextBuf = 1;
    await sc.init(); return e;
  }
  /** load what a project needs and this engine does not have yet; onProgress(done, total) */
  async prepare(project, onProgress = () => {}) {
    const all = await synthdefs(), jobs = []; let done = 0;
    const job = p => jobs.push(p.then(() => onProgress(++done, jobs.length)));
    const def = name => { if (!all[name]) throw new Error(`unknown sound ${name}`); if (!this.defs.has(name)) this.defs.set(name, this.sc.loadSynthDef(bytes(all[name])).catch(e => { this.defs.delete(name); throw e; })); job(this.defs.get(name)); };   // what failed is asked for again next time
    ['sonic-pi-basic_mixer', 'sonic-pi-mixer', ...Object.keys(project.scale).map(k => `sonic-pi-${k}`)].forEach(def);
    for (const s in project.samples) if (this.bufs[s] === undefined) { const n = this.nextBuf++; job(this.sc.loadSample(n, `${s}.wav`).then(() => { this.bufs[s] = n; })); }
    if (project.scale.piano && !this.piano) { const n = this.nextBuf++; this.piano = this.sc.loadSample(n, 'mda_piano.wav').then(() => this.sc.send('/supersonic/piano/wavetable', n)).catch(e => { this.piano = null; throw e; }); }
    if (project.scale.piano) job(this.piano);
    await Promise.all(jobs); if (this.alloc.out === undefined) for (const m of outlet(this.alloc)) this.sc.send(...m);   // at once, without a time: in a file export the engine's clock is not this computer's
    await this.sc.sync();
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
