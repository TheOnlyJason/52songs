// Engines beside the page: each computes in a worker of its own, so on a processor core of its own. (An OfflineAudioContext does not: Chrome computes all of a page in one thread, two at once take twice as long)
import { Engine } from './engine.js';

export const RATE = 44100, BLOCK = 128;
const EPOCH = 1.7e9 + 2208988800, KEEP = 20000, LEAD = 4410, SLACK = 6, wait = ms => new Promise(r => setTimeout(r, ms)), ENGINE = new URL('./vendor/engine/core/workers/clockwork_audio_worklet.js', import.meta.url).href;
const cancelled = () => new DOMException('cancelled', 'AbortError');

/** How many at once. One core stays for the page and what plays on it, on a phone two. Each takes some 300 MB while it works: more than five would be too much for a computer with 8 GB, more than two for a phone */
const cores = globalThis.navigator?.hardwareConcurrency || 4, small = globalThis.matchMedia?.('(pointer: coarse)').matches;
let SEATS = Math.max(small ? Math.min(cores - 2, 2) : Math.min(cores - 1, (globalThis.navigator?.deviceMemory || 8) < 8 ? 2 : 5), 1);
let taken = 0; const queue = [];
const seat = signal => new Promise((ok, no) => { if (signal?.aborted) return no(cancelled()); const me = { ok, off: () => signal?.removeEventListener('abort', gone) }, gone = () => { queue.splice(queue.indexOf(me), 1); no(cancelled()); }; signal?.addEventListener('abort', gone, { once: true }); queue.push(me); next(); });
function next() { while (taken < SEATS && queue.length) { taken++; const me = queue.shift(); me.off(); me.ok(); } }
const leave = () => { taken--; next(); };

/** a worker and what is asked of it: ask() resolves with the answer, tell() needs none. Whatever goes wrong or is cancelled rejects all that is still open */
class Hand {
  constructor(outs, talks) {
    this.open = []; try { this.w = new Worker(new URL('./render-worker.js', import.meta.url)); } catch (e) { throw Object.assign(new Error(e.message), { broken: true }); } this.w.onerror = e => this.end(new Error(e.message || 'the engine did not start'));
    this.w.onmessage = ({ data }) => { if (data.failed) this.end(new Error(data.failed)); else if ('port' in data) this.heard?.(data.port); else this.open.shift()?.ok(data); }; this.ready = this.ask({ job: 'begin', url: ENGINE, outs, talks });
  }
  tell(m, over) { if (!this.gone) this.w.postMessage(m, over || []); }
  ask(m) { const p = new Promise((ok, no) => { if (this.gone) return no(this.gone); this.open.push({ ok, no }); this.w.postMessage(m); }); p.catch(() => {}); return p; }   // when it is cancelled, many answers are open that nobody waits for any more
  end(why = cancelled()) { if (this.gone) return; this.gone = why; why.broken = why.name !== 'AbortError'; this.w.terminate(); for (const { no } of this.open.splice(0)) no(why); }
}

// SuperSonic makes its own sound node. For an engine beside the page it gets one that is only a line to the worker
let door; const opened = () => door ||= (() => { const Real = globalThis.AudioWorkletNode; globalThis.AudioWorkletNode = new Proxy(Real, { construct: (T, [ctx, ...a]) => ctx.node || new T(ctx, ...a) }); return true; })();
function stage(hand, told) {
  const subs = new Set(), say = d => { told.push({ port: d }); hand.tell({ port: d }); }, port = { onmessage: null, start() {}, close() {}, addEventListener: (_, f) => subs.add(f), removeEventListener: (_, f) => subs.delete(f),
    // the client's own channel for notes would overtake or lag behind the line that everything else takes
    postMessage: (d, over) => { if (d.type === 'addOscPort') { over[0].onmessage = e => say(e.data); return; } say(d); } };
  hand.heard = data => { const e = { data }; port.onmessage?.(e); for (const f of [...subs]) f(e); }; const reader = new OfflineAudioContext(2, 1, RATE), none = async () => {};
  return { node: { port, connect() {}, disconnect() {} }, audioWorklet: { addModule: none }, sampleRate: RATE, currentTime: 0, state: 'running', destination: { maxChannelCount: 32 }, addEventListener() {}, removeEventListener() {}, resume: none, suspend: none, close: none, decodeAudioData: b => reader.decodeAudioData(b) };
}

/** An engine that has loaded the sounds of a song, and all it was told on the way: told the same, another one stands where this one does, without anything being fetched, read and cut again. The last one stays for a while, since one render seldom comes alone */
class Loaded {
  static async of(project, outs) {
    opened(); const told = [], hand = new Hand(outs, true); let on = true, frame = 0; try {
      await hand.ready; const engine = await Engine.create(stage(hand, told), { outs, live: false });   // no time passes before: it would change where the engine's random numbers begin
      const time = (async () => { while (on) { const last = told.at(-1); if (last.job && last.blocks < 64) last.blocks += 2; else if (!last.job) told.push({ job: 'idle', blocks: 2 }); await hand.ask({ job: 'idle', blocks: 2 }); await wait(1); } })(); time.catch(() => {});
      try { await Promise.race([engine.prepare({ ...project, scale: { ...project.scale, studio_seed: [] } }), time]); } finally { on = false; } await time; for (const m of told) if (m.job) frame += m.blocks * BLOCK; const all = [...told]; engine.sc.shutdown().catch(() => {}); return Object.assign(new Loaded(), { engine, told: all, outs, frame });
    } finally { hand.end(new Error('done')); }
  }
  fits(project, outs) { return outs === this.outs && this.engine.ready(project); }
  copy() { const h = new Hand(this.outs, false); for (const m of this.told) if (m.job) h.ask(m); else h.tell(m); return h; }
}
let kept = [], timer; const forget = () => { clearTimeout(timer); timer = setTimeout(() => { kept = []; }, small ? 3000 : KEEP); };
async function loaded(project, outs) {
  forget(); for (const k of kept) { const l = await k.catch(() => null); if (l?.fits(project, outs)) return l; } const mine = Loaded.of(project, outs); kept = [mine, ...kept].slice(0, small ? 1 : 2); mine.catch(() => { kept = kept.filter(k => k !== mine); }); return mine;
}

/** One stretch of sound from an engine of its own: {tape: one Float32Array for each of the `outs` channels}. events(engine): [[seconds, messages], ...] in order; length: samples to compute, skip: how many of them are not kept. Where an engine breaks down, as when a phone has no memory for another one, it is tried once more, and from then on one at a time */
export async function compute(project, how) { try { return await once(project, how); } catch (e) { if (!e.broken || how.signal?.aborted) throw e; SEATS = 1; kept = []; return once(project, how); } }
async function once(project, { outs = 2, skip = 0, length, events, signal, onProgress = () => {} }) {
  await seat(signal); let hand; const stop = () => hand?.end(); signal?.addEventListener('abort', stop); try {
    const l = await loaded(project, outs); if (signal?.aborted) throw cancelled(); hand = l.copy(); const zero = l.frame + LEAD, begin = zero / RATE, list = events({ bufs: l.engine.bufs, alloc: l.engine.alloc.copy() }), blocks = Math.ceil((LEAD + length) / BLOCK), step = Math.round(0.5 * RATE / BLOCK), steps = []; let i = 0;
    // The engine takes a note into the 128 samples that begin at most half a millisecond before it. So close to that border it was chance on which side it fell: seconds since 1900 are exact to a fiftieth of a sample only
    const edge = t => { const s = t * RATE + zero - RATE / 2000, off = s - Math.round(s / BLOCK) * BLOCK; return Math.abs(off) < 0.5 ? t + (0.5 - off) / RATE : t; };
    hand.tell({ job: 'tape', frames: blocks * BLOCK }); for (let b = 0; b < blocks; b += step) {
      const until = b * BLOCK / RATE + 1.5; for (; i < list.length && list[i][0] < until; i++) for (let k = 0, m = list[i][1]; k < m.length; k += 40) hand.tell({ port: { type: 'osc', oscData: l.engine.osc.encodeBundle(EPOCH + begin + edge(list[i][0]), m.slice(k, k + 40)).slice().buffer } });
      steps.push(hand.ask({ job: 'run', blocks: Math.min(step, blocks - b) })); if (steps.length > SLACK) await steps[steps.length - 1 - SLACK]; onProgress(Math.min((b + step) / blocks, 1));
    } return await hand.ask({ job: 'end', from: LEAD + skip, to: LEAD + length });
  } finally { signal?.removeEventListener('abort', stop); hand?.end(); leave(); forget(); }
}
